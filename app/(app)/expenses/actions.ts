"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/workspace";

const idSchema = z.uuid();

// Deletes an expense and its file. Row level security stops anyone deleting another business's rows.
export async function deleteExpense(id: string) {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { error: "Not found." };

  const { supabase } = await getSession();
  const { data: expense } = await supabase.from("expenses").select("file_path").eq("id", parsed.data).maybeSingle();
  if (!expense) return { error: "Not found." };

  await supabase.storage.from("receipts").remove([expense.file_path]);
  const { error } = await supabase.from("expenses").delete().eq("id", parsed.data);
  if (error) return { error: "Could not delete. Try again." };

  revalidatePath("/inbox");
  revalidatePath("/expenses");
  return {};
}
