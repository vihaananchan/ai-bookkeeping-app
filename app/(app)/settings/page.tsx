import type { Metadata } from "next";
import { SettingsForm } from "@/components/settings-form";
import { getSession } from "@/lib/workspace";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { workspace, user } = await getSession();

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="mt-1 text-sm text-ink-2">Signed in as {user.email}.</p>
      </div>
      <SettingsForm name={workspace.name} vatRegistered={workspace.vat_registered} />
    </div>
  );
}
