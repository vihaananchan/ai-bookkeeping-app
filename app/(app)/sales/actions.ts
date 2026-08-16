"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { MONTH_PATTERN, monthStart } from "@/lib/dashboard";
import { parsePence } from "@/lib/money";
import { getSession } from "@/lib/workspace";

export type SalesState = { error?: string; saved?: boolean } | undefined;

const schema = z.object({
  month: z.string().regex(MONTH_PATTERN),
  amount: z.string().trim(),
});

// Saves the sales figure for one month. An empty box removes it.
export async function saveSales(_prev: SalesState, formData: FormData): Promise<SalesState> {
  const parsed = schema.safeParse({ month: formData.get("month"), amount: formData.get("amount") ?? "" });
  if (!parsed.success) return { error: "That month is not valid." };

  const { supabase, workspace } = await getSession();

  if (parsed.data.amount === "") {
    const { error } = await supabase.from("sales").delete().eq("workspace_id", workspace.id).eq("month", monthStart(parsed.data.month));
    if (error) return { error: "Could not save. Try again." };
  } else {
    const pence = parsePence(parsed.data.amount);
    if (pence === null || pence < 0) return { error: "Enter an amount like 4200 or 4200.50." };
    const { error } = await supabase
      .from("sales")
      .upsert(
        { workspace_id: workspace.id, month: monthStart(parsed.data.month), amount_pence: pence, updated_at: new Date().toISOString() },
        { onConflict: "workspace_id,month" },
      );
    if (error) return { error: "Could not save. Try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/sales");
  return { saved: true };
}
