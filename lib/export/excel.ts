import ExcelJS from "exceljs";
import { monthLabel } from "@/lib/dashboard";
import { byCategory, EXPORT_COLUMNS, totals, type ExportRow } from "./rows";

const POUNDS = "£#,##0.00";
const MONEY_KEYS = new Set(["netPence", "vatPence", "totalPence"]);

// Builds an .xlsx file. Money is stored as numbers in pounds so the sheet can add it up.
export async function toExcel(rows: ExportRow[], month: string, workspaceName: string): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Docket";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Expenses", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = EXPORT_COLUMNS.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.key === "business" || c.key === "notes" || c.key === "receipt" ? 28 : c.key === "date" ? 12 : 15,
    style: MONEY_KEYS.has(c.key) ? { numFmt: POUNDS } : c.key === "date" ? { numFmt: "dd/mm/yyyy" } : {},
  }));

  for (const row of rows) {
    sheet.addRow({
      ...row,
      date: new Date(`${row.date}T00:00:00Z`),
      netPence: row.netPence / 100,
      vatPence: row.vatPence / 100,
      totalPence: row.totalPence / 100,
    });
  }

  const header = sheet.getRow(1);
  header.font = { bold: true };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0EFEA" } };
  header.border = { bottom: { style: "thin", color: { argb: "FFCFCCC4" } } };

  const last = rows.length + 1;
  const t = totals(rows);
  const totalRow = sheet.addRow({ business: "Total" });
  totalRow.font = { bold: true };
  for (const [key, value] of [
    ["netPence", t.netPence],
    ["vatPence", t.vatPence],
    ["totalPence", t.totalPence],
  ] as const) {
    const col = sheet.getColumn(key).letter;
    totalRow.getCell(key).value = { formula: rows.length ? `SUM(${col}2:${col}${last})` : "0", result: value / 100 };
    totalRow.getCell(key).numFmt = POUNDS;
  }
  totalRow.border = { top: { style: "thin", color: { argb: "FFCFCCC4" } } };
  if (rows.length) sheet.autoFilter = { from: "A1", to: `${sheet.getColumn(EXPORT_COLUMNS.length).letter}${last}` };

  const summary = workbook.addWorksheet("By category");
  summary.columns = [
    { header: "Category", key: "category", width: 20 },
    { header: "Receipts", key: "count", width: 10 },
    { header: "Net (GBP)", key: "net", width: 15, style: { numFmt: POUNDS } },
    { header: "VAT (GBP)", key: "vat", width: 15, style: { numFmt: POUNDS } },
    { header: "Total (GBP)", key: "total", width: 15, style: { numFmt: POUNDS } },
  ];
  for (const c of byCategory(rows)) {
    summary.addRow({ category: c.category, count: c.count, net: c.netPence / 100, vat: c.vatPence / 100, total: c.totalPence / 100 });
  }
  summary.getRow(1).font = { bold: true };
  summary.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0EFEA" } };

  const info = workbook.addWorksheet("About");
  info.columns = [{ width: 18 }, { width: 60 }];
  info.addRows([
    ["Business", workspaceName],
    ["Month", monthLabel(month)],
    ["Receipts", rows.length],
    ["Note", "Made by Docket from receipts the owner confirmed. A receipt with no tax figure counts as having no VAT. This file is a helper for your records, not accounting advice."],
  ]);
  info.getColumn(1).font = { bold: true };
  info.getColumn(2).alignment = { wrapText: true, vertical: "top" };

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
