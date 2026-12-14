"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { evaluateExpense } from "@/lib/extract/evaluate";
import { validIsoDate } from "@/lib/extract/map";
import { CATEGORIES, PAYMENT_METHODS } from "@/lib/extract/schema";
import { parsePence, toPence } from "@/lib/money";
import { rememberVendorCategory } from "@/lib/vendor-rules";
import { normaliseVendor } from "@/lib/vendors";
import { getSession } from "@/lib/workspace";

export type ReviewState = { error?: string; saved?: boolean } | undefined;

const idSchema = z.uuid();

// Deletes an expense and its file. Row level security stops anyone deleting another business's rows.
export async function deleteExpense(id: string) {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { error: "Not found." };

  const { supabase } = await getSession();
  const { data: expense } = await supabase.from("expenses").select("file_path").eq("id", parsed.data).maybeSingle();
  if (!expense) return { error: "Not found." };

  await supabase.storage.from("receipts").remove([expense.file_path]);
  // Row level security skips rows the user may not change without an error, so an empty result means nothing was deleted.
  const { data: deleted, error } = await supabase.from("expenses").delete().eq("id", parsed.data).select("id");
  if (error || !deleted?.length) return { error: "Could not delete. Try again." };

  revalidatePath("/inbox");
  revalidatePath("/expenses");
  return {};
}

const amount = (label: string, required: boolean) =>
  z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (value === "") {
        if (required) ctx.addIssue({ code: "custom", message: `Enter the ${label}.` });
        return null;
      }
      const pence = parsePence(value);
      if (pence === null || pence < 0) {
        ctx.addIssue({ code: "custom", message: `The ${label} is not a valid amount.` });
        return z.NEVER;
      }
      return pence;
    });

const reviewSchema = z.object({
  id: z.uuid(),
  intent: z.enum(["save", "confirm"]),
  vendor: z.string().trim().max(120),
  expense_date: z.string().trim(),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use a three letter currency code, such as GBP."),
  total: amount("total", true),
  tax: amount("tax", false),
  payment_method: z.union([z.enum(PAYMENT_METHODS), z.literal("")]),
  category: z.enum(CATEGORIES),
  notes: z.string().trim().max(500),
  override: z.boolean(),
});

// Saves the review form. "confirm" also moves the expense into the books.
export async function saveExpense(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const parsed = reviewSchema.safeParse({
    id: formData.get("id"),
    intent: formData.get("intent"),
    vendor: formData.get("vendor") ?? "",
    expense_date: formData.get("expense_date") ?? "",
    currency: formData.get("currency") ?? "",
    total: formData.get("total") ?? "",
    tax: formData.get("tax") ?? "",
    payment_method: formData.get("payment_method") ?? "",
    category: formData.get("category"),
    notes: formData.get("notes") ?? "",
    override: formData.get("override") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const input = parsed.data;

  const date = input.expense_date === "" ? null : validIsoDate(input.expense_date);
  if (input.expense_date !== "" && !date) return { error: "The date is not valid." };

  const { supabase } = await getSession();
  const { data: current } = await supabase
    .from("expenses")
    .select("id, workspace_id, status, category, category_source, raw_extraction")
    .eq("id", input.id)
    .maybeSingle();
  if (!current) return { error: "This expense no longer exists." };

  const { data: items } = await supabase.from("expense_items").select("amount_pence").eq("expense_id", input.id);

  // The printed subtotal only makes sense next to the printed total and tax.
  // Once the owner has changed either figure, the old subtotal no longer applies.
  const raw = current.raw_extraction as { total?: number | null; tax?: number | null; subtotal?: number | null } | null;
  const readTotal = raw?.total != null ? toPence(raw.total) : null;
  const readTax = raw?.tax != null ? toPence(raw.tax) : null;
  const figuresEdited = input.total !== readTotal || input.tax !== readTax;

  const evaluation = await evaluateExpense(supabase, {
    id: input.id,
    workspaceId: current.workspace_id,
    vendor: input.vendor || null,
    date,
    currency: input.currency,
    totalPence: input.total,
    taxPence: input.tax,
    itemPence: (items ?? []).map((i) => Number(i.amount_pence)),
    raw: figuresEdited && raw ? { ...raw, subtotal: null } : raw,
  });

  const confirming = input.intent === "confirm";
  const wasConfirmed = current.status === "confirmed";
  const blocking = evaluation.flags.filter((f) => f.severity === "error");

  if (confirming || wasConfirmed) {
    if (input.currency !== "GBP") return { error: "Docket totals are in pounds. Enter the amounts in GBP, or remove this receipt." };
    if (input.total === null || !date) return { error: "A total and a date are needed before this can be confirmed." };
  }
  if (confirming && blocking.length > 0 && !input.override) {
    return { error: "Some checks failed. Fix the figures, or tick the box to say they are right." };
  }

  const status = confirming || wasConfirmed ? "confirmed" : evaluation.status;
  const categoryChanged = input.category !== current.category;

  const { data: saved, error } = await supabase
    .from("expenses")
    .update({
      vendor: input.vendor || null,
      vendor_normalised: normaliseVendor(input.vendor),
      expense_date: date,
      currency: input.currency,
      total_pence: input.total,
      tax_pence: input.tax,
      payment_method: input.payment_method || null,
      category: input.category,
      category_source: categoryChanged ? "user" : current.category_source,
      notes: input.notes || null,
      flags: evaluation.flags,
      status,
      confirmed_at: status === "confirmed" && !wasConfirmed ? new Date().toISOString() : undefined,
    })
    .eq("id", input.id)
    .select("id");
  if (error || !saved?.length) return { error: "Could not save. Try again." };

  // A corrected category is remembered for this business.
  if (categoryChanged && input.vendor) {
    await rememberVendorCategory(supabase, current.workspace_id, input.vendor, input.category, input.id);
  }

  revalidatePath("/inbox");
  revalidatePath("/expenses");
  if (confirming) redirect("/inbox");
  return { saved: true };
}

// Confirms every selected receipt that is ready. Receipts with open problems are skipped.
export async function confirmMany(ids: string[]) {
  const parsed = z.array(z.uuid()).max(200).safeParse(ids);
  if (!parsed.success || parsed.data.length === 0) return { confirmed: 0 };

  const { supabase } = await getSession();
  const { data, error } = await supabase
    .from("expenses")
    .update({ status: "confirmed", confirmed_at: new Date().toISOString() })
    .in("id", parsed.data)
    .eq("status", "ready")
    .select("id");
  if (error || (data ?? []).length === 0) return { confirmed: 0, error: "Could not confirm. Try again." };

  revalidatePath("/inbox");
  revalidatePath("/expenses");
  return { confirmed: data?.length ?? 0 };
}

export async function forgetVendor(id: string) {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { error: "Not found." };

  const { supabase } = await getSession();
  const { data, error } = await supabase.from("vendors").delete().eq("id", parsed.data).select("id");
  if (error || !data?.length) return { error: "Could not remove it. Try again." };

  revalidatePath("/settings");
  return {};
}
