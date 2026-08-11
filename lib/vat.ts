// UK VAT. Rates are whole percentages. All amounts are pence.

export const UK_VAT_RATES = [0, 5, 20] as const;

// How far the printed VAT may differ from the exact figure for a rate.
const TOLERANCE_PENCE = 1;
const TOLERANCE_POINTS = 0.5;

// VAT included in a gross price. Rounded to the nearest penny, half up.
// At 20% this is one sixth of the gross figure.
export function vatInGross(grossPence: number, ratePercent: number): number {
  return Math.round((grossPence * ratePercent) / (100 + ratePercent));
}

export type VatCheck =
  | { kind: "ok"; rate: number }
  | { kind: "mixed"; effectiveRate: number }
  | { kind: "wrong"; effectiveRate: number | null };

// Does the tax on a receipt fit one of the allowed rates?
// "mixed" means it sits between two rates, which happens when a receipt has items at different rates.
export function checkVat(totalPence: number, taxPence: number, rates: readonly number[] = UK_VAT_RATES): VatCheck {
  if (taxPence < 0 || taxPence > totalPence) return { kind: "wrong", effectiveRate: null };

  const netPence = totalPence - taxPence;
  const effectiveRate = netPence > 0 ? (taxPence / netPence) * 100 : null;

  for (const rate of rates) {
    const exact = vatInGross(totalPence, rate);
    const closeInPence = Math.abs(taxPence - exact) <= TOLERANCE_PENCE;
    const closeInPoints = effectiveRate !== null && Math.abs(effectiveRate - rate) <= TOLERANCE_POINTS;
    if (closeInPence || closeInPoints) return { kind: "ok", rate };
  }

  const top = Math.max(...rates);
  if (effectiveRate !== null && effectiveRate > 0 && effectiveRate < top) return { kind: "mixed", effectiveRate };
  return { kind: "wrong", effectiveRate };
}
