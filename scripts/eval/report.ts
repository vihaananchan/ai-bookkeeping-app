// Builds eval/results/summary.md from the scored runs in eval/results/*.json.
// Every number in the file comes from those files. Nothing is typed in by hand.
// Usage: npx tsx scripts/eval/report.ts
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { Summary } from "./score";

// US dollars per million tokens, from the Claude pricing page (checked 21 August 2026).
// Batch requests cost half the normal price.
const PRICES: Record<string, { in: number; out: number }> = {
  "claude-haiku-4-5-20251001": { in: 1, out: 5 },
  "claude-sonnet-5": { in: 2, out: 10 },
};

type Share = { k: number; n: number; p: number; low: number; high: number };

const load = (label: string): Summary | null => {
  const file = `eval/results/${label}.json`;
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as Summary) : null;
};

const pc = (p: number) => `${(p * 100).toFixed(1)}%`;
const cell = (s?: Share) => (s ? `${pc(s.p)} (${pc(s.low)} to ${pc(s.high)}), ${s.k} of ${s.n}` : "n/a");

function cost(s: Summary): number {
  const price = PRICES[s.model];
  const batch = s.mode === "batch" ? 0.5 : 1;
  return ((s.tokens.input * price.in + s.tokens.output * price.out) / 1_000_000) * batch;
}

function comparison(title: string, fields: [string, string][], haiku: Summary | null, sonnet: Summary | null) {
  if (!haiku || !sonnet) return `## ${title}\n\nNot run yet.\n`;
  const rows = fields.map(([key, name]) => `| ${name} | ${cell(haiku.fields[key])} | ${cell(sonnet.fields[key])} |`);
  if (haiku.items && sonnet.items) {
    const f = (i: NonNullable<Summary["items"]>) => `P ${pc(i.precision)}, R ${pc(i.recall)}, F1 ${pc(i.f1)}`;
    rows.push(`| Line items | ${f(haiku.items)} | ${f(sonnet.items)} |`);
  }
  rows.push(`| Wrong totals caught by the checks | ${cell(haiku.checks.wrongTotals)} | ${cell(sonnet.checks.wrongTotals)} |`);
  rows.push(`| Correct totals flagged anyway | ${cell(haiku.checks.correctTotalsFlagged)} | ${cell(sonnet.checks.correctTotalsFlagged)} |`);
  return `## ${title}\n\n${haiku.receipts} receipts. ${haiku.unreadable} unreadable for Haiku, ${sonnet.unreadable} for Sonnet 5 (counted as wrong).\n\n| Field | Haiku 4.5 | Sonnet 5 |\n|---|---|---|\n${rows.join("\n")}\n`;
}

const sroieFields: [string, string][] = [
  ["vendor_exact", "Business name, same after tidying"],
  ["vendor_close", "Business name, 90% or more alike"],
  ["date", "Date"],
  ["total", "Total"],
];
const cordFields: [string, string][] = [
  ["total", "Total"],
  ["subtotal", "Subtotal"],
  ["tax", "Tax"],
];

const out: string[] = ["# Accuracy results", "", "Made by `npm run eval:report` from the files in this folder.", ""];

const tests = ["test-haiku-sroie", "test-sonnet5-sroie", "test-haiku-cord", "test-sonnet5-cord"].map(load);
const [hs, ss, hc, sc] = tests;
out.push(comparison("SROIE test set", sroieFields, hs, ss));
out.push(comparison("CORD test set", cordFields, hc, sc));

const runs = tests.filter((s): s is Summary => s !== null);
if (runs.length) {
  const shas = [...new Set(runs.map((r) => r.promptSha256))];
  out.push(`## Prompt\n\nThe test runs used prompt ${runs[0].prompt} (hash ${shas.join(", ")}), frozen before the test runs.\n`);
}

const tuning: [string, string, string][] = [
  ["tune-v1", "v1", "First wording"],
  ["tune-v2", "v2", "Rules for name, total and tax"],
  ["tune-v3", "v3", "Worked examples of thousands marks"],
  ["tune-v4", "v4", "Amounts returned as printed text (frozen)"],
];
const rows: string[] = [];
for (const [prefix, version, note] of tuning) {
  const s = load(`${prefix}-sroie`);
  const c = load(`${prefix}-cord`);
  if (!s || !c) continue;
  rows.push(
    `| ${version} | ${note} | ${pc(s.fields.vendor_close.p)} | ${pc(s.fields.date.p)} | ${pc(s.fields.total.p)} | ${pc(c.fields.total.p)} | ${pc(c.fields.subtotal.p)} | ${c.items ? pc(c.items.f1) : ""} |`,
  );
}
if (rows.length) {
  out.push(
    "## Prompt tuning\n\nEach version was tried on the same 60 SROIE train receipts and the first 60 CORD validation receipts. Test receipts were not used. These numbers are for tuning only and are not the headline results.\n",
    "| Version | Change | SROIE name (close) | SROIE date | SROIE total | CORD total | CORD subtotal | CORD items F1 |",
    "|---|---|---|---|---|---|---|---|",
    ...rows,
    "",
  );
  const first = load("tune-v1-cord");
  if (first && first.unreadable > 0) {
    out.push(
      `Version v1 ran before the test shrank images the way the app does, so ${first.unreadable} of its ${first.receipts} CORD images were too large for the API and count as wrong. Later versions shrink every image first.\n`,
    );
  }
}

const holdS = load("hold-v4-sroie");
const holdC = load("hold-v4-cord");
if (holdS && holdC) {
  out.push(
    "The frozen prompt was then tried once on receipts it had not been tuned on (SROIE train 61 to 120, CORD validation 61 to 100), to check it had not just learned the tuning set.\n",
    "| Set | Receipts | Total | Date | Name (close) |",
    "|---|---|---|---|---|",
    `| SROIE train, unseen | ${holdS.receipts} | ${cell(holdS.fields.total)} | ${cell(holdS.fields.date)} | ${cell(holdS.fields.vendor_close)} |`,
    `| CORD validation, unseen | ${holdC.receipts} | ${cell(holdC.fields.total)} | n/a | n/a |`,
    "",
  );
}

// Cost of every scored run.
const labels = ["tune-v1", "tune-v2", "tune-v3", "tune-v4", "hold-v4"]
  .flatMap((p) => [`${p}-sroie`, `${p}-cord`])
  .concat(["test-haiku-sroie", "test-haiku-cord", "test-sonnet5-sroie", "test-sonnet5-cord"]);
const scored = labels.map(load).filter((s): s is Summary => s !== null);
if (scored.length) {
  const total = scored.reduce((a, s) => a + cost(s), 0);
  const byModel = Object.entries(
    scored.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.model]: (acc[s.model] ?? 0) + cost(s) }), {}),
  );
  out.push(
    "## Cost of these runs\n",
    "Token counts come from the runs. Prices are the published per million token prices, with batch runs at half price.\n",
    "| Model | Cost (USD) |",
    "|---|---|",
    ...byModel.map(([m, c]) => `| ${m} | $${c.toFixed(2)} |`),
    `| Total | $${total.toFixed(2)} |`,
    "",
    "The four test runs on their own:\n",
    "| Run | Cost (USD) |",
    "|---|---|",
    ...scored.filter((s) => s.split === "test").map((s) => `| ${s.label} | $${cost(s).toFixed(2)} |`),
    "",
  );
}

writeFileSync("eval/results/summary.md", out.join("\n"));
console.log(out.join("\n"));
