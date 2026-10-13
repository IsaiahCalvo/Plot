import { isLayerHidden } from "./layers.ts";
import { HALO_COLOR } from "./halo.ts";
import { printedMarkerNumber } from "./notes.ts";
import type { PathPointIn, PathSegmentIn, PdfPageBuilder } from "./pdf-write.ts";
import { regularWidthIn } from "./print-text.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * A Marker on the issued PDF: plain black words, "SEE NOTE 3", where the
 * desk shows its navy triangle. Schneider Electric's floor plan sets call
 * out a note this way; a triangle on a CAD set means a revision, so paper
 * does not use one. The words sit just above the Marker's point, centered on
 * it, where the desk's triangle stands. A puff prints as a dashed red ring
 * round the words.
 */
export const MARKER_TEXT_PT = 10;
export const MARKER_COLOR = "#000000";
/** Paper inches from the Marker's point up to the words' baseline. */
const LIFT_IN = 0.03;
/** Helvetica's cap height and descent, per em. */
const CAP = 0.718;
const DESCENT = 0.207;
const PUFF = { color: "#c23b22", widthPt: 1, dashPt: [3, 2], padIn: 0.06 };
const K = 0.5522847498;

/** The words a Marker prints: its note's number, or "?" when the note is gone. */
export function markerText(number: number | null): string {
  return `SEE NOTE ${number === null ? "?" : String(number)}`;
}

/** Where a Marker's words print: their baseline's left end, and their width. */
export function markerTextBox(xIn: number, yIn: number, text: string): { xIn: number; yIn: number; widthIn: number } {
  const widthIn = regularWidthIn(text, MARKER_TEXT_PT);
  return { xIn: xIn - widthIn / 2, yIn: yIn - LIFT_IN, widthIn };
}

function ellipse(cx: number, cy: number, rx: number, ry: number): { start: PathPointIn; segments: PathSegmentIn[] } {
  const p = (x: number, y: number): PathPointIn => ({ xIn: x, yIn: y });
  const c = (c1: PathPointIn, c2: PathPointIn, to: PathPointIn): PathSegmentIn => ({ kind: "C", c1, c2, to });
  return {
    start: p(cx + rx, cy),
    segments: [
      c(p(cx + rx, cy + K * ry), p(cx + K * rx, cy + ry), p(cx, cy + ry)),
      c(p(cx - K * rx, cy + ry), p(cx - rx, cy + K * ry), p(cx - rx, cy)),
      c(p(cx - rx, cy - K * ry), p(cx - K * rx, cy - ry), p(cx, cy - ry)),
      c(p(cx + K * rx, cy - ry), p(cx + rx, cy - K * ry), p(cx + rx, cy)),
    ],
  };
}

export function drawMarkers(page: PdfPageBuilder, sheet: Sheet): void {
  const view = viewportBoxInches(sheet);
  const em = MARKER_TEXT_PT / 72;
  for (const marker of sheet.markers) {
    if (isLayerHidden(sheet.layerStates, marker.layerId)) {
      continue;
    }
    page.inLayer(marker.layerId, () => {
      const text = markerText(printedMarkerNumber(sheet.notes, marker));
      const box = markerTextBox(view.x + marker.xIn, view.y + marker.yIn, text);
      if (marker.puff) {
        const top = box.yIn - CAP * em;
        const bottom = box.yIn + DESCENT * em;
        // An ellipse through the corners of the words' box, padded: sqrt(2) times the half sizes.
        const rx = (box.widthIn / 2 + PUFF.padIn) * Math.SQRT2;
        const ry = ((bottom - top) / 2 + PUFF.padIn) * Math.SQRT2;
        const path = ellipse(box.xIn + box.widthIn / 2, (top + bottom) / 2, rx, ry);
        page.save().strokeRgb(PUFF.color).lineWidthIn(PUFF.widthPt / 72).dashIn(PUFF.dashPt.map((d) => d / 72));
        page.pathIn(path.start, path.segments, "S").restore();
      }
      page.haloTextIn({ xIn: box.xIn, yIn: box.yIn, text, sizePt: MARKER_TEXT_PT, font: "F1", color: MARKER_COLOR, halo: HALO_COLOR });
    });
  }
}
