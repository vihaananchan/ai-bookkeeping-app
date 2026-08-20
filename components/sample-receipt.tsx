import { AlertTriangle, CircleCheck } from "lucide-react";

// A made-up receipt, drawn in HTML for the landing page. The business and the figures are not real.
export function SampleReceipt() {
  return (
    <figure className="w-full max-w-md" aria-label="Example of a receipt after Docket has read it">
      <div className="grid gap-px overflow-hidden rounded-card border border-line bg-line shadow-soft sm:grid-cols-2">
        <div className="flex flex-col gap-3 bg-surface-2 p-5 font-mono text-xs leading-relaxed text-ink-2">
          <p className="text-center font-medium text-ink">MILLBROOK FLOUR MERCHANTS</p>
          <p className="text-center">12 Weir Lane, Millbrook</p>
          <hr className="border-dashed border-line-strong" />
          <div className="flex justify-between">
            <span>Strong white 16kg</span>
            <span>31.90</span>
          </div>
          <div className="flex justify-between">
            <span>Rye flour 12.5kg</span>
            <span>18.35</span>
          </div>
          <div className="flex justify-between">
            <span>Yeast 500g x4</span>
            <span>9.50</span>
          </div>
          <hr className="border-dashed border-line-strong" />
          <div className="flex justify-between">
            <span>VAT 20%</span>
            <span>9.95</span>
          </div>
          <div className="flex justify-between font-medium text-ink">
            <span>TOTAL</span>
            <span>69.70</span>
          </div>
          <p>14/07/2026 card</p>
        </div>

        <dl className="flex flex-col gap-3 bg-surface p-5 text-sm">
          <div>
            <dt className="text-xs text-ink-2">Business</dt>
            <dd className="font-medium">Millbrook Flour Merchants</dd>
          </div>
          <div className="flex gap-6">
            <div>
              <dt className="text-xs text-ink-2">Date</dt>
              <dd className="num">14 Jul 2026</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-2">Total</dt>
              <dd className="num font-medium">£69.70</dd>
            </div>
          </div>
          <div>
            <dt className="text-xs text-ink-2">Category</dt>
            <dd>Stock</dd>
          </div>
          <ul className="mt-auto flex flex-col gap-1.5 text-xs">
            <li className="flex items-start gap-1.5 text-good [&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0">
              <CircleCheck /> <span className="text-ink">Items add up to the total</span>
            </li>
            <li className="flex items-start gap-1.5 text-good [&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0">
              <CircleCheck /> <span className="text-ink">VAT fits the 20% rate</span>
            </li>
            <li className="flex items-start gap-1.5 text-warning [&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0">
              <AlertTriangle /> <span className="text-ink">Same total seen on 11 July</span>
            </li>
          </ul>
        </dl>
      </div>
      <figcaption className="mt-2 text-xs text-ink-2">An example. The business and figures are made up.</figcaption>
    </figure>
  );
}
