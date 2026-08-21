// Draws a made-up receipt or invoice as a JPEG. Plain on purpose: black text on white, like a scan.
import sharp from "sharp";
import { penceToDecimal } from "@/lib/money";
import type { DemoExpense } from "./demo-data";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const gbp = (pence: number) => `£${penceToDecimal(pence)}`;

const longDate = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

type Row = { left: string; right?: string; bold?: boolean; gap?: number; centre?: boolean; rule?: boolean };

function tillRows(e: DemoExpense): Row[] {
  const rows: Row[] = [
    { left: e.vendor.name.toUpperCase(), centre: true, bold: true },
    { left: e.vendor.address, centre: true },
    ...(e.vendor.vatNumber ? [{ left: `VAT No. ${e.vendor.vatNumber}`, centre: true } as Row] : []),
    { left: "", rule: true },
    { left: `${longDate(e.date)}   Receipt ${e.invoiceNo}` },
    { left: "", rule: true },
  ];
  for (const l of e.lines) {
    const label = l.quantity && l.quantity > 1 ? `${l.quantity} x ${l.description}` : l.description;
    rows.push({ left: label, right: penceToDecimal(l.pence) });
  }
  rows.push({ left: "", rule: true });
  rows.push({ left: "TOTAL", right: gbp(e.printed.total), bold: true });
  for (const v of e.vatLines) rows.push({ left: `VAT ${v.rate}% included`, right: gbp(v.pence) });
  rows.push({ left: "", gap: 6 });
  rows.push({ left: e.vendor.payment === "cash" ? "Paid by cash" : "Paid by card", right: gbp(e.printed.total) });
  rows.push({ left: "", rule: true });
  rows.push({ left: "Thank you", centre: true });
  return rows;
}

function invoiceRows(e: DemoExpense, billTo: string): Row[] {
  const rows: Row[] = [
    { left: e.vendor.name, bold: true },
    { left: e.vendor.address },
    ...(e.vendor.vatNumber ? [{ left: `VAT registration ${e.vendor.vatNumber}` } as Row] : []),
    { left: "", gap: 10 },
    { left: "INVOICE", bold: true },
    { left: `Invoice number ${e.invoiceNo}` },
    { left: `Invoice date ${longDate(e.date)}` },
    { left: `Bill to ${billTo}` },
    { left: "", rule: true },
  ];
  for (const l of e.lines) rows.push({ left: l.description, right: gbp(l.pence) });
  rows.push({ left: "", rule: true });
  if (e.printed.subtotal !== null) rows.push({ left: "Subtotal", right: gbp(e.printed.subtotal) });
  if (e.vatLines.length) for (const v of e.vatLines) rows.push({ left: `VAT at ${v.rate}%`, right: gbp(v.pence) });
  else rows.push({ left: "No VAT charged" });
  rows.push({ left: "Total due", right: gbp(e.printed.total), bold: true });
  rows.push({ left: "", gap: 8 });
  rows.push({ left: e.vendor.payment === "bank_transfer" ? "Paid by bank transfer" : "Paid" });
  return rows;
}

export function receiptSvg(e: DemoExpense, billTo: string): { svg: string; width: number; height: number } {
  const till = e.vendor.layout === "till";
  const width = till ? 460 : 620;
  const pad = till ? 34 : 48;
  const lineHeight = till ? 26 : 30;
  const font = till ? "Courier New, Courier, monospace" : "Helvetica, Arial, sans-serif";
  const size = till ? 17 : 17;
  const rows = till ? tillRows(e) : invoiceRows(e, billTo);

  let y = pad + 12;
  const parts: string[] = [];
  for (const row of rows) {
    if (row.rule) {
      const dash = till ? ` stroke-dasharray="5 4"` : "";
      parts.push(`<line x1="${pad}" x2="${width - pad}" y1="${y - 8}" y2="${y - 8}" stroke="#222" stroke-width="1"${dash}/>`);
      y += 10;
      continue;
    }
    if (row.gap) {
      y += row.gap;
      continue;
    }
    const weight = row.bold ? "bold" : "normal";
    if (row.centre) {
      parts.push(`<text x="${width / 2}" y="${y}" text-anchor="middle" font-weight="${weight}">${esc(row.left)}</text>`);
    } else {
      parts.push(`<text x="${pad}" y="${y}" font-weight="${weight}">${esc(row.left)}</text>`);
      if (row.right) parts.push(`<text x="${width - pad}" y="${y}" text-anchor="end" font-weight="${weight}">${esc(row.right)}</text>`);
    }
    y += lineHeight;
  }

  const height = y + pad;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#fff"/><g font-family="${font}" font-size="${size}" fill="#111">${parts.join("")}</g></svg>`;
  return { svg, width, height };
}

export async function renderReceipt(e: DemoExpense, billTo: string): Promise<Buffer> {
  const { svg } = receiptSvg(e, billTo);
  // Drawn at twice the size so the text is sharp, then saved as a JPEG like a photo upload.
  return sharp(Buffer.from(svg), { density: 144 }).jpeg({ quality: 85 }).toBuffer();
}
