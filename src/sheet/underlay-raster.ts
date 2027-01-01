import { planLayersRender } from "./plan-layers-pdfjs.ts";
import type { Underlay } from "../document/model.ts";
import { UNDERLAY_PDF_ANNOTATION_MODE } from "../document/underlay.ts";
import { underlayPdfData } from "../document/plan-marks.ts";
import { pdfjs } from "./pdfjs.ts";
import type { UnderlayTone } from "../document/underlay-display.ts";
import { keepRawRaster, paintTone } from "./underlay-tone.ts";
import { uniformLines } from "../shell/view-store.ts";
import { wrapUniformStroke } from "../vendor/survey-feel/uniformStroke.js";

export { UNDERLAY_PDF_ANNOTATION_MODE };

export function pdfRenderOptions(): { annotationMode: number } {
  if (pdfjs.AnnotationMode.DISABLE !== UNDERLAY_PDF_ANNOTATION_MODE) {
    throw new Error("Underlay annotationMode is not pdf.js DISABLE");
  }
  return { annotationMode: UNDERLAY_PDF_ANNOTATION_MODE };
}

export async function rasterPdfUnderlay(input: {
  underlay: Underlay;
  canvas: HTMLCanvasElement;
  widthPx: number;
  heightPx: number;
  /** Bake this tone into the pixels (underlay-tone.ts); without it the CSS filter tones it. */
  tone?: UnderlayTone;
  /** The levels stretch baked with a Faded tone (underlay-display.ts). */
  levels?: number;
  /** The plan's added line weight, points on the printed sheet (underlay-display.ts). */
  weightPt?: number;
}): Promise<void> {
  if (input.underlay.source.kind !== "pdf") {
    throw new Error("Image Underlays skip pdf.js");
  }
  // With the Plan marks Layer off, the copy with the old set's marks taken out (plan-marks.ts).
  const bytes = await underlayPdfData(input.underlay);
  const task = pdfjs.getDocument({ data: bytes, disableAutoFetch: true, disableStream: true });
  const pdf = await task.promise;
  try {
    const page = await pdf.getPage(input.underlay.source.page);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.max(input.widthPx / base.width, 0.01);
    const viewport = page.getViewport({ scale });
    const target = input.tone ? document.createElement("canvas") : input.canvas;
    target.width = Math.max(1, Math.round(viewport.width));
    target.height = Math.max(1, Math.round(viewport.height));
    // A toned plan's pixels are read back (underlay-tone.ts), so its raster is drawn in memory:
    // read from the graphics card, the read waits for the whole draw in one long task.
    const context = target.getContext("2d", { alpha: false, willReadFrequently: Boolean(input.tone) });
    if (!context) {
      throw new Error("Plot can't draw that PDF");
    }
    if (uniformLines.get()) wrapUniformStroke(context);
    context.fillStyle = "#fff";
    context.fillRect(0, 0, target.width, target.height);
    await page.render({
      canvasContext: context,
      canvas: target,
      viewport,
      ...pdfRenderOptions(),
      // Plan layers he switched off draw nowhere (plan-layers.ts).
      ...(await planLayersRender(pdf, input.underlay)),
    }).promise;
    if (input.tone) {
      keepRawRaster(input.canvas, target, target.width / Math.max(0.01, input.underlay.placement.widthIn));
      paintTone(input.canvas, input.tone, input.levels ?? 0, input.weightPt ?? 0);
    }
  } finally {
    await pdf.destroy();
  }
}

export function imageUnderlaySrc(underlay: Underlay): string {
  return `data:${underlay.source.mimeType};base64,${underlay.source.bytesBase64}`;
}
