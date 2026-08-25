import type { Underlay } from "../document/model.ts";
import { decodeUnderlayBytes, UNDERLAY_PDF_ANNOTATION_MODE } from "../document/underlay.ts";
import { pdfjs } from "./pdfjs.ts";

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
}): Promise<void> {
  if (input.underlay.source.kind !== "pdf") {
    throw new Error("Image Underlays skip pdf.js");
  }
  const bytes = decodeUnderlayBytes(input.underlay.source.bytesBase64).slice();
  const task = pdfjs.getDocument({ data: bytes, disableAutoFetch: true, disableStream: true });
  const pdf = await task.promise;
  try {
    const page = await pdf.getPage(input.underlay.source.page);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.max(input.widthPx / base.width, 0.01);
    const viewport = page.getViewport({ scale });
    input.canvas.width = Math.max(1, Math.round(viewport.width));
    input.canvas.height = Math.max(1, Math.round(viewport.height));
    const context = input.canvas.getContext("2d", { alpha: false });
    if (!context) {
      throw new Error("That PDF could not be drawn");
    }
    context.fillStyle = "#fff";
    context.fillRect(0, 0, input.canvas.width, input.canvas.height);
    await page.render({
      canvasContext: context,
      canvas: input.canvas,
      viewport,
      ...pdfRenderOptions(),
    }).promise;
  } finally {
    await pdf.destroy();
  }
}

export function imageUnderlaySrc(underlay: Underlay): string {
  return `data:${underlay.source.mimeType};base64,${underlay.source.bytesBase64}`;
}
