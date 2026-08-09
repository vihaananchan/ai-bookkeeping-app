// Runs in the browser. Shrinks big phone photos before upload so they send quickly
// and stay under the reader's image size limit. PDFs are sent as they are.

const MAX_EDGE = 2000;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

export type PreparedFile = { blob: Blob; mime: string; ext: string; name: string };

export class PrepareError extends Error {}

export async function prepareFile(file: File): Promise<PreparedFile> {
  if (file.type === "application/pdf") {
    if (file.size > MAX_PDF_BYTES) throw new PrepareError("PDF is over 10 MB.");
    return { blob: file, mime: "application/pdf", ext: "pdf", name: file.name };
  }

  if (!file.type.startsWith("image/")) throw new PrepareError("Use a photo or a PDF.");

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PrepareError("This image type cannot be read. Try JPG, PNG or PDF.");
  }

  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PrepareError("This browser cannot resize the photo.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new PrepareError("Could not prepare the photo.");
  return { blob, mime: "image/jpeg", ext: "jpg", name: file.name.replace(/\.[^.]+$/, "") + ".jpg" };
}
