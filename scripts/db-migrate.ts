// Applies supabase/migrations/*.sql to the project named in .env.local, in order.
// Uses the Supabase Management API, so no database password or Docker is needed.
// Applied files are recorded in supabase_migrations.schema_migrations (same table the Supabase CLI uses).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const ref = process.env.SUPABASE_PROJECT_REF;
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!ref || !token) {
  console.error("Set SUPABASE_PROJECT_REF and SUPABASE_ACCESS_TOKEN in .env.local.");
  process.exit(1);
}

async function sql(query: string) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 600)}`);
  return JSON.parse(text) as Record<string, unknown>[];
}

async function main() {
  await sql(`
    create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (
      version text primary key,
      name text,
      statements text[]
    );
  `);
  const done = new Set((await sql("select version from supabase_migrations.schema_migrations")).map((r) => String(r.version)));

  const dir = path.join(process.cwd(), "supabase", "migrations");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    const [version, ...rest] = file.replace(/\.sql$/, "").split("_");
    if (done.has(version)) {
      console.log(`skip   ${file}`);
      continue;
    }
    const body = readFileSync(path.join(dir, file), "utf8");
    // One request, so the file succeeds or fails as a whole.
    await sql(`${body}\n;insert into supabase_migrations.schema_migrations (version, name) values ('${version}', '${rest.join("_")}');`);
    console.log(`apply  ${file}`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
