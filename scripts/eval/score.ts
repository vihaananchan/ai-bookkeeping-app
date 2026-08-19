// Scores a saved run against the labels.
// Usage: npx tsx scripts/eval/score.ts <sroie|cord> <train|validation|test> <label>
// Writes eval/results/<label>.csv (one row per receipt, true or false only, no receipt text) and prints the totals.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { wilson } from "./metrics";
import { scoreRecord, type Dataset, type Score } from "./score-lib";
import type { RawRecord } from "./run";

type Share = { k: number; n: number; p: number; low: number; high: number };

const share = (k: number, n: number): Share => ({ k, n, ...wilson(k, n) });

export type Summary = {
  label: string;
  dataset: Dataset;
  split: string;
  model: string;
  prompt: string;
  promptSha256?: string;
  mode: string;
  receipts: number;
  unreadable: number;
  fields: Record<string, Share>;
  items?: { precision: number; recall: number; f1: number; hit: number; predicted: number; truth: number };
  checks: { wrongTotals: Share; correctTotalsFlagged: Share };
  tokens: { input: number; output: number };
};

export function summarise(label: string, dataset: Dataset, split: string, meta: { model: string; prompt: string; promptSha256?: string; mode: string }, rows: { id: string; raw: RawRecord; score: Score }[]): Summary {
  const count = (pick: (s: Score) => boolean | null): Share => {
    const values = rows.map((r) => pick(r.score)).filter((v): v is boolean => v !== null);
    return share(values.filter(Boolean).length, values.length);
  };

  const fields: Record<string, Share> =
    dataset === "sroie"
      ? { vendor_exact: count((s) => s.vendorExact), vendor_close: count((s) => s.vendorClose), date: count((s) => s.date), total: count((s) => s.total) }
      : { total: count((s) => s.total), subtotal: count((s) => s.subtotal), tax: count((s) => s.tax) };

  const withTotal = rows.filter((r) => r.score.total !== null);
  const wrong = withTotal.filter((r) => r.score.total === false);
  const right = withTotal.filter((r) => r.score.total === true);

  const hit = rows.reduce((a, r) => a + (r.score.itemsHit ?? 0), 0);
  const predicted = rows.reduce((a, r) => a + (r.score.itemsPredicted ?? 0), 0);
  const truth = rows.reduce((a, r) => a + (r.score.itemsTruth ?? 0), 0);
  const precision = predicted ? hit / predicted : 0;
  const recall = truth ? hit / truth : 0;

  return {
    label,
    dataset,
    split,
    model: meta.model,
    prompt: meta.prompt,
    promptSha256: meta.promptSha256,
    mode: meta.mode,
    receipts: rows.length,
    unreadable: rows.filter((r) => r.raw.error).length,
    fields,
    items: dataset === "cord" ? { precision, recall, f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0, hit, predicted, truth } : undefined,
    checks: {
      wrongTotals: share(wrong.filter((r) => r.score.flagged).length, wrong.length),
      correctTotalsFlagged: share(right.filter((r) => r.score.flagged).length, right.length),
    },
    tokens: { input: rows.reduce((a, r) => a + r.raw.inputTokens, 0), output: rows.reduce((a, r) => a + r.raw.outputTokens, 0) },
  };
}

const pct = (s: Share) => `${(s.p * 100).toFixed(1)}% (${s.k}/${s.n}, 95% CI ${(s.low * 100).toFixed(1)} to ${(s.high * 100).toFixed(1)})`;

export function print(s: Summary) {
  console.log(`\n${s.label}: ${s.dataset} ${s.split}, ${s.model}, prompt ${s.prompt}, ${s.receipts} receipts, ${s.unreadable} unreadable`);
  for (const [name, f] of Object.entries(s.fields)) console.log(`  ${name.padEnd(13)} ${pct(f)}`);
  if (s.items) console.log(`  items         precision ${(s.items.precision * 100).toFixed(1)}%, recall ${(s.items.recall * 100).toFixed(1)}%, F1 ${(s.items.f1 * 100).toFixed(1)}% (${s.items.hit} hit, ${s.items.predicted} predicted, ${s.items.truth} in labels)`);
  console.log(`  wrong totals caught by the checks: ${pct(s.checks.wrongTotals)}`);
  console.log(`  correct totals flagged anyway:     ${pct(s.checks.correctTotalsFlagged)}`);
  console.log(`  tokens: ${s.tokens.input} in, ${s.tokens.output} out`);
}

function main() {
  const [dataset, split, label] = process.argv.slice(2) as [Dataset, string, string];
  if (!dataset || !split || !label) {
    console.error("Usage: score.ts <sroie|cord> <train|validation|test> <label>");
    process.exit(1);
  }

  const labels = JSON.parse(readFileSync(path.join("eval", "data", dataset, split, "labels.json"), "utf8")) as { id: string; gt: unknown }[];
  const raws = readFileSync(path.join("eval/raw", `${label}.jsonl`), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as RawRecord);
  const meta = JSON.parse(readFileSync(path.join("eval/raw", `${label}.meta.json`), "utf8")) as { model: string; prompt: string; promptSha256?: string; mode: string };
  const byId = new Map(labels.map((l) => [l.id, l.gt]));

  const rows = raws.map((raw) => ({ id: raw.id, raw, score: scoreRecord(dataset, byId.get(raw.id), raw.extraction ?? null) }));

  mkdirSync("eval/results", { recursive: true });
  const cell = (v: boolean | number | null) => (v === null ? "" : typeof v === "boolean" ? (v ? "1" : "0") : String(v));
  const header = "id,read_ok,vendor_exact,vendor_close,date,total,subtotal,tax,items_hit,items_predicted,items_truth,flagged_by_checks";
  const lines = rows.map(({ id, raw, score: s }) =>
    [id, cell(!raw.error), cell(s.vendorExact), cell(s.vendorClose), cell(s.date), cell(s.total), cell(s.subtotal), cell(s.tax), cell(s.itemsHit), cell(s.itemsPredicted), cell(s.itemsTruth), cell(s.flagged)].join(","),
  );
  writeFileSync(path.join("eval/results", `${label}.csv`), [header, ...lines].join("\n") + "\n");

  const summary = summarise(label, dataset, split, meta, rows);
  writeFileSync(path.join("eval/results", `${label}.json`), JSON.stringify(summary, null, 2) + "\n");
  print(summary);
}

// Runs when started from the command line, not when imported by a test.
if (process.argv[1]?.endsWith("score.ts")) main();
