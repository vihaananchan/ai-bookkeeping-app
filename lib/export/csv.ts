import { penceToDecimal } from "@/lib/money";
import { EXPORT_COLUMNS, type ExportRow } from "./rows";

// A spreadsheet runs a cell that starts with one of these as a formula.
// A leading apostrophe makes it plain text. Only text columns need it.
export function guardFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

export function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

const MONEY_KEYS = new Set(["netPence", "vatPence", "totalPence"]);

export function toCsv(rows: ExportRow[]): string {
  const lines = [EXPORT_COLUMNS.map((c) => csvCell(c.header)).join(",")];
  for (const row of rows) {
    lines.push(
      EXPORT_COLUMNS.map((c) => {
        const value = row[c.key];
        if (MONEY_KEYS.has(c.key)) return penceToDecimal(value as number);
        return csvCell(guardFormula(String(value)));
      }).join(","),
    );
  }
  // The byte order mark lets Excel open the file as UTF-8. Lines end in CRLF as the CSV standard says.
  return "﻿" + lines.join("\r\n") + "\r\n";
}
