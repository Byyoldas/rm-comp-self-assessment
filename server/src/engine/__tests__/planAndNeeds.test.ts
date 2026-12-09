import { describe, it, expect } from "vitest";
import { buildReport, computeGap } from "../scoringEngine.js";
import { initCompetencyState } from "../adaptiveEngine.js";
import { buildOrgTrainingNeeds } from "../orgNeeds.js";
import type { AssessmentSession, CompetencyAssessmentState, Level, Relevance } from "../../../../shared/types.js";

function state(id: string, current: Level | null, target: Level, relevance: Relevance = "High"): CompetencyAssessmentState {
  return {
    ...initCompetencyState(id, relevance, relevance),
    currentLevelEstimate: current,
    conclusionStatus: current ? "demonstrated" : "insufficient-evidence",
    targetLevelCurrentRole: target,
  };
}

function session(id: string, states: CompetencyAssessmentState[], extra: Partial<AssessmentSession> = {}): AssessmentSession {
  return {
    id,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    step: 7,
    lang: "en",
    participantName: "Secret Name",
    mode: "full",
    documents: [],
    competencyStates: Object.fromEntries(states.map((s) => [s.competencyId, s])),
    completed: true,
    ...extra,
  };
}

describe("Academy modules on gaps", () => {
  it("suggests the matching module when the gap starts at Foundational", () => {
    const gap = computeGap(state("pre-award", "Foundational", "Intermediate"), "Intermediate");
    expect(gap!.academyModules.map((m) => m.number)).toEqual([1]);
  });

  it("suggests it when the level could not be established yet", () => {
    expect(computeGap(state("pre-award", null, "Intermediate"), "Intermediate")!.academyModules.length).toBe(1);
  });

  it("does not suggest foundational modules to someone already at Intermediate", () => {
    expect(computeGap(state("pre-award", "Intermediate", "Expert"), "Expert")!.academyModules).toEqual([]);
  });
});

describe("chosen timeline on gaps", () => {
  it("carries the person's own choice into the report", () => {
    const s = session("a", [state("pre-award", "Foundational", "Advanced"), state("post-award", "Foundational", "Advanced")], {
      planTimeline: { "pre-award": "short", "post-award": "later" },
    });
    const gaps = buildReport(s).topDevelopmentPriorities;
    expect(gaps.find((g) => g.competencyId === "pre-award")!.timeline).toBe("short");
    expect(gaps.find((g) => g.competencyId === "post-award")!.timeline).toBe("later");
  });

  it("leaves the timeline unset until the person chooses", () => {
    const gaps = buildReport(session("a", [state("pre-award", "Foundational", "Advanced")])).topDevelopmentPriorities;
    expect(gaps[0].timeline).toBeUndefined();
  });
});

describe("organisation training needs", () => {
  const sessions = [
    session("1", [state("pre-award", "Foundational", "Advanced"), state("research-finance", "Advanced", "Advanced", "Low")]),
    session("2", [state("pre-award", "Foundational", "Intermediate"), state("research-finance", "Foundational", "Advanced", "Low")]),
    session("3", [state("pre-award", "Advanced", "Advanced"), state("hr-research", null, "Intermediate", "High")]),
    // Not completed: must not count.
    session("4", [state("pre-award", "Foundational", "Expert")], { completed: false }),
  ];
  const result = buildOrgTrainingNeeds(sessions);
  const need = (id: string) => result.needs.find((n) => n.competencyId === id)!;

  it("counts only completed assessments", () => {
    expect(result.participantCount).toBe(3);
    expect(need("pre-award").assessed).toBe(3);
  });

  it("counts gaps, and measures urgency as the share of people with a gap", () => {
    expect(need("pre-award").withGap).toBe(2);
    expect(need("pre-award").urgency).toBeCloseTo(2 / 3);
    expect(need("pre-award").averageGapSize).toBeCloseTo(1.5); // (2 + 1) / 2
  });

  it("puts urgent and important needs first (immediate)", () => {
    expect(need("pre-award").quadrant).toBe("immediate");
  });

  it("classifies urgent but low-importance needs as short-term", () => {
    // research-finance: 1 of 2 with a gap = 50% urgency, relevance Low.
    expect(need("research-finance").quadrant).toBe("short-term");
  });

  it("counts Medium relevance as important, so widespread medium-relevance gaps are not all pushed to short-term", () => {
    const medium = [1, 2].map((i) => session(`m${i}`, [state("legal-skills", "Foundational", "Advanced", "Medium")]));
    expect(buildOrgTrainingNeeds(medium).needs[0].quadrant).toBe("immediate");
  });

  it("does not turn missing evidence into a gap, but reports it", () => {
    expect(need("hr-research").withGap).toBe(0);
    expect(need("hr-research").insufficientEvidence).toBe(1);
  });

  it("leaves out competencies where nobody has a gap or missing evidence", () => {
    const only = buildOrgTrainingNeeds([session("5", [state("pre-award", "Advanced", "Advanced")])]);
    expect(only.needs).toEqual([]);
  });

  it("carries no personal data", () => {
    const text = JSON.stringify(result);
    expect(text).not.toContain("Secret Name");
    expect(text).not.toContain('"1"');
  });

  it("orders the most urgent and important first", () => {
    expect(result.needs[0].competencyId).toBe("pre-award");
  });
});
