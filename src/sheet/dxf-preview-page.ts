import { archDTransform, halfSizeTransform } from "../document/print-paper.ts";
import type { PagePicture } from "./dxf-preview-paint.ts";

/**
 * The left side of the DXF preview: the Page as it prints (the one-page draft
 * PDF), drawn by pdf.js for the part of the Page in view. The print draws the
 * 36 x 24 in Page scaled onto its paper and centered (print-paper.ts), so a
 * Page inch lands at `t + inch * 72 * scale` points on the PDF page.
 */

type Box = PagePicture["box"];

/** Most pixels on a side for one drawing, so a deep zoom never asks for a huge canvas. */
const MAX_PX = 4096;

export type PageDrawer = {
  /** Draw this box of the Page at this many device pixels per Page inch. */
  draw(box: Box, pxPerIn: number): Promise<PagePicture>;
  close(): void;
};

export async function openPageDrawer(bytes: Uint8Array, printPaper: "archD" | "ansiB" | undefined): Promise<PageDrawer> {
  const [{ pdfjs }, { pdfRenderOptions }] = await Promise.all([import("./pdfjs.ts"), import("./underlay-raster.ts")]);
  const pdf = await pdfjs.getDocument({ data: bytes, disableAutoFetch: true, disableStream: true }).promise;
  const page = await pdf.getPage(1);
  const place = printPaper === "ansiB" ? halfSizeTransform() : archDTransform();
  return {
    async draw(box, pxPerIn) {
      const ppi = Math.min(pxPerIn, MAX_PX / Math.max(box.w, box.h, 1e-6));
      const z = ppi / (72 * place.scale);
      const viewport = page.getViewport({ scale: z, offsetX: -(place.tx + box.x * 72 * place.scale) * z, offsetY: -(place.ty + box.y * 72 * place.scale) * z });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(box.w * ppi));
      canvas.height = Math.max(1, Math.round(box.h * ppi));
      const context = canvas.getContext("2d", { alpha: false });
      if (!context) throw new Error("Plot can't draw the Page here");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: context, canvas, viewport, ...pdfRenderOptions() }).promise;
      return { canvas, box: { ...box, w: canvas.width / ppi, h: canvas.height / ppi } };
    },
    close() {
      void pdf.destroy();
    },
  };
}
