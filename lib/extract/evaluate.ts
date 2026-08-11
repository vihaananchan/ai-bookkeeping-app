import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_CONTEXT, runChecks, todayInLondon, type CheckInput, type Flag } from "./checks";
import { toPence } from "@/lib/money";
import { normaliseVendor } from "@/lib/vendors";

type RawExtraction = { subtotal?: number | null; document_type?: "receipt" | "invoice" | "other"; currency?: string | null } | null;

export type EvaluateInput = {
  id: string;
  workspaceId: string;
  vendor: string | null;
  date: string | null;
  currency: string;
  totalPence: number | null;
  taxPence: number | null;
  itemPence: number[];
  raw: RawExtraction;
};

// Another expense in the same workspace with the same business, date and total.
export async function findDuplicate(supabase: SupabaseClient, input: EvaluateInput): Promise<string | null> {
  const vendorNormalised = normaliseVendor(input.vendor);
  if (!vendorNormalised || !input.date || input.totalPence === null) return null;

  const { data } = await supabase
    .from("expenses")
    .select("id")
    .eq("workspace_id", input.workspaceId)
    .eq("vendor_normalised", vendorNormalised)
    .eq("expense_date", input.date)
    .eq("total_pence", input.totalPence)
    .neq("id", input.id)
    .neq("status", "failed")
    .limit(1);
  return data?.[0]?.id ?? null;
}

// Runs every check and says where the expense should go next.
export async function evaluateExpense(supabase: SupabaseClient, input: EvaluateInput): Promise<{ flags: Flag[]; status: "ready" | "needs_review" }> {
  const duplicateOf = await findDuplicate(supabase, input);

  const checkInput: CheckInput = {
    vendor: input.vendor,
    date: input.date,
    currency: input.currency,
    // The model said nothing about the currency, so GBP was filled in. Say so, unless the user has since changed it.
    currencyAssumed: input.raw ? input.raw.currency == null && input.currency === "GBP" : false,
    documentType: input.raw?.document_type,
    totalPence: input.totalPence,
    taxPence: input.taxPence,
    subtotalPence: input.raw?.subtotal != null ? toPence(input.raw.subtotal) : null,
    itemPence: input.itemPence,
  };

  const flags = runChecks(checkInput, { ...DEFAULT_CONTEXT, today: todayInLondon(), duplicateOf });
  return { flags, status: flags.length === 0 ? "ready" : "needs_review" };
}
