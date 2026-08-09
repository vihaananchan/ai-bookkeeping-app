"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCw, Trash2 } from "lucide-react";
import { deleteExpense } from "@/app/(app)/expenses/actions";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { formatGBP } from "@/lib/money";
import type { ExpenseRow } from "@/lib/expenses";

type Row = ExpenseRow & { stale: boolean };

function subtitle(row: Row): string {
  if (row.status === "failed") return row.error ?? "Could not read this receipt.";
  if (row.status === "processing" && row.stale) return "Reading took too long.";
  return row.expense_date ?? "No date yet";
}

export function InboxList({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [retrying, setRetrying] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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

  return (
    <div className="flex flex-col gap-2">
      {message && (
        <p role="alert" className="text-sm text-critical">
          {message}
        </p>
      )}
      <ul className="flex flex-col divide-y divide-line rounded-card border border-line bg-surface">
        {rows.map((row) => {
          const status = row.status === "processing" && row.stale ? "failed" : row.status;
          const canRetry = status === "failed";
          return (
            <li key={row.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate font-medium">{row.vendor ?? row.file_name ?? "Receipt"}</p>
                <p className="truncate text-sm text-ink-2">{subtitle(row)}</p>
              </div>
              <span className="num w-24 text-right text-sm">{formatGBP(row.total_pence)}</span>
              <StatusBadge status={status} />
              <div className="flex gap-1">
                {canRetry && (
                  <Button variant="ghost" size="sm" onClick={() => retry(row.id)} disabled={retrying === row.id}>
                    <RotateCw /> Try again
                  </Button>
                )}
                <Button variant="ghost" size="icon" onClick={() => remove(row.id)} disabled={pending} aria-label="Remove this receipt">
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
