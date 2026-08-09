import type { Metadata } from "next";
import { InboxList } from "@/components/inbox-list";
import { UploadPanel } from "@/components/upload-panel";
import { isStale, type ExpenseRow } from "@/lib/expenses";
import { getSession } from "@/lib/workspace";

export const metadata: Metadata = { title: "Inbox" };

export default async function InboxPage() {
  const { supabase, workspace } = await getSession();

  const { data } = await supabase
    .from("expenses")
    .select("id, status, vendor, expense_date, currency, total_pence, tax_pence, category, file_name, error, created_at")
    .neq("status", "confirmed")
    .order("created_at", { ascending: false })
    .limit(200)
    .overrideTypes<ExpenseRow[]>();

  const rows = (data ?? []).map((row) => ({ ...row, stale: isStale(row.created_at) }));

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold">Inbox</h1>
        <p className="mt-1 text-sm text-ink-2">Receipts wait here until you have checked them.</p>
      </div>

      <UploadPanel workspaceId={workspace.id} />

      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold">Waiting for you ({rows.length})</h2>
        {rows.length === 0 ? (
          <p className="rounded-card border border-line bg-surface px-4 py-6 text-center text-sm text-ink-2">
            Nothing waiting. Add a receipt to get started.
          </p>
        ) : (
          <InboxList rows={rows} />
        )}
      </section>
    </div>
  );
}
