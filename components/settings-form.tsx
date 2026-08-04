"use client";

import { useActionState } from "react";
import { saveSettings, type SettingsState } from "@/app/(app)/settings/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SettingsForm({ name, vatRegistered }: { name: string; vatRegistered: boolean }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, undefined);

  return (
    <form action={action} className="flex max-w-md flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="name">Business name</Label>
        <Input id="name" name="name" defaultValue={name} required minLength={2} maxLength={80} />
      </div>

      <div className="flex items-start gap-3">
        <input
          id="vat_registered"
          name="vat_registered"
          type="checkbox"
          defaultChecked={vatRegistered}
          className="mt-1 size-4 accent-[var(--primary)]"
        />
        <div className="flex flex-col gap-0.5">
          <Label htmlFor="vat_registered">My business is VAT registered</Label>
          <p className="text-sm text-ink-2">
            Profit and loss then leaves out the VAT you can reclaim. If you are not registered, VAT counts as a normal
            cost.
          </p>
        </div>
      </div>

      {state?.error && (
        <p role="alert" className="text-sm text-critical">
          {state.error}
        </p>
      )}
      {state?.saved && (
        <p role="status" className="text-sm text-good">
          Saved.
        </p>
      )}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving" : "Save"}
        </Button>
      </div>
    </form>
  );
}
