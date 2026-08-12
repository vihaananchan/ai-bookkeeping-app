import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category } from "@/lib/extract/schema";
import { normaliseVendor } from "@/lib/vendors";

export async function findVendorRule(supabase: SupabaseClient, workspaceId: string, vendor: string | null): Promise<Category | null> {
  const key = normaliseVendor(vendor);
  if (!key) return null;
  const { data } = await supabase
    .from("vendors")
    .select("default_category")
    .eq("workspace_id", workspaceId)
    .eq("name_normalised", key)
    .maybeSingle();
  return (data?.default_category as Category | undefined) ?? null;
}

// Remembers the category for a vendor, and applies it to that vendor's other receipts that are still waiting.
export async function rememberVendorCategory(
  supabase: SupabaseClient,
  workspaceId: string,
  vendor: string,
  category: Category,
  exceptExpenseId: string,
) {
  const key = normaliseVendor(vendor);
  if (!key) return;

  await supabase
    .from("vendors")
    .upsert(
      { workspace_id: workspaceId, name_normalised: key, display_name: vendor, default_category: category },
      { onConflict: "workspace_id,name_normalised" },
    );

  await supabase
    .from("expenses")
    .update({ category, category_source: "vendor_rule" })
    .eq("workspace_id", workspaceId)
    .eq("vendor_normalised", key)
    .in("status", ["needs_review", "ready"])
    .eq("category_source", "model")
    .neq("id", exceptExpenseId);
}
