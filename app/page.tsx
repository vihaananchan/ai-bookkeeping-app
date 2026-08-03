import Link from "next/link";
import { Logo } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <Logo />
      <h1 className="text-3xl font-semibold">Receipts in, tidy books out.</h1>
      <p className="text-ink-2">Photograph a receipt. Docket reads it, checks it and files it for you.</p>
      <div className="flex gap-3">
        <Link href="/signup" className={buttonVariants()}>
          Create an account
        </Link>
        <Link href="/login" className={buttonVariants({ variant: "secondary" })}>
          Log in
        </Link>
      </div>
    </main>
  );
}
