import type { Device } from "./device.ts";
import { shownDevices } from "./print-devices.ts";
import { HALO_COLOR, haloWidthPt } from "./halo.ts";
import { isLayerHidden } from "./layers.ts";
import { matchLineText, uprightAngleDeg } from "./match-lines.ts";
import { distance, MIN_SEGMENT_IN, type Point } from "./geom.ts";
import { haloFontOf, n, pageToPdf, pdfEscape, rgb, type PdfPageBuilder } from "./pdf-write.ts";
import { regularWidthIn } from "./print-text.ts";
import { textInkBoxes } from "./text-ink.ts";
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
  return text.split("—").map((part) => pdfEscape(part)).join("\\227");
}

export type PrintedMatchLabel = { readonly at: Point; readonly angleDeg: number; readonly text: string };

export type LabelBlock = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

/** The label's box on paper, turned with the line: half its length along it, its height across. */
export function matchLabelBox(label: PrintedMatchLabel): LabelBlock {
  const half = regularWidthIn(label.text, MATCH_LINE_PRINT_PT) / 2;
  const tall = MATCH_LINE_PRINT_PT / 72;
  const rad = (label.angleDeg * Math.PI) / 180;
  const dx = Math.abs(Math.cos(rad)) * half + Math.abs(Math.sin(rad)) * tall;
  const dy = Math.abs(Math.sin(rad)) * half + Math.abs(Math.cos(rad)) * tall;
  return { left: label.at.xIn - dx, top: label.at.yIn - dy, right: label.at.xIn + dx, bottom: label.at.yIn + dy };
}

/** Where along the line the label may sit, middle first, then stepping out each way. */
const ALONG = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82];

/**
 * The one printed label: its baseline's middle, lifted off a line `weightIn`
 * thick. It sits at the line's middle unless that covers a Device's symbol
 * (`avoid`, same inches): then it slides along the line to the first clear
 * stretch, on either side, as a drafter sets it clear of the work. Typed
 * words on the plan are kept off the same way.
 */
export function printedMatchLabel(a: Point, b: Point, weightIn: number, text: string, avoid: readonly LabelBlock[] = []): PrintedMatchLabel | null {
  if (distance(a, b) < MIN_SEGMENT_IN) return null;
  const angleDeg = uprightAngleDeg(a, b);
  const rad = (angleDeg * Math.PI) / 180;
  // The reader's up: -y turned by the angle.
  const up = { xIn: Math.sin(rad), yIn: -Math.cos(rad) };
  const lift = weightIn / 2 + (MATCH_LINE_PRINT_CLEAR_PT + DESCENT * MATCH_LINE_PRINT_PT) / 72;
  const at = (t: number, side: number): PrintedMatchLabel => {
    const on = { xIn: a.xIn + (b.xIn - a.xIn) * t, yIn: a.yIn + (b.yIn - a.yIn) * t };
    // Below the line the words' height is added, so their top stands as clear as their foot does above.
    const off = side > 0 ? lift : -(lift + (MATCH_LINE_PRINT_PT / 72) * 0.75);
    return { at: { xIn: on.xIn + up.xIn * off, yIn: on.yIn + up.yIn * off }, angleDeg, text };
  };
  const clear = (label: PrintedMatchLabel): boolean => {
    const box = matchLabelBox(label);
    return !avoid.some((o) => o.left < box.right && o.right > box.left && o.top < box.bottom && o.bottom > box.top);
  };
  for (const t of ALONG) {
    for (const side of [1, -1]) {
      const label = at(t, side);
      if (clear(label)) return label;
    }
  }
  return at(0.5, 1);
}

/** The symbols a match line label keeps off, in the Sheet's Viewport inches. */
export function deviceBlocks(devices: readonly { readonly placement: { readonly kind: string; readonly sheetId?: string; readonly xIn?: number; readonly yIn?: number; readonly widthIn?: number; readonly heightIn?: number } }[], sheetId: string): LabelBlock[] {
  return devices.flatMap((device) => {
    const p = device.placement;
    if (p.kind !== "placed" || p.sheetId !== sheetId || p.xIn === undefined || p.yIn === undefined) return [];
    const w = (p.widthIn ?? 0) / 2;
    const h = (p.heightIn ?? 0) / 2;
    return [{ left: p.xIn - w, top: p.yIn - h, right: p.xIn + w, bottom: p.yIn + h }];
  });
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
export function drawMatchLineLabels(page: PdfPageBuilder, document: PlotLike & { readonly devices?: readonly Device[] }, sheet: Sheet): void {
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
    // Typed words on the plan count as work too: the label printed down through a room number (South Amboy B01 "442", look pass 16).
    const words = sheet.shapes.flatMap((other) => (other.geom.kind === "text" && !other.turnDeg && !isLayerHidden(sheet.layerStates, other.layerId) ? textInkBoxes(other.geom, true) : [])).map((box) => ({ left: box.x0, top: box.y0, right: box.x1, bottom: box.y1 }));
    const avoid = [...deviceBlocks(shownDevices({ devices: document.devices ?? [] }, sheet), sheet.id), ...words].map((o) => ({ left: o.left + view.x, top: o.top + view.y, right: o.right + view.x, bottom: o.bottom + view.y }));
    const label = printedMatchLabel(a, b, shape.stroke.weightIn, text, avoid);
    if (label) page.inLayer(shape.layerId, () => paintLabel(page, label, shape.stroke.color));
  }
  page.restore();
}
