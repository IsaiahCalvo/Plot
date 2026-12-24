import { haloWidthPt } from "./halo.ts";
import { boldWidthIn, regularWidthIn, SHAPE_TEXT_LINE_IN, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PAD_Y_IN, SHAPE_TEXT_PT, wrapShapeText } from "./print-text.ts";
import type { TextGeom } from "./shapes.ts";
import { lineStartIn, textCentered, textRegular, textSideOf, textSizeOf } from "./text-size.ts";

export type InkBox = { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };

/**
 * Where an upright Text box's letters print, one box a line, in the box's own inches: the same wrap,
 * left edge and line pitch the PDF and the desk use (print-shapes.ts `paintTextBox`). A box is often
 * wider and taller than its words, so anything that asks "is this under the words" asks here and not
 * the box. `haloed` grows each line by the white halo's reach. A turned box or lifted words give none.
 */
export function textInkBoxes(geom: TextGeom, haloed = false): InkBox[] {
  if (geom.rotDeg || geom.face || !geom.text.trim()) return [];
  const sizePt = textSizeOf(geom);
  const regular = textRegular(geom);
  const widthOf = regular ? regularWidthIn : boldWidthIn;
  const lineIn = (SHAPE_TEXT_LINE_IN * sizePt) / SHAPE_TEXT_PT;
  const sizeIn = sizePt / 72;
  const lines = wrapShapeText(geom.text, Math.max(0, geom.widthIn - SHAPE_TEXT_PAD_X_IN * 2), sizePt, regular);
  const centered = textCentered(geom);
  const firstTop = geom.origin.yIn + (centered ? Math.max(SHAPE_TEXT_PAD_Y_IN, (geom.heightIn - lines.length * lineIn) / 2) : SHAPE_TEXT_PAD_Y_IN);
  const grow = haloed ? haloWidthPt(sizePt) / 2 / 72 : 0;
  const out: InkBox[] = [];
  lines.forEach((line, index) => {
    const words = line.trimEnd();
    const top = firstTop + index * lineIn;
    if (!words.trim() || top > geom.origin.yIn + geom.heightIn) return;
    const width = widthOf(words, sizePt);
    const left = geom.origin.xIn + lineStartIn(textSideOf(geom), geom.widthIn, widthOf(line, sizePt), SHAPE_TEXT_PAD_X_IN);
    const y0 = top + (lineIn - sizeIn) / 2;
    out.push({ x0: left - grow, y0: y0 - grow, x1: left + width + grow, y1: y0 + sizeIn + grow });
  });
  return out;
}
