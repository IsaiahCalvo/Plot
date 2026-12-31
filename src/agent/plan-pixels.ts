import { decodeUnderlayBytes, type Underlay } from "../document/underlay.ts";
import type { PicturePixels } from "./picture-pixels.ts";
import { nodePdfFiles } from "./pdf-files-node.ts";

/**
 * A PDF plan's page as RGB pixels, drawn by pdf.js on @napi-rs/canvas as plan-part.ts draws a key plan: the whole
 * page, as the placement spans it, so a Wipeout reads its color the way it reads a picture plan's (blind test 2,
 * job 03 bug 1: a System Surveyor aerial is a PDF page, and `--color plan` was refused there).
 */

type NodeCanvas = { getContext(kind: "2d"): { fillStyle: string; fillRect(x: number, y: number, w: number, h: number): void; getImageData(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray } } };
type CanvasModule = { createCanvas(width: number, height: number): NodeCanvas };
type PdfPage = { getViewport(o: { scale: number }): { width: number; height: number }; render(o: Record<string, unknown>): { promise: Promise<void> } };
type PdfFile = { numPages: number; getPage(n: number): Promise<PdfPage>; destroy(): Promise<void> };
type Pdfjs = { getDocument(o: Record<string, unknown>): { promise: Promise<PdfFile> } };
const NODE_PDFJS = "pdfjs-dist/legacy/build/pdf.mjs";
const NODE_CANVAS = "@napi-rs/canvas";
/** The longer side in pixels: about 100 px to the inch on a plan set 30 in wide, fine for a ring round a mark. */
const LONG_SIDE_PX = 3000;

/** The PDF plan's page as pixels, or null when it is no PDF or pdf.js can't draw it here. */
export async function pdfPlanPixels(underlay: Underlay): Promise<PicturePixels | null> {
  if (underlay.source.kind !== "pdf") return null;
  try {
    const pdfjs = (await import(/* @vite-ignore */ NODE_PDFJS)) as Pdfjs;
    const { createCanvas } = (await import(/* @vite-ignore */ NODE_CANVAS)) as CanvasModule;
    const pdf = await pdfjs.getDocument({ ...nodePdfFiles(), data: decodeUnderlayBytes(underlay.source.bytesBase64).slice(), disableAutoFetch: true, disableStream: true, isEvalSupported: false, verbosity: 0 }).promise;
    try {
      const page = await pdf.getPage(Math.min(Math.max(1, Math.round(underlay.source.page || 1)), pdf.numPages));
      const whole = page.getViewport({ scale: 1 });
      const scale = LONG_SIDE_PX / Math.max(whole.width, whole.height);
      const viewport = page.getViewport({ scale });
      const width = Math.max(1, Math.round(viewport.width));
      const height = Math.max(1, Math.round(viewport.height));
      const canvas = createCanvas(width, height);
      const context = canvas.getContext("2d");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
      await page.render({ canvasContext: context, canvas, viewport, annotationMode: 0 }).promise;
      const rgba = context.getImageData(0, 0, width, height).data;
      const rgb = new Uint8Array(width * height * 3);
      for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
        rgb[j] = rgba[i]!;
        rgb[j + 1] = rgba[i + 1]!;
        rgb[j + 2] = rgba[i + 2]!;
      }
      return { width, height, rgb };
    } finally {
      await pdf.destroy();
    }
  } catch {
    return null;
  }
}
