import { describe, it, expect } from "vitest";
import { buildReport, computeGap, summarizeDomainLevel } from "../scoringEngine.js";
import { initCompetencyState, recordAnswer } from "../adaptiveEngine.js";
import { questionFor } from "../questionBank.js";
import type { AssessmentSession, Lang, Level } from "../../../../shared/types.js";

const COMPETENCY = "pre-award";

describe("scoringEngine: gap analysis", () => {
  it("returns null (no gap) when current level already meets or exceeds target", () => {
    let state = initCompetencyState(COMPETENCY, "High", "High");
    state = recordAnswer(
      state,
      questionFor(COMPETENCY),
      { levelSignal: { Foundational: 0.9, Intermediate: 0.5 }, specificityScore: 0.8, selfClaimLevel: null, sourceType: "scenario-performance", behaviours: [] },
      "detailed concrete answer"
    );
    const gap = computeGap(state, "Foundational");
    expect(gap).toBeNull();
  });

  it("flags insufficient evidence distinctly from a real gap", () => {
    const state = initCompetencyState(COMPETENCY, "High", "High");
    const gap = computeGap(state, "Advanced");
    expect(gap).not.toBeNull();
    expect(gap!.currentLevel).toBeNull();
    expect(gap!.why.toLowerCase()).toContain("not enough evidence");
  });

  it("quotes real descriptor text (not invented content) in missingBehaviours", () => {
    let state = initCompetencyState(COMPETENCY, "High", "High");
    state = recordAnswer(
      state,
      questionFor(COMPETENCY),
      { levelSignal: { Foundational: 0.9 }, specificityScore: 0.8, selfClaimLevel: null, sourceType: "scenario-performance", behaviours: [] },
      "concrete example"
    );
    const gap = computeGap(state, "Intermediate");
    expect(gap).not.toBeNull();
    expect(gap!.missingBehaviours.length).toBeGreaterThan(0);
  });
});

describe("scoringEngine: domain summary level", () => {
  it("takes the median of the rated competencies and ignores unrated ones", () => {
    expect(summarizeDomainLevel(["Expert", null, "Foundational", "Advanced"])).toEqual({ level: "Advanced", ratedCount: 3, assessedCount: 4 });
  });

  it("takes the lower of the two middle levels, so it never rounds up", () => {
    expect(summarizeDomainLevel(["Foundational", "Expert"]).level).toBe("Foundational");
  });

  it("gives no level when nothing in the domain could be rated", () => {
    expect(summarizeDomainLevel([null, null])).toEqual({ level: null, ratedCount: 0, assessedCount: 2 });
  });
});

function sessionWith(levels: Record<string, Level>, lang: Lang = "en"): AssessmentSession {
  const competencyStates = Object.fromEntries(
    Object.entries(levels).map(([id, level]) => [
      id,
      {
        ...initCompetencyState(id, "High", "High"),
        status: "sufficient" as const,
        currentLevelEstimate: level,
        confidence: "Moderate" as const,
        evidenceStrength: "Low" as const,
        conclusionStatus: "demonstrated" as const,
      },
    ])
  );
  return { id: "s1", lang, mode: "quick", competencyStates } as unknown as AssessmentSession;
}

describe("scoringEngine: top strengths", () => {
  it("lists only Advanced and Expert results, highest first", () => {
    const report = buildReport(
      sessionWith({ creativity: "Foundational", "critical-thinking": "Intermediate", "problem-solving": "Advanced", "pre-award": "Expert" })
    );
    expect(report.topStrengths.map((s) => s.split(" — ")[0])).toEqual(["Pre-Award", "Problem Solving"]);
  });

  it("stays empty when nothing reached Advanced", () => {
    const report = buildReport(sessionWith({ creativity: "Intermediate" }));
    expect(report.topStrengths).toEqual([]);
  });
});

describe("scoringEngine: Turkish report values", () => {
  it("localizes confidence and evidence strength", () => {
    const report = buildReport(sessionWith({ "pre-award": "Expert" }, "tr"));
    expect(report.rows[0].confidenceLabel).toBe("Orta");
    expect(report.rows[0].evidenceStrengthLabel).toBe("Düşük");
    expect(report.topStrengths[0]).toContain("Uzman (güven: Orta, kanıt gücü: Düşük)");
  });

  it("quotes the competency name unchanged, so Turkish capitals survive", () => {
    const state = initCompetencyState("people-management", "High", "High");
    const gap = computeGap(state, "Advanced", "tr");
    expect(gap!.suggestedEvidence.join(" ")).toContain("“İnsan Yönetimi ve Ekip Performansı Yönetimi”");
  });
});
