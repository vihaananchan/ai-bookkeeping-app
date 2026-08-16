"use client";

import { useActionState } from "react";
import { saveSales, type SalesState } from "@/app/(app)/sales/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { penceToDecimal } from "@/lib/money";

export function SalesRow({ month, label, amountPence, highlight }: { month: string; label: string; amountPence: number | null; highlight: boolean }) {
  const [state, action, pending] = useActionState<SalesState, FormData>(saveSales, undefined);

  return (
    <li className={highlight ? "bg-surface-2" : undefined}>
      <form action={action} className="flex flex-wrap items-center gap-3 px-4 py-3">
        <input type="hidden" name="month" value={month} />
        <label htmlFor={`sales-${month}`} className="w-36 text-sm font-medium">
          {label}
        </label>
        <div className="flex items-center gap-2">
          <span className="text-ink-2" aria-hidden="true">
            £
          </span>
          <Input
            id={`sales-${month}`}
            name="amount"
            inputMode="decimal"
            className="num w-36"
            defaultValue={amountPence === null ? "" : penceToDecimal(amountPence)}
            placeholder="0.00"
          />
        </div>
        <Button type="submit" variant="secondary" size="sm" disabled={pending}>
          Save
        </Button>
        {state?.error && (
          <span role="alert" className="text-sm text-critical">
            {state.error}
          </span>
        )}
        {state?.saved && (
          <span role="status" className="text-sm text-good">
            Saved
          </span>
        )}
      </form>
    </li>
  );
}
