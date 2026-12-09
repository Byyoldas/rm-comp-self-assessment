import type { NeedQuadrant, OrgTrainingNeed, OrgTrainingNeeds } from "../../../shared/types";

// CARDEA's urgency x importance matrix for training needs (Appendix C, Organisational TNA).
const QUADRANTS: { id: NeedQuadrant; title: string; hint: string; style: string }[] = [
  { id: "immediate", title: "Immediate priority", hint: "Urgent and important: train now", style: "bg-red-50 border-red-200" },
  { id: "long-term", title: "Long-term programmes", hint: "Important, less widespread: plan a programme", style: "bg-amber-50 border-amber-200" },
  { id: "short-term", title: "Short-term fixes", hint: "Widespread, less important: quick fixes", style: "bg-sky-50 border-sky-200" },
  { id: "monitor", title: "Monitor", hint: "Neither: watch for change", style: "bg-slate-50 border-slate-200" },
];

const pct = (x: number) => `${Math.round(x * 100)}%`;
const SMALL_GROUP = 5;

function Item({ n }: { n: OrgTrainingNeed }) {
  return (
    <li className="text-sm text-slate-700">
      <span className="font-medium">{n.competencyName}</span>{" "}
      <span className="text-slate-500">
        ({n.withGap} of {n.assessed})
      </span>
    </li>
  );
}

export default function TrainingNeeds({ data }: { data: OrgTrainingNeeds }) {
  if (data.participantCount === 0) {
    return <div className="card p-4 text-sm text-slate-500">No completed assessments yet. Training needs appear once people finish.</div>;
  }
  if (data.needs.length === 0) {
    return <div className="card p-4 text-sm text-slate-500">No development gaps among the {data.participantCount} completed assessments.</div>;
  }
  const { importance, urgency } = data.thresholds;

  return (
    <div className="space-y-4">
      {data.participantCount < SMALL_GROUP && (
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded p-3">
          Only {data.participantCount} completed assessment{data.participantCount === 1 ? "" : "s"}. With so few people these figures can point to individuals; do not share them
          beyond the team.
        </p>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        {QUADRANTS.map((q) => {
          const items = data.needs.filter((n) => n.quadrant === q.id);
          return (
            <div key={q.id} className={"card p-4 border " + q.style}>
              <h3 className="font-semibold text-slate-800">{q.title}</h3>
              <p className="text-xs text-slate-500 mb-2">{q.hint}</p>
              {items.length === 0 ? <p className="text-sm text-slate-400">None</p> : <ul className="space-y-1">{items.map((n) => <Item key={n.competencyId} n={n} />)}</ul>}
            </div>
          );
        })}
      </div>
      <p className="text-xs text-slate-400">
        Based on {data.participantCount} completed assessment{data.participantCount === 1 ? "" : "s"}. <b>Urgent</b>: at least {pct(urgency)} of the people assessed on a competency are
        below their target level. <b>Important</b>: the competency is at least Medium relevance to their target role on average ({importance} or more on a scale of 1 for Low to 3 for
        High). Missing evidence is not counted as a gap.
      </p>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-400 uppercase border-b border-slate-200">
              <th className="py-2 px-3">Competency</th>
              <th className="py-2 px-3">Below target</th>
              <th className="py-2 px-3">Avg gap (levels)</th>
              <th className="py-2 px-3">High-priority</th>
              <th className="py-2 px-3">Not enough evidence</th>
              <th className="py-2 px-3">Free CARDEA Academy</th>
            </tr>
          </thead>
          <tbody>
            {data.needs.map((n) => (
              <tr key={n.competencyId} className="border-b border-slate-100 last:border-0">
                <td className="py-2 px-3 text-slate-700 font-medium">{n.competencyName}</td>
                <td className="py-2 px-3 text-slate-600">
                  {n.withGap} of {n.assessed} ({pct(n.urgency)})
                </td>
                <td className="py-2 px-3 text-slate-600">{n.withGap ? n.averageGapSize.toFixed(1) : "—"}</td>
                <td className="py-2 px-3 text-slate-600">{n.highPriority}</td>
                <td className="py-2 px-3 text-slate-600">{n.insufficientEvidence}</td>
                <td className="py-2 px-3 text-xs">
                  {n.academyModules.length === 0
                    ? "—"
                    : n.academyModules.map((m) => (
                        <a key={m.number} className="text-brand-600 hover:underline block" href={m.url} target="_blank" rel="noreferrer">
                          Module {m.number}: {m.title}
                        </a>
                      ))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
