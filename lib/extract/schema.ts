import { z } from "zod";

export const CATEGORIES = ["stock", "rent", "utilities", "salaries", "transport", "marketing", "supplies", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const PAYMENT_METHODS = ["card", "cash", "bank_transfer", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const DOCUMENT_TYPES = ["receipt", "invoice", "other"] as const;

const nullable = (type: "string" | "number") => ({ anyOf: [{ type }, { type: "null" }] });

// What we ask the model to return. Amounts are plain decimals as printed, for example 12.5.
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
          amount: { type: "number" },
        },
      },
    },
    subtotal: nullable("number"),
    tax: nullable("number"),
    total: nullable("number"),
    payment_method: { anyOf: [{ type: "string", enum: [...PAYMENT_METHODS] }, { type: "null" }] },
    category: { type: "string", enum: [...CATEGORIES] },
  },
} as const;

// The model output is checked again here. The API schema is a guide, not a promise.
export const extractionSchema = z.object({
  document_type: z.enum(["receipt", "invoice", "other"]),
  vendor: z.string().nullable(),
  date: z.string().nullable(),
  currency: z.string().nullable(),
  items: z.array(
    z.object({
      description: z.string(),
      quantity: z.number().nullable(),
      amount: z.number(),
    }),
  ),
  subtotal: z.number().nullable(),
  tax: z.number().nullable(),
  total: z.number().nullable(),
  payment_method: z.enum(PAYMENT_METHODS).nullable(),
  category: z.enum(CATEGORIES),
});

export type Extraction = z.infer<typeof extractionSchema>;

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
