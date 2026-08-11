"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteExpense } from "@/app/(app)/expenses/actions";
import { Button } from "@/components/ui/button";

// Asks once before deleting, because the file goes too.
export function DeleteButton({ id, redirectTo }: { id: string; redirectTo: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!asking) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setAsking(true)}>
        <Trash2 /> Delete
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      {error && <span className="text-critical">{error}</span>}
      <span className="text-ink-2">Delete this receipt and its file?</span>
      <Button
        variant="danger"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await deleteExpense(id);
            if (result.error) setError(result.error);
            else router.push(redirectTo);
          })
        }
      >
        Delete
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setAsking(false)}>
        Keep
      </Button>
    </div>
  );
}
