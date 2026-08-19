// Money is held as whole pence (integers). Never as floats.

// Rounding rule: round half up to the nearest penny, once, when the figure comes in.
// The toPrecision step removes binary float noise first, so 1.005 gives 101 and not 100.
export function toPence(amount: number): number {
  return Math.round(Number((amount * 100).toPrecision(12)));
}

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });

export function formatGBP(pence: number | null | undefined): string {
  if (pence === null || pence === undefined) return "";
  return gbp.format(pence / 100);
}

// "12.30" style, for CSV and form fields.
export function penceToDecimal(pence: number): string {
  const sign = pence < 0 ? "-" : "";
  const abs = Math.abs(pence);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

// Reads what a person typed into an amount box. Returns null when it is not a sensible amount.
export function parsePence(input: string): number | null {
  const cleaned = input.replace(/[£,\s]/g, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return toPence(Number(cleaned));
}

// Reads an amount as it is printed on a receipt, for example "12.50", "1,250.00" or "45.500".
// A dot or comma followed by exactly three digits is a thousands mark. One or two digits make it a decimal.
// Returns null when there is no usable number.
export function parseAmountText(text: string): number | null {
  const negative = /^\s*-|\(\s*[\d£$€]/.test(text);
  const s = text.replace(/[^\d.,]/g, "");
  if (!/\d/.test(s)) return null;

  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  let normal: string;
  if (last < 0) {
    normal = s;
  } else {
    const after = s.slice(last + 1);
    const before = s.slice(0, last).replace(/[.,]/g, "");
    normal = after.length === 3 ? before + after : `${before || "0"}.${after}`;
  }
  const value = Number(normal);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}
