// The adaptive assessment engine. RM Comp levels are a ladder: each competency starts at
// the bottom, climbs one level per supporting answer, and stops once answers no longer
// support the next level (or the top / the question limit is reached).
import type {
  AssessmentSession,
  CompetencyAssessmentState,
  Confidence,
  ConclusionStatus,
  Evidence,
  EvidenceStrength,
  Lang,
  Level,
  Question,
  Relevance,
} from "../../../shared/types.js";
import { getCompetency, getLocalizedCompetency } from "../lib/framework.js";
import { questionsForCompetency } from "./questionBank.js";
import type { EvaluationResult } from "./evidenceEvaluator.js";
import { REPORT_TEXT, levelLabel } from "../i18n/reportText.js";

const LEVELS: Level[] = ["Foundational", "Intermediate", "Advanced", "Expert"];

/** Signal an answer or document needs to count as direct evidence for a level. */
const SUPPORT = 0.35;
/** Answers in a row that fail to reach the next level before a competency is closed. */
const MAX_MISSES = 2;

const RELEVANCE_WEIGHT: Record<Relevance, number> = { High: 1.2, Medium: 1.0, Low: 0.7 };

export function initCompetencyState(
  competencyId: string,
  relevanceCurrent: Relevance,
  relevanceTarget: Relevance
): CompetencyAssessmentState {
  return {
    competencyId,
    relevanceCurrent,
    relevanceTarget,
    askedQuestionIds: [],
    evidence: [],
    status: "not-started",
    currentLevelEstimate: null,
    confidence: "Low",
    evidenceStrength: "Very Low",
    conclusionStatus: "insufficient-evidence",
    contradictionFlag: false,
  };
}

/** Index of the highest level with direct evidence, or -1. */
function supportedIndex(evidence: Evidence[]): number {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (evidence.some((e) => (e.levelSignal[LEVELS[i]] ?? 0) >= SUPPORT)) return i;
  }
  return -1;
}

/** The level to test next: the first one above the supported level that the framework describes. */
function nextLevelToTest(state: CompetencyAssessmentState): Level | null {
  const { levels } = getCompetency(state.competencyId);
  return LEVELS.slice(supportedIndex(state.evidence) + 1).find((l) => (levels[l]?.length ?? 0) > 0) ?? null;
}

/** The behaviours offered as tick boxes under a written question: those of the level being tested. */
export function behaviourChecklist(state: CompetencyAssessmentState, question: Question, lang: Lang = "en"): { level: Level; items: string[] } | null {
  const level = nextLevelToTest(state);
  if (question.responseFormat !== "free-text" || !level) return null;
  return { level, items: getLocalizedCompetency(state.competencyId, lang).levels[level] };
}

function deriveCurrentLevelEstimate(state: CompetencyAssessmentState): Level | null {
  const supported = supportedIndex(state.evidence);
  if (supported >= 0) return LEVELS[supported];
  // Weak but real evidence is credited at the entry level only.
  const anyEvidence = state.evidence.some((e) => Object.values(e.levelSignal).some((v) => (v ?? 0) >= 0.2));
  return anyEvidence ? nextLevelToTest(state) : null;
}

function avgSpecificity(evidence: Evidence[]): number {
  if (evidence.length === 0) return 0;
  return evidence.reduce((s, e) => s + e.specificityScore, 0) / evidence.length;
}

function deriveConfidence(state: CompetencyAssessmentState): Confidence {
  const level = state.currentLevelEstimate;
  const support = level ? Math.max(0, ...state.evidence.map((e) => e.levelSignal[level] ?? 0)) : 0;
  const volumeScore = Math.min(1, state.evidence.length / 4);
  const specScore = avgSpecificity(state.evidence);
  const score = support * 0.4 + volumeScore * 0.3 + specScore * 0.3;
  if (score >= 0.6) return "High";
  if (score >= 0.35) return "Moderate";
  return "Low";
}

function deriveEvidenceStrength(state: CompetencyAssessmentState): EvidenceStrength {
  const volumeScore = Math.min(1, state.evidence.length / 5);
  const specScore = avgSpecificity(state.evidence);
  const distinctSourceTypes = new Set(state.evidence.map((e) => e.sourceType)).size;
  const diversity = Math.min(1, distinctSourceTypes / 2);
  const score = volumeScore * 0.4 + specScore * 0.4 + diversity * 0.2;
  if (score < 0.15) return "Very Low";
  if (score < 0.35) return "Low";
  if (score < 0.55) return "Moderate";
  if (score < 0.75) return "Strong";
  return "Very Strong";
}

function deriveConclusionStatus(state: CompetencyAssessmentState): ConclusionStatus {
  if (state.evidence.length === 0) {
    return state.relevanceCurrent === "Low" && state.relevanceTarget === "Low" ? "not-relevant" : "insufficient-evidence";
  }
  if (state.currentLevelEstimate) return "demonstrated";
  return avgSpecificity(state.evidence) < 0.25 ? "insufficient-evidence" : "not-demonstrated";
}

export interface ContradictionCheck {
  flagged: boolean;
  note?: string;
}

function checkContradiction(state: CompetencyAssessmentState, selfClaimLevel: Level | null, lang: Lang): ContradictionCheck {
  if (!selfClaimLevel) return { flagged: state.contradictionFlag, note: state.contradictionNote };
  const evidenceLevel = state.currentLevelEstimate;
  const claimRank = LEVELS.indexOf(selfClaimLevel);
  const evidenceRank = evidenceLevel ? LEVELS.indexOf(evidenceLevel) : -1;
  if (claimRank - evidenceRank >= 2) {
    const text = REPORT_TEXT[lang];
    return {
      flagged: true,
      note: text.defaultContradictionNote(
        levelLabel(selfClaimLevel, lang),
        evidenceLevel ? levelLabel(evidenceLevel, lang) : text.insufficientEvidenceLabel
      ),
    };
  }
  return { flagged: state.contradictionFlag, note: state.contradictionNote };
}

/**
 * Defense-in-depth gate, independent of whatever produced the evidence (heuristic
 * evaluator, LLM, or a future evaluator). Near-zero-specificity responses — e.g.
 * "I'm an expert at this" with no concrete detail — can never contribute
 * meaningful level signal, regardless of what levelSignal an evaluator computed.
 * This is enforced here, at the trust boundary into the scoring state, rather
 * than only inside each evaluator implementation.
 */
function gateBySpecificity(levelSignal: Partial<Record<Level, number>>, specificityScore: number): Partial<Record<Level, number>> {
  if (specificityScore >= 0.15) return levelSignal;
  const gated: Partial<Record<Level, number>> = {};
  for (const [level, signal] of Object.entries(levelSignal) as [Level, number][]) {
    gated[level] = Math.min(signal, 0.1);
  }
  return gated;
}

/** Appends one piece of evidence to a competency's state and recomputes all derived fields. */
export function applyEvidence(
  state: CompetencyAssessmentState,
  evidence: Evidence,
  selfClaimLevel: Level | null = null,
  lang: Lang = "en"
): CompetencyAssessmentState {
  const gatedEvidence: Evidence = { ...evidence, levelSignal: gateBySpecificity(evidence.levelSignal, evidence.specificityScore) };
  const next: CompetencyAssessmentState = {
    ...state,
    evidence: [...state.evidence, gatedEvidence],
    status: state.status === "not-started" ? "in-progress" : state.status,
  };

  next.currentLevelEstimate = deriveCurrentLevelEstimate(next);
  next.confidence = deriveConfidence(next);
  next.evidenceStrength = deriveEvidenceStrength(next);
  next.conclusionStatus = deriveConclusionStatus(next);

  if (selfClaimLevel) next.selfReportedLevel = selfClaimLevel;
  const contradiction = checkContradiction(next, selfClaimLevel, lang);
  next.contradictionFlag = contradiction.flagged;
  next.contradictionNote = contradiction.note;

  return next;
}

/** Moves any signal above `top` down to `top`, so one answer climbs at most one level. */
function capAtLevel(levelSignal: Partial<Record<Level, number>>, top: Level): Partial<Record<Level, number>> {
  const capped = { ...levelSignal };
  for (const level of LEVELS.slice(LEVELS.indexOf(top) + 1)) {
    if (capped[level] === undefined) continue;
    capped[top] = Math.max(capped[top] ?? 0, capped[level]);
    delete capped[level];
  }
  return capped;
}

/** Applies one evaluated answer to a competency's state (records the question as asked). */
export function recordAnswer(
  state: CompetencyAssessmentState,
  question: Question,
  evaluation: EvaluationResult,
  rawResponseText: string,
  lang: Lang = "en"
): CompetencyAssessmentState {
  const testing = nextLevelToTest(state);
  const evidence: Evidence = {
    id: `${question.id}__${state.evidence.length}`,
    competencyId: state.competencyId,
    questionId: question.id,
    sourceType: evaluation.sourceType,
    dimension: question.dimension,
    rawResponse: rawResponseText,
    behaviours: evaluation.behaviours,
    levelSignal: testing ? capAtLevel(evaluation.levelSignal, testing) : evaluation.levelSignal,
    specificityScore: evaluation.specificityScore,
    createdAt: new Date().toISOString(),
  };

  const next = applyEvidence(state, evidence, evaluation.selfClaimLevel, lang);
  const climbed = supportedIndex(next.evidence) > supportedIndex(state.evidence);
  return {
    ...next,
    askedQuestionIds: [...state.askedQuestionIds, question.id],
    missesAtRung: climbed ? 0 : (state.missesAtRung ?? 0) + 1,
  };
}

export function stoppingRuleMet(state: CompetencyAssessmentState, maxQuestions: number): boolean {
  return (
    state.evidence.length >= maxQuestions ||
    (state.missesAtRung ?? 0) >= MAX_MISSES ||
    selectNextQuestionForCompetency(state) === null
  );
}

export function finalizeIfSufficient(state: CompetencyAssessmentState, maxQuestions: number): CompetencyAssessmentState {
  if (state.status === "in-progress" && stoppingRuleMet(state, maxQuestions)) {
    return { ...state, status: "sufficient" };
  }
  return state;
}

/** Picks the next unanswered question that tests the level this competency is trying to reach. */
export function selectNextQuestionForCompetency(state: CompetencyAssessmentState, lang: Lang = "en"): Question | null {
  // Autonomy and frequency questions are generic self-ratings: ticking the top option would
  // climb the ladder without a single example, so they are not used to decide levels.
  const pool = questionsForCompetency(state.competencyId, lang).filter(
    (q) => !state.askedQuestionIds.includes(q.id) && q.type !== "scope" && q.type !== "frequency"
  );

  if (state.evidence.length === 0) return pool.find((q) => q.id.endsWith("__opening")) ?? pool[0] ?? null;

  const testing = nextLevelToTest(state);
  return testing ? pool.find((q) => q.targetLevels.includes(testing)) ?? null : null;
}

export interface NextQuestionResult {
  competencyId: string;
  question: Question;
}

/** Picks which not-yet-sufficient competency to ask about next, across the whole session. */
export function pickNextCompetency(
  states: Record<string, CompetencyAssessmentState>,
  activeIds: string[],
  maxQuestionsFn: (competencyId: string, relevance: Relevance) => number,
  lang: Lang = "en"
): string | null {
  const notStarted = activeIds.filter((id) => states[id]?.status === "not-started");
  if (notStarted.length > 0) {
    notStarted.sort((a, b) => {
      const rw = (id: string) => RELEVANCE_WEIGHT[states[id].relevanceCurrent];
      return rw(b) - rw(a);
    });
    return notStarted[0];
  }

  const inProgress = activeIds.filter((id) => {
    const s = states[id];
    return s?.status === "in-progress" && !stoppingRuleMet(s, maxQuestionsFn(id, s.relevanceCurrent));
  });
  // Stable sort: one competency is finished before the next, so follow-ups follow their question.
  inProgress.sort((a, b) => RELEVANCE_WEIGHT[states[b].relevanceCurrent] - RELEVANCE_WEIGHT[states[a].relevanceCurrent]);
  return inProgress[0] ?? null;
}

export function getNextQuestion(
  states: Record<string, CompetencyAssessmentState>,
  activeIds: string[],
  maxQuestionsFn: (competencyId: string, relevance: Relevance) => number,
  lang: Lang = "en"
): NextQuestionResult | null {
  const competencyId = pickNextCompetency(states, activeIds, maxQuestionsFn, lang);
  if (!competencyId) return null;
  const question = selectNextQuestionForCompetency(states[competencyId], lang);
  if (!question) return null;
  return { competencyId, question };
}

export function isSessionComplete(session: AssessmentSession, activeIds: string[]): boolean {
  return activeIds.every((id) => {
    const s = session.competencyStates[id];
    return !s || s.status === "sufficient" || s.status === "skipped-low-relevance";
  });
}

export { getCompetency };
