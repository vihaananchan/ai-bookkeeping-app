"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCheck, RotateCw, Trash2 } from "lucide-react";
import { confirmMany, deleteExpense } from "@/app/(app)/expenses/actions";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dashboard";
import { formatGBP } from "@/lib/money";
import type { ExpenseRow } from "@/lib/expenses";
import { CATEGORY_LABELS, type Category } from "@/lib/extract/schema";

type Row = ExpenseRow & { stale: boolean };

function subtitle(row: Row): string {
  if (row.status === "failed") return row.error ?? "Could not read this receipt.";
  if (row.status === "processing" && row.stale) return "Reading took too long.";
  if (row.status === "processing") return "Reading the receipt";
  const label = CATEGORY_LABELS[row.category as Category] ?? row.category;
  return `${row.expense_date ? formatDate(row.expense_date) : "No date yet"} · ${label}`;
}

export function InboxList({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [retrying, setRetrying] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const readyIds = rows.filter((r) => r.status === "ready").map((r) => r.id);
  const chosen = readyIds.filter((id) => selected.has(id));

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function retry(id: string) {
    setRetrying(id);
    setMessage(null);
    const res = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expenseId: id }),
    });
    if (!res.ok) setMessage((await res.json().catch(() => ({}))).error ?? "Could not read the receipt.");
    setRetrying(null);
    router.refresh();
  }

  function remove(id: string) {
    startTransition(async () => {
      const result = await deleteExpense(id);
      if (result.error) setMessage(result.error);
      router.refresh();
    });
  }

  function confirmChosen() {
    startTransition(async () => {
      const result = await confirmMany(chosen);
      setSelected(new Set());
      setMessage(result.error ?? `${result.confirmed} confirmed.`);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {readyIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface px-4 py-3 text-sm">
          <span className="text-ink-2">{readyIds.length} passed every check.</span>
          <Button variant="secondary" size="sm" onClick={() => setSelected(new Set(readyIds))}>
            Select all
          </Button>
          <Button size="sm" onClick={confirmChosen} disabled={pending || chosen.length === 0}>
            <CheckCheck /> Confirm {chosen.length > 0 ? chosen.length : ""}
          </Button>
        </div>
      )}

      {message && (
        <p role="status" className="text-sm text-ink-2">
          {message}
        </p>
      )}

      <ul className="flex flex-col divide-y divide-line rounded-card border border-line bg-surface">
        {rows.map((row) => {
          const status = row.status === "processing" && row.stale ? "failed" : row.status;
          const readable = row.status === "needs_review" || row.status === "ready";
          const name = row.vendor ?? row.file_name ?? "Receipt";
          return (
            <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <input
                type="checkbox"
                aria-label={`Select ${name}`}
                disabled={row.status !== "ready"}
                checked={selected.has(row.id)}
                onChange={() => toggle(row.id)}
                className="size-4 accent-[var(--primary)] disabled:opacity-30"
              />
              <div className="min-w-0 flex-1 basis-48">
                {readable ? (
                  <Link href={`/expenses/${row.id}`} className="block truncate font-medium hover:underline">
                    {name}
                  </Link>
                ) : (
                  <p className="truncate font-medium">{name}</p>
                )}
                <p className="truncate text-sm text-ink-2">{subtitle(row)}</p>
              </div>
              <span className="num w-24 text-right text-sm">{formatGBP(row.total_pence)}</span>
              <div className="w-32">
                <StatusBadge status={status} />
              </div>
              <div className="flex gap-1">
                {status === "failed" && (
                  <Button variant="ghost" size="sm" onClick={() => retry(row.id)} disabled={retrying === row.id}>
                    <RotateCw /> Try again
                  </Button>
                )}
                <Button variant="ghost" size="icon" onClick={() => remove(row.id)} disabled={pending} aria-label={`Remove ${name}`}>
                  <Trash2 />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
