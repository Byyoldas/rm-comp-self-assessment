// One question per competency, built from the framework's own competency description.
import type { Lang, Question } from "../../../shared/types.js";
import { getLocalizedCompetency } from "../lib/framework.js";
import { QUESTION_TEXT } from "../i18n/questionText.js";

export function questionFor(competencyId: string, lang: Lang = "en"): Question {
  const c = getLocalizedCompetency(competencyId, lang);
  const text = QUESTION_TEXT[lang];
  return {
    id: `${c.id}__example`,
    competencyId: c.id,
    dimension: "Application",
    prompt: text.prompt(c.description),
    guidance: text.guidance,
    why: text.why(c.name),
  };
}
