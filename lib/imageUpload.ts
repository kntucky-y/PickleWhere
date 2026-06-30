/**
 * Client-side helpers to keep uploads under Vercel's ~4.5MB function body limit.
 * A base64 data URI inflates the file ~33%, so the JSON POST to our upload
 * routes must carry a file well under ~3.3MB raw. Images are downscaled +
 * re-encoded to JPEG so even an 8MB phone photo fits; PDFs can't be compressed,
 * so the caller must enforce a size cap (see PDF_MAX_BYTES).
 */

// Keep the encoded data URI under this so the JSON body stays < 4.5MB.
export const TARGET_MAX_BYTES = 3 * 1024 * 1024;
// PDFs are passed through uncompressed, so cap their raw size.
export const PDF_MAX_BYTES = 3 * 1024 * 1024;

function readDataUri(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Rough byte size of a base64 data URI. */
export function dataUriBytes(uri: string): number {
  const b64 = uri.slice(uri.indexOf(",") + 1);
  return Math.floor((b64.length * 3) / 4);
}

/**
 * Return an upload-ready data URI for a file. Images are downscaled to a max
 * dimension and re-encoded as JPEG, stepping quality down until under the
 * target size. Non-images (PDFs) are returned as-is.
 */
export async function toUploadDataUri(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    return readDataUri(file);
  }

  const img = await loadImage(await readDataUri(file));
  const maxDim = 1600;
  let { width, height } = img;
  if (Math.max(width, height) > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(img, 0, 0, width, height);

  for (const q of [0.82, 0.7, 0.6, 0.5, 0.4]) {
    const out = canvas.toDataURL("image/jpeg", q);
    if (dataUriBytes(out) < TARGET_MAX_BYTES) return out;
  }
  return canvas.toDataURL("image/jpeg", 0.4);
}
