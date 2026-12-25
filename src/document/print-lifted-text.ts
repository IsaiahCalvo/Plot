import { isOhm, ohmFallback, paperFontFor, paperString, type PaperFont } from "./paper-fonts/index.ts";
import { imageFromBytes, n, pageToPdf, pdfEscape, type PdfPageBuilder } from "./pdf-write.ts";
import { boldWidthIn, regularWidthIn, SHAPE_TEXT_LINE_IN, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PAD_Y_IN, SHAPE_TEXT_PT } from "./print-text.ts";
import { wordRules, wordsInk } from "./word-marks.ts";
import type { ImageGeom, Shape, TextGeom } from "./shapes.ts";
import { decodeUnderlayBytes } from "./underlay.ts";

/**
 * Words lifted off a page Plot drew (Detach, recipes/detach.ts), printed as
 * the page printed them: one line from the box's left, in the page's ink, no
 * halo. A word with the page's own typeface (a detail page's Calibri) or a
 * lean prints in that embedded face (Carlito, Liberation Sans, DejaVu Sans),
 * bold and italic kept; the rest in the app's print face (F1, F2, narrow).
 */

/** Runs of one face: Carlito has no Ω, so an Ω prints in Liberation Sans of the same weight. */
function runs(text: string, font: PaperFont): { font: PaperFont; text: string }[] {
  const out: { font: PaperFont; text: string }[] = [];
  for (const ch of text) {
    const face = isOhm(ch) ? ohmFallback(font) : font;
    const last = out[out.length - 1];
    if (last && last.font === face) last.text += ch;
    else out.push({ font: face, text: ch });
  }
  return out;
}

/** The embedded face a lifted word prints in, or null for the app's print face. */
export function liftedPaperFont(geom: Pick<TextGeom, "face" | "family" | "italic">): PaperFont | null {
  if (!geom.face || (!geom.family && !geom.italic)) return null;
  return paperFontFor(geom.family ?? "arial", geom.face === "bold", Boolean(geom.italic));
}

/** A picture lifted off a detail page: its own bytes in its box, as the page printed it. */
export function paintLiftedImage(page: PdfPageBuilder, geom: ImageGeom, dx: number, dy: number, turnDeg = 0): void {
  const image = imageFromBytes({ mimeType: geom.mimeType, bytes: decodeUnderlayBytes(geom.bytesBase64) });
  if (!image) return;
  const x = Math.min(geom.a.xIn, geom.b.xIn) + dx;
  const y = Math.min(geom.a.yIn, geom.b.yIn) + dy;
  page.imageIn({ xIn: x, yIn: y, wIn: Math.abs(geom.b.xIn - geom.a.xIn), hIn: Math.abs(geom.b.yIn - geom.a.yIn), widthPx: image.width, heightPx: image.height, bytes: image.bytes, filter: image.filter, colorSpace: image.colorSpace, ...(turnDeg ? { turnDeg } : {}) });
}

export function paintLiftedText(page: PdfPageBuilder, shape: Shape, geom: TextGeom, x: number, y: number): void {
  const sizePt = geom.sizePt ?? SHAPE_TEXT_PT;
  const lineIn = (SHAPE_TEXT_LINE_IN * sizePt) / SHAPE_TEXT_PT;
  const sizeIn = sizePt / 72;
  const at = pageToPdf(x + SHAPE_TEXT_PAD_X_IN, y + SHAPE_TEXT_PAD_Y_IN + (lineIn - sizeIn) / 2 + sizeIn * 0.8);
  // Turned about its first letter's baseline: clockwise on the page is clockwise on paper, so the PDF (y up) turns the other way.
  const r = ((geom.rotDeg ?? 0) * Math.PI) / 180;
  const turn = `${n(Math.cos(r))} ${n(-Math.sin(r))} ${n(Math.sin(r))} ${n(Math.cos(r))} ${n(at.x)} ${n(at.y)} cm`;
  const paper = liftedPaperFont(geom);
  let show: string[];
  if (paper) {
    show = ["100 Tz", ...runs(geom.text, paper).map((run) => `/${page.usePaperFont(run.font)} ${n(sizePt)} Tf (${paperString(run.text)}) Tj`)];
  } else {
    const font = geom.face === "bold" ? "F2" : geom.face === "narrow" ? "ArialNarrow" : "F1";
    show = [`/${font} ${n(sizePt)} Tf`, "100 Tz", `(${pdfEscape(geom.text)}) Tj`];
  }
  // The underline and the strikethrough lie along the turned words, in points from the first letter's baseline.
  const wide = (geom.face === "bold" ? boldWidthIn : regularWidthIn)(geom.text, sizePt) * 72;
  const rules = wordRules(geom, sizePt).map((rule) => `0 ${n(-(rule.atIn + rule.thickIn) * 72)} ${n(wide)} ${n(rule.thickIn * 72)} re f`);
  page.save().fillRgb(wordsInk({ geom, stroke: shape.stroke }));
  if (shape.stroke.opacity !== undefined && shape.stroke.opacity < 1) page.fillAlpha(shape.stroke.opacity);
  page.raw([turn, "BT", "0 0 Td", ...show, "ET", ...rules].join("\n"));
  page.restore();
}
