// Sends a set of receipts to a model and saves the raw replies in eval/raw (git ignores that folder).
//
// Usage:
//   npx tsx --env-file=.env.local scripts/eval/run.ts <sroie|cord> <train|validation|test> \
//     --model <model id> --label <name> [--skip N] [--limit N] [--mode batch|direct] [--force]
//
// "direct" sends one request at a time and is used while tuning the prompt.
// "batch" uses the Message Batches API. It costs half as much and is used for the final runs.
// A run that has already finished is not repeated unless --force is given, so a test run happens once.
import Anthropic from "@anthropic-ai/sdk";
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, readdirSync } from "node:fs";
import sharp from "sharp";
import path from "node:path";
import { buildRequest, parseModelText, type ReceiptFile } from "@/lib/extract/read";
import { createHash } from "node:crypto";
import { PROMPT_VERSION, SYSTEM_PROMPT } from "@/lib/extract/prompt";
import type { Extraction } from "@/lib/extract/schema";

export type RawRecord = {
  id: string;
  extraction?: Extraction;
  error?: string;
  inputTokens: number;
  outputTokens: number;
};

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

// The web app shrinks every photo in the browser before upload: longest side 2000 px, JPEG at quality 85.
// The test does the same, so it measures the same pipeline.
async function prepareLikeApp(bytes: Buffer): Promise<ReceiptFile> {
  const out = await sharp(bytes)
    .rotate()
    .resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 85 })
    .toBuffer();
  return { bytes: out, mime: "image/jpeg" };
}

async function loadFiles(dataset: string, split: string, limit: number, skip: number): Promise<{ id: string; file: ReceiptFile }[]> {
  const dir = path.join("eval", "data", dataset, split);
  const labels = JSON.parse(readFileSync(path.join(dir, "labels.json"), "utf8")) as { id: string }[];
  const names = readdirSync(dir);
  return Promise.all(
    labels.slice(skip, limit).map(async ({ id }) => {
      const name = names.find((n) => n.startsWith(`${id}.`));
      if (!name) throw new Error(`No image for ${id}`);
      return { id, file: await prepareLikeApp(readFileSync(path.join(dir, name))) };
    }),
  );
}

function record(id: string, text: string | null, usage: { input: number; output: number }, error?: string): RawRecord {
  if (error || text === null) return { id, error: error ?? "no text", inputTokens: usage.input, outputTokens: usage.output };
  try {
    return { id, extraction: parseModelText(text), inputTokens: usage.input, outputTokens: usage.output };
  } catch (err) {
    return { id, error: err instanceof Error ? err.message : "bad reply", inputTokens: usage.input, outputTokens: usage.output };
  }
}

const textOf = (content: Anthropic.ContentBlock[]) => content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");

async function runDirect(client: Anthropic, files: { id: string; file: ReceiptFile }[], model: string): Promise<RawRecord[]> {
  const out: RawRecord[] = [];
  const queue = [...files];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        try {
          const message = await client.messages.create(buildRequest(next.file, model));
          const usage = { input: message.usage.input_tokens, output: message.usage.output_tokens };
          out.push(record(next.id, message.stop_reason === "end_turn" ? textOf(message.content) : null, usage, message.stop_reason === "end_turn" ? undefined : `stop: ${message.stop_reason}`));
        } catch (err) {
          out.push(record(next.id, null, { input: 0, output: 0 }, err instanceof Error ? err.message : "request failed"));
        }
        if (out.length % 10 === 0) console.log(`${out.length} of ${files.length}`);
      }
    }),
  );
  return out;
}

const CHUNK_BYTES = 120 * 1024 * 1024;

async function runBatch(client: Anthropic, files: { id: string; file: ReceiptFile }[], model: string, stateFile: string): Promise<RawRecord[]> {
  // Remember batch ids on disk, so a crashed script can carry on without paying for the same run twice.
  const batchIds: string[] = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, "utf8")) : [];

  if (batchIds.length === 0) {
    const chunks: { id: string; file: ReceiptFile }[][] = [[]];
    let bytes = 0;
    for (const f of files) {
      if (bytes + f.file.bytes.length * 1.4 > CHUNK_BYTES && chunks[chunks.length - 1].length > 0) {
        chunks.push([]);
        bytes = 0;
      }
      chunks[chunks.length - 1].push(f);
      bytes += f.file.bytes.length * 1.4;
    }
    for (const chunk of chunks) {
      const batch = await client.messages.batches.create({
        requests: chunk.map((f) => ({ custom_id: f.id, params: buildRequest(f.file, model) })),
      });
      batchIds.push(batch.id);
      writeFileSync(stateFile, JSON.stringify(batchIds));
      console.log(`Submitted batch ${batch.id} with ${chunk.length} receipts`);
    }
  } else {
    console.log(`Resuming ${batchIds.length} saved batch(es)`);
  }

  const out: RawRecord[] = [];
  for (const batchId of batchIds) {
    for (;;) {
      const batch = await client.messages.batches.retrieve(batchId);
      const c = batch.request_counts;
      console.log(`${batchId}: ${batch.processing_status} (done ${c.succeeded}, errored ${c.errored}, expired ${c.expired}, waiting ${c.processing})`);
      if (batch.processing_status === "ended") break;
      await new Promise((r) => setTimeout(r, 30_000));
    }
    for await (const item of await client.messages.batches.results(batchId)) {
      if (item.result.type === "succeeded") {
        const m = item.result.message;
        const usage = { input: m.usage.input_tokens, output: m.usage.output_tokens };
        out.push(record(item.custom_id, m.stop_reason === "end_turn" ? textOf(m.content) : null, usage, m.stop_reason === "end_turn" ? undefined : `stop: ${m.stop_reason}`));
      } else {
        out.push(record(item.custom_id, null, { input: 0, output: 0 }, `batch ${item.result.type}`));
      }
    }
  }
  return out;
}

async function main() {
  const [dataset, split] = process.argv.slice(2, 4);
  const model = arg("model");
  const label = arg("label");
  const mode = arg("mode") ?? "direct";
  const limit = arg("limit") ? Number(arg("limit")) : Infinity;
  if (!dataset || !split || !model || !label || !["direct", "batch"].includes(mode)) {
    console.error("Usage: run.ts <sroie|cord> <train|validation|test> --model <id> --label <name> [--skip N] [--limit N] [--mode batch|direct] [--force]");
    process.exit(1);
  }

  mkdirSync("eval/raw", { recursive: true });
  const outFile = path.join("eval/raw", `${label}.jsonl`);
  const stateFile = path.join("eval/raw", `${label}.batches.json`);
  if (existsSync(outFile) && !process.argv.includes("--force")) {
    console.error(`${outFile} already exists. Use --force to run again.`);
    process.exit(1);
  }

  const files = await loadFiles(dataset, split, limit, arg("skip") ? Number(arg("skip")) : 0);
  console.log(`${dataset} ${split}: ${files.length} receipts, model ${model}, mode ${mode}, prompt ${PROMPT_VERSION}`);

  const client = new Anthropic({ maxRetries: 3, timeout: 120_000 });
  const records = mode === "batch" ? await runBatch(client, files, model, stateFile) : await runDirect(client, files, model);

  records.sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(outFile, "");
  for (const r of records) appendFileSync(outFile, JSON.stringify(r) + "\n");
  writeFileSync(path.join("eval/raw", `${label}.meta.json`), JSON.stringify({ dataset, split, model, mode, prompt: PROMPT_VERSION, promptSha256: createHash("sha256").update(SYSTEM_PROMPT).digest("hex").slice(0, 12), receipts: records.length, finished: new Date().toISOString() }));

  const failed = records.filter((r) => r.error).length;
  console.log(`Saved ${records.length} replies to ${outFile} (${failed} failed)`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
