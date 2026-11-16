import { cleanScan, DEFAULT_SPECK_IN, encodeScanPng, measureGround, type ScanClean } from "../document/scan-clean.ts";
import { decodeUnderlayBytes, encodeUnderlayBytes, type Underlay } from "../document/underlay.ts";

/** A scan larger than this is cleaned from the command line, where memory is not the browser tab's. */
const MOST_PIXELS = 48_000_000;

export type DeskCleaned = { readonly bytesBase64: string; readonly clean: ScanClean; readonly specks: number; readonly erased?: number };

/**
 * Clean scan on the desk (scan-clean.ts): the browser decodes the picture as it was scanned at its full size,
 * the same pure pass the command line runs cleans it, and the result goes back as a PNG. Null when the browser
 * cannot read the picture or it is too large for the tab.
 */
export async function cleanedForDesk(underlay: Underlay, opts: { readonly erase?: ScanClean["erase"] | null } = {}): Promise<DeskCleaned | null> {
  if (underlay.source.kind !== "image" || typeof createImageBitmap !== "function") return null;
  const scan = underlay.source.asScanned ?? { mimeType: underlay.source.mimeType, bytesBase64: underlay.source.bytesBase64 };
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([decodeUnderlayBytes(scan.bytesBase64) as BlobPart], { type: scan.mimeType }));
  } catch {
    return null;
  }
  try {
    const { width, height } = bitmap;
    if (width * height > MOST_PIXELS) return null;
    const canvas = typeof OffscreenCanvas === "function" ? new OffscreenCanvas(width, height) : Object.assign(document.createElement("canvas"), { width, height });
    const context = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!context) return null;
    // A see-through pixel is paper.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0);
    const rgba = context.getImageData(0, 0, width, height).data;
    const rgb = new Uint8Array(width * height * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
      rgb[j] = rgba[i]!;
      rgb[j + 1] = rgba[i + 1]!;
      rgb[j + 2] = rgba[i + 2]!;
    }
    const picture = { width, height, rgb };
    // Set again keeps what the plan had; a first clean measures the paper and takes the usual speck.
    const kept: ScanClean = underlay.source.clean ?? { ground: measureGround(picture), speckIn: DEFAULT_SPECK_IN, darken: 0 };
    // Erase colors given here replace the plan's; null takes them off.
    const { erase: _was, ...rest } = kept;
    const erase = opts.erase === undefined ? kept.erase : opts.erase;
    const clean: ScanClean = erase ? { ...rest, erase } : rest;
    const cleaned = cleanScan(picture, underlay.source.width / Math.max(underlay.placement.widthIn, 1e-9), clean);
    return { bytesBase64: encodeUnderlayBytes(encodeScanPng(cleaned)), clean, specks: cleaned.specks, ...(cleaned.erased !== undefined ? { erased: cleaned.erased } : {}) };
  } finally {
    bitmap.close();
  }
}

