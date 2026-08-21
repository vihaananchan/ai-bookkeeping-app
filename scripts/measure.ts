// Reads the made-up demo receipts with the app's own reader, one at a time, and records
//   1. how long each one takes, and
//   2. how often each field matches what the receipt was generated from.
// Writes eval/results/demo-reading.json and eval/results/demo-reading.csv.
//
// Usage: npx tsx --env-file=.env.local scripts/measure.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { DEFAULT_CONTEXT, runChecks } from "@/lib/extract/checks";
import { DEFAULT_MODEL, readReceipt } from "@/lib/extract/read";
import { toPence } from "@/lib/money";
import { normaliseVendor } from "@/lib/vendors";
import { BUSINESSES, buildExpenses, truthOf } from "./seed/demo-data";
import { renderReceipt } from "./seed/render";
import { wilson } from "./eval/metrics";

// A fixed date, so the same receipts are made every time.
const TODAY = "2026-08-21";
const SEED = 7;

const share = (k: number, n: number) => ({ k, n, ...wilson(k, n) });
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const percentile = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.ceil(p * xs.length) - 1)];

async function main() {
  const rows: Record<string, string | number>[] = [];
  const ms: number[] = [];
  let tokensIn = 0;
  let tokensOut = 0;
  const hits = { vendor: 0, date: 0, total: 0, tax: 0, items: 0, category: 0, payment: 0 };
  let flawedCaught = 0;
  let flawedTotal = 0;
  let cleanFlagged = 0;
  let cleanTotal = 0;

  for (const business of BUSINESSES) {
    for (const [index, e] of buildExpenses(business, TODAY, SEED).entries()) {
      const truth = truthOf(e);
      const image = await renderReceipt(e, business.name);

      const started = Date.now();
      const result = await readReceipt({ bytes: image, mime: "image/jpeg" });
      const elapsed = Date.now() - started;
      ms.push(elapsed);
      tokensIn += result.inputTokens;
      tokensOut += result.outputTokens;

      const r = result.extraction;
      const ok = {
        vendor: normaliseVendor(r.vendor) === normaliseVendor(truth.vendor),
        date: r.date === truth.date,
        total: r.total !== null && toPence(r.total) === truth.total,
        // A receipt with no VAT line should read as no tax, so null and 0 both count.
        tax: truth.tax === null ? r.tax === null || r.tax === 0 : r.tax !== null && toPence(r.tax) === truth.tax,
        items:
          JSON.stringify(r.items.map((i) => toPence(i.amount)).sort((a, b) => a - b)) ===
          JSON.stringify(truth.items.map((i) => i.amount).sort((a, b) => a - b)),
        category: r.category === truth.category,
        payment: r.payment_method === truth.payment,
      };
      for (const k of Object.keys(hits) as (keyof typeof hits)[]) if (ok[k]) hits[k]++;

      const flags = runChecks(
        {
          vendor: r.vendor,
          date: r.date,
          currency: r.currency ?? "GBP",
          totalPence: r.total === null ? null : toPence(r.total),
          taxPence: r.tax === null ? null : toPence(r.tax),
          subtotalPence: r.subtotal === null ? null : toPence(r.subtotal),
          itemPence: r.items.map((i) => toPence(i.amount)),
        },
        { ...DEFAULT_CONTEXT, today: TODAY },
      );
      const errors = flags.filter((f) => f.severity === "error");
      if (e.flaw === "total_off") {
        flawedTotal++;
        if (errors.length > 0) flawedCaught++;
      } else {
        cleanTotal++;
        if (errors.length > 0) cleanFlagged++;
      }

      rows.push({ id: `${business.key}-${String(index).padStart(2, "0")}`, ms: elapsed, ...Object.fromEntries(Object.entries(ok).map(([k, v]) => [k, v ? 1 : 0])), planted_problem: e.flaw, error_flags: errors.length });
      process.stdout.write(`\r${rows.length}`);
    }
  }
  process.stdout.write("\n");

  const n = rows.length;
  const summary = {
    model: DEFAULT_MODEL,
    receipts: n,
    note: "Made-up UK receipts and invoices drawn by scripts/seed/render.ts. Not photographs. Read one at a time.",
    fields: Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, share(v, n)])),
    checks: {
      plantedTotalProblemsCaught: share(flawedCaught, flawedTotal),
      correctReceiptsFlaggedAsError: share(cleanFlagged, cleanTotal),
    },
    seconds: {
      median: median(ms) / 1000,
      mean: ms.reduce((a, b) => a + b, 0) / n / 1000,
      p90: percentile(ms, 0.9) / 1000,
      fastest: Math.min(...ms) / 1000,
      slowest: Math.max(...ms) / 1000,
      firstReceipt: ms[0] / 1000,
    },
    tokens: { input: tokensIn, output: tokensOut },
  };

  mkdirSync("eval/results", { recursive: true });
  writeFileSync("eval/results/demo-reading.json", JSON.stringify(summary, null, 2) + "\n");
  const header = Object.keys(rows[0]).join(",");
  writeFileSync("eval/results/demo-reading.csv", [header, ...rows.map((r) => Object.values(r).join(","))].join("\n") + "\n");
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
