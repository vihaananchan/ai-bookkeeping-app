import { CATEGORY_LABELS } from "@/lib/extract/schema";
import { formatGBP } from "@/lib/money";
import type { Summary } from "@/lib/dashboard";

// One colour, because the category is named on the row. Labels sit on the bars.
export function CategoryBars({ data }: { data: Summary["byCategory"] }) {
  if (data.length === 0) return <p className="text-sm text-ink-2">No confirmed spending this month.</p>;
  const max = Math.max(...data.map((d) => d.totalPence));

  return (
    <ul className="flex flex-col gap-3">
      {data.map((d) => (
        <li key={d.category} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span>{CATEGORY_LABELS[d.category]}</span>
            <span className="num text-ink-2">
              <span className="text-ink">{formatGBP(d.totalPence)}</span> · {Math.round(d.share * 100)}%
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-2" aria-hidden="true">
            <div className="h-full rounded-full bg-chart-1" style={{ width: `${Math.max(2, (d.totalPence / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
