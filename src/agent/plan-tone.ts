import { lineToneRaster, planMeasureOfPixels, type PlanMeasure } from "../document/underlay-display.ts";
import { decodeUnderlayBytes, type Underlay } from "../document/underlay.ts";
import { picturePixels } from "./picture-pixels.ts";
import { inkShareOfPixels, type InkShare } from "../document/ink-box.ts";
import { nodePdfFiles } from "./pdf-files-node.ts";

/**
 * A plan's own line tone, measured without a browser, so a plan placed from
 * `plot` starts with the same levels the desk gives it (underlay-display.ts
 * `measureLineTone`). A PDF page is drawn by pdf.js on @napi-rs/canvas, the
 * canvas pdf.js itself asks for in Node; a picture is read by picture-pixels.
 * Null when the page can't be drawn here (no canvas on this machine, a file
 * pdf.js can't read): the plan then keeps the plain fade.
 */

type Clip = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
export type PlanToneSource = {
  readonly mimeType: string;
  readonly bytes: Uint8Array;
  readonly page: number;
  readonly width: number;
  readonly height: number;
  readonly clip?: Clip | null;
};

type Ctx2d = { fillStyle: string; fillRect(x: number, y: number, w: number, h: number): void; getImageData(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray } };
type NodeCanvas = { width: number; height: number; getContext(kind: "2d"): Ctx2d };
type CanvasModule = { createCanvas(width: number, height: number): NodeCanvas };
type PdfPage = { getViewport(o: { scale: number }): { width: number; height: number }; render(o: Record<string, unknown>): { promise: Promise<void> } };
type PdfFile = { numPages: number; getPage(n: number): Promise<PdfPage>; destroy(): Promise<void> };
type Pdfjs = { getDocument(o: Record<string, unknown>): { promise: Promise<PdfFile> } };
const NODE_PDFJS = "pdfjs-dist/legacy/build/pdf.mjs";
const NODE_CANVAS = "@napi-rs/canvas";

async function pdfMeasure(source: PlanToneSource): Promise<PlanMeasure | null> {
  const pdfjs = (await import(/* @vite-ignore */ NODE_PDFJS)) as Pdfjs;
  const { createCanvas } = (await import(/* @vite-ignore */ NODE_CANVAS)) as CanvasModule;
  const pdf = await pdfjs.getDocument({ ...nodePdfFiles(), data: source.bytes.slice(), disableAutoFetch: true, disableStream: true, isEvalSupported: false, verbosity: 0 }).promise;
  try {
    const page = await pdf.getPage(Math.min(Math.max(1, source.page), pdf.numPages));
    const unit = page.getViewport({ scale: 1 });
    const raster = lineToneRaster({ width: unit.width, height: unit.height }, source.clip);
    const viewport = page.getViewport({ scale: raster.scale });
    const canvas = createCanvas(raster.widthPx, raster.heightPx);
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, raster.widthPx, raster.heightPx);
    // annotationMode 0: the plan's own page only, as the desk and the issued PDF show it.
    await page.render({ canvasContext: context, canvas, viewport, annotationMode: 0 }).promise;
    const { x0, y0, x1, y1 } = raster.box;
    if (!(x1 > x0 && y1 > y0)) return null;
    const pixels = context.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    return planMeasureOfPixels(pixels, x1 - x0, { x0: 0, y0: 0, x1: x1 - x0, y1: y1 - y0 });
  } finally {
    await pdf.destroy();
  }
}

async function pictureMeasure(source: PlanToneSource): Promise<PlanMeasure | null> {
  const picture = await picturePixels(source.mimeType, source.bytes);
  if (!picture) return null;
  const clip = source.clip;
  const at = (value: number, max: number): number => Math.min(max, Math.max(0, Math.round(value)));
  const box = clip
    ? { x0: at(clip.x0, picture.width), y0: at(clip.y0, picture.height), x1: at(clip.x1, picture.width), y1: at(clip.y1, picture.height) }
    : { x0: 0, y0: 0, x1: picture.width, y1: picture.height };
  return planMeasureOfPixels(picture.rgb, picture.width, box, 3);
}

/** A plan's look (line drawing, photo, colored plan) and its line tone. Null when it can't be drawn here. */
export async function planMeasure(source: PlanToneSource): Promise<PlanMeasure | null> {
  try {
    return source.mimeType === "application/pdf" ? await pdfMeasure(source) : await pictureMeasure(source);
  } catch {
    return null;
  }
}

export async function planLineTone(source: PlanToneSource): Promise<number | null> {
  return (await planMeasure(source))?.levels ?? null;
}

/** The look and line tone of a plan already on a Sheet, over the part its crop shows. */
export function underlayMeasure(underlay: Underlay): Promise<PlanMeasure | null> {
  let bytes: Uint8Array;
  try {
    bytes = decodeUnderlayBytes(underlay.source.bytesBase64);
  } catch {
    return Promise.resolve(null);
  }
  return planMeasure({ mimeType: underlay.source.kind === "pdf" ? "application/pdf" : underlay.source.mimeType, bytes, page: underlay.source.page, width: underlay.source.width, height: underlay.source.height, clip: underlay.clip ?? null });
}

/** The line tone of a plan already on a Sheet, over the part its crop shows. */
export async function underlayLineTone(underlay: Underlay): Promise<number | null> {
  return (await underlayMeasure(underlay))?.levels ?? null;
}

/** Trim margins (ink-box.ts) without a browser: where the drawing sits on the plan's whole page, as shares of it. */
export async function underlayInkShare(underlay: Underlay): Promise<InkShare | null> {
  try {
    const bytes = decodeUnderlayBytes(underlay.source.bytesBase64);
    if (underlay.source.kind === "pdf") {
      const pdfjs = (await import(/* @vite-ignore */ NODE_PDFJS)) as Pdfjs;
      const { createCanvas } = (await import(/* @vite-ignore */ NODE_CANVAS)) as CanvasModule;
      const pdf = await pdfjs.getDocument({ ...nodePdfFiles(), data: bytes.slice(), disableAutoFetch: true, disableStream: true, isEvalSupported: false, verbosity: 0 }).promise;
      try {
        const page = await pdf.getPage(Math.min(Math.max(1, underlay.source.page), pdf.numPages));
        const unit = page.getViewport({ scale: 1 });
        const raster = lineToneRaster({ width: unit.width, height: unit.height });
        const canvas = createCanvas(raster.widthPx, raster.heightPx);
        const context = canvas.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, raster.widthPx, raster.heightPx);
        await page.render({ canvasContext: context, canvas, viewport: page.getViewport({ scale: raster.scale }), annotationMode: 0 }).promise;
        return inkShareOfPixels(context.getImageData(0, 0, raster.widthPx, raster.heightPx).data, raster.widthPx, raster.heightPx);
      } finally {
        await pdf.destroy();
      }
    }
    const picture = await picturePixels(underlay.source.mimeType, bytes);
    return picture ? inkShareOfPixels(picture.rgb, picture.width, picture.height, 3) : null;
  } catch {
    return null;
  }
}
