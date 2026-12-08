import { useEffect, useState } from "react";
import type { AssessmentSession, BehaviourGroup, BehaviourTicks, Framework, Lang, Level, Question } from "../../../shared/types";
import { api } from "../api";
import { STRINGS } from "../i18n/strings";
import { levelLabel } from "../lib/levelColors";

interface Loaded {
  competencyId: string;
  competencyName: string;
  domain: string;
  question: Question;
  checklist: BehaviourGroup[];
}

export default function Questioning({ lang, session, framework, onDone }: { lang: Lang; session: AssessmentSession; framework: Framework; onDone: () => void }) {
  const s = STRINGS[lang].questioning;
  const [current, setCurrent] = useState<Loaded | null>(null);
  const [progress, setProgress] = useState({ total: 0, answered: 0 });
  const [textResponse, setTextResponse] = useState("");
  const [ticked, setTicked] = useState<BehaviourTicks>({});
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const domainName = (id: string) => framework.meta.domains.find((d) => d.id === id)?.name ?? id;

  const loadNext = async () => {
    setLoading(true);
    setTextResponse("");
    setTicked({});
    try {
      const res = await api.nextQuestion(session.id);
      setProgress(res.progress);
      if (res.done || !res.question || !res.competencyId) {
        onDone();
        return;
      }
      setCurrent({ competencyId: res.competencyId, competencyName: res.competencyName!, domain: res.domain!, question: res.question, checklist: res.checklist ?? [] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load the next question");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (level: Level, i: number) =>
    setTicked((t) => {
      const at = t[level] ?? [];
      return { ...t, [level]: at.includes(i) ? at.filter((x) => x !== i) : [...at, i] };
    });

  const submit = async () => {
    if (!current || textResponse.trim().length === 0) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await api.answer(session.id, current.competencyId, textResponse, ticked);
      setProgress(res.progress);
      if (res.done) {
        onDone();
        return;
      }
      await loadNext();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to submit your answer");
    } finally {
      setSubmitting(false);
    }
  };

  const percent = progress.total > 0 ? Math.round((progress.answered / progress.total) * 100) : 0;

  if (loading && !current) {
    return <div className="text-center py-20 text-slate-400">{s.loadingNext}</div>;
  }

  if (!current) return null;
  const q = current.question;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span>{s.coveredLabel(progress.answered, progress.total)}</span>
          <span>{percent}%</span>
        </div>
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-brand-500 transition-all" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div className="card p-6">
        <div className="flex items-center gap-2 mb-3">
          <span className="pill bg-slate-100 text-slate-600">{domainName(current.domain)}</span>
          <span className="pill bg-brand-50 text-brand-700">{current.competencyName}</span>
        </div>

        <p className="text-lg text-slate-900 font-medium leading-snug mb-2">{q.prompt}</p>
        <p className="text-sm text-slate-500 mb-4">{q.guidance}</p>

        <details className="mb-4 text-xs text-slate-400">
          <summary className="cursor-pointer hover:text-slate-600">{s.whyLabel}</summary>
          <p className="mt-1">{q.why}</p>
        </details>

        <textarea
          key={q.id}
          className="input min-h-[140px]"
          value={textResponse}
          onChange={(e) => setTextResponse(e.target.value)}
          placeholder={s.placeholder}
          autoFocus
        />

        <div className="mt-5">
          <h2 className="text-sm font-medium text-slate-700 mb-1">{s.checklistLegend}</h2>
          <p className="text-xs text-slate-500 mb-3">{s.checklistHint}</p>
          {current.checklist.map((group) => (
            <fieldset key={group.level} className="mb-3">
              <legend className="text-xs font-semibold uppercase text-slate-400 mb-1">{levelLabel(group.level, lang)}</legend>
              {group.items.map((item, i) => (
                <label key={item} className="flex gap-2 items-start text-sm text-slate-600 py-1 cursor-pointer">
                  <input type="checkbox" className="mt-1" checked={ticked[group.level]?.includes(i) ?? false} onChange={() => toggle(group.level, i)} />
                  <span>{item}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </div>

        {error && <p className="text-sm text-red-600 mt-2">{error}</p>}

        <div className="flex justify-end mt-5">
          <button className="btn-primary px-6" disabled={submitting} onClick={submit}>
            {submitting ? s.saving : s.continue}
          </button>
        </div>
      </div>
    </div>
  );
}
