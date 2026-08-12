"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { forgetVendor } from "@/app/(app)/expenses/actions";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABELS, type Category } from "@/lib/extract/schema";

export type VendorRule = { id: string; display_name: string; default_category: Category };

export function VendorRules({ rules }: { rules: VendorRule[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (rules.length === 0) {
    return <p className="text-sm text-ink-2">Nothing yet. When you change a category, Docket remembers it here.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      {error && (
        <p role="alert" className="text-sm text-critical">
          {error}
        </p>
      )}
      <ul className="divide-y divide-line rounded-card border border-line bg-surface">
        {rules.map((rule) => (
          <li key={rule.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <span className="min-w-0 flex-1 truncate font-medium">{rule.display_name}</span>
            <span className="text-ink-2">{CATEGORY_LABELS[rule.default_category]}</span>
            <Button
              variant="ghost"
              size="icon"
              disabled={pending}
              aria-label={`Forget ${rule.display_name}`}
              onClick={() =>
                startTransition(async () => {
                  const result = await forgetVendor(rule.id);
                  if (result.error) setError(result.error);
                  router.refresh();
                })
              }
            >
              <X />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
