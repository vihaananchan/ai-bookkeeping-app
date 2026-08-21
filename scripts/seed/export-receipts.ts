// Writes some of the made-up demo receipts to demo/receipts as JPEG files, so the repo has samples to try.
// The same seed always gives the same files.
// Usage: npx tsx scripts/seed/export-receipts.ts [--all]
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BUSINESSES, buildExpenses, type DemoExpense } from "./demo-data";
import { renderReceipt } from "./render";

const TODAY = "2026-08-21";
const SEED = 7;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// A spread of layouts and VAT cases: a till receipt, a net invoice, a rent invoice with no VAT, a mixed rate receipt,
// and the two planted problems.
function pick(all: DemoExpense[]): DemoExpense[] {
  const chosen = new Set<DemoExpense>();
  const first = (test: (e: DemoExpense) => boolean) => {
    const found = all.find((e) => test(e) && !chosen.has(e));
    if (found) chosen.add(found);
  };
  first((e) => e.vendor.layout === "till" && e.vatLines.length === 1 && e.flaw === "none");
  first((e) => e.vendor.layout === "till" && e.vatLines.length === 0 && e.flaw === "none");
  first((e) => e.vendor.layout === "invoice" && e.vendor.basis === "net" && e.flaw === "none");
  first((e) => e.vendor.basis === "none" && e.vendor.category === "rent");
  first((e) => e.vendor.category === "salaries");
  first((e) => e.flaw === "total_off");
  first((e) => e.flaw === "duplicate");
  return [...chosen];
}

async function main() {
  const everything = process.argv.includes("--all");
  for (const business of BUSINESSES) {
    const dir = path.join("demo", "receipts", business.key);
    mkdirSync(dir, { recursive: true });
    const all = buildExpenses(business, TODAY, SEED);
    const list = everything ? all : pick(all);
    for (const e of list) {
      const name = `${e.date}-${slug(e.vendor.name)}${e.flaw === "none" ? "" : `-${e.flaw.replace("_", "-")}`}.jpg`;
      writeFileSync(path.join(dir, name), await renderReceipt(e, business.name));
    }
    console.log(`${business.key}: ${list.length} files in ${dir}`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
