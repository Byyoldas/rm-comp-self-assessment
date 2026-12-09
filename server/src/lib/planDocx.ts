// Downloadable Word development plan for one participant, built from their report.
import {
  AlignmentType, BorderStyle, Document, HeadingLevel, LevelFormat, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
} from "docx";
import type { AssessmentReport, DevelopmentGap, Level, PlanTimeline } from "../../../shared/types.js";
import { PLAN_TEXT, priorityKey } from "../i18n/planText.js";
import { REPORT_TEXT, levelLabel } from "../i18n/reportText.js";
import { getLocalizedCompetency } from "./framework.js";
import { ACADEMY_URL } from "./academy.js";

export interface PlanItem {
  gap: DevelopmentGap;
}
export interface PlanModel {
  items: PlanItem[];
  /** Gaps the person chose not to address for now. */
  deferred: DevelopmentGap[];
}

const TIMELINE_ORDER: Record<PlanTimeline | "unset", number> = { short: 0, medium: 1, long: 2, unset: 3, later: 4 };

export function buildPlanModel(report: AssessmentReport): PlanModel {
  const gaps = report.topDevelopmentPriorities;
  const rank = (g: DevelopmentGap) => TIMELINE_ORDER[g.timeline ?? "unset"];
  // Array.prototype.sort is stable, so gaps with the same timeline keep their priority order.
  const items = gaps.filter((g) => g.timeline !== "later").sort((a, b) => rank(a) - rank(b)).map((gap) => ({ gap }));
  return { items, deferred: gaps.filter((g) => g.timeline === "later") };
}

const FONT = "Calibri";
const WIDTH = 9638; // A4 with 2 cm margins, in twentieths of a point
const GREY = "D9D9D9";

const text = (t: string, o: { bold?: boolean; italics?: boolean; size?: number } = {}) => new TextRun({ text: t, font: FONT, ...o });
const para = (t: string, o: { bold?: boolean; italics?: boolean; size?: number; after?: number } = {}) =>
  new Paragraph({ children: [text(t, o)], spacing: { after: o.after ?? 120 } });
const heading = (t: string, level: typeof HeadingLevel.HEADING_1 | typeof HeadingLevel.HEADING_2) => new Paragraph({ heading: level, children: [text(t, { bold: true })] });
const bullet = (t: string) => new Paragraph({ numbering: { reference: "bullets", level: 0 }, children: [text(t)], spacing: { after: 60 } });
// A label with room to write underneath (adjacent bordered paragraphs would merge into one box).
const line = (label: string) => new Paragraph({ children: [text(label, { bold: true })], spacing: { before: 120, after: 480 } });

const BORDER = { style: BorderStyle.SINGLE, size: 4, color: "BBBBBB" };
const BORDERS = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER };

function cell(t: string, width: number, header = false) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders: BORDERS,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: header ? { type: ShadingType.CLEAR, fill: GREY, color: "auto" } : undefined,
    children: [para(t, { bold: header, after: 0, size: 20 })],
  });
}

function table(widths: number[], headers: string[] | null, rows: string[][]) {
  const all = headers ? [headers, ...rows] : rows;
  return new Table({
    width: { size: WIDTH, type: WidthType.DXA },
    columnWidths: widths,
    rows: all.map((r, i) => new TableRow({ cantSplit: true, tableHeader: !!headers && i === 0, children: r.map((c, j) => cell(c, widths[j], !!headers && i === 0)) })),
  });
}

export async function buildPlanDocx(report: AssessmentReport): Promise<Buffer> {
  const lang = report.lang;
  const t = PLAN_TEXT[lang];
  const model = buildPlanModel(report);
  const nameOf = (id: string) => getLocalizedCompetency(id, lang).name;
  const level = (l: Level | null) => {
    if (l) return levelLabel(l, lang);
    const label = REPORT_TEXT[lang].insufficientEvidenceLabel; // lower case in the report; here it starts a table cell
    return label.charAt(0).toLocaleUpperCase(lang === "tr" ? "tr-TR" : "en-US") + label.slice(1);
  };
  const timelineOf = (g: DevelopmentGap) => t.timelineLabels[g.timeline ?? "unset"];
  const ra = report.roleAnswers;
  const locale = lang === "tr" ? "tr-TR" : "en-GB";
  const personName = report.participantName?.trim();

  const info: string[][] = [];
  if (personName) info.push([t.name, personName]);
  if (ra?.jobTitle) info.push([t.role, ra.jobTitle]);
  if (ra?.organisationType) info.push([t.organisation, ra.organisationType]);
  info.push([t.date, new Date(report.generatedAt).toLocaleDateString(locale)]);

  const body: (Paragraph | Table)[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [text(t.title, { bold: true, size: 40 })], spacing: { after: 200 } }),
    table([2400, WIDTH - 2400], null, info),
    para("", { after: 120 }),
    para(t.intro, { italics: true }),
  ];

  if (model.items.length === 0 && model.deferred.length === 0) {
    body.push(para(t.noGaps));
  }

  if (model.items.length > 0) {
    body.push(heading(t.overview, HeadingLevel.HEADING_1));
    body.push(
      table(
        [3400, 2700, 1200, 2338],
        [t.tableHeaders.competency, t.tableHeaders.levels, t.tableHeaders.priority, t.tableHeaders.timeline],
        model.items.map(({ gap }) => [nameOf(gap.competencyId), `${level(gap.currentLevel)} → ${level(gap.targetLevel)}`, t.priorityLabels[priorityKey(gap.priority)], timelineOf(gap)])
      )
    );

    model.items.forEach(({ gap }, i) => {
      body.push(heading(`${i + 1}. ${nameOf(gap.competencyId)}`, HeadingLevel.HEADING_1));
      body.push(para(t.levelsLine(level(gap.currentLevel), level(gap.targetLevel)), { bold: true, after: 40 }), para(`${t.tableHeaders.timeline}: ${timelineOf(gap)}`));
      body.push(heading(t.justification, HeadingLevel.HEADING_2), para(gap.why));
      if (gap.missingBehaviours.length > 0) {
        body.push(heading(t.learningObjectives, HeadingLevel.HEADING_2), ...gap.missingBehaviours.slice(0, 4).map(bullet));
      }
      const activityRows = [
        // The free, concrete training first; then the self-directed suggestions.
        ...gap.academyModules.map((m) => [t.academyActivity(m.number, m.title), t.academyProvider]),
        ...gap.developmentFocus.map((a) => [a, ""]),
      ];
      if (activityRows.length > 0) {
        body.push(
          heading(t.plannedActivities, HeadingLevel.HEADING_2),
          table([6200, 3438], [t.activityHeaders.activity, t.activityHeaders.provider], activityRows),
          para("", { after: 60 })
        );
      }
      body.push(heading(t.application, HeadingLevel.HEADING_2), line(t.project(1)), line(t.project(2)));
      body.push(heading(t.evaluation, HeadingLevel.HEADING_2), line(t.evaluationMethod), line(t.evaluationTimeline));
      if (gap.suggestedEvidence.length > 0) {
        body.push(para(t.criteriaForSuccess, { bold: true }), ...gap.suggestedEvidence.map(bullet));
      }
    });
  }

  if (model.deferred.length > 0) {
    body.push(heading(t.deferred, HeadingLevel.HEADING_1), ...model.deferred.map((g) => bullet(`${nameOf(g.competencyId)} (${level(g.currentLevel)} → ${level(g.targetLevel)})`)));
  }

  body.push(heading(t.signOff, HeadingLevel.HEADING_1), line(t.managerName), line(t.signature), line(t.signDate), para(`${t.footnote} ${ACADEMY_URL}`, { italics: true, size: 18 }));

  const doc = new Document({
    creator: "RM Comp Self-Assessment Tool",
    title: t.title,
    styles: {
      default: { document: { run: { font: FONT, size: 22 } } },
      paragraphStyles: [
        { id: "Title", name: "Title", basedOn: "Normal", next: "Normal", run: { font: FONT, size: 40, bold: true }, paragraph: { spacing: { before: 0, after: 200 }, keepNext: true } },
        { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 30, bold: true, color: "1F3864" }, paragraph: { spacing: { before: 360, after: 120 }, keepNext: true, outlineLevel: 0 } },
        { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 24, bold: true }, paragraph: { spacing: { before: 200, after: 80 }, keepNext: true, outlineLevel: 1 } },
      ],
    },
    numbering: {
      config: [{ reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }],
    },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } }, children: body }],
  });
  return Packer.toBuffer(doc);
}
