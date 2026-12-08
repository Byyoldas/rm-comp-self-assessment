import { describe, it, expect } from "vitest";
import { applyEvidence, behaviourChecklist, initCompetencyState, nextCompetency, recordAnswer } from "../adaptiveEngine.js";
import { questionFor } from "../questionBank.js";
import type { EvaluationResult } from "../evidenceEvaluator.js";
import type { Evidence } from "../../../../shared/types.js";

const COMPETENCY = "research-project-management";

const evaluation = (over: Partial<EvaluationResult>): EvaluationResult => ({
  levelSignal: {},
  specificityScore: 0.8,
  selfClaimLevel: null,
  sourceType: "scenario-performance",
  behaviours: [],
  ...over,
});

const document: Evidence = {
  id: "doc",
  competencyId: COMPETENCY,
  sourceType: "documentary",
  dimension: "Knowledge",
  rawResponse: "x",
  levelSignal: { Foundational: 0.3 },
  specificityScore: 0.3,
  createdAt: new Date().toISOString(),
};

describe("adaptiveEngine: one question per competency", () => {
  it("is finished with a competency after one answer", () => {
    const state = recordAnswer(initCompetencyState(COMPETENCY, "High", "High"), questionFor(COMPETENCY), evaluation({ levelSignal: { Foundational: 0.8 } }), "answer");
    expect(state.status).toBe("sufficient");
    expect(nextCompetency({ [COMPETENCY]: state })).toBeNull();
  });

  it("still asks the question when a document matched the competency", () => {
    const state = applyEvidence(initCompetencyState(COMPETENCY, "High", "High"), document);
    expect(nextCompetency({ [COMPETENCY]: state })).toBe(COMPETENCY);
  });

  it("asks about the most relevant competencies first", () => {
    const states = {
      "pre-award": initCompetencyState("pre-award", "Medium", "Medium"),
      "post-award": initCompetencyState("post-award", "High", "High"),
    };
    expect(nextCompetency(states)).toBe("post-award");
  });

  it("offers the behaviours of every level the framework describes", () => {
    expect(behaviourChecklist("pre-award").map((g) => g.level)).toEqual(["Foundational", "Intermediate", "Advanced", "Expert"]);
    expect(behaviourChecklist("managing-grant-office").map((g) => g.level)).toEqual(["Intermediate", "Advanced", "Expert"]);
  });
});

describe("adaptiveEngine: conservative award rule", () => {
  it("does not award Expert from vague, unspecific self-assessment language alone", () => {
    const vague = evaluation({ levelSignal: { Expert: 0.9 }, specificityScore: 0.05, selfClaimLevel: "Expert" });
    const state = recordAnswer(initCompetencyState(COMPETENCY, "High", "High"), questionFor(COMPETENCY), vague, "I am an expert at this.");
    expect(state.currentLevelEstimate).not.toBe("Expert");
    expect(state.contradictionFlag).toBe(true);
  });

  it("never assigns a level with zero evidence", () => {
    const state = initCompetencyState(COMPETENCY, "High", "High");
    expect(state.currentLevelEstimate).toBeNull();
    expect(state.conclusionStatus).toBe("insufficient-evidence");
  });
});
