import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Workspace = { id: string; name: string; vat_registered: boolean };

// Looks up the signed-in user and their workspace once per request.
// The workspace query goes through row level security, so it can only return the user's own.
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const { data: workspace } = await supabase
    .from("workspaces")
    .select("id, name, vat_registered")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle<Workspace>();

  if (!workspace) redirect("/login?error=workspace");
  return { supabase, user: data.user, workspace };
});
