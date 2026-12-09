// Wording of the downloadable development plan (Word), in both languages.
import type { Lang, PlanTimeline, Priority } from "../../../shared/types.js";

export interface PlanTextPack {
  title: string;
  name: string;
  role: string;
  organisation: string;
  date: string;
  intro: string;
  overview: string;
  tableHeaders: { competency: string; levels: string; priority: string; timeline: string };
  timelineLabels: Record<PlanTimeline | "unset", string>;
  priorityLabels: Record<"High" | "Medium" | "Low", string>;
  levelsLine: (current: string, target: string) => string;
  justification: string;
  learningObjectives: string;
  plannedActivities: string;
  activityHeaders: { activity: string; provider: string };
  academyActivity: (n: number, title: string) => string;
  academyProvider: string;
  application: string;
  project: (n: number) => string;
  evaluation: string;
  evaluationMethod: string;
  evaluationTimeline: string;
  criteriaForSuccess: string;
  deferred: string;
  noGaps: string;
  signOff: string;
  managerName: string;
  signature: string;
  signDate: string;
  footnote: string;
}

export const PLAN_TEXT: Record<Lang, PlanTextPack> = {
  en: {
    title: "Professional Development Plan",
    name: "Name",
    role: "Role",
    organisation: "Organisation",
    date: "Date",
    intro:
      "This plan turns the development gaps found in your RM Comp self-assessment into actions. Timelines are the ones you chose. Complete the blank fields and agree the plan with your manager or mentor.",
    overview: "Overview",
    tableHeaders: { competency: "Competency", levels: "Current → target", priority: "Priority", timeline: "Timeline" },
    timelineLabels: {
      short: "Short-term (within 6 months)",
      medium: "Medium-term (within 1 year)",
      long: "Long-term (over 1 year)",
      later: "Not planned for now",
      unset: "Timeline not chosen yet",
    },
    priorityLabels: { High: "High", Medium: "Medium", Low: "Low" },
    levelsLine: (c, t) => `Current level: ${c}. Target level: ${t}.`,
    justification: "Why this matters",
    learningObjectives: "Learning objectives",
    plannedActivities: "Planned activities",
    activityHeaders: { activity: "Activity", provider: "Provider" },
    academyActivity: (n, title) => `Free online training: Module ${n}, ${title}`,
    academyProvider: "CARDEA Academy (free, online, in English)",
    application: "Application for learning",
    project: (n) => `Project ${n}:`,
    evaluation: "Evaluation and follow-up",
    evaluationMethod: "Evaluation method (e.g. performance review, feedback from colleagues, self-assessment):",
    evaluationTimeline: "When will you evaluate (e.g. 3 months after the training)?",
    criteriaForSuccess: "Criteria for success. You could build evidence such as:",
    deferred: "Gaps you chose not to address for now",
    noGaps: "No development gaps were identified relative to your stated target role, so there is nothing to plan at this time.",
    signOff: "Approval and sign-off",
    managerName: "Manager / mentor name:",
    signature: "Signature:",
    signDate: "Date:",
    footnote:
      "CARDEA Academy modules cover foundational research management skills and are in English. The structure of this plan follows the Training Plan and Implementation Template in the CARDEA toolkit. CARDEA Academy:",
  },
  tr: {
    title: "Mesleki Gelişim Planı",
    name: "Ad Soyad",
    role: "Görev",
    organisation: "Kurum",
    date: "Tarih",
    intro:
      "Bu plan, RM Comp öz-değerlendirmenizde görülen gelişim alanlarını eyleme dönüştürür. Zaman çizelgeleri sizin seçtiğiniz vadelerdir. Boş alanları doldurun ve planı yöneticiniz ya da mentorunuzla birlikte netleştirin.",
    overview: "Genel görünüm",
    tableHeaders: { competency: "Yetkinlik", levels: "Mevcut → hedef", priority: "Öncelik", timeline: "Vade" },
    timelineLabels: {
      short: "Kısa vade (6 ay içinde)",
      medium: "Orta vade (1 yıl içinde)",
      long: "Uzun vade (1 yıldan uzun)",
      later: "Şimdilik planlanmadı",
      unset: "Vade henüz seçilmedi",
    },
    priorityLabels: { High: "Yüksek", Medium: "Orta", Low: "Düşük" },
    levelsLine: (c, t) => `Mevcut düzey: ${c}. Hedef düzey: ${t}.`,
    justification: "Neden önemli",
    learningObjectives: "Öğrenme hedefleri",
    plannedActivities: "Planlanan etkinlikler",
    activityHeaders: { activity: "Etkinlik", provider: "Sağlayıcı" },
    academyActivity: (n, title) => `Ücretsiz çevrimiçi eğitim: Modül ${n}, ${title}`,
    academyProvider: "CARDEA Academy (ücretsiz, çevrimiçi, İngilizce)",
    application: "Öğrendiklerini uygulama",
    project: (n) => `Proje ${n}:`,
    evaluation: "Değerlendirme ve takip",
    evaluationMethod: "Değerlendirme yöntemi (örn. performans görüşmesi, çalışma arkadaşlarından geri bildirim, öz-değerlendirme):",
    evaluationTimeline: "Ne zaman değerlendireceksiniz (örn. eğitimden 3 ay sonra)?",
    criteriaForSuccess: "Başarı ölçütleri. Şu tür kanıtlar oluşturabilirsiniz:",
    deferred: "Şimdilik ele almamayı seçtiğiniz alanlar",
    noGaps: "Belirttiğiniz hedef role göre bir gelişim alanı saptanmadı; bu nedenle şu an planlanacak bir şey yok.",
    signOff: "Onay ve imza",
    managerName: "Yönetici / mentor adı:",
    signature: "İmza:",
    signDate: "Tarih:",
    footnote:
      "CARDEA Academy modülleri temel düzeydeki araştırma yönetimi becerilerini kapsar ve İngilizcedir. Bu planın yapısı, CARDEA araç setindeki Eğitim Planı ve Uygulama Şablonu'nu izler. CARDEA Academy:",
  },
};

export function priorityKey(p: Priority): "High" | "Medium" | "Low" {
  return p === "N/A" ? "Low" : p;
}
