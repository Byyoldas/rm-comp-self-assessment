import { describe, it, expect } from "vitest";
import mammoth from "mammoth";
import { buildPlanModel, buildPlanDocx } from "../planDocx.js";
import { buildReport } from "../../engine/scoringEngine.js";
import { initCompetencyState } from "../../engine/adaptiveEngine.js";
import type { AssessmentSession, CompetencyAssessmentState, Lang, Level, PlanTimeline } from "../../../../shared/types.js";

function state(id: string, current: Level | null, target: Level): CompetencyAssessmentState {
  return { ...initCompetencyState(id, "High", "High"), currentLevelEstimate: current, conclusionStatus: current ? "demonstrated" : "insufficient-evidence", targetLevelCurrentRole: target };
}

function session(lang: Lang, timelines: Record<string, PlanTimeline>): AssessmentSession {
  const states = [state("pre-award", "Foundational", "Advanced"), state("post-award", "Foundational", "Intermediate"), state("research-finance", "Foundational", "Intermediate"), state("hr-research", "Foundational", "Intermediate")];
  return {
    id: "s1",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    step: 7,
    lang,
    participantName: "Ayşe Demir",
    mode: "full",
    roleAnswers: { jobTitle: "Grants Officer", organisationType: "University" } as AssessmentSession["roleAnswers"],
    documents: [],
    competencyStates: Object.fromEntries(states.map((s) => [s.competencyId, s])),
    planTimeline: timelines,
    completed: true,
  };
}

describe("development plan model", () => {
  const report = buildReport(session("en", { "pre-award": "long", "post-award": "short", "research-finance": "later" }));
  const model = buildPlanModel(report);

  it("orders by the chosen timeline: short, medium, long, then not yet chosen", () => {
    expect(model.items.map((i) => i.gap.competencyId)).toEqual(["post-award", "pre-award", "hr-research"]);
  });

  it("keeps gaps the person put off out of the plan and lists them apart", () => {
    expect(model.items.some((i) => i.gap.competencyId === "research-finance")).toBe(false);
    expect(model.deferred.map((g) => g.competencyId)).toEqual(["research-finance"]);
  });
});

async function textOf(lang: Lang, timelines: Record<string, PlanTimeline>) {
  const buf = await buildPlanDocx(buildReport(session(lang, timelines)));
  return { buf, text: (await mammoth.extractRawText({ buffer: buf })).value };
}

describe("development plan Word file", () => {
  it("is a real .docx with the person, role and plan content (English)", async () => {
    const { buf, text } = await textOf("en", { "pre-award": "short" });
    expect(buf.subarray(0, 2).toString()).toBe("PK");
    expect(text).toContain("Professional Development Plan");
    expect(text).toContain("Ayşe Demir");
    expect(text).toContain("Grants Officer");
    expect(text).toContain("Pre-Award");
    expect(text).toContain("Short-term");
    expect(text).toContain("CARDEA Academy");
    expect(text).toContain("Module 1");
  });

  it("lists the free Academy training before the self-directed activities", async () => {
    const { text } = await textOf("en", { "pre-award": "short" });
    expect(text.indexOf("Free online training")).toBeGreaterThan(-1);
    expect(text.indexOf("Free online training")).toBeLessThan(text.indexOf("Build evidence of"));
  });

  it("is written in Turkish for a Turkish assessment", async () => {
    const { text } = await textOf("tr", { "pre-award": "short" });
    expect(text).toContain("Mesleki Gelişim Planı");
    expect(text).toContain("Kısa vade");
    expect(text).not.toContain("Professional Development Plan");
  });

  it("says plainly when there is nothing to plan", async () => {
    const empty: AssessmentSession = { ...session("en", {}), competencyStates: { "pre-award": state("pre-award", "Advanced", "Advanced") } };
    const text = (await mammoth.extractRawText({ buffer: await buildPlanDocx(buildReport(empty)) })).value;
    expect(text).toContain("No development gaps");
  });
});
