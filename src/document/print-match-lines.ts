import { HALO_COLOR, haloWidthPt } from "./halo.ts";
import { isLayerHidden } from "./layers.ts";
import { matchLineText, uprightAngleDeg } from "./match-lines.ts";
import { distance, MIN_SEGMENT_IN, type Point } from "./geom.ts";
import { haloFontOf, n, pageToPdf, pdfEscape, rgb, type PdfPageBuilder } from "./pdf-write.ts";
import { regularWidthIn } from "./print-text.ts";
import { allSheets, viewportBoxInches, type PlotLike, type Sheet } from "./sheet.ts";

/**
 * Match line labels on the issued PDF, as Schneider Electric's floor plan
 * sets print them: one label per line, in regular type, centered along the
 * line and turned to run with it, kept upright, with 4 pt of clear paper
 * between the line and the bottom of the words. The desk still shows a bold
 * label near each end (src/sheet/match-line-svg.ts). The line itself prints
 * with the other Shapes (print-shape-geometry.ts). The caller has clipped to
 * the Viewport.
 */
export const MATCH_LINE_PRINT_PT = 10;
/** Points of clear paper between the line's edge and the words' lowest point. */
export const MATCH_LINE_PRINT_CLEAR_PT = 4;
/** Helvetica's descender per em as PDF readers box the words (pdf.js, PyMuPDF): the label's lowest edge under the baseline. */
const DESCENT = 0.299;

/** The words as a PDF string. The em dash is WinAnsi 0227, so it prints as itself, not a hyphen. */
function pdfText(text: string): string {
  return text.split("—").map(pdfEscape).join("\\227");
}

export type PrintedMatchLabel = { readonly at: Point; readonly angleDeg: number; readonly text: string };

/** The one printed label: its baseline's middle, lifted off a line `weightIn` thick. */
export function printedMatchLabel(a: Point, b: Point, weightIn: number, text: string): PrintedMatchLabel | null {
  if (distance(a, b) < MIN_SEGMENT_IN) return null;
  const angleDeg = uprightAngleDeg(a, b);
  const rad = (angleDeg * Math.PI) / 180;
  // The reader's up: -y turned by the angle.
  const up = { xIn: Math.sin(rad), yIn: -Math.cos(rad) };
  const lift = weightIn / 2 + (MATCH_LINE_PRINT_CLEAR_PT + DESCENT * MATCH_LINE_PRINT_PT) / 72;
  const mid = { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 };
  return { at: { xIn: mid.xIn + up.xIn * lift, yIn: mid.yIn + up.yIn * lift }, angleDeg, text };
}

function paintLabel(page: PdfPageBuilder, label: PrintedMatchLabel, color: string): void {
  const size = MATCH_LINE_PRINT_PT;
  const width = regularWidthIn(label.text, size);
  const rad = (label.angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const start = pageToPdf(label.at.xIn - cos * (width / 2), label.at.yIn - sin * (width / 2));
  const run = (font: string): string[] => [`/${font} ${n(size)} Tf`, "100 Tz", "0 0 Td", `(${pdfText(label.text)}) Tj`];
  const white = rgb(HALO_COLOR);
  page.fillRgb(color);
  // Screen turns are clockwise with y down; the PDF's y runs up, so the turn flips.
  page.raw(
    [
      "q",
      `${n(cos)} ${n(-sin)} ${n(sin)} ${n(cos)} ${n(start.x)} ${n(start.y)} cm`,
      "/Artifact BMC",
      `q ${n(white.r)} ${n(white.g)} ${n(white.b)} RG ${n(haloWidthPt(size))} w 1 j`,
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

/** Every match line's label on a Sheet, naming its target's Drawing Number as the Project has it now. */
export function drawMatchLineLabels(page: PdfPageBuilder, document: PlotLike, sheet: Sheet): void {
  const lines = sheet.shapes.filter((shape) => shape.geom.kind === "matchline" && !isLayerHidden(sheet.layerStates, shape.layerId));
  if (lines.length === 0) return;
  const ids = new Set(allSheets(document).map((item) => item.id));
  const view = viewportBoxInches(sheet);
  page.save();
  for (const shape of lines) {
    if (shape.geom.kind !== "matchline") continue;
    const text = matchLineText(shape.geom.targetSheetId, (id) => ids.has(id));
    const a = { xIn: shape.geom.a.xIn + view.x, yIn: shape.geom.a.yIn + view.y };
    const b = { xIn: shape.geom.b.xIn + view.x, yIn: shape.geom.b.yIn + view.y };
    const label = printedMatchLabel(a, b, shape.stroke.weightIn, text);
    if (label) paintLabel(page, label, shape.stroke.color);
  }
  page.restore();
}
