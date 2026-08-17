import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { addMonths, monthLabel } from "@/lib/dashboard";

// A plain form. The browser asks the server for the file, so no script is needed.
export function ExportForm({ thisMonth }: { thisMonth: string }) {
  const months = Array.from({ length: 12 }, (_, i) => addMonths(thisMonth, -i));

  return (
    <form action="/api/export" method="get" className="flex flex-wrap items-end gap-3 rounded-card border border-line bg-surface p-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="export-month">Month</Label>
        <Select id="export-month" name="month" defaultValue={thisMonth} className="w-44">
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="export-format">File</Label>
        <Select id="export-format" name="format" defaultValue="xlsx" className="w-44">
          <option value="xlsx">Excel (.xlsx)</option>
          <option value="csv">CSV</option>
        </Select>
      </div>
      <Button type="submit" variant="secondary">
        <Download /> Download for my accountant
      </Button>
    </form>
  );
}
