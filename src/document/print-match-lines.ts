import { HALO_COLOR, haloWidthPt } from "./halo.ts";
import { isLayerHidden } from "./layers.ts";
import { MATCH_LINE_TEXT_PT, matchLineLabels, matchLineText, type MatchLineLabel } from "./match-lines.ts";
import { haloFontOf, n, pageToPdf, pdfEscape, rgb, type PdfPageBuilder } from "./pdf-write.ts";
import { boldWidthIn } from "./print-text.ts";
import { allSheets, viewportBoxInches, type PlotLike, type Sheet } from "./sheet.ts";

/**
 * Match line labels on the issued PDF, from the same `matchLineLabels` the
 * desk paints (src/sheet/match-line-svg.ts): bold, haloed, turned to run
 * along the line and kept upright. The line itself prints with the other
 * Shapes (print-shape-geometry.ts). The caller has clipped to the Viewport.
 */

/** The words as a PDF string. The em dash is WinAnsi 0227, so it prints as itself, not a hyphen. */
function pdfText(text: string): string {
  return text.split("—").map(pdfEscape).join("\\227");
}

function paintLabel(page: PdfPageBuilder, label: MatchLineLabel, color: string): void {
  const width = boldWidthIn(label.text, MATCH_LINE_TEXT_PT);
  const rad = (label.angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const start = pageToPdf(label.at.xIn - cos * (width / 2), label.at.yIn - sin * (width / 2));
  const run = (font: string): string[] => [`/${font} ${n(MATCH_LINE_TEXT_PT)} Tf`, "100 Tz", "0 0 Td", `(${pdfText(label.text)}) Tj`];
  const white = rgb(HALO_COLOR);
  page.fillRgb(color);
  // Screen turns are clockwise with y down; the PDF's y runs up, so the turn flips.
  page.raw(
    [
      "q",
      `${n(cos)} ${n(-sin)} ${n(sin)} ${n(cos)} ${n(start.x)} ${n(start.y)} cm`,
      "/Artifact BMC",
      `q ${n(white.r)} ${n(white.g)} ${n(white.b)} RG ${n(haloWidthPt(MATCH_LINE_TEXT_PT))} w 1 j`,
      "BT",
      "1 Tr",
      ...run(haloFontOf("F2")),
      "ET",
      "Q",
      "EMC",
      "BT",
      "0 Tr",
      ...run("F2"),
      "ET",
      "Q",
    ].join("\n"),
  );
}

/** Every match line's labels on a Sheet, naming its target's Drawing Number as the Project has it now. */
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
    for (const label of matchLineLabels({ a, b }, text)) {
      paintLabel(page, label, shape.stroke.color);
    }
  }
  page.restore();
}
