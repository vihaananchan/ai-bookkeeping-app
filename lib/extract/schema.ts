import { z } from "zod";
import { parseAmountText } from "@/lib/money";

export const CATEGORIES = ["stock", "rent", "utilities", "salaries", "transport", "marketing", "supplies", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const PAYMENT_METHODS = ["card", "cash", "bank_transfer", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const DOCUMENT_TYPES = ["receipt", "invoice", "other"] as const;

const nullable = (type: "string" | "number") => ({ anyOf: [{ type }, { type: "null" }] });

// What the model is asked to return. Amounts are text, copied as printed, for example "12.50" or "45.500".
// The code reads them (see parseAmountText), so the model never has to decide where the decimals are.
export const extractionJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "document_type",
    "vendor",
    "date",
    "currency",
    "items",
    "subtotal",
    "tax",
    "total",
    "payment_method",
    "category",
  ],
  properties: {
    document_type: { type: "string", enum: [...DOCUMENT_TYPES] },
    vendor: nullable("string"),
    date: nullable("string"),
    currency: nullable("string"),
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["description", "quantity", "amount"],
        properties: {
          description: { type: "string" },
          quantity: nullable("number"),
          amount: { type: "string" },
        },
      },
    },
    subtotal: nullable("string"),
    tax: nullable("string"),
    total: nullable("string"),
    payment_method: { anyOf: [{ type: "string", enum: [...PAYMENT_METHODS] }, { type: "null" }] },
    category: { type: "string", enum: [...CATEGORIES] },
  },
} as const;

// The model reply is checked again here. The API schema is a guide, not a promise.
export const replySchema = z.object({
  document_type: z.enum(["receipt", "invoice", "other"]),
  vendor: z.string().nullable(),
  date: z.string().nullable(),
  currency: z.string().nullable(),
  items: z.array(
    z.object({
      description: z.string(),
      quantity: z.number().nullable(),
      amount: z.string(),
    }),
  ),
  subtotal: z.string().nullable(),
  tax: z.string().nullable(),
  total: z.string().nullable(),
  payment_method: z.enum(PAYMENT_METHODS).nullable(),
  category: z.enum(CATEGORIES),
});

export type Reply = z.infer<typeof replySchema>;

// What the rest of the app works with: the same fields, with amounts as numbers.
export type Extraction = {
  document_type: Reply["document_type"];
  vendor: string | null;
  date: string | null;
  currency: string | null;
  items: { description: string; quantity: number | null; amount: number }[];
  subtotal: number | null;
  tax: number | null;
  total: number | null;
  payment_method: Reply["payment_method"];
  category: Category;
};

export function replyToExtraction(reply: Reply): Extraction {
  const number = (text: string | null) => (text === null ? null : parseAmountText(text));
  return {
    ...reply,
    // An item whose amount cannot be read is dropped. The checks then see the gap.
    items: reply.items.flatMap((item) => {
      const amount = parseAmountText(item.amount);
      return amount === null ? [] : [{ ...item, amount }];
    }),
    subtotal: number(reply.subtotal),
    tax: number(reply.tax),
    total: number(reply.total),
  };
}

export const CATEGORY_LABELS: Record<Category, string> = {
  stock: "Stock",
  rent: "Rent",
  utilities: "Utilities",
  salaries: "Salaries",
  transport: "Transport",
  marketing: "Marketing",
  supplies: "Supplies",
  other: "Other",
};

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  card: "Card",
  cash: "Cash",
  bank_transfer: "Bank transfer",
  other: "Other",
};
