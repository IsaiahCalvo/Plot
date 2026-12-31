import { decodeUnderlayBytes, encodeUnderlayBytes, type Underlay } from "../document/underlay.ts";
import { nodePdfFiles } from "./pdf-files-node.ts";

/**
 * A part of a PDF floor plan's page as a PNG: the architect's own key plan, cut from the corner of his sheet,
 * to stand as the Sheet's key plan (`plot sheet key-plan --from-plan`). The page is drawn by pdf.js on
 * @napi-rs/canvas, as plan-tone.ts draws it to measure its tone. The box is in points from the page's top
 * left as it shows, the same numbers `sheet plan --crop` and `plan text` use.
 */

type Context2d = {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  save(): void;
  restore(): void;
  beginPath(): void;
  rect(x: number, y: number, w: number, h: number): void;
  clip(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  stroke(): void;
};
type NodeCanvas = { getContext(kind: "2d"): Context2d; toBuffer(mime: "image/png"): Uint8Array };
type CanvasModule = { createCanvas(width: number, height: number): NodeCanvas };
type PdfPage = { getViewport(o: { scale: number; offsetX?: number; offsetY?: number }): { width: number; height: number }; render(o: Record<string, unknown>): { promise: Promise<void> } };
type PdfFile = { numPages: number; getPage(n: number): Promise<PdfPage>; destroy(): Promise<void> };
type Pdfjs = { getDocument(o: Record<string, unknown>): { promise: Promise<PdfFile> } };
const NODE_PDFJS = "pdfjs-dist/legacy/build/pdf.mjs";
const NODE_CANVAS = "@napi-rs/canvas";
/** The longer side of the cut, in pixels: sharp at the key plan's 2 in on a 300 dpi print. */
const LONG_SIDE_PX = 1100;

export type PlanPart = { readonly mimeType: "image/png"; readonly bytesBase64: string; readonly widthPx: number; readonly heightPx: number };

type Box = { x0: number; y0: number; x1: number; y1: number };

/** The hatch Plot's own key plan gives its Sheet: thin lines at 45 degrees and a firm outline. */
function hatch(context: Context2d, mark: Box, x0: number, y0: number, scale: number, widthPx: number, heightPx: number): void {
  const mx = (Math.min(mark.x0, mark.x1) - x0) * scale;
  const my = (Math.min(mark.y0, mark.y1) - y0) * scale;
  const mw = Math.abs(mark.x1 - mark.x0) * scale;
  const mh = Math.abs(mark.y1 - mark.y0) * scale;
  if (!(mw > 2 && mh > 2) || mx < -1 || my < -1 || mx + mw > widthPx + 1 || my + mh > heightPx + 1) throw new Error("--mark is the part of the key plan this Sheet shows, two corners in page points inside the --from-plan box.");
  const line = Math.max(1.5, Math.max(widthPx, heightPx) / 550);
  context.save();
  context.beginPath();
  context.rect(mx, my, mw, mh);
  context.clip();
  context.strokeStyle = "#000";
  context.lineWidth = line;
  context.beginPath();
  const step = Math.max(8, Math.max(widthPx, heightPx) / 70);
  for (let at = -mh; at < mw; at += step) {
    context.moveTo(mx + at, my + mh);
    context.lineTo(mx + at + mh, my);
  }
  context.stroke();
  context.restore();
  context.strokeStyle = "#000";
  context.lineWidth = line * 2;
  context.strokeRect(mx, my, mw, mh);
}

/**
 * `mark` (page points, like the box) hatches "this Sheet" on the cut: an architect's key plan that names one
 * area only does not say where the other Sheets of the floor are (hub look pass 21, Franklin B02 to B04).
 */
export async function planPartPng(underlay: Underlay, box: Box, mark?: Box): Promise<PlanPart> {
  if (underlay.source.kind !== "pdf") return picturePart(underlay, box, mark);
  const x0 = Math.min(box.x0, box.x1);
  const y0 = Math.min(box.y0, box.y1);
  const w = Math.abs(box.x1 - box.x0);
  const h = Math.abs(box.y1 - box.y0);
  if (!(w > 1 && h > 1)) throw new Error("--from-plan takes two corners of the key plan on the page, x0,y0,x1,y1 in points.");
  const pdfjs = (await import(/* @vite-ignore */ NODE_PDFJS)) as Pdfjs;
  const { createCanvas } = (await import(/* @vite-ignore */ NODE_CANVAS)) as CanvasModule;
  const pdf = await pdfjs.getDocument({ ...nodePdfFiles(), data: decodeUnderlayBytes(underlay.source.bytesBase64).slice(), disableAutoFetch: true, disableStream: true, isEvalSupported: false, verbosity: 0 }).promise;
  try {
    const page = await pdf.getPage(Math.min(Math.max(1, Math.round(underlay.source.page || 1)), pdf.numPages));
    const whole = page.getViewport({ scale: 1 });
    if (x0 < -1 || y0 < -1 || x0 + w > whole.width + 1 || y0 + h > whole.height + 1) throw new Error(`That box runs off the page, which is ${Math.round(whole.width)} x ${Math.round(whole.height)} points.`);
    const scale = Math.min(8, LONG_SIDE_PX / Math.max(w, h));
    const widthPx = Math.max(1, Math.round(w * scale));
    const heightPx = Math.max(1, Math.round(h * scale));
    const canvas = createCanvas(widthPx, heightPx);
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, widthPx, heightPx);
    const viewport = page.getViewport({ scale, offsetX: -x0 * scale, offsetY: -y0 * scale });
    await page.render({ canvasContext: context, canvas, viewport, annotationMode: 0 }).promise;
    if (mark) hatch(context, mark, x0, y0, scale, widthPx, heightPx);
    return { mimeType: "image/png", bytesBase64: encodeUnderlayBytes(new Uint8Array(canvas.toBuffer("image/png"))), widthPx, heightPx };
  } finally {
    await pdf.destroy();
  }
}

/**
 * The same cut from a picture plan (PNG or JPEG), the box in the picture's own pixels from its top left, as
 * `sheet plan --crop` takes them there: the whole building small with this Sheet's part hatched, made inside
 * Plot (hub, Manchester, 2026-11-12: its key plan was drawn outside and placed with --file).
 */
async function picturePart(underlay: Underlay, box: Box, mark?: Box): Promise<PlanPart> {
  const x0 = Math.min(box.x0, box.x1);
  const y0 = Math.min(box.y0, box.y1);
  const w = Math.abs(box.x1 - box.x0);
  const h = Math.abs(box.y1 - box.y0);
  if (!(w > 1 && h > 1)) throw new Error("--from-plan takes two corners of the key plan on the picture, x0,y0,x1,y1 in its pixels.");
  if (x0 < -1 || y0 < -1 || x0 + w > underlay.source.width + 1 || y0 + h > underlay.source.height + 1) throw new Error(`That box runs off the picture, which is ${Math.round(underlay.source.width)} x ${Math.round(underlay.source.height)} pixels.`);
  const canvasModule = (await import(/* @vite-ignore */ NODE_CANVAS)) as CanvasModule & { loadImage(bytes: Uint8Array): Promise<unknown> };
  let image: unknown;
  try {
    image = await canvasModule.loadImage(decodeUnderlayBytes(underlay.source.bytesBase64));
  } catch {
    throw new Error("Plot can't read this plan picture to cut a key plan from it. Save the key plan as a PNG and give --file.");
  }
  const scale = Math.min(1, LONG_SIDE_PX / Math.max(w, h));
  const widthPx = Math.max(1, Math.round(w * scale));
  const heightPx = Math.max(1, Math.round(h * scale));
  const canvas = canvasModule.createCanvas(widthPx, heightPx);
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, widthPx, heightPx);
  (context as unknown as { drawImage(image: unknown, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void }).drawImage(image, x0, y0, w, h, 0, 0, widthPx, heightPx);
  if (mark) hatch(context, mark, x0, y0, scale, widthPx, heightPx);
  return { mimeType: "image/png", bytesBase64: encodeUnderlayBytes(new Uint8Array(canvas.toBuffer("image/png"))), widthPx, heightPx };
}
