"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, FileUp, Loader, TriangleAlert, CircleCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { PrepareError, prepareFile } from "@/lib/client/prepare-file";
import { Button } from "@/components/ui/button";
import { cn, DEMO } from "@/lib/utils";

type Item = { key: string; name: string; state: "preparing" | "uploading" | "reading" | "done" | "error"; message?: string };

const PARALLEL = 3;

export function UploadPanel({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);

  const patch = useCallback((key: string, change: Partial<Item>) => {
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));
  }, []);

  const handleOne = useCallback(
    async (file: File, key: string) => {
      const supabase = createClient();
      try {
        const prepared = await prepareFile(file);
        patch(key, { state: "uploading" });

        const id = crypto.randomUUID();
        const path = `${workspaceId}/${id}.${prepared.ext}`;

        // The file goes straight to storage, so it never passes through the server.
        const upload = await supabase.storage.from("receipts").upload(path, prepared.blob, { contentType: prepared.mime });
        if (upload.error) throw new Error("Upload failed. Check your connection and try again.");

        const insert = await supabase
          .from("expenses")
          .insert({ id, workspace_id: workspaceId, file_path: path, file_name: prepared.name, mime_type: prepared.mime });
        if (insert.error) {
          await supabase.storage.from("receipts").remove([path]);
          throw new Error("Could not save the receipt.");
        }
        router.refresh();

        patch(key, { state: "reading" });
        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ expenseId: id }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? "Could not read the receipt.");
        }
        patch(key, { state: "done" });
      } catch (err) {
        const message = err instanceof PrepareError || err instanceof Error ? err.message : "Something went wrong.";
        patch(key, { state: "error", message });
      } finally {
        router.refresh();
      }
    },
    [patch, router, workspaceId],
  );

  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const entries = files.map((file) => ({ file, key: crypto.randomUUID() }));
      setItems((list) => [
        ...entries.map((e) => ({ key: e.key, name: e.file.name, state: "preparing" as const })),
        ...list,
      ]);

      // A small pool, so a big batch does not open dozens of requests at once.
      const queue = [...entries];
      const workers = Array.from({ length: Math.min(PARALLEL, queue.length) }, async () => {
        for (let next = queue.shift(); next; next = queue.shift()) {
          await handleOne(next.file, next.key);
        }
      });
      await Promise.all(workers);
    },
    [handleOne],
  );

  if (DEMO) {
    return <p className="rounded-card border border-line bg-surface px-6 py-8 text-center text-sm text-ink-2">Uploads are off in the demo.</p>;
  }

  const busy = items.some((i) => i.state === "preparing" || i.state === "uploading" || i.state === "reading");

  return (
    <div className="flex flex-col gap-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-4 rounded-card border border-dashed border-line-strong bg-surface px-6 py-8 text-center",
          dragging && "border-primary bg-surface-2",
        )}
      >
        <div>
          <p className="font-medium">Add receipts and invoices</p>
          <p className="mt-1 text-sm text-ink-2">Photos or PDFs, as many as you like. Drop them here or choose them.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={() => cameraInput.current?.click()} className="md:hidden">
            <Camera /> Take a photo
          </Button>
          <Button size="lg" variant="secondary" onClick={() => fileInput.current?.click()}>
            <FileUp /> Choose files
          </Button>
        </div>
        <input
          ref={fileInput}
          type="file"
          multiple
          accept="image/*,application/pdf"
          className="sr-only"
          aria-label="Choose receipt files"
          onChange={(e) => {
            if (e.target.files) void handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={cameraInput}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          aria-label="Take a photo of a receipt"
          onChange={(e) => {
            if (e.target.files) void handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {items.length > 0 && (
        <ul className="flex flex-col divide-y divide-line rounded-card border border-line bg-surface" aria-live="polite">
          {items.slice(0, 12).map((item) => (
            <li key={item.key} className="flex items-center gap-3 px-4 py-2.5 text-sm">
              <span className="shrink-0 [&_svg]:size-4">
                {item.state === "done" ? (
                  <CircleCheck className="text-good" />
                ) : item.state === "error" ? (
                  <TriangleAlert className="text-critical" />
                ) : (
                  <Loader className="animate-spin text-ink-2" />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              <span className={cn("shrink-0 text-xs", item.state === "error" ? "text-critical" : "text-ink-2")}>
                {item.state === "preparing" && "Preparing"}
                {item.state === "uploading" && "Uploading"}
                {item.state === "reading" && "Reading"}
                {item.state === "done" && "Done"}
                {item.state === "error" && item.message}
              </span>
            </li>
          ))}
          {busy && <li className="px-4 py-2 text-xs text-ink-2">You can leave this page open while the receipts are read.</li>}
        </ul>
      )}
    </div>
  );
}
