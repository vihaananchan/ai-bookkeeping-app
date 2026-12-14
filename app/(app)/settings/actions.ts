"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/workspace";

export type SettingsState = { error?: string; saved?: boolean } | undefined;

const schema = z.object({
  name: z.string().trim().min(2, "Enter a business name.").max(80, "That name is too long."),
  vat_registered: z.boolean(),
});

export async function saveSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const parsed = schema.safeParse({
    name: formData.get("name"),
    vat_registered: formData.get("vat_registered") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { supabase, workspace } = await getSession();
  const { data, error } = await supabase.from("workspaces").update(parsed.data).eq("id", workspace.id).select("id");
  if (error || !data?.length) return { error: "Could not save. Try again." };

  revalidatePath("/", "layout");
  return { saved: true };
}
