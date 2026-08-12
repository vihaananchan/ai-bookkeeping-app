import type { Metadata } from "next";
import { SettingsForm } from "@/components/settings-form";
import { VendorRules, type VendorRule } from "@/components/vendor-rules";
import { getSession } from "@/lib/workspace";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { supabase, workspace, user } = await getSession();

  const { data: rules } = await supabase
    .from("vendors")
    .select("id, display_name, default_category")
    .order("display_name")
    .limit(500)
    .overrideTypes<VendorRule[]>();

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-ink-2">Signed in as {user.email}.</p>
      </div>

      <SettingsForm name={workspace.name} vatRegistered={workspace.vat_registered} />

      <section className="flex max-w-xl flex-col gap-3">
        <div>
          <h2 className="text-lg font-semibold">Remembered categories</h2>
          <p className="text-sm text-ink-2">New receipts from these businesses go straight into the category you chose.</p>
        </div>
        <VendorRules rules={rules ?? []} />
      </section>
    </div>
  );
}
