// Deterministic evidence evaluator. It is intentionally conservative: a short or pasted
// answer supports nothing, whatever it claims, which is the main defence against "I'll just
// say Expert". Works for both English and Turkish answers — pass the localized Competency.
import type { BehaviourTicks, Competency, Lang, Level } from "../../../shared/types.js";
import { computeSpecificity, detectSelfClaimLevel, tokenize } from "../i18n/textAnalysis.js";

const LEVELS: Level[] = ["Foundational", "Intermediate", "Advanced", "Expert"];

export { tokenize, computeSpecificity, detectSelfClaimLevel };

export function levelVocabulary(c: Competency, lang: Lang = "en"): Record<Level, Set<string>> {
  const vocab: Partial<Record<Level, Set<string>>> = {};
  for (const level of LEVELS) {
    const bullets = c.levels[level] ?? [];
    vocab[level] = new Set(bullets.flatMap((b) => tokenize(b, lang)));
  }
  return vocab as Record<Level, Set<string>>;
}

export function keywordOverlapScore(responseTokens: string[], vocab: Set<string>): number {
  if (vocab.size === 0 || responseTokens.length === 0) return 0;
  const responseSet = new Set(responseTokens);
  let matches = 0;
  for (const t of responseSet) if (vocab.has(t)) matches++;
  // Normalise against a soft cap so a handful of matches already registers meaningfully.
  return Math.min(1, matches / Math.max(4, vocab.size * 0.25));
}

export interface EvaluationResult {
  levelSignal: Partial<Record<Level, number>>;
  specificityScore: number;
  selfClaimLevel: Level | null;
  sourceType: "scenario-performance";
  /** Descriptor texts the person ticked as shown by their example. */
  behaviours: string[];
}

const MIN_WORDS = 25;
const MIN_DISTINCT_WORDS = 15;

/** Words the person wrote themselves: framework sentences pasted into the answer don't count. */
function ownWords(text: string, competency: Competency, lang: Lang): string[] {
  const flat = (v: string) => v.toLocaleLowerCase(lang).replace(/\s+/g, " ").trim().replace(/[.;]$/, "");
  const rest = Object.values(competency.levels)
    .flat()
    .reduce((remaining, bullet) => remaining.split(flat(bullet)).join(" "), flat(text));
  return rest.match(/[\p{L}\p{N}]+/gu) ?? [];
}

/**
 * Scores the one written answer. Levels are a ladder: a level counts when the example is
 * concrete and in the person's own words AND at least half of the behaviours are ticked at
 * that level and at every level below it. Wording is deliberately not matched against the
 * framework; the tool cannot verify the example, so it is stored for review.
 */
export function evaluateExample(competency: Competency, ticks: BehaviourTicks | undefined, text: string, lang: Lang = "en"): EvaluationResult {
  const words = ownWords(text, competency, lang);
  const concrete = words.length >= MIN_WORDS && new Set(words).size >= MIN_DISTINCT_WORDS;
  const levelSignal: Partial<Record<Level, number>> = {};
  const behaviours: string[] = [];
  let reached = concrete;

  for (const level of LEVELS) {
    const items = competency.levels[level] ?? [];
    if (items.length === 0) continue; // the framework describes no behaviours here
    const positions = ticks?.[level];
    const ticked = Array.isArray(positions) ? items.filter((_, i) => positions.includes(i)) : [];
    behaviours.push(...ticked);
    reached = reached && ticked.length >= Math.ceil(items.length / 2);
    if (reached) levelSignal[level] = Math.round((0.35 + 0.5 * (ticked.length / items.length)) * 100) / 100;
  }

  const specificity = computeSpecificity(text, lang);
  return {
    levelSignal,
    specificityScore: concrete ? Math.max(0.4, specificity) : Math.min(0.1, specificity),
    selfClaimLevel: detectSelfClaimLevel(text, lang),
    sourceType: "scenario-performance",
    behaviours,
  };
}
