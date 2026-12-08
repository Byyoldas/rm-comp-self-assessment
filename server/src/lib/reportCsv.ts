// CSV export of one participant's report, with headers and values in the report's language.
import type { AssessmentReport, Lang, Level } from "../../../shared/types.js";
import { domainName } from "../engine/scoringEngine.js";
import { REPORT_TEXT, levelLabel } from "../i18n/reportText.js";

const CSV_HEADERS: Record<Lang, string[]> = {
  en: [
    "Domain",
    "Competency",
    "Relevance (current role)",
    "Relevance (target role)",
    "Current Level",
    "Target Level (current role)",
    "Target Level (future role)",
    "Confidence",
    "Evidence Strength",
    "Conclusion Status",
    "Contradiction Flagged",
  ],
  tr: [
    "Alan",
    "Yetkinlik",
    "İlgililik (mevcut rol)",
    "İlgililik (hedef rol)",
    "Mevcut Düzey",
    "Hedef Düzey (mevcut rol)",
    "Hedef Düzey (gelecek rol)",
    "Güven",
    "Kanıt Gücü",
    "Sonuç Durumu",
    "Çelişki İşaretlendi mi",
  ],
};

export function reportCsv(report: AssessmentReport): string {
  const { lang } = report;
  const text = REPORT_TEXT[lang];
  const level = (l: Level | null | undefined) => (l ? levelLabel(l, lang) : "");
  const [yes, no] = lang === "tr" ? ["Evet", "Hayır"] : ["Yes", "No"];
  const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = report.rows.map((r) =>
    [
      // The English export has always carried the domain id; Turkish readers get the name.
      lang === "tr" ? domainName(r.domain, lang) : r.domain,
      r.competencyName,
      text.relevanceLabels[r.relevanceCurrent],
      text.relevanceLabels[r.relevanceTarget],
      level(r.currentLevel),
      level(r.targetLevelCurrentRole),
      level(r.targetLevelFutureRole),
      r.confidenceLabel,
      r.evidenceStrengthLabel,
      text.statusLabels[r.conclusionStatus],
      r.contradictionFlag ? yes : no,
    ]
      .map(escape)
      .join(",")
  );
  return [CSV_HEADERS[lang].map(escape).join(","), ...rows].join("\n");
}
