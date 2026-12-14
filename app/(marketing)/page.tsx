import Link from "next/link";
import { Camera, CopyCheck, Download, ListChecks, LockKeyhole, ShieldCheck } from "lucide-react";
import { CategoryBars } from "@/components/charts/category-bars";
import { SampleReceipt } from "@/components/sample-receipt";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import haiku from "@/eval/results/test-haiku-sroie.json";
import haikuCord from "@/eval/results/test-haiku-cord.json";
import type { Summary } from "@/lib/dashboard";
import { START } from "@/lib/utils";

// Made up figures, only to show what the dashboard looks like.
const EXAMPLE_SPEND: Summary["byCategory"] = [
  { category: "stock", totalPence: 184200, share: 0.46 },
  { category: "rent", totalPence: 90000, share: 0.23 },
  { category: "utilities", totalPence: 52600, share: 0.13 },
  { category: "supplies", totalPence: 41800, share: 0.1 },
  { category: "transport", totalPence: 31400, share: 0.08 },
];

const percent = (p: number) => `${(p * 100).toFixed(0)}%`;

const steps = [
  { icon: Camera, title: "Take a photo", text: "Snap a receipt or invoice on your phone, or drop in a PDF. Add as many as you like at once." },
  { icon: ListChecks, title: "Check what it read", text: "Docket pulls out the business, date, items, VAT and total, and suggests a category. Anything odd is marked for you." },
  { icon: Download, title: "Send it to your accountant", text: "Download any month as Excel or CSV. The dashboard shows spending, VAT and profit as you go." },
];

const checks = [
  "The items add up to the total, to within 5p.",
  "The VAT fits 20%, 5% or 0%.",
  "The date is real, not in the future and not over a year old.",
  "The same receipt has not been added twice.",
];

export default function Home() {
  return (
    <>
      <section className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
        <div className="flex flex-col gap-6">
          <h1 className="text-3xl font-semibold sm:text-4xl">Receipts in. Tidy books out.</h1>
          <p className="text-lg text-ink-2">
            Photograph a receipt. Docket reads it, checks the sums and the VAT, and suggests a category. You look it over and
            confirm.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href={START.href} className={buttonVariants({ size: "lg" })}>
              {START.label}
            </Link>
            <Link href="/pricing" className={buttonVariants({ size: "lg", variant: "secondary" })}>
              See pricing
            </Link>
          </div>
          <p className="text-sm text-ink-2">The first month is free. No card needed.</p>
        </div>
        <div className="flex justify-center md:justify-end">
          <SampleReceipt />
        </div>
      </section>

      <section id="how-it-works" className="border-y border-line bg-surface">
        <div className="mx-auto max-w-5xl px-4 py-16">
          <h2 className="text-2xl font-semibold">How it works</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step.title} className="flex flex-col gap-3">
                <span className="flex size-10 items-center justify-center rounded-control border border-line bg-surface-2 text-primary [&_svg]:size-5">
                  <step.icon />
                </span>
                <h3 className="text-base font-semibold">
                  {i + 1}. {step.title}
                </h3>
                <p className="text-sm text-ink-2">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-10 px-4 py-16 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h2 className="text-2xl font-semibold">It checks its own work</h2>
          <p className="text-ink-2">
            A reader can get a figure wrong. So every receipt goes through the same checks, and the ones that fail wait for you on a review
            screen with the original photo beside them.
          </p>
          <ul className="flex flex-col gap-2.5">
            {checks.map((check) => (
              <li key={check} className="flex items-start gap-2.5 text-sm [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
                <CopyCheck className="text-primary" />
                {check}
              </li>
            ))}
          </ul>
          <p className="text-sm text-ink-2">Only receipts you confirm are counted. Nothing reaches your figures without your say.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Where the month went</CardTitle>
            <CardDescription>Example figures</CardDescription>
          </CardHeader>
          <CardContent>
            <CategoryBars data={EXAMPLE_SPEND} />
          </CardContent>
        </Card>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-5xl gap-10 px-4 py-16 md:grid-cols-2">
          <div className="flex flex-col gap-4">
            <h2 className="text-2xl font-semibold">How accurate is it?</h2>
            <p className="text-ink-2">
              Docket was tested on {haiku.receipts} receipts from the public SROIE collection that were not used for tuning. It read the total correctly{" "}
              <strong className="num font-medium text-ink">{percent(haiku.fields.total.p)}</strong> of the time and the date{" "}
              <strong className="num font-medium text-ink">{percent(haiku.fields.date.p)}</strong>. On {haikuCord.receipts} receipts from the CORD
              collection it read the total correctly <strong className="num font-medium text-ink">{percent(haikuCord.fields.total.p)}</strong> of the
              time.
            </p>
            <p className="text-sm text-ink-2">
              These test receipts are from Malaysia and Indonesia, not the UK, so treat the numbers as a guide. Categories were only checked on made-up UK receipts. The full method and every figure is
              in the project README. It is still worth a look at the review screen.
            </p>
          </div>

          <div className="flex flex-col gap-5">
            <div className="flex gap-3">
              <LockKeyhole className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <h3 className="text-base font-semibold">Your business is private</h3>
                <p className="text-sm text-ink-2">
                  Each business has its own workspace. The database itself stops one workspace reading another, and receipt photos are kept in
                  private storage.
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <h3 className="text-base font-semibold">A helper, not an accountant</h3>
                <p className="text-sm text-ink-2">
                  Docket does the typing and the adding up. It does not give tax advice, and it does not file anything for you.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-4 py-20 text-center">
        <h2 className="text-2xl font-semibold">Try it on this month&apos;s receipts</h2>
        <p className="max-w-xl text-ink-2">Free for the first month. Then £9 a month.</p>
        <Link href={START.href} className={buttonVariants({ size: "lg" })}>
          {START.label}
        </Link>
      </section>
    </>
  );
}
