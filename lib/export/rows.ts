import { CATEGORY_LABELS, PAYMENT_LABELS, type Category, type PaymentMethod } from "@/lib/extract/schema";

// The expense fields an export needs.
export type ExportExpense = {
  expense_date: string;
  vendor: string | null;
  category: string;
  total_pence: number;
  tax_pence: number | null;
  payment_method: string | null;
  notes: string | null;
  file_name: string | null;
};

export type ExportRow = {
  date: string;
  business: string;
  category: string;
  netPence: number;
  vatPence: number;
  totalPence: number;
  payment: string;
  notes: string;
  receipt: string;
};

// The order and names of the columns in both the CSV and the Excel file.
export const EXPORT_COLUMNS = [
  { key: "date", header: "Date" },
  { key: "business", header: "Business" },
  { key: "category", header: "Category" },
  { key: "netPence", header: "Net (GBP)" },
  { key: "vatPence", header: "VAT (GBP)" },
  { key: "totalPence", header: "Total (GBP)" },
  { key: "payment", header: "Payment method" },
  { key: "notes", header: "Notes" },
  { key: "receipt", header: "Receipt file" },
] as const satisfies readonly { key: keyof ExportRow; header: string }[];

// A receipt with no tax figure is treated as having no VAT.
export function toExportRows(expenses: ExportExpense[]): ExportRow[] {
  return expenses.map((e) => {
    const vat = e.tax_pence ?? 0;
    return {
      date: e.expense_date,
      business: e.vendor ?? "",
      category: CATEGORY_LABELS[e.category as Category] ?? e.category,
      netPence: e.total_pence - vat,
      vatPence: vat,
      totalPence: e.total_pence,
      payment: e.payment_method ? (PAYMENT_LABELS[e.payment_method as PaymentMethod] ?? e.payment_method) : "",
      notes: e.notes ?? "",
      receipt: e.file_name ?? "",
    };
  });
}

export function totals(rows: ExportRow[]) {
  return rows.reduce(
    (acc, r) => ({ netPence: acc.netPence + r.netPence, vatPence: acc.vatPence + r.vatPence, totalPence: acc.totalPence + r.totalPence }),
    { netPence: 0, vatPence: 0, totalPence: 0 },
  );
}

export function byCategory(rows: ExportRow[]) {
  const map = new Map<string, { netPence: number; vatPence: number; totalPence: number; count: number }>();
  for (const r of rows) {
    const current = map.get(r.category) ?? { netPence: 0, vatPence: 0, totalPence: 0, count: 0 };
    map.set(r.category, {
      netPence: current.netPence + r.netPence,
      vatPence: current.vatPence + r.vatPence,
      totalPence: current.totalPence + r.totalPence,
      count: current.count + 1,
    });
  }
  return [...map].map(([category, v]) => ({ category, ...v })).sort((a, b) => b.totalPence - a.totalPence);
}
