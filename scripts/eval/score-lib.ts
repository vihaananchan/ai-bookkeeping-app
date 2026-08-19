import { runChecks } from "@/lib/extract/checks";
import { toPence } from "@/lib/money";
import type { Extraction } from "@/lib/extract/schema";
import { normaliseVendor } from "@/lib/vendors";
import { matchItems, parseLabelAmount, parseLabelDate, similarity, type Item } from "./metrics";

export type Dataset = "sroie" | "cord";

// A field can be right, wrong, or not in the labels for that receipt (null). Null is left out of the counts.
export type Score = {
  vendorExact: boolean | null;
  vendorClose: boolean | null;
  date: boolean | null;
  total: boolean | null;
  subtotal: boolean | null;
  tax: boolean | null;
  itemsHit: number | null;
  itemsPredicted: number | null;
  itemsTruth: number | null;
  // Did the arithmetic checks raise a flag on this receipt?
  flagged: boolean;
};

const penceOrNull = (n: number | null) => (n === null || !Number.isFinite(n) ? null : toPence(n));

// The checks that look at the figures, as they would run on a UK receipt but without the UK only rules.
const ARITHMETIC_CODES = new Set(["total_missing", "total_zero", "items_total", "subtotal_tax_total"]);

export function arithmeticFlagged(e: Extraction): boolean {
  const flags = runChecks(
    {
      vendor: e.vendor,
      date: e.date,
      currency: e.currency,
      documentType: e.document_type,
      totalPence: penceOrNull(e.total),
      taxPence: penceOrNull(e.tax),
      subtotalPence: penceOrNull(e.subtotal),
      itemPence: e.items.map((i) => toPence(i.amount)),
    },
    { today: "2099-01-01", expectedCurrency: null, vatRates: null },
  );
  return flags.some((f) => ARITHMETIC_CODES.has(f.code));
}

type SroieLabel = { company?: string; date?: string; total?: string };

function scoreSroie(gt: SroieLabel, e: Extraction | null): Score {
  const truthDate = parseLabelDate(gt.date);
  const truthTotal = parseLabelAmount(gt.total, "decimal");
  const truthVendor = normaliseVendor(gt.company);

  const vendor = normaliseVendor(e?.vendor);
  return {
    vendorExact: truthVendor ? vendor === truthVendor : null,
    vendorClose: truthVendor ? similarity(vendor, truthVendor) >= 0.9 : null,
    date: truthDate ? e?.date === truthDate : null,
    total: truthTotal !== null ? penceOrNull(e?.total ?? null) === truthTotal : null,
    subtotal: null,
    tax: null,
    itemsHit: null,
    itemsPredicted: null,
    itemsTruth: null,
    flagged: e ? arithmeticFlagged(e) : true,
  };
}

// Some labels hold the name as a list of strings.
type CordMenuItem = { nm?: string | string[]; price?: string };
type CordLabel = {
  menu?: CordMenuItem | CordMenuItem[];
  sub_total?: { subtotal_price?: string; tax_price?: string };
  total?: { total_price?: string };
};

export function cordItems(gt: CordLabel): Item[] {
  const menu = Array.isArray(gt.menu) ? gt.menu : gt.menu ? [gt.menu] : [];
  return menu.flatMap((m) => {
    const pence = parseLabelAmount(m.price, "grouped");
    const name = Array.isArray(m.nm) ? m.nm.join(" ") : m.nm;
    return name && pence !== null ? [{ name, pence }] : [];
  });
}

function scoreCord(gt: CordLabel, e: Extraction | null): Score {
  const truthTotal = parseLabelAmount(gt.total?.total_price, "grouped");
  const truthSubtotal = parseLabelAmount(gt.sub_total?.subtotal_price, "grouped");
  const truthTax = parseLabelAmount(gt.sub_total?.tax_price, "grouped");
  const truthItems = cordItems(gt);
  const predicted: Item[] = (e?.items ?? []).map((i) => ({ name: i.description, pence: toPence(i.amount) }));

  return {
    vendorExact: null,
    vendorClose: null,
    date: null,
    total: truthTotal !== null ? penceOrNull(e?.total ?? null) === truthTotal : null,
    subtotal: truthSubtotal !== null ? penceOrNull(e?.subtotal ?? null) === truthSubtotal : null,
    tax: truthTax !== null ? penceOrNull(e?.tax ?? null) === truthTax : null,
    itemsHit: truthItems.length > 0 ? matchItems(predicted, truthItems) : null,
    itemsPredicted: truthItems.length > 0 ? predicted.length : null,
    itemsTruth: truthItems.length > 0 ? truthItems.length : null,
    flagged: e ? arithmeticFlagged(e) : true,
  };
}

// A receipt the model could not read at all is scored as wrong on every field, so nothing is dropped.
export function scoreRecord(dataset: Dataset, gt: unknown, extraction: Extraction | null): Score {
  return dataset === "sroie" ? scoreSroie(gt as SroieLabel, extraction) : scoreCord(gt as CordLabel, extraction);
}
