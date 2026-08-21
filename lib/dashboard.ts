import type { Category } from "@/lib/extract/schema";
import { CATEGORIES } from "@/lib/extract/schema";

// Months are written "YYYY-MM" in the address bar and "YYYY-MM-01" in the database.
export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function parseMonth(value: string | undefined, fallback: string): string {
  return value && MONTH_PATTERN.test(value) ? value : fallback;
}

export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

export function monthStart(month: string): string {
  return `${month}-01`;
}

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthLabel(month: string, style: "long" | "short" = "long"): string {
  const [y, m] = month.split("-").map(Number);
  if (style === "short") return SHORT_MONTHS[m - 1];
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 1)));
}

// "2026-08-21" becomes "5 Dec 2026".
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${SHORT_MONTHS[m - 1]} ${y}`;
}

export type CategoryRow = { month: string; category: Category; total_pence: number; tax_pence: number; receipts: number };
export type SalesRow = { month: string; amount_pence: number };

export type Summary = {
  month: string;
  receipts: number;
  spendPence: number;
  taxPence: number;
  previousSpendPence: number;
  changePence: number;
  // null when last month had no spend, because a percentage of nothing means nothing
  changePercent: number | null;
  byCategory: { category: Category; totalPence: number; share: number }[];
  salesPence: number | null;
  costPence: number;
  profitPence: number | null;
  trend: { month: string; spendPence: number; salesPence: number | null }[];
};

// Turns the monthly rows into the figures on the dashboard. Only confirmed expenses are in the rows.
export function summarise(input: {
  month: string;
  rows: CategoryRow[];
  sales: SalesRow[];
  vatRegistered: boolean;
  trendMonths?: number;
}): Summary {
  const { month, rows, sales, vatRegistered } = input;
  const key = (r: { month: string }) => r.month.slice(0, 7);

  const inMonth = (m: string) => rows.filter((r) => key(r) === m);
  const sum = (list: CategoryRow[], field: "total_pence" | "tax_pence" | "receipts") => list.reduce((a, r) => a + Number(r[field]), 0);

  const current = inMonth(month);
  const spendPence = sum(current, "total_pence");
  const taxPence = sum(current, "tax_pence");
  const previousSpendPence = sum(inMonth(addMonths(month, -1)), "total_pence");

  const byCategory = CATEGORIES.map((category) => ({
    category,
    totalPence: sum(
      current.filter((r) => r.category === category),
      "total_pence",
    ),
  }))
    .filter((c) => c.totalPence > 0)
    .sort((a, b) => b.totalPence - a.totalPence)
    .map((c) => ({ ...c, share: spendPence > 0 ? c.totalPence / spendPence : 0 }));

  const salesFor = (m: string) => {
    const row = sales.find((s) => key(s) === m);
    return row ? Number(row.amount_pence) : null;
  };
  const salesPence = salesFor(month);

  // A VAT registered business gets the VAT back, so it is not a cost.
  const costPence = vatRegistered ? spendPence - taxPence : spendPence;

  const count = input.trendMonths ?? 6;
  const trend = Array.from({ length: count }, (_, i) => {
    const m = addMonths(month, i - (count - 1));
    return { month: m, spendPence: sum(inMonth(m), "total_pence"), salesPence: salesFor(m) };
  });

  return {
    month,
    receipts: sum(current, "receipts"),
    spendPence,
    taxPence,
    previousSpendPence,
    changePence: spendPence - previousSpendPence,
    changePercent: previousSpendPence > 0 ? ((spendPence - previousSpendPence) / previousSpendPence) * 100 : null,
    byCategory,
    salesPence,
    costPence,
    profitPence: salesPence === null ? null : salesPence - costPence,
    trend,
  };
}

// A round number just above the biggest value, so chart gridlines land on tidy figures.
export function niceMax(value: number): number {
  if (value <= 0) return 100;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (value <= step * magnitude) return step * magnitude;
  }
  return 10 * magnitude;
}
