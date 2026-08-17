import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { addMonths, MONTH_PATTERN, monthStart } from "@/lib/dashboard";
import { toCsv } from "@/lib/export/csv";
import { toExcel } from "@/lib/export/excel";
import { toExportRows, type ExportExpense } from "@/lib/export/rows";
import { createClient } from "@/lib/supabase/server";

const querySchema = z.object({
  month: z.string().regex(MONTH_PATTERN),
  format: z.enum(["csv", "xlsx"]),
});

// Downloads one month of confirmed expenses. It uses the signed-in user's own session, so it can only see their workspace.
export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Use ?month=YYYY-MM&format=csv or xlsx." }, { status: 400 });
  const { month, format } = parsed.data;

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const [{ data: expenses, error }, { data: workspace }] = await Promise.all([
    supabase
      .from("expenses")
      .select("expense_date, vendor, category, total_pence, tax_pence, payment_method, notes, file_name")
      .eq("status", "confirmed")
      .gte("expense_date", monthStart(month))
      .lt("expense_date", monthStart(addMonths(month, 1)))
      .order("expense_date", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(5000)
      .overrideTypes<ExportExpense[]>(),
    supabase.from("workspaces").select("name").limit(1).maybeSingle(),
  ]);
  if (error) return NextResponse.json({ error: "Could not load the expenses." }, { status: 500 });

  const rows = toExportRows(expenses ?? []);
  const headers = { "Cache-Control": "no-store" };

  if (format === "csv") {
    return new NextResponse(toCsv(rows), {
      headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="docket-${month}.csv"` },
    });
  }

  const file = await toExcel(rows, month, workspace?.name ?? "");
  return new NextResponse(new Uint8Array(file), {
    headers: {
      ...headers,
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="docket-${month}.xlsx"`,
    },
  });
}
