import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-ink">
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
        <rect x="1.5" y="1.5" width="19" height="19" rx="3" stroke="currentColor" strokeWidth="1.5" />
        <path d="M6 8h10M6 11.5h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M6 15h5" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="text-lg font-semibold tracking-tight">Docket</span>
    </Link>
  );
}
