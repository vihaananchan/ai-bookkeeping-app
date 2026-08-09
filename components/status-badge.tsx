import { AlertTriangle, CheckCheck, CircleCheck, Loader, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type ExpenseStatus = "processing" | "needs_review" | "ready" | "confirmed" | "failed";

const CONFIG: Record<ExpenseStatus, { label: string; icon: React.ReactNode; className: string }> = {
  processing: { label: "Reading", icon: <Loader className="animate-spin" />, className: "text-ink-2" },
  needs_review: { label: "Needs review", icon: <AlertTriangle />, className: "text-warning" },
  ready: { label: "Ready", icon: <CircleCheck />, className: "text-good" },
  confirmed: { label: "Confirmed", icon: <CheckCheck />, className: "text-good" },
  failed: { label: "Failed", icon: <XCircle />, className: "text-critical" },
};

// Colour is never the only signal. Each status has an icon and a word.
export function StatusBadge({ status }: { status: ExpenseStatus }) {
  const c = CONFIG[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-control border border-line bg-surface-2 px-2 py-0.5 text-xs font-medium [&_svg]:size-3.5",
        c.className,
      )}
    >
      {c.icon}
      {c.label}
    </span>
  );
}
