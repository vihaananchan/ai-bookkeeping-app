import { toPence } from "@/lib/money";
import type { Extraction } from "./schema";

// Returns the date as YYYY-MM-DD if it is a real calendar date, otherwise null.
export function validIsoDate(value: string | null | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return null;
  return value;
}

function penceOrNull(amount: number | null): number | null {
  return amount === null || !Number.isFinite(amount) ? null : toPence(amount);
}

// Converts what the model returned into the columns that are stored.
export function extractionToRow(e: Extraction) {
  const total = penceOrNull(e.total);
  const tax = penceOrNull(e.tax);
  return {
    vendor: e.vendor?.trim() || null,
    expense_date: validIsoDate(e.date),
    currency: e.currency && /^[A-Za-z]{3}$/.test(e.currency) ? e.currency.toUpperCase() : "GBP",
    total_pence: total !== null && total >= 0 ? total : null,
    tax_pence: tax !== null && tax >= 0 ? tax : null,
    payment_method: e.payment_method,
    category: e.category,
  };
}

export function extractionToItems(e: Extraction) {
  return e.items
    .filter((item) => Number.isFinite(item.amount))
    .map((item, position) => ({
      position,
      description: item.description.trim().slice(0, 200),
      quantity: item.quantity,
      amount_pence: toPence(item.amount),
    }));
}
