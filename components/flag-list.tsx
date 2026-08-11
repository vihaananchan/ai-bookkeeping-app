import { AlertTriangle, XCircle } from "lucide-react";
import type { Flag } from "@/lib/extract/checks";
import { cn } from "@/lib/utils";

// Each problem has an icon and a sentence, so it does not rely on colour.
export function FlagList({ flags }: { flags: Flag[] }) {
  if (flags.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2" aria-label="Problems found">
      {flags.map((flag) => (
        <li
          key={flag.code}
          className={cn(
            "flex items-start gap-2 rounded-control border border-line bg-surface-2 px-3 py-2 text-sm [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0",
            flag.severity === "error" ? "text-critical" : "text-warning",
          )}
        >
          {flag.severity === "error" ? <XCircle /> : <AlertTriangle />}
          <span className="text-ink">{flag.message}</span>
        </li>
      ))}
    </ul>
  );
}
