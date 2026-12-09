// Shared data model for the RM Comp Self-Assessment Tool.
// Used by both server (source of truth for scoring) and client (rendering only).

export type Level = "Foundational" | "Intermediate" | "Advanced" | "Expert";
export const LEVELS: Level[] = ["Foundational", "Intermediate", "Advanced", "Expert"];

// Internal identifiers (Level, DomainId, competency id, EvidenceDimension, etc.)
// always stay in this canonical English form, everywhere — engine logic, comparisons, storage.
// Only *display* text (names, descriptions, descriptor bullets, question prompts, report copy,
// UI chrome) is localized. This keeps scoring/adaptive logic language-agnostic.
export type Lang = "en" | "tr";
export const LANGS: Lang[] = ["en", "tr"];

export type DomainId = "COG" | "TECH" | "RPO" | "STK" | "LMT" | "COM" | "SME";

export interface Domain {
  id: DomainId;
  name: string;
}

export interface Competency {
  id: string;
  domain: DomainId;
  name: string;
  page: number;
  description: string;
  levels: Record<Level, string[]>;
  _note?: string;
}

export interface Framework {
  meta: {
    name: string;
    source: string;
    publisher: string;
    copyright: string;
    levels: Level[];
    extractionNote: string;
    domains: Domain[];
  };
  competencies: Competency[];
}

export type Relevance = "High" | "Medium" | "Low";

export interface RoleProfileDefinition {
  id: string;
  name: string;
  description: string;
  domainDefaults: Record<DomainId, Relevance>;
  overrides: Record<string, Relevance>;
  targetLevelByExperience: Record<string, Level>;
}

export interface RoleProfilesFile {
  meta: { label: string; disclaimer: string; relevanceLevels: Relevance[]; targetLevelGuidanceNote: string };
  profiles: RoleProfileDefinition[];
}

// ---------------- Evidence & questions ----------------

export type EvidenceDimension =
  | "Knowledge"
  | "Application"
  | "Autonomy"
  | "Complexity"
  | "Scope"
  | "Responsibility"
  | "Leadership"
  | "StrategicInfluence"
  | "StakeholderInfluence"
  | "Innovation"
  | "Consistency"
  | "Impact"
  | "OrganisationalInfluence";

export interface Question {
  id: string;
  competencyId: string;
  dimension: EvidenceDimension;
  prompt: string;
  guidance: string;
  why: string;
}

/** The behaviours of one level, offered as tick boxes under the question. */
export interface BehaviourGroup {
  level: Level;
  items: string[];
}

/** Ticked behaviour positions, per level. */
export type BehaviourTicks = Partial<Record<Level, number[]>>;

export type EvidenceSourceType = "self-reported" | "documentary" | "scenario-performance" | "inferred";

export interface Evidence {
  id: string;
  competencyId: string;
  questionId?: string;
  sourceType: EvidenceSourceType;
  dimension: EvidenceDimension;
  rawResponse: string;
  /** Descriptor texts ticked as shown by a written example. */
  behaviours?: string[];
  /** Per-level support signal (0-1) this piece of evidence contributes, before aggregation. */
  levelSignal: Partial<Record<Level, number>>;
  specificityScore: number; // 0-1: concreteness/detail heuristic
  documentRef?: string;
  createdAt: string;
}

export interface UploadedDocument {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  extractedText: string;
  uploadedAt: string;
}

// ---------------- Role / target profiling ----------------

export type AssessmentTargetMode = "current" | "future" | "both";

export interface UserRoleAnswers {
  jobTitle: string;
  organisationType: string;
  responsibilitiesFreeText: string;
  yearsExperienceBand: "0-2 years" | "3-5 years" | "6-10 years" | "10+ years";
  seniority: string;
  teamManagement: boolean;
  strategicResponsibilities: boolean;
  fundingProgrammeExperience: boolean;
  projectManagementExperience: boolean;
  stakeholderResponsibilities: boolean;
  internationalResponsibilities: boolean;
  selectedProfileIds: string[];
  targetMode: AssessmentTargetMode;
  currentRoleRequirementNotes?: string;
  futureRoleDescription?: string;
  futureRoleTargetLevelOverride?: Level;
}

// ---------------- Assessment state ----------------

export type AssessmentMode = "quick" | "standard" | "full" | "targeted";
export type Confidence = "Low" | "Moderate" | "High";
export type EvidenceStrength = "Very Low" | "Low" | "Moderate" | "Strong" | "Very Strong";
export type ConclusionStatus = "not-demonstrated" | "not-relevant" | "insufficient-evidence" | "demonstrated";

export interface CompetencyAssessmentState {
  competencyId: string;
  relevanceCurrent: Relevance;
  relevanceTarget: Relevance;
  askedQuestionIds: string[];
  evidence: Evidence[];
  status: "not-started" | "in-progress" | "sufficient" | "skipped-low-relevance";
  currentLevelEstimate: Level | null;
  confidence: Confidence;
  evidenceStrength: EvidenceStrength;
  conclusionStatus: ConclusionStatus;
  selfReportedLevel?: Level;
  contradictionFlag: boolean;
  contradictionNote?: string;
  targetLevelCurrentRole?: Level;
  targetLevelFutureRole?: Level;
}

/** When a person intends to address a development gap; "later" means not planned for now. */
export type PlanTimeline = "short" | "medium" | "long" | "later";

export interface AssessmentSession {
  id: string;
  createdAt: string;
  updatedAt: string;
  step: number;
  lang: Lang;
  participantName?: string;
  mode: AssessmentMode;
  targetedCompetencyIds?: string[];
  roleAnswers?: UserRoleAnswers;
  documents: UploadedDocument[];
  competencyStates: Record<string, CompetencyAssessmentState>;
  /** The person's own choice of when to address each gap, keyed by competency id. */
  planTimeline?: Partial<Record<string, PlanTimeline>>;
  currentQuestionQueueHint?: string[];
  completed: boolean;
}

// ---------------- Gap analysis & report ----------------

export type Priority = "High" | "Medium" | "Low" | "N/A";

/** A free CARDEA Academy module that covers a competency (see shared/academyModules.json). */
export interface AcademyModuleRef {
  number: number;
  title: string;
  url: string;
}

export interface DevelopmentGap {
  competencyId: string;
  currentLevel: Level | null;
  targetLevel: Level;
  gapSize: number;
  priority: Priority;
  why: string;
  missingBehaviours: string[];
  developmentFocus: string[];
  suggestedEvidence: string[];
  /** Foundational-level CARDEA Academy modules; only set when the gap starts at or below Foundational. */
  academyModules: AcademyModuleRef[];
  /** The person's chosen timeline for this gap, if they have chosen one. */
  timeline?: PlanTimeline;
}

export interface CompetencyReportRow {
  competencyId: string;
  competencyName: string;
  domain: DomainId;
  relevanceCurrent: Relevance;
  relevanceTarget: Relevance;
  currentLevel: Level | null;
  targetLevelCurrentRole?: Level;
  targetLevelFutureRole?: Level;
  confidence: Confidence;
  evidenceStrength: EvidenceStrength;
  /** Display text for `confidence` and `evidenceStrength` in the report's language. */
  confidenceLabel: string;
  evidenceStrengthLabel: string;
  conclusionStatus: ConclusionStatus;
  contradictionFlag: boolean;
  demonstratedBehaviours: string[];
  notYetDemonstratedBehaviours: string[];
}

export interface DomainLevelSummary {
  level: Level | null;
  ratedCount: number;
  assessedCount: number;
}

export interface AssessmentReport {
  generatedAt: string;
  sessionId: string;
  participantName?: string;
  lang: Lang;
  mode: AssessmentMode;
  roleAnswers?: UserRoleAnswers;
  rows: CompetencyReportRow[];
  domainSummaries: Record<DomainId, { strengths: string[]; gaps: string[] }>;
  domainLevels: Record<DomainId, DomainLevelSummary>;
  topStrengths: string[];
  topDevelopmentPriorities: DevelopmentGap[];
  uncertaintyNotes: string[];
  executiveSummary: string;
}

// ---------------- Admin (multi-participant collection) ----------------

export interface AdminSessionSummary {
  id: string;
  participantName: string;
  jobTitle?: string;
  organisationType?: string;
  lang: Lang;
  mode: AssessmentMode;
  completed: boolean;
  step: number;
  createdAt: string;
  updatedAt: string;
  competencyCount: number;
  demonstratedCount: number;
  highPriorityGapCount: number;
}

export interface FeedbackEntry {
  createdAt: string;
  message: string;
  participantName?: string;
  page: string;
  lang: Lang;
}

// ---------------- Organisation-level training needs (admin) ----------------

/** CARDEA's urgency x importance matrix: urgent+important first, neither last. */
export type NeedQuadrant = "immediate" | "short-term" | "long-term" | "monitor";

export interface OrgTrainingNeed {
  competencyId: string;
  competencyName: string;
  domain: DomainId;
  /** Completed assessments in which this competency was assessed. */
  assessed: number;
  /** Of those, people whose evidence-based level is below their target. */
  withGap: number;
  /** People whose evidence did not allow a level to be set (not counted as a gap). */
  insufficientEvidence: number;
  highPriority: number;
  /** Mean number of levels below target among people with a gap. */
  averageGapSize: number;
  /** Mean relevance to the target role: 1 (Low) to 3 (High). */
  importance: number;
  /** Share (0-1) of those assessed who have a gap. */
  urgency: number;
  quadrant: NeedQuadrant;
  academyModules: AcademyModuleRef[];
}

export interface OrgTrainingNeeds {
  generatedAt: string;
  /** Completed assessments the figures are based on. */
  participantCount: number;
  /** Cut-offs used for the matrix, so the screen can state them. */
  thresholds: { importance: number; urgency: number };
  needs: OrgTrainingNeed[];
}
