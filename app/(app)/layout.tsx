import { ChartColumn, Inbox, PoundSterling, ReceiptText, Settings } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import { AppNav, type NavItem } from "@/components/app-nav";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { DEMO } from "@/lib/utils";
import { getSession } from "@/lib/workspace";

const NAV: NavItem[] = [
  { href: "/inbox", label: "Inbox", icon: <Inbox /> },
  { href: "/expenses", label: "Expenses", icon: <ReceiptText /> },
  { href: "/dashboard", label: "Dashboard", icon: <ChartColumn /> },
  { href: "/sales", label: "Sales", icon: <PoundSterling /> },
  { href: "/settings", label: "Settings", icon: <Settings /> },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { workspace } = await getSession();

  return (
    <div className="min-h-screen pb-20 md:pb-0">
      {DEMO && (
        <p className="bg-surface-2 px-4 py-1.5 text-center text-xs text-ink-2">Demo with made-up data. Nothing you do here is saved.</p>
      )}
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Logo href="/inbox" />
          <AppNav items={NAV} variant="top" />
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden max-w-48 truncate text-sm text-ink-2 sm:block">{workspace.name}</span>
            <ThemeToggle />
            <form action={signOut}>
              <Button variant="ghost" size="sm" type="submit">
                Log out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      <AppNav items={NAV} variant="bottom" />
    </div>
  );
}
