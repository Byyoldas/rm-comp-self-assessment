import { describe, it, expect } from "vitest";
import { evaluateExample } from "../evidenceEvaluator.js";
import { getLocalizedCompetency } from "../../lib/framework.js";

const competency = getLocalizedCompetency("post-award", "tr");
const level = "Intermediate";
const total = competency.levels[level].length;
const half = Math.ceil(total / 2);

// Plain, concrete, on-topic wording that does not echo the framework descriptors.
const OWN_EXAMPLE =
  "5 ortaklı bir projenin sözleşme sonrası işlerini üstlendim. Harcamaları her ay kontrol ettim, " +
  "üç dönem raporunu Komisyona sundum, bir değişiklik talebini görüştüm ve denetimde hiçbir maliyet reddedilmedi.";

const score = (text: string, ticked: number) => evaluateExample(competency, level, ticked, text, "tr").levelSignal[level]!;

describe("evidenceEvaluator: written example plus ticked behaviours", () => {
  it("supports the level for an own-words example showing at least half the behaviours", () => {
    expect(score(OWN_EXAMPLE, half)).toBeGreaterThanOrEqual(0.35);
  });

  it("does not support it when fewer than half are ticked", () => {
    expect(score(OWN_EXAMPLE, half - 1)).toBeLessThan(0.2);
  });

  it("does not support it for a short claim, however many boxes are ticked", () => {
    expect(score("Bu konuda uzmanım, hepsini yapıyorum.", total)).toBeLessThan(0.2);
  });

  it("does not count framework sentences pasted into the answer", () => {
    expect(score(competency.levels[level].join(" "), total)).toBeLessThan(0.2);
  });
});
