// Downloads a slice of SROIE or CORD into eval/data (git ignores that folder).
// Usage: npx tsx scripts/eval/download.ts <sroie|cord> <train|validation|test> [limit]
//
//   SROIE  podbilabs/sroie-donut on Hugging Face, a copy of the ICDAR 2019 SROIE data. The licence is not stated.
//          Splits: train (500), validation (126), test (347).
//   CORD   naver-clova-ix/cord-v2 on Hugging Face, CC BY 4.0. Splits: train (800), validation (100), test (100).
//          The rows service cannot serve these big files, so validation and test are read from the parquet files
//          (about 240 MB each). Train is not used. It is four files of 490 MB.
//
// Images are never committed. This script is how anyone gets them.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

type Row = { row: { image: { src: string }; ground_truth: string } };
type Page = { rows: Row[]; num_rows_total: number };

const DATASETS = { sroie: "podbilabs/sroie-donut", cord: "naver-clova-ix/cord-v2" } as const;
const CORD_PARQUET = {
  validation: "validation-00000-of-00001-cc3c5779fe22e8ca.parquet",
  test: "test-00000-of-00001-9c204eb3f4e11791.parquet",
} as const;

async function retry<T>(fn: () => Promise<T>, tries = 5): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i >= tries) throw err;
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

async function getPage(dataset: string, split: string, offset: number, length: number): Promise<Page> {
  return retry(async () => {
    const res = await fetch(
      `https://datasets-server.huggingface.co/rows?dataset=${dataset}&config=default&split=${split}&offset=${offset}&length=${length}`,
    );
    if (!res.ok) throw new Error(`${res.status} from the rows service`);
    return (await res.json()) as Page;
  });
}

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let next = queue.shift(); next !== undefined; next = queue.shift()) await fn(next);
    }),
  );
}

async function fromRowsService(dataset: string, split: string, dir: string, limit: number) {
  const labels: { id: string; gt: unknown }[] = [];
  const first = await getPage(dataset, split, 0, 1);
  const total = Math.min(limit, first.num_rows_total);

  for (let offset = 0; offset < total; offset += 100) {
    const page = await getPage(dataset, split, offset, Math.min(100, total - offset));
    await pool(
      page.rows.map((item, i) => ({ item, id: `${split}-${String(offset + i).padStart(4, "0")}` })),
      6,
      async ({ item, id }) => {
        const bytes = await retry(async () => {
          const res = await fetch(item.row.image.src);
          if (!res.ok) throw new Error(`image ${id}: ${res.status}`);
          return Buffer.from(await res.arrayBuffer());
        });
        writeFileSync(path.join(dir, `${id}.jpg`), bytes);
        labels.push({ id, gt: JSON.parse(item.row.ground_truth).gt_parse });
      },
    );
    console.log(`${split}: ${Math.min(offset + 100, total)} of ${total}`);
  }
  return labels;
}

async function fromParquet(file: string, split: string, dir: string, limit: number) {
  console.log(`Downloading ${file} ...`);
  const res = await fetch(`https://huggingface.co/datasets/naver-clova-ix/cord-v2/resolve/main/data/${file}`);
  if (!res.ok) throw new Error(`${res.status} for ${file}`);
  const buffer = await res.arrayBuffer();
  // hyparquet is ESM only, so it is loaded when needed.
  const { parquetReadObjects } = await import("hyparquet");
  // utf8: false keeps the image bytes as bytes. The label text is decoded below.
  const rows = (await parquetReadObjects({ file: buffer, rowEnd: limit, utf8: false })) as {
    image: { bytes: Uint8Array };
    ground_truth: string | Uint8Array;
  }[];

  return rows.map((row, i) => {
    const id = `${split}-${String(i).padStart(4, "0")}`;
    const isPng = row.image.bytes[0] === 0x89;
    writeFileSync(path.join(dir, `${id}.${isPng ? "png" : "jpg"}`), row.image.bytes);
    const text = typeof row.ground_truth === "string" ? row.ground_truth : new TextDecoder().decode(row.ground_truth);
    return { id, gt: JSON.parse(text).gt_parse as unknown };
  });
}

async function main() {
  const [name, split, limitArg] = process.argv.slice(2);
  const limit = limitArg ? Number(limitArg) : Infinity;
  if (!(name in DATASETS) || !["train", "validation", "test"].includes(split)) {
    console.error("Usage: tsx scripts/eval/download.ts <sroie|cord> <train|validation|test> [limit]");
    process.exit(1);
  }

  const dir = path.join("eval", "data", name, split);
  mkdirSync(dir, { recursive: true });

  const dataset = DATASETS[name as keyof typeof DATASETS];
  if (name === "cord" && split === "train") {
    console.error("The CORD train files are 490 MB each. Use the validation split for tuning.");
    process.exit(1);
  }
  const labels =
    name === "cord"
      ? await fromParquet(CORD_PARQUET[split as "validation" | "test"], split, dir, limit)
      : await fromRowsService(dataset, split, dir, limit);

  labels.sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(path.join(dir, "labels.json"), JSON.stringify(labels));
  console.log(`Saved ${labels.length} receipts to ${dir}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
