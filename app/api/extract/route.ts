import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ExtractionError, readReceipt } from "@/lib/extract/read";
import { extractionToItems, extractionToRow } from "@/lib/extract/map";
import { evaluateExpense } from "@/lib/extract/evaluate";
import { chooseCategory } from "@/lib/categories";
import { findVendorRule } from "@/lib/vendor-rules";
import { normaliseVendor } from "@/lib/vendors";
import { DEMO } from "@/lib/utils";

// Reading a receipt can take several seconds.
export const maxDuration = 60;

const bodySchema = z.object({ expenseId: z.uuid() });

const MAX_BYTES = 10 * 1024 * 1024;
// A workspace can add this many receipts in 24 hours. This limits how much reading one workspace can cause.
const DAILY_LIMIT = 300;
const STALE_AFTER_MS = 3 * 60 * 1000;

export async function POST(request: Request) {
  // The demo makes no AI calls.
  if (DEMO) return NextResponse.json({ error: "Receipt reading is off in the demo." }, { status: 403 });

  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Send an expenseId." }, { status: 400 });

  // The user's own session is used for everything below, so row level security applies.
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  // Claim the receipt in one conditional update. Only one request can win, so a double click or a
  // second tab cannot start a second read. A read that has run for over 3 minutes counts as lost and may be retried.
  const staleBefore = new Date(Date.now() - STALE_AFTER_MS).toISOString();
  const { data: claimed } = await supabase
    .from("expenses")
    .update({ status: "processing", error: null, read_started_at: new Date().toISOString() })
    .eq("id", body.data.expenseId)
    .or(`status.eq.failed,and(status.eq.processing,read_started_at.is.null),and(status.eq.processing,read_started_at.lt.${staleBefore})`)
    .select("id, workspace_id, file_path, mime_type")
    .maybeSingle();

  if (!claimed) {
    const { data: exists } = await supabase.from("expenses").select("id").eq("id", body.data.expenseId).maybeSingle();
    if (!exists) return NextResponse.json({ error: "Not found." }, { status: 404 });
    return NextResponse.json({ error: "This receipt is already being read or has been read." }, { status: 409 });
  }
  const expense = claimed;

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await supabase
    .from("expenses")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", expense.workspace_id)
    .gte("created_at", since);
  if ((count ?? 0) > DAILY_LIMIT) {
    return fail(supabase, expense.id, "Daily limit reached. Try again tomorrow.", 429);
  }

  const { data: blob, error: downloadError } = await supabase.storage.from("receipts").download(expense.file_path);
  if (downloadError || !blob) return fail(supabase, expense.id, "Could not open the uploaded file.", 500);
  if (blob.size > MAX_BYTES) return fail(supabase, expense.id, "The file is too big.", 413);

  const mime = expense.mime_type ?? blob.type;
  try {
    const started = Date.now();
    const result = await readReceipt({ bytes: new Uint8Array(await blob.arrayBuffer()), mime });
    const extracted = extractionToRow(result.extraction);
    const rule = await findVendorRule(supabase, expense.workspace_id, extracted.vendor);
    const { category, source } = chooseCategory(extracted.category, rule);
    const row = { ...extracted, category };

    await supabase.from("expense_items").delete().eq("expense_id", expense.id);
    const items = extractionToItems(result.extraction).map((item) => ({
      ...item,
      expense_id: expense.id,
      workspace_id: expense.workspace_id,
    }));
    if (items.length) await supabase.from("expense_items").insert(items);

    const evaluation = await evaluateExpense(supabase, {
      id: expense.id,
      workspaceId: expense.workspace_id,
      vendor: row.vendor,
      date: row.expense_date,
      currency: row.currency,
      totalPence: row.total_pence,
      taxPence: row.tax_pence,
      itemPence: items.map((i) => i.amount_pence),
      raw: result.extraction,
    });

    const { error } = await supabase
      .from("expenses")
      .update({
        ...row,
        vendor_normalised: normaliseVendor(row.vendor),
        category_source: source,
        status: evaluation.status,
        flags: evaluation.flags,
        raw_extraction: result.extraction,
        read_ms: Date.now() - started,
        read_model: result.model,
        error: null,
      })
      .eq("id", expense.id);
    if (error) return fail(supabase, expense.id, "Could not save the result.", 500);

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof ExtractionError ? err.message : "The reader had a problem. Try again.";
    return fail(supabase, expense.id, message, 502);
  }
}

async function fail(supabase: Awaited<ReturnType<typeof createClient>>, id: string, message: string, status: number) {
  await supabase.from("expenses").update({ status: "failed", error: message }).eq("id", id);
  return NextResponse.json({ error: message }, { status });
}
