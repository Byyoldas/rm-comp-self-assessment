// Comments about the tool itself, one JSON object per line in server/data/feedback.jsonl.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { FeedbackEntry } from "../../../shared/types.js";

const FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../data/feedback.jsonl");

export function addFeedback(entry: FeedbackEntry): void {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.appendFileSync(FILE, JSON.stringify(entry) + "\n");
}

/** Newest first. */
export function listFeedback(): FeedbackEntry[] {
  if (!fs.existsSync(FILE)) return [];
  return fs
    .readFileSync(FILE, "utf-8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line) as FeedbackEntry)
    .reverse();
}
