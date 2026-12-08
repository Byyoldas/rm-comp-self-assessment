import { describe, it, expect } from "vitest";
import { buildReport } from "../../engine/scoringEngine.js";
import { initCompetencyState } from "../../engine/adaptiveEngine.js";
import { reportCsv } from "../reportCsv.js";
import type { AssessmentSession, Lang } from "../../../../shared/types.js";

function csvLine(lang: Lang): string {
  const state = {
    ...initCompetencyState("pre-award", "High", "Medium"),
    status: "sufficient" as const,
    currentLevelEstimate: "Advanced" as const,
    targetLevelCurrentRole: "Expert" as const,
    confidence: "Moderate" as const,
    evidenceStrength: "Very Low" as const,
    conclusionStatus: "demonstrated" as const,
  };
  const session = { id: "s1", lang, mode: "quick", competencyStates: { "pre-award": state } } as unknown as AssessmentSession;
  return reportCsv(buildReport(session)).split("\n")[1];
}

describe("per-session CSV export", () => {
  it("keeps the English export as it was", () => {
    expect(csvLine("en")).toBe('"SME","Pre-Award","High","Medium","Advanced","Expert","","Moderate","Very Low","demonstrated","No"');
  });

  it("writes Turkish values in the Turkish export", () => {
    expect(csvLine("tr")).toBe(
      '"Konu Uzmanlığı / Uzmanlaşmış Bilgi","Hibe Öncesi (Pre-Award)","Yüksek","Orta","İleri","Uzman","","Orta","Çok düşük","düzey belirlendi","Hayır"'
    );
  });
});
