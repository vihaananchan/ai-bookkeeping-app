// Made-up demo businesses and expenses. Nothing here is real: the businesses, suppliers, prices and VAT
// numbers are all invented. The same seed always gives the same receipts.
import type { Category, PaymentMethod } from "@/lib/extract/schema";
import { vatInGross } from "@/lib/vat";

export type Rate = 0 | 5 | 20;
export type Basis = "gross" | "net" | "none";

export type VendorDef = {
  name: string;
  category: Category;
  layout: "till" | "invoice";
  basis: Basis;
  payment: PaymentMethod;
  address: string;
  vatNumber?: string;
  lines: { description: string; min: number; max: number; rate: Rate; qty?: [number, number] }[];
  // How many lines one receipt has, from and to.
  count: [number, number];
};

export type BusinessDef = {
  key: "bakery" | "joinery";
  name: string;
  email: string;
  salesRange: [number, number];
  vendors: { vendor: VendorDef; perMonth: number }[];
};

const till = "till" as const;
const invoice = "invoice" as const;

const fuel: VendorDef = {
  name: "Pennine Fuels",
  category: "transport",
  layout: till,
  basis: "gross",
  payment: "card",
  address: "Services Road, Hexley",
  vatNumber: "GB 000 0000 11",
  lines: [{ description: "Diesel", min: 5400, max: 9200, rate: 20 }],
  count: [1, 1],
};

const telecom: VendorDef = {
  name: "Tidemark Telecom",
  category: "utilities",
  layout: invoice,
  basis: "net",
  payment: "bank_transfer",
  address: "9 Signal House, Tidemark",
  vatNumber: "GB 000 0000 22",
  lines: [{ description: "Business broadband and calls", min: 3500, max: 3900, rate: 20 }],
  count: [1, 1],
};

const payroll: VendorDef = {
  name: "Dale Payroll Services",
  category: "salaries",
  layout: invoice,
  basis: "none",
  payment: "bank_transfer",
  address: "4 Ledger Court, Hexley",
  lines: [{ description: "Monthly payroll run, wages and employer costs", min: 138000, max: 152000, rate: 0 }],
  count: [1, 1],
};

export const BUSINESSES: BusinessDef[] = [
  {
    key: "bakery",
    name: "Little Brindle Bakery",
    email: "demo-bakery@docket-demo.test",
    salesRange: [640000, 780000],
    vendors: [
      {
        perMonth: 2,
        vendor: {
          name: "Millbrook Flour Merchants Ltd",
          category: "stock",
          layout: till,
          basis: "gross",
          payment: "card",
          address: "12 Weir Lane, Millbrook",
          vatNumber: "GB 000 0000 33",
          lines: [
            { description: "Strong white flour 16kg", min: 2300, max: 2700, rate: 0, qty: [1, 4] },
            { description: "Wholemeal flour 16kg", min: 2500, max: 2900, rate: 0, qty: [1, 3] },
            { description: "Rye flour 12.5kg", min: 1700, max: 1950, rate: 0, qty: [1, 2] },
            { description: "Caster sugar 25kg", min: 2900, max: 3300, rate: 0 },
            { description: "Fresh yeast 500g", min: 350, max: 420, rate: 0, qty: [2, 6] },
            { description: "Sunflower seeds 5kg", min: 1500, max: 1800, rate: 20 },
          ],
          count: [2, 4],
        },
      },
      {
        perMonth: 2,
        vendor: {
          name: "Greenfield Dairy Co",
          category: "stock",
          layout: till,
          basis: "gross",
          payment: "card",
          address: "Home Farm, Greenfield",
          lines: [
            { description: "Butter 10kg", min: 5800, max: 6600, rate: 0 },
            { description: "Whole milk 20L", min: 1700, max: 1950, rate: 0, qty: [1, 2] },
            { description: "Double cream 5L", min: 2000, max: 2300, rate: 0 },
            { description: "Eggs tray of 360", min: 5200, max: 5800, rate: 0 },
          ],
          count: [2, 3],
        },
      },
      {
        perMonth: 1,
        vendor: {
          name: "Northgate Packaging Supplies Ltd",
          category: "supplies",
          layout: till,
          basis: "gross",
          payment: "card",
          address: "Unit 6 Northgate Trading Estate",
          vatNumber: "GB 000 0000 44",
          lines: [
            { description: "Kraft bags 500", min: 2400, max: 2900, rate: 20 },
            { description: "Cake boxes 100", min: 3800, max: 4400, rate: 20 },
            { description: "Paper napkins 2000", min: 1500, max: 1900, rate: 20 },
            { description: "Greaseproof sheets 1000", min: 2100, max: 2600, rate: 20 },
          ],
          count: [2, 3],
        },
      },
      {
        perMonth: 1,
        vendor: {
          name: "Quayside Energy",
          category: "utilities",
          layout: invoice,
          basis: "net",
          payment: "bank_transfer",
          address: "Quayside House, Hexley",
          vatNumber: "GB 000 0000 55",
          lines: [{ description: "Electricity for the month", min: 22000, max: 29000, rate: 20 }],
          count: [1, 1],
        },
      },
      {
        perMonth: 1,
        vendor: {
          name: "Castle Row Property Management",
          category: "rent",
          layout: invoice,
          basis: "none",
          payment: "bank_transfer",
          address: "2 Castle Row, Hexley",
          lines: [{ description: "Shop unit rent for the month", min: 115000, max: 115000, rate: 0 }],
          count: [1, 1],
        },
      },
      { perMonth: 2, vendor: fuel },
      {
        perMonth: 1,
        vendor: {
          name: "Brindle Print Co",
          category: "marketing",
          layout: till,
          basis: "gross",
          payment: "card",
          address: "7 Press Yard, Hexley",
          vatNumber: "GB 000 0000 66",
          lines: [
            { description: "Flyers A5 x1000", min: 6000, max: 7000, rate: 20 },
            { description: "Window vinyl", min: 11000, max: 13500, rate: 20 },
            { description: "Menu cards x200", min: 4200, max: 5000, rate: 20 },
          ],
          count: [1, 2],
        },
      },
      { perMonth: 1, vendor: telecom },
      { perMonth: 1, vendor: payroll },
    ],
  },
  {
    key: "joinery",
    name: "Fenwick & Dale Joinery",
    email: "demo-joinery@docket-demo.test",
    salesRange: [900000, 1120000],
    vendors: [
      {
        perMonth: 2,
        vendor: {
          name: "Oakhurst Timber Yard",
          category: "stock",
          layout: till,
          basis: "gross",
          payment: "card",
          address: "Sawmill Lane, Oakhurst",
          vatNumber: "GB 000 0000 77",
          lines: [
            { description: "Oak 38x225 3.6m", min: 7800, max: 9200, rate: 20, qty: [1, 4] },
            { description: "Pine 47x100 2.4m", min: 880, max: 1100, rate: 20, qty: [4, 20] },
            { description: "Birch ply 18mm sheet", min: 5200, max: 6100, rate: 20, qty: [1, 6] },
            { description: "Cedar cladding 20 lm", min: 3600, max: 4400, rate: 20 },
          ],
          count: [2, 4],
        },
      },
      {
        perMonth: 2,
        vendor: {
          name: "Ironbridge Fixings Ltd",
          category: "supplies",
          layout: till,
          basis: "gross",
          payment: "card",
          address: "14 Forge Row, Ironbridge",
          vatNumber: "GB 000 0000 88",
          lines: [
            { description: "Wood screws 4x50 box 200", min: 650, max: 820, rate: 20, qty: [1, 5] },
            { description: "Butt hinges 100mm pair", min: 380, max: 520, rate: 20, qty: [2, 12] },
            { description: "Wood glue 5L", min: 2400, max: 2900, rate: 20 },
            { description: "Sanding discs 125mm x50", min: 1900, max: 2400, rate: 20 },
          ],
          count: [2, 4],
        },
      },
      {
        perMonth: 1,
        vendor: {
          name: "Hollis Plant Hire",
          category: "supplies",
          layout: invoice,
          basis: "net",
          payment: "bank_transfer",
          address: "Depot Road, Hollis",
          vatNumber: "GB 000 0000 99",
          lines: [
            { description: "Planer thicknesser hire, 2 days", min: 11000, max: 14000, rate: 20 },
            { description: "Delivery and collection", min: 3000, max: 3000, rate: 20 },
          ],
          count: [1, 2],
        },
      },
      { perMonth: 2, vendor: fuel },
      {
        perMonth: 1,
        vendor: {
          name: "Fenwick Mutual Insurance",
          category: "other",
          layout: invoice,
          basis: "none",
          payment: "bank_transfer",
          address: "Mutual House, Hexley",
          lines: [{ description: "Public liability and tools cover, monthly", min: 8640, max: 8640, rate: 0 }],
          count: [1, 1],
        },
      },
      { perMonth: 1, vendor: telecom },
      {
        perMonth: 1,
        vendor: {
          name: "Marsh Lane Industrial Units",
          category: "rent",
          layout: invoice,
          basis: "none",
          payment: "bank_transfer",
          address: "Marsh Lane, Hexley",
          lines: [{ description: "Workshop unit 4 rent for the month", min: 78000, max: 78000, rate: 0 }],
          count: [1, 1],
        },
      },
      {
        perMonth: 1,
        vendor: {
          name: "Kestrel Safety Supplies",
          category: "supplies",
          layout: till,
          basis: "gross",
          payment: "card",
          address: "3 Kestrel Way, Hexley",
          vatNumber: "GB 000 0001 11",
          lines: [
            { description: "Safety glasses", min: 450, max: 650, rate: 20, qty: [1, 4] },
            { description: "Dust masks FFP3 x10", min: 1900, max: 2400, rate: 20 },
            { description: "Work gloves pair", min: 700, max: 1100, rate: 20, qty: [1, 3] },
          ],
          count: [1, 3],
        },
      },
      {
        perMonth: 0.5,
        vendor: {
          name: "Signal Print",
          category: "marketing",
          layout: invoice,
          basis: "net",
          payment: "bank_transfer",
          address: "21 Sign Street, Hexley",
          vatNumber: "GB 000 0001 22",
          lines: [{ description: "Van door signs, pair", min: 15000, max: 18000, rate: 20 }],
          count: [1, 1],
        },
      },
      { perMonth: 1, vendor: payroll },
    ],
  },
];

// A small seeded random number generator, so the same seed gives the same receipts.
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Line = { description: string; quantity: number | null; pence: number; rate: Rate };

export type DemoExpense = {
  business: BusinessDef["key"];
  vendor: VendorDef;
  date: string;
  invoiceNo: string;
  lines: Line[];
  // What is printed on the document, in pence.
  printed: { subtotal: number | null; tax: number | null; total: number };
  // The VAT lines printed, by rate.
  vatLines: { rate: Rate; pence: number }[];
  // A planted problem, so the demo has something for the checks to find.
  flaw: "none" | "total_off" | "duplicate";
  inbox: boolean;
};

const pad = (n: number) => String(n).padStart(2, "0");

// Works out the printed totals for a set of lines. Money is whole pence and VAT is rounded once per rate.
export function totalsFor(basis: Basis, lines: Line[]): DemoExpense["printed"] & { vatLines: DemoExpense["vatLines"] } {
  const sum = lines.reduce((a, l) => a + l.pence, 0);
  if (basis === "none") return { subtotal: null, tax: null, total: sum, vatLines: [] };

  const rates = [...new Set(lines.map((l) => l.rate))].filter((r) => r > 0).sort((a, b) => a - b);

  if (basis === "gross") {
    const vatLines = rates.map((rate) => ({
      rate,
      pence: vatInGross(
        lines.filter((l) => l.rate === rate).reduce((a, l) => a + l.pence, 0),
        rate,
      ),
    }));
    // When every item is zero rated, no VAT line is printed, so there is no tax figure on the document.
    return { subtotal: null, tax: vatLines.length ? vatLines.reduce((a, v) => a + v.pence, 0) : null, total: sum, vatLines };
  }

  const vatLines = rates.map((rate) => ({
    rate,
    pence: Math.round((lines.filter((l) => l.rate === rate).reduce((a, l) => a + l.pence, 0) * rate) / 100),
  }));
  const tax = vatLines.reduce((a, v) => a + v.pence, 0);
  return { subtotal: sum, tax: vatLines.length ? tax : null, total: sum + tax, vatLines };
}

// Builds about three months of expenses for one business. The newest few are left in the inbox,
// and two of them carry a planted problem for the checks to find.
export function buildExpenses(business: BusinessDef, today: string, seed: number): DemoExpense[] {
  const random = rng(seed);
  const between = (a: number, b: number) => a + Math.floor(random() * (b - a + 1));
  const out: DemoExpense[] = [];
  let invoice = 1000 + between(0, 400);

  const months = [3, 2, 1, 0];
  for (const back of months) {
    const first = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    first.setUTCMonth(first.getUTCMonth() - back);
    const lastDay = back === 0 ? Number(today.slice(8, 10)) - 1 : new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    if (lastDay < 1) continue;

    for (const { vendor, perMonth } of business.vendors) {
      const count = perMonth < 1 ? (random() < perMonth ? 1 : 0) : perMonth;
      for (let i = 0; i < count; i++) {
        const monthly = vendor.layout === "invoice" && vendor.count[1] === 1 && perMonth === 1;
        const day = monthly ? Math.min(lastDay, between(1, 5)) : between(1, lastDay);
        const date = `${first.getUTCFullYear()}-${pad(first.getUTCMonth() + 1)}-${pad(day)}`;

        const wanted = between(vendor.count[0], vendor.count[1]);
        const chosen = [...vendor.lines].sort(() => random() - 0.5).slice(0, Math.min(wanted, vendor.lines.length));
        const lines: Line[] = chosen.map((l) => {
          const quantity = l.qty ? between(l.qty[0], l.qty[1]) : null;
          const unit = between(l.min, l.max);
          // The line amount is the unit price times the quantity, as printed.
          return { description: l.description, quantity, pence: unit * (quantity ?? 1), rate: l.rate };
        });

        const t = totalsFor(vendor.basis, lines);
        out.push({
          business: business.key,
          vendor,
          date,
          invoiceNo: String(invoice++),
          lines,
          printed: { subtotal: t.subtotal, tax: t.tax, total: t.total },
          vatLines: t.vatLines,
          flaw: "none",
          inbox: false,
        });
      }
    }
  }

  out.sort((a, b) => a.date.localeCompare(b.date) || a.invoiceNo.localeCompare(b.invoiceNo));

  // The newest receipts wait in the inbox, as if just uploaded.
  for (const e of out.slice(-5)) e.inbox = true;

  // Plant two problems among the newest receipts.
  const inbox = out.filter((e) => e.inbox);
  const victim = inbox.find((e) => e.printed.total > 5000 && e.vendor.basis !== "none") ?? inbox[0];
  if (victim) {
    victim.flaw = "total_off";
    victim.printed = { ...victim.printed, total: victim.printed.total + 1000 };
  }
  const original = out.filter((e) => !e.inbox && e.flaw === "none" && e.vendor.layout === "till").at(-1);
  const copy = inbox.find((e) => e !== victim && e.vendor.layout === "till") ?? inbox.find((e) => e !== victim);
  if (original && copy) {
    copy.vendor = original.vendor;
    copy.date = original.date;
    copy.lines = original.lines;
    copy.printed = { ...original.printed };
    copy.vatLines = original.vatLines;
    copy.flaw = "duplicate";
  }

  return out;
}

// What a correct reading of the document would be. Amounts are in pence.
export function truthOf(e: DemoExpense) {
  return {
    vendor: e.vendor.name,
    date: e.date,
    category: e.vendor.category,
    payment: e.vendor.payment,
    total: e.printed.total,
    tax: e.printed.tax,
    subtotal: e.printed.subtotal,
    items: e.lines.map((l) => ({ description: l.description, quantity: l.quantity, amount: l.pence })),
  };
}

export function monthlySales(business: BusinessDef, today: string, seed: number): { month: string; pence: number }[] {
  const random = rng(seed + 99);
  return [3, 2, 1, 0].map((back) => {
    const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() - back);
    const [lo, hi] = business.salesRange;
    // Round to whole pounds.
    const pence = Math.round((lo + random() * (hi - lo)) / 100) * 100;
    return { month: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`, pence: back === 0 ? Math.round(pence / 3 / 100) * 100 : pence };
  });
}
