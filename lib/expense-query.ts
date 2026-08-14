import { z } from "zod";
import { validIsoDate } from "@/lib/extract/map";
import { CATEGORIES } from "@/lib/extract/schema";

export const PAGE_SIZE = 25;

export type ExpenseFilters = {
  q: string;
  category: (typeof CATEGORIES)[number] | "";
  from: string;
  to: string;
  page: number;
};

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

// Reads the filters from the page address. Anything that does not fit is ignored.
export function parseFilters(params: Record<string, string | string[] | undefined>): ExpenseFilters {
  const category = z.enum(CATEGORIES).safeParse(first(params.category));
  const page = z.coerce.number().int().min(1).max(10_000).safeParse(first(params.page));
  return {
    q: searchText(first(params.q) ?? ""),
    category: category.success ? category.data : "",
    from: validIsoDate(first(params.from)) ?? "",
    to: validIsoDate(first(params.to)) ?? "",
    page: page.success ? page.data : 1,
  };
}

// Keeps the characters that would break a search filter out of the text.
export function searchText(input: string): string {
  return input.replace(/[,()%_*\\"']/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

export function filtersToQuery(filters: Partial<ExpenseFilters>): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.category) params.set("category", filters.category);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const text = params.toString();
  return text ? `?${text}` : "";
}
