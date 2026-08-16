import { monthLabel, niceMax, type Summary } from "@/lib/dashboard";
import { formatGBP } from "@/lib/money";

const W = 640;
const H = 240;
const PAD = { top: 12, right: 8, bottom: 28, left: 52 };

const compact = (pence: number) => {
  const pounds = pence / 100;
  if (pounds >= 1000) return `£${Number((pounds / 1000).toFixed(1))}k`;
  return `£${Math.round(pounds)}`;
};

// Spend and sales for the last six months. One y axis, thin bars, a legend for the two series.
export function TrendChart({ trend }: { trend: Summary["trend"] }) {
  const hasSales = trend.some((t) => t.salesPence !== null);
  const max = niceMax(Math.max(...trend.flatMap((t) => [t.spendPence, t.salesPence ?? 0])));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / trend.length;
  const barW = Math.min(18, slot / 3);
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1].map((f) => f * max);

  const summary = trend
    .map((t) => `${monthLabel(t.month, "short")}: spend ${formatGBP(t.spendPence)}${t.salesPence !== null ? `, sales ${formatGBP(t.salesPence)}` : ""}`)
    .join(". ");

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex items-center gap-4 text-xs text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-chart-1" /> Spend
        </span>
        {hasSales && (
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-chart-2" /> Sales
          </span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="w-full">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth="1" />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--ink-2)" className="num">
              {compact(t)}
            </text>
          </g>
        ))}
        {trend.map((t, i) => {
          const cx = PAD.left + slot * i + slot / 2;
          const spendX = hasSales ? cx - barW - 1 : cx - barW / 2;
          return (
            <g key={t.month}>
              {t.spendPence > 0 && <rect x={spendX} y={y(t.spendPence)} width={barW} height={y(0) - y(t.spendPence)} rx="2" fill="var(--chart-1)" />}
              {t.salesPence !== null && t.salesPence > 0 && (
                <rect x={cx + 1} y={y(t.salesPence)} width={barW} height={y(0) - y(t.salesPence)} rx="2" fill="var(--chart-2)" />
              )}
              <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--ink-2)">
                {monthLabel(t.month, "short")}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
