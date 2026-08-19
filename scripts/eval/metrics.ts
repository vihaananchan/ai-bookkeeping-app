// Small helpers for the accuracy test: reading the labels, comparing, and confidence intervals.
// All pure functions, so they have unit tests.

// Wilson 95% interval for a share k out of n. Better than the plain formula when n is small or the share is near 0 or 1.
export function wilson(k: number, n: number, z = 1.96): { p: number; low: number; high: number } {
  if (n === 0) return { p: NaN, low: NaN, high: NaN };
  const p = k / n;
  const denom = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return { p, low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

// Amounts in the labels, as whole pence (or whole sen or rupiah times 100, the same scale the app uses).
//   "decimal"  one dot for decimals, commas for thousands: 1,234.50 (SROIE, Malaysian ringgit)
//   "grouped"  dots or commas are thousands marks unless exactly one or two digits follow the last one: 16.500 (CORD, rupiah)
export function parseLabelAmount(text: unknown, mode: "decimal" | "grouped"): number | null {
  if (typeof text !== "string") return null;
  const cleaned = text.replace(/[A-Za-z$£€\s]/g, "");
  if (!/\d/.test(cleaned)) return null;

  let normal: string;
  if (mode === "decimal") {
    normal = cleaned.replace(/,/g, "");
  } else {
    const last = cleaned.search(/[.,]\d{1,2}$/);
    normal = last >= 0 ? cleaned.slice(0, last).replace(/[.,]/g, "") + "." + cleaned.slice(last + 1) : cleaned.replace(/[.,]/g, "");
  }
  if (!/^-?\d+(\.\d+)?$/.test(normal)) return null;
  return Math.round(Number((Number(normal) * 100).toPrecision(12)));
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function iso(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  const text = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text ? text : null;
}

// Reads the date formats found in the SROIE labels. Day comes first, as it does on Malaysian receipts.
export function parseLabelDate(text: unknown): string | null {
  if (typeof text !== "string") return null;
  const t = text.toLowerCase();

  let m = t.match(/\b(\d{4})[/.\-](\d{1,2})[/.\-](\d{1,2})\b/);
  if (m) return iso(+m[1], +m[2], +m[3]);

  m = t.match(/\b(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4}|\d{2})\b/);
  if (m) return iso(+m[3], +m[2], +m[1]);

  m = t.match(/\b(\d{1,2})[\s\-/.]*([a-z]{3,4})[a-z]*[\s\-/.,]*(\d{4}|\d{2})\b/);
  if (m && MONTHS[m[2]]) return iso(+m[3], MONTHS[m[2]], +m[1]);

  m = t.match(/\b([a-z]{3,4})[a-z]*[\s\-/.]*(\d{1,2})[\s\-/.,]+(\d{4}|\d{2})\b/);
  if (m && MONTHS[m[1]]) return iso(+m[3], MONTHS[m[1]], +m[2]);

  return null;
}

export function levenshtein(a: string, b: string): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return prev[b.length];
}

// 1 for identical text, 0 for nothing in common.
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const longest = Math.max(a.length, b.length);
  return longest === 0 ? 1 : 1 - levenshtein(a, b) / longest;
}

export const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export type Item = { name: string; pence: number };

// Greedy one to one matching. An item matches when the amount is the same and the names are close.
export function matchItems(predicted: Item[], truth: Item[], minNameSimilarity = 0.8): number {
  const used = new Set<number>();
  let hits = 0;
  for (const t of truth) {
    let best = -1;
    let bestScore = 0;
    predicted.forEach((p, i) => {
      if (used.has(i) || p.pence !== t.pence) return;
      const score = similarity(plain(p.name), plain(t.name));
      if (score >= minNameSimilarity && score > bestScore) {
        best = i;
        bestScore = score;
      }
    });
    if (best >= 0) {
      used.add(best);
      hits++;
    }
  }
  return hits;
}
