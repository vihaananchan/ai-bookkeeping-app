// Reads receipt files with the same code the app uses and prints the result.
// Usage: npx tsx --env-file=.env.local scripts/read-sample.ts <file> [file...]
import { readFileSync } from "node:fs";
import path from "node:path";
import { readReceipt } from "@/lib/extract/read";

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
};

async function main() {
  const files = process.argv.slice(2);
  if (files.length === 0) {
    console.error("Give at least one receipt file.");
    process.exit(1);
  }
  for (const file of files) {
    const mime = MIME[path.extname(file).toLowerCase()];
    if (!mime) throw new Error(`Unsupported file type: ${file}`);
    const started = Date.now();
    const result = await readReceipt({ bytes: readFileSync(file), mime });
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    console.log(`\n${path.basename(file)} (${seconds}s, ${result.inputTokens} in, ${result.outputTokens} out)`);
    console.log(JSON.stringify(result.extraction, null, 2));
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
