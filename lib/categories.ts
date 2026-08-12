import type { Category } from "@/lib/extract/schema";

export type CategorySource = "model" | "vendor_rule" | "user";

// A category the owner set for a vendor beats the model's guess.
export function chooseCategory(modelCategory: Category, rule: Category | null | undefined): { category: Category; source: CategorySource } {
  if (rule) return { category: rule, source: "vendor_rule" };
  return { category: modelCategory, source: "model" };
}
