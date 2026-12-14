import Link from "next/link";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { START } from "@/lib/utils";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-4 px-4">
          <Logo />
          <nav aria-label="Main" className="ml-6 hidden items-center gap-1 sm:flex">
            <Link href="/#how-it-works" className="rounded-control px-3 py-1.5 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink">
              How it works
            </Link>
            <Link href="/pricing" className="rounded-control px-3 py-1.5 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink">
              Pricing
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Log in
            </Link>
            <Link href={START.href} className={buttonVariants({ size: "sm" })}>
              {START.label}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-8 text-sm text-ink-2">
          <p>
            <strong className="font-medium text-ink">Docket is a helper, not an accountant.</strong> It reads receipts and adds up
            your figures, but it does not give tax or accounting advice. Check what it shows before you rely on it for a tax return.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/pricing" className="hover:text-ink">
              Pricing
            </Link>
            <Link href="/login" className="hover:text-ink">
              Log in
            </Link>
            <span>Docket is a student project.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
