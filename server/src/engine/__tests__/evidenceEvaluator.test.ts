import { describe, it, expect } from "vitest";
import { evaluateExample } from "../evidenceEvaluator.js";
import { getLocalizedCompetency } from "../../lib/framework.js";
import type { Level } from "../../../../shared/types.js";

const competency = getLocalizedCompetency("post-award", "tr");
const LEVELS: Level[] = ["Foundational", "Intermediate", "Advanced", "Expert"];

// Plain, concrete, on-topic wording that does not echo the framework descriptors.
const OWN_EXAMPLE =
  "5 ortaklı bir projenin sözleşme sonrası işlerini üstlendim. Harcamaları her ay kontrol ettim, " +
  "üç dönem raporunu Komisyona sundum, bir değişiklik talebini görüştüm ve denetimde hiçbir maliyet reddedilmedi.";

const half = (level: Level) => Math.ceil(competency.levels[level].length / 2);
const first = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Ticks half of the behaviours of each given level. */
const halfOf = (...levels: Level[]) => Object.fromEntries(levels.map((l) => [l, first(half(l))]));

const supported = (ticks: unknown, text = OWN_EXAMPLE) => {
  const { levelSignal } = evaluateExample(competency, ticks as never, text, "tr");
  return LEVELS.filter((l) => (levelSignal[l] ?? 0) >= 0.35);
};

describe("evidenceEvaluator: one written example plus ticked behaviours", () => {
  it("climbs every level in which at least half the behaviours are ticked", () => {
    expect(supported(halfOf(...LEVELS))).toEqual(LEVELS);
  });

  it("stops at the first level with fewer than half ticked, whatever is ticked above it", () => {
    const ticks = { ...halfOf(...LEVELS), Intermediate: first(half("Intermediate") - 1) };
    expect(supported(ticks)).toEqual(["Foundational"]);
  });

  it("gives nothing for a higher level alone", () => {
    expect(supported(halfOf("Expert"))).toEqual([]);
  });

  it("gives nothing for a short claim, however many boxes are ticked", () => {
    expect(supported(halfOf(...LEVELS), "Bu konuda uzmanım, hepsini yapıyorum.")).toEqual([]);
  });

  it("does not count framework sentences pasted into the answer", () => {
    expect(supported(halfOf(...LEVELS), LEVELS.flatMap((l) => competency.levels[l]).join(" "))).toEqual([]);
  });

  it("ignores malformed ticks", () => {
    expect(supported(null)).toEqual([]);
    expect(supported({ Foundational: "0123456789" })).toEqual([]);
  });

  it("keeps the ticked behaviour texts for review", () => {
    expect(evaluateExample(competency, { Foundational: [0] }, OWN_EXAMPLE, "tr").behaviours).toEqual([competency.levels.Foundational[0]]);
  });
});
