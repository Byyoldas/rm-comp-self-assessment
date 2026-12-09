// Free CARDEA Academy modules that match RM Comp competencies. The data is in
// shared/academyModules.json (with the caveats in its `meta.note`).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AcademyModuleRef } from "../../../shared/types.js";

const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../shared/academyModules.json");
const data: {
  meta: { url: string };
  modules: { number: number; title: string }[];
  competencyModules: Record<string, number[]>;
} = JSON.parse(fs.readFileSync(file, "utf-8"));

export const ACADEMY_URL = data.meta.url;
export const ACADEMY_MODULES = data.modules;
export const ACADEMY_COMPETENCY_MODULES = data.competencyModules;

export function academyModulesFor(competencyId: string): AcademyModuleRef[] {
  return (ACADEMY_COMPETENCY_MODULES[competencyId] ?? []).map((n) => {
    const m = ACADEMY_MODULES.find((x) => x.number === n)!;
    return { number: m.number, title: m.title, url: ACADEMY_URL };
  });
}
