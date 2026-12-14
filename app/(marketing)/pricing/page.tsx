import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { START } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Docket is free for the first month, then £9 a month.",
};

const included = [
  "Up to 300 receipts a day, as photos or PDFs",
  "Reads the business, date, items, VAT and total",
  "Checks the sums, the VAT rate and the date",
  "Eight categories, remembered for each business",
  "Dashboard with spending, VAT and monthly profit",
  "Excel and CSV downloads for your accountant",
  "Your own private workspace",
];

const questions = [
  {
    q: "What happens after the first month?",
    a: "The plan is £9 a month. Payments are not switched on in this version of Docket, so nothing is charged yet.",
  },
  {
    q: "Is there a limit on receipts?",
    a: "There is a safety limit of 300 new receipts a day for each business. Most small businesses will never reach it.",
  },
  {
    q: "Does Docket do my VAT return or my tax?",
    a: "No. Docket is a helper, not an accountant. It shows the VAT on your receipts and adds it up. Your accountant or HMRC guidance decides what you can reclaim.",
  },
  {
    q: "Who can see my receipts?",
    a: "Only people in your own workspace. The database enforces this on every request, and the receipt files are in private storage.",
  },
  {
    q: "Which receipts work best?",
    a: "A clear photo with all four edges in view and good light gives the reader the best chance.",
  },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold">Pricing</h1>
        <p className="text-lg text-ink-2">One plan. The first month is free.</p>
      </div>

      <Card className="mt-10">
        <CardHeader className="p-6 pb-2">
          <CardTitle className="text-xl">Docket</CardTitle>
          <CardDescription>For a small business that keeps its own books.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6 p-6 pt-2">
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
            <p>
              <span className="num text-4xl font-semibold">£0</span> <span className="text-ink-2">for the first month</span>
            </p>
            <p>
              <span className="num text-2xl font-semibold">£9</span> <span className="text-ink-2">a month after that</span>
            </p>
          </div>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {included.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
                <Check className="text-good" />
                {item}
              </li>
            ))}
          </ul>
          <div>
            <Link href={START.href} className={buttonVariants({ size: "lg" })}>
              {START.label}
            </Link>
          </div>
        </CardContent>
      </Card>

      <section className="mt-14">
        <h2 className="text-xl font-semibold">Questions</h2>
        <dl className="mt-6 flex flex-col divide-y divide-line">
          {questions.map((item) => (
            <div key={item.q} className="py-4">
              <dt className="font-medium">{item.q}</dt>
              <dd className="mt-1 text-sm text-ink-2">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
