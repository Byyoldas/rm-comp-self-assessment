// Organisation-level training needs: the same gaps each person sees, counted across everyone who
// finished, then sorted with CARDEA's urgency x importance matrix. Carries no names or ids.
import type { AssessmentSession, NeedQuadrant, OrgTrainingNeed, OrgTrainingNeeds, Relevance } from "../../../shared/types.js";
import { allCompetencies } from "../lib/framework.js";
import { academyModulesFor } from "../lib/academy.js";
import { collectGaps } from "./scoringEngine.js";

/** Important: relevance to the target role averages at least Medium (High = 3, Medium = 2, Low = 1). Urgent: at least half have a gap. */
export const THRESHOLDS = { importance: 2, urgency: 0.5 };

const RELEVANCE_SCORE: Record<Relevance, number> = { High: 3, Medium: 2, Low: 1 };

function quadrantOf(importance: number, urgency: number): NeedQuadrant {
  const important = importance >= THRESHOLDS.importance;
  const urgent = urgency >= THRESHOLDS.urgency;
  if (urgent && important) return "immediate";
  if (urgent) return "short-term";
  if (important) return "long-term";
  return "monitor";
}

const QUADRANT_ORDER: Record<NeedQuadrant, number> = { immediate: 0, "short-term": 1, "long-term": 2, monitor: 3 };

export function buildOrgTrainingNeeds(sessions: AssessmentSession[]): OrgTrainingNeeds {
  const completed = sessions.filter((s) => s.completed);
  const names = new Map(allCompetencies().map((c) => [c.id, c]));

  const acc = new Map<string, { assessed: number; withGap: number; insufficient: number; high: number; gapSum: number; relevanceSum: number }>();
  for (const session of completed) {
    const gaps = new Map(collectGaps(session).map((g) => [g.competencyId, g]));
    for (const state of Object.values(session.competencyStates)) {
      if (state.status === "skipped-low-relevance" && state.evidence.length === 0) continue;
      const a = acc.get(state.competencyId) ?? { assessed: 0, withGap: 0, insufficient: 0, high: 0, gapSum: 0, relevanceSum: 0 };
      a.assessed++;
      a.relevanceSum += RELEVANCE_SCORE[state.relevanceTarget];
      const gap = gaps.get(state.competencyId);
      if (gap && gap.currentLevel === null) a.insufficient++;
      else if (gap) {
        a.withGap++;
        a.gapSum += gap.gapSize;
        if (gap.priority === "High") a.high++;
      }
      acc.set(state.competencyId, a);
    }
  }

  const needs: OrgTrainingNeed[] = [];
  for (const [id, a] of acc) {
    if (a.withGap === 0 && a.insufficient === 0) continue;
    const c = names.get(id);
    if (!c) continue;
    const importance = a.relevanceSum / a.assessed;
    const urgency = a.withGap / a.assessed;
    needs.push({
      competencyId: id,
      competencyName: c.name,
      domain: c.domain,
      assessed: a.assessed,
      withGap: a.withGap,
      insufficientEvidence: a.insufficient,
      highPriority: a.high,
      averageGapSize: a.withGap ? a.gapSum / a.withGap : 0,
      importance,
      urgency,
      quadrant: quadrantOf(importance, urgency),
      academyModules: academyModulesFor(id),
    });
  }
  needs.sort(
    (x, y) =>
      QUADRANT_ORDER[x.quadrant] - QUADRANT_ORDER[y.quadrant] ||
      y.urgency - x.urgency ||
      y.importance - x.importance ||
      x.competencyName.localeCompare(y.competencyName)
  );

  return { generatedAt: new Date().toISOString(), participantCount: completed.length, thresholds: THRESHOLDS, needs };
}
