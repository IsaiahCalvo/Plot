import type { Underlay } from "../document/model.ts";
import { decodeUnderlayBytes, type PlaceUnderlayInput } from "../document/underlay.ts";
import { lineToneRaster, planMeasureOfPixels, type PlanMeasure } from "../document/underlay-display.ts";
import { inkShareOfPixels, type InkShare } from "../document/ink-box.ts";
import type { PDFPageProxy } from "pdfjs-dist";
import { pdfjs } from "./pdfjs.ts";
import { pdfRenderOptions } from "./underlay-raster.ts";

/**
 * A plan's own line tone, measured on the desk (underlay-display.ts
 * `measureLineTone`): once when the plan is placed, and again when he presses
 * Set from plan (More, Floor plan). The page is drawn small, off screen, and
 * only the part its crop shows is counted. Undefined when it can't be drawn;
 * the plan then keeps the plain fade. The command line measures the same way
 * (agent/plan-tone.ts).
 */

type Clip = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
type Source = { kind: "pdf" | "image"; mimeType: string; bytes: Uint8Array; page: number; clip?: Clip | null };

function canvasOf(width: number, height: number): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } | null {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!context) return null;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, width, height);
  return { canvas, context };
}

function toneOf(context: CanvasRenderingContext2D, box: Clip): PlanMeasure | undefined {
  const w = box.x1 - box.x0;
  const h = box.y1 - box.y0;
  if (!(w > 0 && h > 0)) return undefined;
  return planMeasureOfPixels(context.getImageData(box.x0, box.y0, w, h).data, w, { x0: 0, y0: 0, x1: w, y1: h });
}

/** The look and line tone of a PDF page already open. */
export async function measureOfPdfPage(page: PDFPageProxy, clip?: Clip | null): Promise<PlanMeasure | undefined> {
  const unit = page.getViewport({ scale: 1 });
  const raster = lineToneRaster({ width: unit.width, height: unit.height }, clip);
  const made = canvasOf(raster.widthPx, raster.heightPx);
  if (!made) return undefined;
  await page.render({ canvasContext: made.context, canvas: made.canvas, viewport: page.getViewport({ scale: raster.scale }), ...pdfRenderOptions() }).promise;
  return toneOf(made.context, raster.box);
}

async function measure(source: Source): Promise<PlanMeasure | undefined> {
  if (typeof document === "undefined") return undefined;
  try {
    if (source.kind === "pdf") {
      const pdf = await pdfjs.getDocument({ data: source.bytes.slice(), disableAutoFetch: true, disableStream: true }).promise;
      try {
        return await measureOfPdfPage(await pdf.getPage(Math.min(Math.max(1, source.page), pdf.numPages)), source.clip);
      } finally {
        await pdf.destroy();
      }
    }
    if (typeof createImageBitmap !== "function") return undefined;
    const copy = new Uint8Array(source.bytes.byteLength);
    copy.set(source.bytes);
    const bitmap = await createImageBitmap(new Blob([copy], { type: source.mimeType }));
    try {
      const raster = lineToneRaster({ width: bitmap.width, height: bitmap.height }, source.clip);
      const made = canvasOf(raster.widthPx, raster.heightPx);
      if (!made) return undefined;
      made.context.drawImage(bitmap, 0, 0, raster.widthPx, raster.heightPx);
      return toneOf(made.context, raster.box);
    } finally {
      bitmap.close();
    }
  } catch {
    return undefined;
  }
}

/** The look (line drawing, photo, colored plan) and line tone of a file about to be placed; its crop, when it carries one, is the part counted. */
export function measureOfPlaceInput(input: PlaceUnderlayInput, carriedClip?: Clip | null): Promise<PlanMeasure | undefined> {
  try {
    const kind = input.mimeType === "application/pdf" || /\.pdf$/i.test(input.fileName) ? "pdf" : "image";
    return measure({ kind, mimeType: input.mimeType, bytes: decodeUnderlayBytes(input.bytesBase64), page: input.page ?? 1, clip: input.clip ?? carriedClip ?? null });
  } catch {
    return Promise.resolve(undefined);
  }
}

/** What a measured plan is placed with: an aerial goes in as Photo, a gray drawing with its line tone. Not measured, it is looked at when the job next opens. */
export function placedLook(measured: PlanMeasure | undefined): Pick<PlaceUnderlayInput, "tone" | "levels" | "measured"> {
  if (!measured) return { measured: false };
  return { ...(measured.look === "photo" ? { tone: "photo" as const } : {}), ...(measured.levels ? { levels: measured.levels } : {}) };
}

/** The look and line tone of the plan on a Sheet, over the part its crop shows. */
export function measureOfUnderlay(underlay: Underlay): Promise<PlanMeasure | undefined> {
  try {
    return measure({ kind: underlay.source.kind, mimeType: underlay.source.mimeType, bytes: decodeUnderlayBytes(underlay.source.bytesBase64), page: underlay.source.page, clip: underlay.clip ?? null });
  } catch {
    return Promise.resolve(undefined);
  }
}

/** The line tone of the plan on a Sheet, over the part its crop shows. */
export async function lineToneOfUnderlay(underlay: Underlay): Promise<number | undefined> {
  return (await measureOfUnderlay(underlay))?.levels;
}

/**
 * Trim margins (ink-box.ts): where the drawing sits on the plan's whole page, its crop left out, as shares of the
 * page. Drawn small, off screen, as the line tone is. Null when it can't be drawn or the page is blank.
 */
export async function inkShareOfUnderlay(underlay: Underlay): Promise<InkShare | null> {
  if (typeof document === "undefined") return null;
  try {
    const bytes = decodeUnderlayBytes(underlay.source.bytesBase64);
    if (underlay.source.kind === "pdf") {
      const pdf = await pdfjs.getDocument({ data: bytes.slice(), disableAutoFetch: true, disableStream: true }).promise;
      try {
        const page = await pdf.getPage(Math.min(Math.max(1, underlay.source.page), pdf.numPages));
        const unit = page.getViewport({ scale: 1 });
        const raster = lineToneRaster({ width: unit.width, height: unit.height });
        const made = canvasOf(raster.widthPx, raster.heightPx);
        if (!made) return null;
        await page.render({ canvasContext: made.context, canvas: made.canvas, viewport: page.getViewport({ scale: raster.scale }), ...pdfRenderOptions() }).promise;
        return inkShareOfPixels(made.context.getImageData(0, 0, raster.widthPx, raster.heightPx).data, raster.widthPx, raster.heightPx);
      } finally {
        await pdf.destroy();
      }
    }
    if (typeof createImageBitmap !== "function") return null;
    const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: underlay.source.mimeType }));
    try {
      const raster = lineToneRaster({ width: bitmap.width, height: bitmap.height });
      const made = canvasOf(raster.widthPx, raster.heightPx);
      if (!made) return null;
      made.context.drawImage(bitmap, 0, 0, raster.widthPx, raster.heightPx);
      return inkShareOfPixels(made.context.getImageData(0, 0, raster.widthPx, raster.heightPx).data, raster.widthPx, raster.heightPx);
    } finally {
      bitmap.close();
    }
  } catch {
    return null;
  }
}
