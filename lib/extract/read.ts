import Anthropic from "@anthropic-ai/sdk";
import type { MessageCreateParamsNonStreaming } from "@anthropic-ai/sdk/resources/messages/messages";
import { SYSTEM_PROMPT, USER_PROMPT } from "./prompt";
import { extractionJsonSchema, replySchema, replyToExtraction, type Extraction } from "./schema";

// The model is a setting, so it can change without touching the code.
export const DEFAULT_MODEL = "claude-haiku-4-5-20251001";

export type ReceiptFile = { bytes: Uint8Array; mime: string };

export class ExtractionError extends Error {}

type ImageMime = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

export function buildRequest(file: ReceiptFile, model: string = DEFAULT_MODEL): MessageCreateParamsNonStreaming {
  const data = Buffer.from(file.bytes).toString("base64");
  const block =
    file.mime === "application/pdf"
      ? ({ type: "document", source: { type: "base64", media_type: "application/pdf", data } } as const)
      : ({ type: "image", source: { type: "base64", media_type: file.mime as ImageMime, data } } as const);

  return {
    model,
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: [block, { type: "text", text: USER_PROMPT }] }],
    output_config: { format: { type: "json_schema", schema: extractionJsonSchema } },
  };
}

// Turns the text the model sent back into a checked Extraction.
export function parseModelText(text: string): Extraction {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new ExtractionError("The reply was not valid JSON.");
  }
  const parsed = replySchema.safeParse(json);
  if (!parsed.success) throw new ExtractionError("The reply did not match the expected fields.");
  return replyToExtraction(parsed.data);
}

export type ReadResult = {
  extraction: Extraction;
  model: string;
  inputTokens: number;
  outputTokens: number;
};

export async function readReceipt(file: ReceiptFile, options: { model?: string; client?: Anthropic } = {}): Promise<ReadResult> {
  const client = options.client ?? new Anthropic({ maxRetries: 2, timeout: 45_000 });
  const request = buildRequest(file, options.model);

  const message = await client.messages.create(request);

  if (message.stop_reason === "refusal") throw new ExtractionError("The model declined to read this file.");
  if (message.stop_reason === "max_tokens") throw new ExtractionError("This document is too long to read in one go.");

  const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  return {
    extraction: parseModelText(text),
    model: message.model,
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens,
  };
}
