import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { ExportForm } from "@/components/export-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { formatDate } from "@/lib/dashboard";
import { filtersToQuery, PAGE_SIZE, parseFilters } from "@/lib/expense-query";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/extract/schema";
import { todayInLondon } from "@/lib/extract/checks";
import { formatGBP } from "@/lib/money";
import { getSession } from "@/lib/workspace";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseFilters(await searchParams);
  const { supabase } = await getSession();

  const from = (filters.page - 1) * PAGE_SIZE;
  let query = supabase
    .from("expenses")
    .select("id, vendor, expense_date, category, total_pence, tax_pence, notes", { count: "exact" })
    .eq("status", "confirmed")
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  if (filters.q) query = query.or(`vendor.ilike.%${filters.q}%,notes.ilike.%${filters.q}%`);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.from) query = query.gte("expense_date", filters.from);
  if (filters.to) query = query.lte("expense_date", filters.to);

  const { data, count } = await query;
  const rows = data ?? [];
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtering = Boolean(filters.q || filters.category || filters.from || filters.to);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Expenses</h1>
        <p className="mt-1 text-sm text-ink-2">Every confirmed receipt, newest first.</p>
      </div>

      <ExportForm thisMonth={todayInLondon().slice(0, 7)} />

      <form method="get" className="grid gap-3 rounded-card border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="q">Search</Label>
          <Input id="q" name="q" type="search" defaultValue={filters.q} placeholder="Business or note" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="category">Category</Label>
          <Select id="category" name="category" defaultValue={filters.category}>
            <option value="">All</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="from">From</Label>
          <Input id="from" name="from" type="date" defaultValue={filters.from} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="to">To</Label>
          <Input id="to" name="to" type="date" defaultValue={filters.to} />
        </div>
        <div className="flex gap-2">
          <Button type="submit">Filter</Button>
          {filtering && (
            <Link href="/expenses" className={buttonVariants({ variant: "ghost" })}>
              Clear
            </Link>
          )}
        </div>
      </form>

      {rows.length === 0 ? (
        <p className="rounded-card border border-line bg-surface px-4 py-8 text-center text-sm text-ink-2">
          {filtering ? "No expenses match these filters." : "No confirmed expenses yet. Confirm receipts in your inbox and they appear here."}
        </p>
      ) : (
        <div className="overflow-hidden rounded-card border border-line bg-surface">
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-surface-2 text-left text-xs text-ink-2">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Date</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Business</th>
                <th scope="col" className="hidden px-4 py-2.5 font-medium sm:table-cell">Category</th>
                <th scope="col" className="hidden px-4 py-2.5 text-right font-medium md:table-cell">VAT</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Total</th>
                <th scope="col" className="w-10 px-2 py-2.5">
                  <span className="sr-only">Receipt</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-surface-2">
                  <td className="num whitespace-nowrap px-4 py-3 text-ink-2">{formatDate(row.expense_date)}</td>
                  <td className="max-w-0 px-4 py-3">
                    <Link href={`/expenses/${row.id}`} className="block truncate font-medium hover:underline">
                      {row.vendor ?? "Unnamed"}
                    </Link>
                    {row.notes && <span className="block truncate text-xs text-ink-2">{row.notes}</span>}
                  </td>
                  <td className="hidden px-4 py-3 text-ink-2 sm:table-cell">{CATEGORY_LABELS[row.category as Category]}</td>
                  <td className="num hidden px-4 py-3 text-right text-ink-2 md:table-cell">{formatGBP(row.tax_pence)}</td>
                  <td className="num px-4 py-3 text-right font-medium">{formatGBP(row.total_pence)}</td>
                  <td className="px-2 py-3">
                    <Link href={`/expenses/${row.id}`} aria-label={`Open the receipt from ${row.vendor ?? "this business"}`} className="text-ink-3 hover:text-ink">
                      <FileText className="size-4" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > 0 && (
        <div className="flex items-center justify-between text-sm text-ink-2">
          <span>
            {total} {total === 1 ? "expense" : "expenses"}
          </span>
          {pages > 1 && (
            <div className="flex items-center gap-2">
              {filters.page > 1 ? (
                <Link href={`/expenses${filtersToQuery({ ...filters, page: filters.page - 1 })}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                  <ChevronLeft /> Previous
                </Link>
              ) : null}
              <span>
                Page {filters.page} of {pages}
              </span>
              {filters.page < pages ? (
                <Link href={`/expenses${filtersToQuery({ ...filters, page: filters.page + 1 })}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                  Next <ChevronRight />
                </Link>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
