import type { DimensionGeom } from "./dimension.ts";
import { arcPoints, dimensionFigure, dimensionLabel } from "./dimension-figure.ts";
import type { Point } from "./geom.ts";
import { isLayerHidden } from "./layers.ts";
import { haloFontOf, n, pageToPdf, rgb, showText, type PdfPageBuilder } from "./pdf-write.ts";
import { HALO_COLOR, haloWidthPt } from "./halo.ts";
import { regularWidthIn } from "./print-text.ts";
import { pageScaleOf } from "./scale.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * Dimensions on the issued PDF, from the same `dimensionLayout` the screen
 * paints: the dimension line and extension lines at the Shape's paper weight,
 * the ends, and the length in Helvetica (the PDF's Arial) turned to read along
 * the line. Clipping to the Viewport is the caller's.
 */

export function printScaleOf(sheet: Sheet): number | null {
  const underlay = sheet.viewport.underlay;
  return underlay ? (pageScaleOf(underlay)?.paperInPerWorldIn ?? null) : null;
}

function rotatedText(page: PdfPageBuilder, input: { at: Point; deg: number; text: string; sizePt: number; color: string; anchor?: "start" | "end" }): void {
  const full = regularWidthIn(input.text, input.sizePt);
  const width = input.anchor === "start" ? 0 : input.anchor === "end" ? full * 2 : full;
  const rad = (input.deg * Math.PI) / 180;
  // Screen turns are clockwise with y down; the PDF's y runs up, so the turn flips.
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const start = { xIn: input.at.xIn - cos * (width / 2), yIn: input.at.yIn - sin * (width / 2) };
  const pt = pageToPdf(start.xIn, start.yIn);
  const run = (font: string): string[] => [`/${font} ${n(input.sizePt)} Tf`, "100 Tz", "0 0 Td", showText(input.text, font, input.sizePt)];
  const white = rgb(HALO_COLOR);
  page.fillRgb(input.color);
  page.raw(
    [
      "q",
      `${n(cos)} ${n(-sin)} ${n(sin)} ${n(cos)} ${n(pt.x)} ${n(pt.y)} cm`,
      // The white halo first (render mode 1, stroke only), then the ink.
      // It is an Artifact in the silent halo face (pdf-write.ts), so the words read once.
      "/Artifact BMC",
      `q ${n(white.r)} ${n(white.g)} ${n(white.b)} RG ${n(haloWidthPt(input.sizePt))} w 1 j`,
      "BT",
      "1 Tr",
      ...run(haloFontOf("F1")),
      "ET",
      "Q",
      "EMC",
      "BT",
      "0 Tr",
      ...run("F1"),
      "ET",
      "Q",
    ].join("\n"),
  );
}

function shift(point: Point, dx: number, dy: number): Point {
  return { xIn: point.xIn + dx, yIn: point.yIn + dy };
}

export function printDimension(page: PdfPageBuilder, sheet: Sheet, geom: DimensionGeom, style: { color: string; weightIn: number }): void {
  const view = viewportBoxInches(sheet);
  const o = (point: Point): Point => shift(point, view.x, view.y);
  const text = dimensionLabel(geom, printScaleOf(sheet));
  const fig = dimensionFigure(geom, text);
  page.save();
  page.strokeRgb(style.color).lineWidthIn(style.weightIn).dashIn([]);
  page.raw("0 J");
  for (const [p, q] of [...fig.lines, ...fig.ext]) {
    page.lineIn(o(p).xIn, o(p).yIn, o(q).xIn, o(q).yIn);
  }
  for (const arc of fig.arcs) {
    const pts = arcPoints(arc).map(o);
    page.pathIn(pts[0]!, pts.slice(1).map((to) => ({ kind: "L" as const, to })), "S");
  }
  for (const mark of fig.marks) {
    if (mark.kind === "arrow") {
      const [tip, left, right] = mark.points.map(o) as [Point, Point, Point];
      page.fillRgb(style.color).pathIn(tip, [{ kind: "L", to: left }, { kind: "L", to: right }], "f");
    } else if (mark.kind === "dot") {
      const c = o(mark.at);
      page.fillRgb(style.color).circleIn(c.xIn, c.yIn, mark.r, "f");
    } else {
      page.lineWidthIn(style.weightIn * 2);
      page.lineIn(o(mark.from).xIn, o(mark.from).yIn, o(mark.to).xIn, o(mark.to).yIn);
      page.lineWidthIn(style.weightIn);
    }
  }
  rotatedText(page, { at: o(fig.textAt), deg: fig.textDeg, text, sizePt: geom.textPt, color: style.color, ...(fig.textAnchor ? { anchor: fig.textAnchor } : {}) });
  page.restore();
}

/** Every Dimension on a visible layer, in drawing order. */
export function drawDimensions(page: PdfPageBuilder, sheet: Sheet): void {
  for (const shape of sheet.shapes) {
    if (shape.geom.kind !== "dimension" || isLayerHidden(sheet.layerStates, shape.layerId)) {
      continue;
    }
    const geom = shape.geom;
    page.inLayer(shape.layerId, () => printDimension(page, sheet, geom, { color: shape.stroke.color, weightIn: shape.stroke.weightIn }));
  }
}
