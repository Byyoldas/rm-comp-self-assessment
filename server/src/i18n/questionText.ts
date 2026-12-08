// Wording of the one question asked per competency. The behaviours ticked under it come
// verbatim from the localized framework, so nothing here describes a level.
import type { Lang } from "../../../shared/types.js";

interface QuestionTextPack {
  prompt: (description: string) => string;
  guidance: string;
  why: (competencyName: string) => string;
}

export const QUESTION_TEXT: Record<Lang, QuestionTextPack> = {
  en: {
    prompt: (description) => `Describe one real situation from your own work related to: "${description}" What did you do, and what came of it?`,
    guidance: "One concrete situation, not your job description. Say what you did yourself, not what your team did.",
    why: (competencyName) => `Your example and the behaviours you tick under it together decide your level for ${competencyName}.`,
  },
  tr: {
    prompt: (description) => `Şu konuda kendi işinizden gerçek bir durum anlatın: "${description}" Siz ne yaptınız ve sonuç ne oldu?`,
    guidance: "İş tanımınızı değil, tek bir somut durumu anlatın. Ekibin değil, sizin ne yaptığınızı yazın.",
    why: (competencyName) => `${competencyName} için düzeyiniz, yazdığınız örnek ile altında işaretlediğiniz davranışlar birlikte değerlendirilerek belirlenir.`,
  },
};
