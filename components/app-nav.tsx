"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; icon: React.ReactNode };

export function AppNav({ items, variant }: { items: NavItem[]; variant: "top" | "bottom" }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className={cn(
        variant === "top" && "hidden items-center gap-1 md:flex",
        variant === "bottom" &&
          "fixed inset-x-0 bottom-0 z-20 grid border-t border-line bg-surface md:hidden",
      )}
      style={variant === "bottom" ? { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` } : undefined}
    >
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              variant === "top" &&
                "rounded-control px-3 py-1.5 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink",
              variant === "top" && active && "bg-surface-2 text-ink",
              variant === "bottom" &&
                "flex flex-col items-center gap-0.5 py-2 text-xs font-medium text-ink-2 [&_svg]:size-5",
              variant === "bottom" && active && "text-primary",
            )}
          >
            {variant === "bottom" && item.icon}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
