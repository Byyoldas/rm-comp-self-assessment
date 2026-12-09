import { describe, it, expect } from "vitest";
import { academyModulesFor, ACADEMY_MODULES, ACADEMY_COMPETENCY_MODULES, ACADEMY_URL } from "../academy.js";
import { allCompetencies } from "../framework.js";

describe("CARDEA Academy mapping", () => {
  it("only maps competencies that exist in the framework", () => {
    const ids = new Set(allCompetencies().map((c) => c.id));
    for (const id of Object.keys(ACADEMY_COMPETENCY_MODULES)) expect(ids.has(id), id).toBe(true);
  });

  it("only points at modules that exist", () => {
    const numbers = new Set(ACADEMY_MODULES.map((m) => m.number));
    for (const [id, mods] of Object.entries(ACADEMY_COMPETENCY_MODULES)) for (const n of mods) expect(numbers.has(n), `${id} -> ${n}`).toBe(true);
  });

  it("returns module references with title and the Academy address", () => {
    expect(academyModulesFor("pre-award")).toEqual([{ number: 1, title: "Pre-Award", url: ACADEMY_URL }]);
  });

  it("returns nothing for a competency the Academy does not cover", () => {
    expect(academyModulesFor("stress-management")).toEqual([]);
  });
});
