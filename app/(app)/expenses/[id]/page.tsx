import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { DeleteButton } from "@/components/delete-button";
import { ReviewForm, type ReviewExpense, type ReviewItem } from "@/components/review-form";
import { getSession } from "@/lib/workspace";

export const metadata: Metadata = { title: "Check receipt" };

export default async function ExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getSession();

  const { data: expense } = await supabase
    .from("expenses")
    .select(
      "id, status, vendor, expense_date, currency, total_pence, tax_pence, payment_method, category, category_source, notes, flags, file_path, file_name, mime_type, error",
    )
    .eq("id", id)
    .maybeSingle();
  if (!expense) notFound();

  const [{ data: items }, { data: signed }] = await Promise.all([
    supabase
      .from("expense_items")
      .select("id, description, quantity, amount_pence")
      .eq("expense_id", id)
      .order("position"),
    // A short lived link to the private file. It stops working after ten minutes.
    supabase.storage.from("receipts").createSignedUrl(expense.file_path, 600),
  ]);

  const isPdf = expense.mime_type === "application/pdf";
  const backHref = expense.status === "confirmed" ? "/expenses" : "/inbox";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm text-ink-2 hover:text-ink">
          <ArrowLeft className="size-4" /> {expense.status === "confirmed" ? "All expenses" : "Inbox"}
        </Link>
        <DeleteButton id={expense.id} redirectTo={backHref} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-label="Original receipt" className="flex flex-col gap-2 lg:sticky lg:top-6 lg:self-start">
          <div className="overflow-hidden rounded-card border border-line bg-surface-2">
            {signed?.signedUrl ? (
              isPdf ? (
                <iframe src={signed.signedUrl} title="Receipt PDF" className="h-[70vh] w-full" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={signed.signedUrl} alt={`Receipt ${expense.file_name ?? ""}`} className="mx-auto max-h-[75vh] w-auto object-contain" />
              )
            ) : (
              <p className="p-6 text-sm text-ink-2">The file could not be loaded.</p>
            )}
          </div>
          {signed?.signedUrl && (
            <a
              href={signed.signedUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-primary underline underline-offset-2"
            >
              Open the original <ExternalLink className="size-3.5" />
            </a>
          )}
        </section>

        <section className="rounded-card border border-line bg-surface p-5">
          {expense.status === "failed" ? (
            <p className="text-sm text-critical">{expense.error ?? "This receipt could not be read."}</p>
          ) : expense.status === "processing" ? (
            <p className="text-sm text-ink-2">This receipt is still being read. Refresh in a moment.</p>
          ) : (
            <ReviewForm
              key={`${expense.id}-${expense.status}`}
              expense={expense as ReviewExpense}
              items={(items ?? []) as ReviewItem[]}
            />
          )}
        </section>
      </div>
    </div>
  );
}
