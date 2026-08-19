// A closer look at the business names the reader got wrong on a scored run.
// It only counts. It changes no scores. Run it after the scoring, as a way to understand the misses.
// Usage: npx tsx scripts/eval/names.ts <label>
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { normaliseVendor } from "@/lib/vendors";
import { similarity } from "./metrics";
import type { RawRecord } from "./run";

const label = process.argv[2];
if (!label) {
  console.error("Usage: names.ts <label>");
  process.exit(1);
}

const labels = new Map(
  (JSON.parse(readFileSync(path.join("eval/data/sroie/test/labels.json"), "utf8")) as { id: string; gt: { company?: string } }[]).map((l) => [l.id, l.gt.company ?? ""]),
);
const raws = readFileSync(path.join("eval/raw", `${label}.jsonl`), "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => JSON.parse(l) as RawRecord);

let misses = 0;
let oneContainsTheOther = 0;
let noName = 0;
for (const raw of raws) {
  const truth = normaliseVendor(labels.get(raw.id));
  const model = normaliseVendor(raw.extraction?.vendor);
  if (!truth || similarity(model, truth) >= 0.9) continue;
  misses++;
  if (!model) noName++;
  else if (model.includes(truth) || truth.includes(model)) oneContainsTheOther++;
}

const result = { label, nameMisses: misses, noNameFound: noName, oneNameInsideTheOther: oneContainsTheOther, other: misses - noName - oneContainsTheOther };
writeFileSync(path.join("eval/results", `${label}-name-misses.json`), JSON.stringify(result, null, 2) + "\n");
console.log(result);
