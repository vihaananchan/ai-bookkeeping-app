import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Minus } from "lucide-react";
import { CategoryBars } from "@/components/charts/category-bars";
import { TrendChart } from "@/components/charts/trend-chart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { addMonths, monthLabel, monthStart, parseMonth, summarise, type CategoryRow, type SalesRow } from "@/lib/dashboard";
import { todayInLondon } from "@/lib/extract/checks";
import { formatGBP } from "@/lib/money";
import { getSession } from "@/lib/workspace";

export const metadata: Metadata = { title: "Dashboard" };

function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-1 p-5">
        <span className="text-sm text-ink-2">{label}</span>
        <span className="num text-2xl font-semibold">{value}</span>
        {note && <span className="text-sm text-ink-2">{note}</span>}
      </CardContent>
    </Card>
  );
}

// Increases use rust and decreases use blue, with an arrow and a sign. Neither is "good" or "bad" by itself.
function Change({ pence, percent }: { pence: number; percent: number | null }) {
  if (pence === 0) {
    return (
      <span className="flex items-start gap-1.5">
        <Minus className="mt-0.5 size-4 shrink-0" /> No change on last month
      </span>
    );
  }
  const up = pence > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  const amount = `${up ? "+" : "-"}${formatGBP(Math.abs(pence))}${percent !== null ? ` (${up ? "+" : "-"}${Math.abs(percent).toFixed(0)}%)` : ""}`;
  return (
    <span className="flex items-start gap-1.5">
      <Icon className="mt-0.5 size-4 shrink-0" style={{ color: up ? "var(--chart-4)" : "var(--chart-1)" }} />
      <span>
        <span className="num text-ink">{amount}</span> on last month
      </span>
    </span>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { supabase, workspace } = await getSession();
  const thisMonth = todayInLondon().slice(0, 7);
  const month = parseMonth((await searchParams).month, thisMonth);

  const first = addMonths(month, -5);
  const [categoryRes, vendorRes, salesRes] = await Promise.all([
    supabase
      .from("monthly_category_spend")
      .select("month, category, total_pence, tax_pence, receipts")
      .gte("month", monthStart(first))
      .lte("month", monthStart(month))
      .overrideTypes<CategoryRow[]>(),
    supabase
      .from("monthly_vendor_spend")
      .select("vendor, vendor_normalised, total_pence, receipts")
      .eq("month", monthStart(month))
      .order("total_pence", { ascending: false })
      .limit(5),
    supabase
      .from("sales")
      .select("month, amount_pence")
      .gte("month", monthStart(first))
      .lte("month", monthStart(month))
      .overrideTypes<SalesRow[]>(),
  ]);

  const s = summarise({
    month,
    rows: categoryRes.data ?? [],
    sales: salesRes.data ?? [],
    vatRegistered: workspace.vat_registered,
  });
  const vendors = vendorRes.data ?? [];
  const nextMonth = addMonths(month, 1);
  const isFuture = nextMonth > thisMonth;

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="mt-1 text-sm text-ink-2">Confirmed receipts only. Receipts still in your inbox are not counted.</p>
        </div>
        <nav aria-label="Month" className="flex items-center gap-2">
          <Link href={`/dashboard?month=${addMonths(month, -1)}`} className={buttonVariants({ variant: "secondary", size: "icon" })} aria-label="Previous month">
            <ChevronLeft />
          </Link>
          <span className="w-36 text-center font-medium">{monthLabel(month)}</span>
          {isFuture ? (
            <span className={buttonVariants({ variant: "secondary", size: "icon" }) + " pointer-events-none opacity-40"} aria-hidden="true">
              <ChevronRight />
            </span>
          ) : (
            <Link href={`/dashboard?month=${nextMonth}`} className={buttonVariants({ variant: "secondary", size: "icon" })} aria-label="Next month">
              <ChevronRight />
            </Link>
          )}
        </nav>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Spent" value={formatGBP(s.spendPence)} note={<Change pence={s.changePence} percent={s.changePercent} />} />
        <Stat label="VAT paid" value={formatGBP(s.taxPence)} note={workspace.vat_registered ? "Counted as reclaimable" : "Counted as a cost"} />
        <Stat label="Receipts" value={s.receipts} note="confirmed this month" />
        <Stat
          label="Profit"
          value={s.profitPence === null ? "Not set" : formatGBP(s.profitPence)}
          note={
            s.profitPence === null ? (
              <Link href={`/sales?month=${month}`} className="text-primary underline underline-offset-2">
                Enter sales for {monthLabel(month)}
              </Link>
            ) : (
              "Sales minus costs"
            )
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Spending by category</CardTitle>
            <CardDescription>{monthLabel(month)}, including VAT</CardDescription>
          </CardHeader>
          <CardContent>
            <CategoryBars data={s.byCategory} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Last six months</CardTitle>
            <CardDescription>Spend, and sales where you have entered them</CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart trend={s.trend} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top businesses</CardTitle>
            <CardDescription>Where most of {monthLabel(month)} went</CardDescription>
          </CardHeader>
          <CardContent>
            {vendors.length === 0 ? (
              <p className="text-sm text-ink-2">Nothing confirmed this month.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="sr-only">
                  <tr>
                    <th scope="col">Business</th>
                    <th scope="col">Receipts</th>
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {vendors.map((v) => (
                    <tr key={v.vendor_normalised || v.vendor}>
                      <td className="py-2.5 pr-3">{v.vendor ?? "Unnamed"}</td>
                      <td className="num whitespace-nowrap py-2.5 pr-3 text-right text-ink-2">
                        {v.receipts} {v.receipts === 1 ? "receipt" : "receipts"}
                      </td>
                      <td className="num py-2.5 text-right font-medium">{formatGBP(v.total_pence)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Profit and loss</CardTitle>
            <CardDescription>{monthLabel(month)}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="flex flex-col divide-y divide-line text-sm">
              <div className="flex justify-between py-2.5">
                <dt className="text-ink-2">Sales</dt>
                <dd className="num">{s.salesPence === null ? "Not entered" : formatGBP(s.salesPence)}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-ink-2">Costs{workspace.vat_registered ? " (without VAT)" : ""}</dt>
                <dd className="num">{formatGBP(s.costPence)}</dd>
              </div>
              <div className="flex justify-between py-2.5 font-semibold">
                <dt>Profit</dt>
                <dd className="num">{s.profitPence === null ? "" : formatGBP(s.profitPence)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-ink-2">
              A simple view for your own planning. It is not a tax calculation.{" "}
              <Link href={`/sales?month=${month}`} className="text-primary underline underline-offset-2">
                Edit sales
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
