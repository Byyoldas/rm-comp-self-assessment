import { describe, it, expect } from "vitest";
import { activeCompetencyIds, relevanceMap } from "../roleEngine.js";
import { roleProfilesFile } from "../../lib/framework.js";

describe("roleEngine: assessment modes", () => {
  it("gives every role profile something to assess in quick mode", () => {
    const empty = roleProfilesFile.profiles.filter((p) => activeCompetencyIds("quick", relevanceMap([p.id])).length === 0);
    expect(empty.map((p) => p.id)).toEqual([]);
  });
});
