import type { Metadata } from "next";

export const metadata: Metadata = { title: "Inbox" };

export default function InboxPage() {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">Inbox</h1>
      <p className="text-ink-2">New receipts will appear here.</p>
    </div>
  );
}
