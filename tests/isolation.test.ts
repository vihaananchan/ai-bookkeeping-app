// Checks that one business cannot read or change another business's data.
// Runs against the dev Supabase project (see .env.local). It makes two throwaway users and deletes them after.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const configured = Boolean(url && publishableKey && secretKey);

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const PDF = new Blob(["%PDF-1.4\n%%EOF\n"], { type: "application/pdf" });

type Person = { id: string; client: SupabaseClient; workspaceId: string };

describe.skipIf(!configured)("workspace isolation", () => {
  let admin: SupabaseClient;
  let a: Person;
  let b: Person;
  let aExpenseId: string;
  let aFilePath: string;

  async function makePerson(label: string): Promise<Person> {
    const email = `isolation-${label}-${randomUUID().slice(0, 8)}@example.test`;
    const password = randomUUID();
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { business_name: `Isolation ${label}` },
    });
    if (created.error) throw created.error;

    const client = createClient(url!, publishableKey!, noSession);
    const signedIn = await client.auth.signInWithPassword({ email, password });
    if (signedIn.error) throw signedIn.error;

    const ws = await client.from("workspaces").select("id").single();
    if (ws.error) throw ws.error;
    return { id: created.data.user.id, client, workspaceId: ws.data.id };
  }

  beforeAll(async () => {
    admin = createClient(url!, secretKey!, noSession);
    a = await makePerson("a");
    b = await makePerson("b");

    aExpenseId = randomUUID();
    aFilePath = `${a.workspaceId}/${aExpenseId}.pdf`;

    const upload = await a.client.storage.from("receipts").upload(aFilePath, PDF, { contentType: "application/pdf" });
    if (upload.error) throw upload.error;

    const expense = await a.client.from("expenses").insert({
      id: aExpenseId,
      workspace_id: a.workspaceId,
      status: "confirmed",
      vendor: "Secret Supplier Ltd",
      vendor_normalised: "secret supplier",
      expense_date: "2026-07-14",
      total_pence: 12000,
      tax_pence: 2000,
      category: "stock",
      file_path: aFilePath,
    });
    if (expense.error) throw expense.error;

    const item = await a.client
      .from("expense_items")
      .insert({ expense_id: aExpenseId, workspace_id: a.workspaceId, description: "Flour", amount_pence: 12000 });
    if (item.error) throw item.error;

    const vendor = await a.client
      .from("vendors")
      .insert({ workspace_id: a.workspaceId, name_normalised: "secret supplier", display_name: "Secret Supplier", default_category: "stock" });
    if (vendor.error) throw vendor.error;

    const sales = await a.client.from("sales").insert({ workspace_id: a.workspaceId, month: "2026-07-01", amount_pence: 500000 });
    if (sales.error) throw sales.error;
  });

  afterAll(async () => {
    if (!admin) return;
    const paths = [aFilePath].filter(Boolean);
    if (paths.length) await admin.storage.from("receipts").remove(paths);
    for (const person of [a, b]) {
      if (person) await admin.auth.admin.deleteUser(person.id);
    }
  });

  it("lets user A see their own data (control)", async () => {
    const expenses = await a.client.from("expenses").select("id");
    expect(expenses.data).toHaveLength(1);

    const download = await a.client.storage.from("receipts").download(aFilePath);
    expect(download.error).toBeNull();
    expect(download.data?.size).toBeGreaterThan(0);

    const view = await a.client.from("monthly_category_spend").select("total_pence");
    expect(view.data).toEqual([{ total_pence: 12000 }]);
  });

  it("gives each user their own workspace", () => {
    expect(a.workspaceId).not.toEqual(b.workspaceId);
  });

  it.each(["workspaces", "workspace_members", "expenses", "expense_items", "vendors", "sales"])(
    "user B reads nothing from %s that belongs to A",
    async (table) => {
      const all = await b.client.from(table).select("*");
      expect(all.error).toBeNull();
      expect(JSON.stringify(all.data)).not.toContain(a.workspaceId);

      const filtered = await b.client.from(table).select("*").eq(table === "workspaces" ? "id" : "workspace_id", a.workspaceId);
      expect(filtered.data).toEqual([]);
    },
  );

  it("shows user B nothing through the dashboard views", async () => {
    for (const view of ["monthly_category_spend", "monthly_vendor_spend"]) {
      const res = await b.client.from(view).select("*");
      expect(res.error).toBeNull();
      expect(res.data).toEqual([]);
    }
  });

  it("stops user B inserting an expense into A's workspace", async () => {
    const res = await b.client.from("expenses").insert({
      workspace_id: a.workspaceId,
      vendor: "Planted",
      file_path: `${a.workspaceId}/${randomUUID()}.pdf`,
    });
    expect(res.error?.code).toBe("42501");
  });

  it("stops user B adding items, vendors or sales to A's workspace", async () => {
    const item = await b.client
      .from("expense_items")
      .insert({ expense_id: aExpenseId, workspace_id: a.workspaceId, description: "Planted", amount_pence: 1 });
    expect(item.error?.code).toBe("42501");

    const vendor = await b.client
      .from("vendors")
      .insert({ workspace_id: a.workspaceId, name_normalised: "planted", display_name: "Planted", default_category: "other" });
    expect(vendor.error?.code).toBe("42501");

    const sales = await b.client.from("sales").insert({ workspace_id: a.workspaceId, month: "2026-06-01", amount_pence: 1 });
    expect(sales.error?.code).toBe("42501");
  });

  it("stops user B attaching an item to A's expense from B's own workspace", async () => {
    const res = await b.client
      .from("expense_items")
      .insert({ expense_id: aExpenseId, workspace_id: b.workspaceId, description: "Cross link", amount_pence: 1 });
    expect(res.error).not.toBeNull();
  });

  it("stops user B moving their own expense into A's workspace", async () => {
    const id = randomUUID();
    const path = `${b.workspaceId}/${id}.pdf`;
    const own = await b.client.from("expenses").insert({ id, workspace_id: b.workspaceId, file_path: path });
    expect(own.error).toBeNull();

    const move = await b.client.from("expenses").update({ workspace_id: a.workspaceId }).eq("id", id);
    expect(move.error).not.toBeNull();
  });

  it("leaves A's rows unchanged when user B tries to update or delete them", async () => {
    const update = await b.client.from("expenses").update({ vendor: "Hacked" }).eq("id", aExpenseId).select();
    expect(update.data).toEqual([]);

    const rename = await b.client.from("workspaces").update({ name: "Hacked" }).eq("id", a.workspaceId).select();
    expect(rename.data).toEqual([]);

    const remove = await b.client.from("expenses").delete().eq("id", aExpenseId).select();
    expect(remove.data).toEqual([]);

    const check = await admin.from("expenses").select("vendor").eq("id", aExpenseId).single();
    expect(check.data?.vendor).toBe("Secret Supplier Ltd");
    const ws = await admin.from("workspaces").select("name").eq("id", a.workspaceId).single();
    expect(ws.data?.name).toBe("Isolation a");
  });

  it("stops user B creating a workspace or adding themselves to A's", async () => {
    const ws = await b.client.from("workspaces").insert({ name: "Mine now", created_by: b.id });
    expect(ws.error).not.toBeNull();

    const member = await b.client.from("workspace_members").insert({ workspace_id: a.workspaceId, user_id: b.id });
    expect(member.error).not.toBeNull();
  });

  it("stops user B downloading, signing or listing A's receipt file", async () => {
    const download = await b.client.storage.from("receipts").download(aFilePath);
    expect(download.data).toBeNull();
    expect(download.error).not.toBeNull();

    const signed = await b.client.storage.from("receipts").createSignedUrl(aFilePath, 60);
    expect(signed.data).toBeNull();
    expect(signed.error).not.toBeNull();

    const list = await b.client.storage.from("receipts").list(a.workspaceId);
    expect(list.data ?? []).toEqual([]);
  });

  it("stops user B uploading into or deleting from A's folder", async () => {
    const upload = await b.client.storage
      .from("receipts")
      .upload(`${a.workspaceId}/${randomUUID()}.pdf`, PDF, { contentType: "application/pdf" });
    expect(upload.error).not.toBeNull();

    await b.client.storage.from("receipts").remove([aFilePath]);
    const stillThere = await admin.storage.from("receipts").download(aFilePath);
    expect(stillThere.error).toBeNull();
  });

  it("lets user B use their own folder", async () => {
    const path = `${b.workspaceId}/${randomUUID()}.pdf`;
    const upload = await b.client.storage.from("receipts").upload(path, PDF, { contentType: "application/pdf" });
    expect(upload.error).toBeNull();
    const download = await b.client.storage.from("receipts").download(path);
    expect(download.error).toBeNull();
    await b.client.storage.from("receipts").remove([path]);
  });

  it("keeps a demo workspace read-only for its own member", async () => {
    const demo = await makePerson("demo");
    const id = randomUUID();
    const path = `${demo.workspaceId}/${id}.pdf`;
    try {
      // Set up as admin, because the member cannot write here.
      await admin.from("workspaces").update({ is_demo: true }).eq("id", demo.workspaceId);
      await admin.storage.from("receipts").upload(path, PDF, { contentType: "application/pdf" });
      const seeded = await admin
        .from("expenses")
        .insert({ id, workspace_id: demo.workspaceId, created_by: demo.id, status: "confirmed", vendor: "Demo Supplier", total_pence: 100, expense_date: "2026-07-14", file_path: path });
      expect(seeded.error).toBeNull();

      const read = await demo.client.from("expenses").select("id");
      expect(read.data).toHaveLength(1);

      const insert = await demo.client.from("expenses").insert({ workspace_id: demo.workspaceId, file_path: `${demo.workspaceId}/${randomUUID()}.pdf` });
      expect(insert.error?.code).toBe("42501");

      const update = await demo.client.from("expenses").update({ vendor: "Changed" }).eq("id", id).select();
      expect(update.data).toEqual([]);
      const rename = await demo.client.from("workspaces").update({ is_demo: false }).eq("id", demo.workspaceId).select();
      expect(rename.error).not.toBeNull();

      const remove = await demo.client.from("expenses").delete().eq("id", id).select();
      expect(remove.data).toEqual([]);

      const upload = await demo.client.storage.from("receipts").upload(`${demo.workspaceId}/${randomUUID()}.pdf`, PDF, { contentType: "application/pdf" });
      expect(upload.error).not.toBeNull();
      await demo.client.storage.from("receipts").remove([path]);

      const after = await admin.from("expenses").select("vendor").eq("id", id).single();
      expect(after.data?.vendor).toBe("Demo Supplier");
      const file = await admin.storage.from("receipts").download(path);
      expect(file.error).toBeNull();
      const ws = await admin.from("workspaces").select("is_demo").eq("id", demo.workspaceId).single();
      expect(ws.data?.is_demo).toBe(true);
    } finally {
      await admin.storage.from("receipts").remove([path]);
      await admin.auth.admin.deleteUser(demo.id);
    }
  });

  it("gives a signed-out visitor nothing", async () => {
    const visitor = createClient(url!, publishableKey!, noSession);

    for (const table of ["workspaces", "expenses", "monthly_category_spend"]) {
      const res = await visitor.from(table).select("*");
      expect(res.data).toBeNull();
      expect(res.error).not.toBeNull();
    }

    const download = await visitor.storage.from("receipts").download(aFilePath);
    expect(download.error).not.toBeNull();
  });
});
