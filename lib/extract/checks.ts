import { checkVat, UK_VAT_RATES } from "@/lib/vat";
import { formatGBP } from "@/lib/money";

export type FlagSeverity = "error" | "warning";
export type Flag = { code: string; severity: FlagSeverity; message: string };

export type CheckInput = {
  vendor: string | null;
  date: string | null; // YYYY-MM-DD
  currency: string | null;
  currencyAssumed?: boolean;
  documentType?: "receipt" | "invoice" | "other";
  totalPence: number | null;
  taxPence: number | null;
  subtotalPence?: number | null;
  itemPence: number[];
};

export type CheckContext = {
  today: string; // YYYY-MM-DD, in London
  // Set to null to skip a check, for example when testing on receipts from another country.
  expectedCurrency: string | null;
  vatRates: readonly number[] | null;
  duplicateOf?: string | null;
};

export const DEFAULT_CONTEXT = { expectedCurrency: "GBP", vatRates: UK_VAT_RATES } as const;

// Items may differ from the total by this much before it is flagged. Five pence.
export const SUM_TOLERANCE_PENCE = 5;

const close = (a: number, b: number) => Math.abs(a - b) <= SUM_TOLERANCE_PENCE;

export function todayInLondon(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now);
}

function monthsBefore(isoDate: string, months: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

// The checks the app runs on every receipt. Pure: same input, same flags.
export function runChecks(input: CheckInput, ctx: CheckContext): Flag[] {
  const flags: Flag[] = [];
  const add = (code: string, severity: FlagSeverity, message: string) => flags.push({ code, severity, message });

  if (input.documentType === "other") {
    add("not_a_receipt", "error", "This does not look like a receipt or an invoice.");
  }

  if (!input.vendor) add("vendor_missing", "warning", "No business name found.");

  // Total
  const total = input.totalPence;
  if (total === null) add("total_missing", "error", "No total found.");
  else if (total === 0) add("total_zero", "error", "The total is zero.");

  // Items against total
  if (total !== null && total > 0) {
    const tax = input.taxPence;
    if (input.itemPence.length > 0) {
      const sum = input.itemPence.reduce((a, b) => a + b, 0);
      const fits =
        close(sum, total) ||
        (tax !== null && close(sum + tax, total)) ||
        (input.subtotalPence != null && close(sum, input.subtotalPence));
      if (!fits) {
        add("items_total", "error", `The items add up to ${formatGBP(sum)} but the total is ${formatGBP(total)}.`);
      }
    }

    // The printed subtotal may be before tax or may already include it, as on many shop receipts.
    if (input.subtotalPence != null && tax !== null && !close(input.subtotalPence + tax, total) && !close(input.subtotalPence, total)) {
      add(
        "subtotal_tax_total",
        "error",
        `Subtotal ${formatGBP(input.subtotalPence)} plus tax ${formatGBP(tax)} is not the total ${formatGBP(total)}.`,
      );
    }

    // Tax against the rate
    if (tax !== null && ctx.vatRates) {
      const vat = checkVat(total, tax, ctx.vatRates);
      if (vat.kind === "wrong") {
        add("vat_rate", "error", "The VAT does not fit 20%, 5% or 0%.");
      } else if (vat.kind === "mixed") {
        add("vat_mixed", "warning", `The VAT is about ${vat.effectiveRate.toFixed(1)}% of the net amount. This can happen when items have different rates.`);
      }
    }
  }

  // Date
  if (!input.date) {
    add("date_missing", "error", "No valid date found.");
  } else if (input.date > ctx.today) {
    add("date_future", "error", "The date is in the future.");
  } else if (input.date < monthsBefore(ctx.today, 12)) {
    add("date_old", "warning", "The date is more than 12 months ago.");
  }

  // Currency
  if (ctx.expectedCurrency && input.currency && input.currency !== ctx.expectedCurrency) {
    add("currency", "error", `The currency is ${input.currency}. Docket totals are in ${ctx.expectedCurrency}.`);
  } else if (input.currencyAssumed) {
    add("currency_assumed", "warning", "No currency was shown, so pounds are assumed.");
  }

  if (ctx.duplicateOf) {
    add("duplicate", "warning", "Another expense has the same business, date and total.");
  }

  return flags;
}
