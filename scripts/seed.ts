// Fills a Supabase project with two made-up businesses, their expenses and generated receipt files.
// This is the only script besides the isolation test that uses the secret key.
//
// Usage:
//   DEMO_PASSWORD=<at least 8 characters> npx tsx --env-file=.env.local scripts/seed.ts --yes
//
// It writes to whichever project .env.local points at, so it asks for --yes. Run it twice and you get the same result,
// because the demo users (and with them their data) are removed first.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { todayInLondon } from "@/lib/extract/checks";
import { evaluateExpense } from "@/lib/extract/evaluate";
import { penceToDecimal } from "@/lib/money";
import { normaliseVendor } from "@/lib/vendors";
import { BUSINESSES, buildExpenses, monthlySales, truthOf, type BusinessDef, type DemoExpense } from "./seed/demo-data";
import { renderReceipt } from "./seed/render";

const SEED = 7;

async function removeDemoUser(admin: SupabaseClient, email: string) {
  const { data } = await admin.auth.admin.listUsers({ perPage: 200 });
  const user = data?.users.find((u) => u.email === email);
  if (!user) return;

  const { data: ws } = await admin.from("workspaces").select("id").eq("created_by", user.id);
  for (const w of ws ?? []) {
    const { data: files } = await admin.storage.from("receipts").list(w.id, { limit: 1000 });
    if (files?.length) await admin.storage.from("receipts").remove(files.map((f) => `${w.id}/${f.name}`));
  }
  await admin.auth.admin.deleteUser(user.id);
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function rawExtraction(e: DemoExpense) {
  const t = truthOf(e);
  return {
    document_type: e.vendor.layout === "invoice" ? "invoice" : "receipt",
    vendor: t.vendor,
    date: t.date,
    currency: "GBP",
    items: t.items.map((i) => ({ description: i.description, quantity: i.quantity, amount: i.amount / 100 })),
    subtotal: t.subtotal === null ? null : t.subtotal / 100,
    tax: t.tax === null ? null : t.tax / 100,
    total: t.total / 100,
    payment_method: t.payment,
    category: t.category,
  };
}

async function seedBusiness(admin: SupabaseClient, business: BusinessDef, password: string, today: string) {
  await removeDemoUser(admin, business.email);

  const created = await admin.auth.admin.createUser({
    email: business.email,
    password,
    email_confirm: true,
    user_metadata: { business_name: business.name },
  });
  if (created.error) throw created.error;

  const { data: ws, error: wsError } = await admin.from("workspaces").select("id").eq("created_by", created.data.user.id).single();
  if (wsError) throw wsError;
  const workspaceId = ws.id as string;
  // With NEXT_PUBLIC_DEMO_MODE=true the workspaces are locked: the app cannot change them, only this script can.
  const demo = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
  await admin
    .from("workspaces")
    .update({ vat_registered: business.key === "joinery", ...(demo ? { is_demo: true } : {}) })
    .eq("id", workspaceId);

  const expenses = buildExpenses(business, today, SEED);

  // Remembered categories for the suppliers the owner would have corrected before.
  const remembered = new Map<string, DemoExpense["vendor"]>();
  for (const e of expenses) if (!e.inbox && e.vendor.category !== "stock") remembered.set(e.vendor.name, e.vendor);
  const rules = [...remembered.values()].slice(0, 4);
  await admin.from("vendors").insert(
    rules.map((v) => ({ workspace_id: workspaceId, name_normalised: normaliseVendor(v.name), display_name: v.name, default_category: v.category })),
  );
  const ruleNames = new Set(rules.map((v) => v.name));

  let inboxCount = 0;
  for (const e of expenses) {
    const id = crypto.randomUUID();
    const path = `${workspaceId}/${id}.jpg`;
    const image = await renderReceipt(e, business.name);
    const upload = await admin.storage.from("receipts").upload(path, image, { contentType: "image/jpeg" });
    if (upload.error) throw upload.error;

    const t = truthOf(e);
    const insert = await admin.from("expenses").insert({
      id,
      workspace_id: workspaceId,
      created_by: created.data.user.id,
      status: e.inbox ? "processing" : "confirmed",
      vendor: t.vendor,
      vendor_normalised: normaliseVendor(t.vendor),
      expense_date: t.date,
      currency: "GBP",
      total_pence: t.total,
      tax_pence: t.tax,
      payment_method: t.payment,
      category: t.category,
      category_source: ruleNames.has(t.vendor) ? "vendor_rule" : "model",
      file_path: path,
      file_name: `${slug(t.vendor)}-${t.date}.jpg`,
      mime_type: "image/jpeg",
      raw_extraction: rawExtraction(e),
      read_model: "demo data",
      confirmed_at: e.inbox ? null : `${t.date}T12:00:00Z`,
    });
    if (insert.error) throw insert.error;

    const items = await admin.from("expense_items").insert(
      t.items.map((item, position) => ({
        expense_id: id,
        workspace_id: workspaceId,
        position,
        description: item.description,
        quantity: item.quantity,
        amount_pence: item.amount,
      })),
    );
    if (items.error) throw items.error;

    // Receipts in the inbox go through the same checks as a freshly read receipt.
    if (e.inbox) {
      const evaluation = await evaluateExpense(admin, {
        id,
        workspaceId,
        vendor: t.vendor,
        date: t.date,
        currency: "GBP",
        totalPence: t.total,
        taxPence: t.tax,
        itemPence: t.items.map((i) => i.amount),
        raw: rawExtraction(e) as never,
      });
      await admin.from("expenses").update({ status: evaluation.status, flags: evaluation.flags }).eq("id", id);
      inboxCount++;
    }
  }

  const sales = monthlySales(business, today, SEED);
  await admin.from("sales").insert(sales.map((s) => ({ workspace_id: workspaceId, month: `${s.month}-01`, amount_pence: s.pence })));

  console.log(`${business.name}: ${expenses.length} expenses (${inboxCount} in the inbox), ${sales.length} months of sales, login ${business.email}`);
  console.log(`  total spend ${penceToDecimal(expenses.reduce((a, e) => a + e.printed.total, 0))} GBP`);
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const password = process.env.DEMO_PASSWORD;
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.");
  if (!password || password.length < 8) throw new Error("Set DEMO_PASSWORD to at least 8 characters.");

  console.log(`Target: ${new URL(url).host}`);
  if (!process.argv.includes("--yes")) {
    console.log("This replaces the two demo accounts and their data. Run again with --yes to go ahead.");
    return;
  }

  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const today = todayInLondon();
  for (const business of BUSINESSES) await seedBusiness(admin, business, password, today);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
