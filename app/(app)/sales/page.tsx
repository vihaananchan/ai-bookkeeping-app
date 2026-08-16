import type { Metadata } from "next";
import { SalesRow } from "@/components/sales-row";
import { addMonths, monthLabel, monthStart, parseMonth } from "@/lib/dashboard";
import { todayInLondon } from "@/lib/extract/checks";
import { getSession } from "@/lib/workspace";

export const metadata: Metadata = { title: "Sales" };

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { supabase } = await getSession();
  const thisMonth = todayInLondon().slice(0, 7);
  const focus = parseMonth((await searchParams).month, thisMonth);

  const months = Array.from({ length: 12 }, (_, i) => addMonths(thisMonth, -i));
  const { data } = await supabase
    .from("sales")
    .select("month, amount_pence")
    .gte("month", monthStart(months[months.length - 1]));

  const amounts = new Map((data ?? []).map((row) => [String(row.month).slice(0, 7), Number(row.amount_pence)]));

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Sales</h1>
        <p className="mt-1 text-sm text-ink-2">
          Enter what the business took each month, and the dashboard shows profit. Use the total before any costs are taken off.
        </p>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {months.map((m) => (
          <SalesRow key={m} month={m} label={monthLabel(m)} amountPence={amounts.get(m) ?? null} highlight={m === focus} />
        ))}
      </ul>
    </div>
  );
}
