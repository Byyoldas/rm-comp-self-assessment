// Localized phrase templates for gap analysis and final-report copy.
import type { Confidence, ConclusionStatus, DomainId, EvidenceStrength, Lang, Level, Relevance } from "../../../shared/types.js";

const LEVEL_LABEL_TR: Record<Level, string> = { Foundational: "Temel", Intermediate: "Orta", Advanced: "İleri", Expert: "Uzman" };
export function levelLabel(level: Level, lang: Lang): string {
  return lang === "tr" ? LEVEL_LABEL_TR[level] : level;
}

const EVIDENCE_SUGGESTIONS_BY_DOMAIN_EN: Partial<Record<DomainId, string[]>> = {
  COG: ["A brief written reflection on a challenging decision you made and why", "Feedback from a peer or manager on a specific situation"],
  TECH: ["A work sample (redacted if needed) showing the technique applied", "A record of a tool, script, or analysis you produced"],
  RPO: ["A project plan, risk log, or status report you authored", "A retrospective or lessons-learned note from a completed project"],
  STK: ["An email thread or meeting note showing how you managed a stakeholder relationship", "A partnership agreement or MoU you helped negotiate"],
  LMT: ["360-degree or team feedback", "A development plan you created for a team member"],
  COM: ["A published report, communication plan, or media piece you produced", "Analytics or reach data from a communication activity"],
  SME: ["A funding proposal, contract, or compliance document you led", "A policy or process document you authored or revised"],
};

const EVIDENCE_SUGGESTIONS_BY_DOMAIN_TR: Partial<Record<DomainId, string[]>> = {
  COG: ["Aldığınız zor bir kararı ve gerekçesini anlatan kısa bir değerlendirme notu", "Belirli bir durumla ilgili bir meslektaşınızdan ya da yöneticinizden geri bildirim"],
  TECH: ["Tekniği uyguladığınızı gösteren bir iş örneği (gerekirse anonimleştirilmiş)", "Hazırladığınız bir araç, betik ya da analizin kaydı"],
  RPO: ["Hazırladığınız bir proje planı, risk kaydı ya da durum raporu", "Tamamlanan bir projeden proje sonu değerlendirmesi ya da çıkarılan dersler notu"],
  STK: ["Bir paydaş ilişkisini nasıl yönettiğinizi gösteren bir e-posta yazışması ya da toplantı notu", "Müzakeresinde yer aldığınız bir ortaklık anlaşması ya da mutabakat zaptı"],
  LMT: ["360 derece ya da ekip geri bildirimi", "Bir ekip üyesi için hazırladığınız gelişim planı"],
  COM: ["Hazırlayıp yayımladığınız bir rapor, iletişim planı ya da medya içeriği", "Bir iletişim faaliyetinin erişim ve etkileşim verileri"],
  SME: ["Yürütücülüğünü yaptığınız bir proje başvurusu, sözleşme ya da uyum belgesi", "Hazırladığınız ya da güncellediğiniz bir politika veya süreç belgesi"],
};

const DEVELOPMENT_ACTIVITIES_EN = [
  "a stretch assignment that puts you in direct contact with this behaviour",
  "shadowing or mentoring from someone operating at the target level",
  "a structured reflective-practice log kept over your next few relevant situations",
  "targeted formal training aligned to the specific gap identified",
  "peer learning or a community of practice focused on this competency",
];

const DEVELOPMENT_ACTIVITIES_TR = [
  "bu davranışı doğrudan uygulayacağınız, sizi zorlayacak bir görev üstlenmek",
  "hedef düzeyde çalışan birinin yanında işbaşında gözlem yapmak ya da mentorluk almak",
  "benzer durumlarda ne yaptığınızı ve ne öğrendiğinizi not ettiğiniz bir günlük tutmak",
  "bu açığa yönelik bir eğitime katılmak",
  "bu yetkinlik üzerine akranlarınızla öğrenme ya da bir uygulama topluluğuna katılmak",
];

export interface ReportTextPack {
  confidenceLabels: Record<Confidence, string>;
  evidenceStrengthLabels: Record<EvidenceStrength, string>;
  relevanceLabels: Record<Relevance, string>;
  statusLabels: Record<ConclusionStatus, string>;
  evidenceSuggestionsByDomain: Partial<Record<DomainId, string[]>>;
  developmentActivities: string[];
  specificExampleSuggestion: (competencyName: string) => string;
  buildEvidenceOf: (behaviour: string, activity: string) => string;
  insufficientEvidenceWhy: string;
  insufficientEvidenceDevelopmentFocus: string;
  behaviourNotYetDemonstrated: (level: string) => string;
  gapWhyHighPriority: (currentLevel: string, targetLevel: string) => string;
  gapWhyDefault: (currentLevel: string, targetLevel: string) => string;
  insufficientEvidenceLabel: string;
  strengthWithLevel: (name: string, level: string) => string;
  gapEntry: (name: string, current: string, target: string) => string;
  topStrengthEntry: (name: string, level: string, confidence: string, evidence: string) => string;
  uncertaintyInsufficient: (name: string) => string;
  uncertaintyLowConfidence: (name: string, level: string) => string;
  defaultContradictionNote: (selfClaim: string, evidence: string) => string;
  executiveSummary: (p: { count: number; demonstratedCount: number; topStrengthNames: string[]; highPriorityCount: number }) => string;
}

export const REPORT_TEXT: Record<Lang, ReportTextPack> = {
  en: {
    confidenceLabels: { Low: "Low", Moderate: "Moderate", High: "High" },
    evidenceStrengthLabels: { "Very Low": "Very Low", Low: "Low", Moderate: "Moderate", Strong: "Strong", "Very Strong": "Very Strong" },
    relevanceLabels: { High: "High", Medium: "Medium", Low: "Low" },
    statusLabels: {
      demonstrated: "demonstrated",
      "insufficient-evidence": "insufficient-evidence",
      "not-demonstrated": "not-demonstrated",
      "not-relevant": "not-relevant",
    },
    evidenceSuggestionsByDomain: EVIDENCE_SUGGESTIONS_BY_DOMAIN_EN,
    developmentActivities: DEVELOPMENT_ACTIVITIES_EN,
    specificExampleSuggestion: (name) => `A specific, recent example of “${name}” in practice, including your personal role and the outcome`,
    buildEvidenceOf: (behaviour, activity) => `Build evidence of: "${behaviour}" — consider ${activity}.`,
    insufficientEvidenceWhy: "Not enough evidence has been gathered yet to determine the current level for this competency, so the gap cannot be confidently sized.",
    insufficientEvidenceDevelopmentFocus: "Provide one or two concrete, specific examples of recent work in this area to establish a baseline.",
    behaviourNotYetDemonstrated: (level) => `Evidence of ${level}-level behaviour has not yet been demonstrated.`,
    gapWhyHighPriority: (current, target) => `This competency is highly relevant to the target role, and current evidence supports ${current} against a target of ${target}.`,
    gapWhyDefault: (current, target) => `Current evidence supports ${current} against a target of ${target} for this competency.`,
    insufficientEvidenceLabel: "insufficient evidence",
    strengthWithLevel: (name, level) => `${name} (${level})`,
    gapEntry: (name, current, target) => `${name}: ${current} → ${target}`,
    topStrengthEntry: (name, level, confidence, evidence) => `${name} — ${level} (confidence: ${confidence}, evidence: ${evidence})`,
    uncertaintyInsufficient: (name) => `${name}: insufficient evidence was gathered to confidently determine a level. Additional concrete examples would help.`,
    uncertaintyLowConfidence: (name, level) => `${name}: a level of ${level} is indicated, but confidence is low — more evidence would strengthen this conclusion.`,
    defaultContradictionNote: (selfClaim, evidence) =>
      `Self-described level (${selfClaim}) is notably higher than the level supported by concrete evidence so far (${evidence}). More specific, concrete examples would help confirm the higher level.`,
    executiveSummary: ({ count, demonstratedCount, topStrengthNames, highPriorityCount }) =>
      `This assessment considered ${count} competenc${count === 1 ? "y" : "ies"} from the RM Comp framework, based on the responses and evidence provided. ` +
      `A defensible current level was established for ${demonstratedCount} of these. ` +
      (topStrengthNames.length > 0 ? `The strongest evidenced areas include ${topStrengthNames.slice(0, 3).join(", ")}. ` : "") +
      (highPriorityCount > 0
        ? `${highPriorityCount} competenc${highPriorityCount === 1 ? "y is" : "ies are"} flagged as a high development priority relative to the stated target role. `
        : "No high-priority gaps were identified relative to the stated target role. ") +
      `Levels are reported as evidence-supported categories (Foundational/Intermediate/Advanced/Expert) with an accompanying confidence and evidence-strength rating, not as a numeric score.`,
  },
  tr: {
    confidenceLabels: { Low: "Düşük", Moderate: "Orta", High: "Yüksek" },
    evidenceStrengthLabels: { "Very Low": "Çok düşük", Low: "Düşük", Moderate: "Orta", Strong: "Güçlü", "Very Strong": "Çok güçlü" },
    relevanceLabels: { High: "Yüksek", Medium: "Orta", Low: "Düşük" },
    statusLabels: {
      demonstrated: "düzey belirlendi",
      "insufficient-evidence": "yetersiz kanıt",
      "not-demonstrated": "gösterilmedi",
      "not-relevant": "ilgili değil",
    },
    evidenceSuggestionsByDomain: EVIDENCE_SUGGESTIONS_BY_DOMAIN_TR,
    developmentActivities: DEVELOPMENT_ACTIVITIES_TR,
    specificExampleSuggestion: (name) => `“${name}” alanından yakın zamanlı, somut bir örnek: sizin rolünüz neydi, sonuç ne oldu?`,
    buildEvidenceOf: (behaviour, activity) => `Kanıt oluşturmak istediğiniz davranış: “${behaviour}” Öneri: ${activity}.`,
    insufficientEvidenceWhy: "Bu yetkinlikte mevcut düzeyinizi belirleyecek kadar kanıt henüz yok; bu yüzden açığın büyüklüğü söylenemiyor.",
    insufficientEvidenceDevelopmentFocus: "Başlangıç noktasını görebilmek için bu alandaki yakın zamanlı çalışmalarınızdan bir iki somut örnek paylaşın.",
    behaviourNotYetDemonstrated: (level) => `${level} düzeyindeki davranışlar için henüz kanıt yok.`,
    gapWhyHighPriority: (current, target) => `Bu yetkinlik hedef rolünüz için çok önemli. Mevcut kanıt ${current} düzeyini destekliyor; hedef ${target}.`,
    gapWhyDefault: (current, target) => `Bu yetkinlikte mevcut kanıt ${current} düzeyini destekliyor; hedef ${target}.`,
    insufficientEvidenceLabel: "yetersiz kanıt",
    strengthWithLevel: (name, level) => `${name} (${level})`,
    gapEntry: (name, current, target) => `${name}: ${current} → ${target}`,
    topStrengthEntry: (name, level, confidence, evidence) => `${name} — ${level} (güven: ${confidence}, kanıt gücü: ${evidence})`,
    uncertaintyInsufficient: (name) => `${name}: düzeyi güvenle belirleyecek kadar kanıt yok. Başka somut örnekler eklemek işe yarar.`,
    uncertaintyLowConfidence: (name, level) => `${name}: ${level} düzeyine işaret ediliyor, ancak güven düşük. Ek kanıt bu sonucu güçlendirir.`,
    defaultContradictionNote: (selfClaim, evidence) =>
      `Cevabınızda belirttiğiniz düzey (${selfClaim}), somut kanıtların şimdilik desteklediği düzeyden (${evidence}) belirgin biçimde yüksek. Daha ayrıntılı, somut örnekler yüksek düzeyi doğrulamaya yardımcı olur.`,
    executiveSummary: ({ count, demonstratedCount, topStrengthNames, highPriorityCount }) =>
      `Bu değerlendirmede, verdiğiniz yanıtlar ve kanıtlar temel alınarak RM Comp çerçevesinden ${count} yetkinlik incelendi. ` +
      `Bunlardan ${demonstratedCount} tanesinde mevcut düzeyiniz belirlenebildi. ` +
      (topStrengthNames.length > 0 ? `En güçlü yönleriniz arasında şunlar öne çıkıyor: ${topStrengthNames.slice(0, 3).join(", ")}. ` : "") +
      (highPriorityCount > 0
        ? `Belirtilen hedef role göre ${highPriorityCount} yetkinlik yüksek öncelikli gelişim alanı olarak işaretlendi. `
        : "Belirtilen hedef role göre yüksek öncelikli bir açık belirlenmedi. ") +
      `Sonuçlar sayısal bir puan olarak değil, kanıta dayalı düzeyler (Temel/Orta/İleri/Uzman) olarak, güven ve kanıt gücü bilgisiyle birlikte verilir.`,
  },
};
