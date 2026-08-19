// Prints the receipts where a field is wrong, next to the labels. Used while tuning the prompt on train data.
// Usage: npx tsx scripts/eval/inspect.ts <sroie|cord> <train|validation> <label> <field>
import { readFileSync } from "node:fs";
import path from "node:path";
import { scoreRecord, type Dataset, type Score } from "./score-lib";
import type { RawRecord } from "./run";

const [dataset, split, label, field] = process.argv.slice(2) as [Dataset, string, string, keyof Score];
if (split === "test") {
  console.error("Do not inspect the test set. Look at train or validation only.");
  process.exit(1);
}

const labels = new Map((JSON.parse(readFileSync(path.join("eval/data", dataset, split, "labels.json"), "utf8")) as { id: string; gt: unknown }[]).map((l) => [l.id, l.gt]));
const raws = readFileSync(path.join("eval/raw", `${label}.jsonl`), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as RawRecord);

let shown = 0;
for (const raw of raws) {
  const score = scoreRecord(dataset, labels.get(raw.id), raw.extraction ?? null);
  if (score[field] !== false) continue;
  const e = raw.extraction;
  console.log(`\n${raw.id} ${raw.error ?? ""}`);
  console.log("  label:", JSON.stringify(labels.get(raw.id)).slice(0, 600));
  if (e) console.log("  model:", JSON.stringify({ vendor: e.vendor, date: e.date, currency: e.currency, subtotal: e.subtotal, tax: e.tax, total: e.total, items: e.items.slice(0, 8).map((i) => [i.description, i.amount]) }).slice(0, 600));
  if (++shown >= 14) break;
}
