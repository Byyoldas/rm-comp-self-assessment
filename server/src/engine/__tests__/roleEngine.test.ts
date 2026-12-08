import { describe, it, expect } from "vitest";
import { activeCompetencyIds, relevanceMap } from "../roleEngine.js";
import { allCompetencies, roleProfilesFile } from "../../lib/framework.js";

const domainOf = (id: string) => allCompetencies().find((c) => c.id === id)!.domain;

describe("roleEngine: assessment modes", () => {
  it("picks one competency from each of the 7 domains in quick mode, the most relevant one", () => {
    for (const profile of roleProfilesFile.profiles) {
      const relevance = relevanceMap([profile.id]);
      const ids = activeCompetencyIds("quick", relevance, undefined, [profile.id]);
      expect(new Set(ids.map(domainOf)).size).toBe(7);
      expect(ids).toHaveLength(7);
      for (const id of ids) {
        const inDomain = allCompetencies().filter((c) => c.domain === domainOf(id)).map((c) => relevance[c.id]);
        if (inDomain.includes("High")) expect(relevance[id]).toBe("High");
        else if (inDomain.includes("Medium")) expect(relevance[id]).toBe("Medium");
      }
    }
  });

  it("keeps standard mode to high and medium relevance", () => {
    const relevance = relevanceMap(["research-finance"]);
    expect(activeCompetencyIds("standard", relevance).every((id) => relevance[id] !== "Low")).toBe(true);
  });
});
