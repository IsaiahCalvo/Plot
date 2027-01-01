import type { InkPicture } from "../document/plan-ink-words.ts";

/** A picture plan read no wider than this for its words (plan-ink-words.ts): enough for a 0.05 in letter on a 34 in Sheet. */
const MOST_WIDE_PX = 2600;

/**
 * A picture plan's pixels on the desk, for finding where its words are (plan-text-read.ts `usePicturePixels`).
 * The browser decodes it; a see-through pixel counts as paper.
 */
export async function browserPicturePixels(mimeType: string, bytes: Uint8Array): Promise<InkPicture | null> {
  if (typeof createImageBitmap !== "function") return null;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: mimeType }));
  } catch {
    return null;
  }
  try {
    const scale = Math.min(1, MOST_WIDE_PX / bitmap.width);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(width, height) : Object.assign(document.createElement("canvas"), { width, height });
    const context = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!context) return null;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    const rgba = context.getImageData(0, 0, width, height).data;
    const rgb = new Uint8Array(width * height * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
      rgb[j] = rgba[i]!;
      rgb[j + 1] = rgba[i + 1]!;
      rgb[j + 2] = rgba[i + 2]!;
    }
    return { width, height, rgb };
  } finally {
    bitmap.close();
  }
}
