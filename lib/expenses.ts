import type { ExpenseStatus } from "@/components/status-badge";

export type ExpenseRow = {
  id: string;
  status: ExpenseStatus;
  vendor: string | null;
  expense_date: string | null;
  currency: string;
  total_pence: number | null;
  tax_pence: number | null;
  category: string;
  file_name: string | null;
  error: string | null;
  created_at: string;
};

// A receipt that has been "reading" for this long probably lost its request, for example a closed tab.
const STALE_AFTER_MS = 3 * 60 * 1000;

export function isStale(createdAt: string, now: number = Date.now()): boolean {
  return now - new Date(createdAt).getTime() > STALE_AFTER_MS;
}
