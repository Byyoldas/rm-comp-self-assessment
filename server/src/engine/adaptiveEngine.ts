// The assessment engine. Each competency gets one question: a written example plus the
// behaviours of every level, ticked on one screen. Which competencies are asked is decided
// by roleEngine; how an answer is scored by evidenceEvaluator.
import type {
  BehaviourGroup,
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
import { getLocalizedCompetency } from "../lib/framework.js";
import type { EvaluationResult } from "./evidenceEvaluator.js";
import { REPORT_TEXT, levelLabel } from "../i18n/reportText.js";

const LEVELS: Level[] = ["Foundational", "Intermediate", "Advanced", "Expert"];

/** Signal an answer or document needs to count as direct evidence for a level. */
const SUPPORT = 0.35;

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

/** The behaviours offered as tick boxes: every level the framework describes. */
export function behaviourChecklist(competencyId: string, lang: Lang = "en"): BehaviourGroup[] {
  const { levels } = getLocalizedCompetency(competencyId, lang);
  return LEVELS.filter((level) => (levels[level]?.length ?? 0) > 0).map((level) => ({ level, items: levels[level] }));
}

function deriveCurrentLevelEstimate(state: CompetencyAssessmentState): Level | null {
  const supported = supportedIndex(state.evidence);
  if (supported >= 0) return LEVELS[supported];
  // Weak but real evidence (a strongly matching document) is credited at the entry level only.
  const anyEvidence = state.evidence.some((e) => Object.values(e.levelSignal).some((v) => (v ?? 0) >= 0.2));
  return anyEvidence ? behaviourChecklist(state.competencyId)[0].level : null;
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
 * evaluator or a future one). Near-zero-specificity responses — e.g.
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

/** Applies the evaluated answer to a competency's state and closes it. */
export function recordAnswer(
  state: CompetencyAssessmentState,
  question: Question,
  evaluation: EvaluationResult,
  rawResponseText: string,
  lang: Lang = "en"
): CompetencyAssessmentState {
  const evidence: Evidence = {
    id: `${question.id}__${state.evidence.length}`,
    competencyId: state.competencyId,
    questionId: question.id,
    sourceType: evaluation.sourceType,
    dimension: question.dimension,
    rawResponse: rawResponseText,
    behaviours: evaluation.behaviours,
    levelSignal: evaluation.levelSignal,
    specificityScore: evaluation.specificityScore,
    createdAt: new Date().toISOString(),
  };

  return {
    ...applyEvidence(state, evidence, evaluation.selfClaimLevel, lang),
    askedQuestionIds: [...state.askedQuestionIds, question.id],
    status: "sufficient",
  };
}

/** The unanswered competency to ask about next, most relevant first. */
export function nextCompetency(states: Record<string, CompetencyAssessmentState>): string | null {
  const open = Object.values(states).filter((s) => s.askedQuestionIds.length === 0);
  open.sort((a, b) => RELEVANCE_WEIGHT[b.relevanceCurrent] - RELEVANCE_WEIGHT[a.relevanceCurrent]);
  return open[0]?.competencyId ?? null;
}
