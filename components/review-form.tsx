"use client";

import { useActionState } from "react";
import { BookmarkCheck } from "lucide-react";
import { saveExpense, type ReviewState } from "@/app/(app)/expenses/actions";
import { FlagList } from "@/components/flag-list";
import { StatusBadge, type ExpenseStatus } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { Flag } from "@/lib/extract/checks";
import { CATEGORIES, CATEGORY_LABELS, PAYMENT_LABELS, PAYMENT_METHODS } from "@/lib/extract/schema";
import { formatGBP, penceToDecimal } from "@/lib/money";

export type ReviewExpense = {
  id: string;
  status: ExpenseStatus;
  vendor: string | null;
  expense_date: string | null;
  currency: string;
  total_pence: number | null;
  tax_pence: number | null;
  payment_method: string | null;
  category: string;
  category_source: string;
  notes: string | null;
  flags: Flag[];
};

export type ReviewItem = { id: string; description: string; quantity: number | null; amount_pence: number };

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

export function ReviewForm({ expense, items }: { expense: ReviewExpense; items: ReviewItem[] }) {
  const [state, action, pending] = useActionState<ReviewState, FormData>(saveExpense, undefined);
  const confirmed = expense.status === "confirmed";
  const hasErrors = expense.flags.some((f) => f.severity === "error");

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={expense.id} />

      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{confirmed ? "Confirmed expense" : "Check this receipt"}</h2>
        <StatusBadge status={expense.status} />
      </div>

      <FlagList flags={expense.flags} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Business" htmlFor="vendor">
            <Input id="vendor" name="vendor" defaultValue={expense.vendor ?? ""} maxLength={120} />
          </Field>
        </div>
        <Field label="Date" htmlFor="expense_date">
          <Input id="expense_date" name="expense_date" type="date" defaultValue={expense.expense_date ?? ""} />
        </Field>
        <Field label="Payment method" htmlFor="payment_method">
          <Select id="payment_method" name="payment_method" defaultValue={expense.payment_method ?? ""}>
            <option value="">Not shown</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {PAYMENT_LABELS[m]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Total (including tax)" htmlFor="total">
          <Input
            id="total"
            name="total"
            inputMode="decimal"
            className="num"
            defaultValue={expense.total_pence === null ? "" : penceToDecimal(expense.total_pence)}
          />
        </Field>
        <Field label="Tax (VAT)" htmlFor="tax">
          <Input
            id="tax"
            name="tax"
            inputMode="decimal"
            className="num"
            defaultValue={expense.tax_pence === null ? "" : penceToDecimal(expense.tax_pence)}
          />
        </Field>
        <Field label="Currency" htmlFor="currency">
          <Input id="currency" name="currency" defaultValue={expense.currency} maxLength={3} className="uppercase" />
        </Field>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="category">Category</Label>
            {expense.category_source === "vendor_rule" && (
              <span className="inline-flex items-center gap-1 text-xs text-ink-2">
                <BookmarkCheck className="size-3.5" /> Remembered for this business
              </span>
            )}
          </div>
          <Select id="category" name="category" defaultValue={expense.category}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </Select>
          <p className="text-xs text-ink-2">If you change this, Docket uses it for this business from now on.</p>
        </div>
        <div className="sm:col-span-2">
          <Field label="Notes" htmlFor="notes">
            <Input id="notes" name="notes" defaultValue={expense.notes ?? ""} maxLength={500} />
          </Field>
        </div>
      </div>

      {items.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Items read from the receipt</h3>
          <ul className="divide-y divide-line rounded-card border border-line bg-surface-2 text-sm">
            {items.map((item) => (
              <li key={item.id} className="flex items-baseline justify-between gap-4 px-3 py-2">
                <span className="min-w-0 flex-1 truncate">
                  {item.quantity && item.quantity !== 1 ? `${item.quantity} x ` : ""}
                  {item.description || "Item"}
                </span>
                <span className="num">{formatGBP(item.amount_pence)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!confirmed && hasErrors && (
        <div className="flex items-start gap-3">
          <input id="override" name="override" type="checkbox" className="mt-1 size-4 accent-[var(--primary)]" />
          <Label htmlFor="override" className="font-normal text-ink-2">
            I have looked at the receipt and these figures are right.
          </Label>
        </div>
      )}

      {state?.error && (
        <p role="alert" className="text-sm text-critical">
          {state.error}
        </p>
      )}
      {state?.saved && (
        <p role="status" className="text-sm text-good">
          Saved.
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        {!confirmed && (
          <Button type="submit" name="intent" value="confirm" disabled={pending}>
            Confirm
          </Button>
        )}
        <Button type="submit" name="intent" value="save" variant={confirmed ? "primary" : "secondary"} disabled={pending}>
          {confirmed ? "Save changes" : "Save for later"}
        </Button>
      </div>
    </form>
  );
}
