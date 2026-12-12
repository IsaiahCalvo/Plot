import { isLayerHidden } from "./layers.ts";
import { printedMarkerNumber } from "./notes.ts";
import type { PathPointIn, PathSegmentIn, PdfPageBuilder } from "./pdf-write.ts";
import { regularWidthIn } from "./print-text.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * A Marker on the issued PDF: a keyed note mark, the note's number in an oval
 * at the spot the note is about, with the note itself in the "Note:" list on
 * the same Sheet under the same oval (Los Alamos CAD Standards Manual CSM200
 * 213.9: "The Keyed Note symbol is an oval with a number designation",
 * numbered per sheet from one, its list on the sheet that refers to it).
 * Schneider's sets print the words "SEE NOTE 3" and key no note to its spot;
 * a triangle on a CAD set means a revision, so paper does not use one. The
 * oval stands just above the Marker's point, centered on it. A puff prints as
 * a dashed red ring round it.
 */
export const MARKER_TEXT_PT = 10;
export const MARKER_COLOR = "#000000";
/** The oval's half width and half height, canvas inches: room for two digits at the Marker's type. */
export const MARKER_OVAL_IN = { rx: 0.15, ry: 0.105 } as const;
/** The oval's line, canvas inches (0.35 pt on 11x17, a tag ring's weight). */
export const MARKER_OVAL_LINE_IN = 0.75 / 72;
/** Paper inches from the Marker's point up to the oval's foot. */
const LIFT_IN = 0.03;
/** Helvetica's cap height, per em. */
const CAP = 0.718;
const PUFF = { color: "#c23b22", widthPt: 1, dashPt: [3, 2], padIn: 0.06 };
const K = 0.5522847498;

/** The number a Marker's oval holds: its note's, or "?" when the note is gone. */
export function markerText(number: number | null): string {
  return number === null ? "?" : String(number);
}

/** Where a Marker's oval prints: its center, from the Marker's point. */
export function markerOval(xIn: number, yIn: number): { cx: number; cy: number; rx: number; ry: number } {
  return { cx: xIn, cy: yIn - LIFT_IN - MARKER_OVAL_IN.ry, ...MARKER_OVAL_IN };
}

/** A keyed note's oval, white inside so it reads over plan lines, with its number centered. */
export function drawKeyedOval(page: PdfPageBuilder, cx: number, cy: number, text: string, scale = 1): void {
  const rx = MARKER_OVAL_IN.rx * scale;
  const ry = MARKER_OVAL_IN.ry * scale;
  const sizePt = MARKER_TEXT_PT * scale;
  const path = ellipse(cx, cy, rx, ry);
  page.save().fillRgb("#ffffff").strokeRgb(MARKER_COLOR).lineWidthIn(MARKER_OVAL_LINE_IN);
  page.pathIn(path.start, path.segments, "b").restore();
  page.textIn({ xIn: cx - regularWidthIn(text, sizePt) / 2, yIn: cy + ((sizePt / 72) * CAP) / 2, text, sizePt, font: "F1", color: MARKER_COLOR });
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
  for (const marker of sheet.markers) {
    if (isLayerHidden(sheet.layerStates, marker.layerId)) {
      continue;
    }
    page.inLayer(marker.layerId, () => {
      const text = markerText(printedMarkerNumber(sheet.notes, marker));
      const oval = markerOval(view.x + marker.xIn, view.y + marker.yIn);
      if (marker.puff) {
        const path = ellipse(oval.cx, oval.cy, oval.rx + PUFF.padIn, oval.ry + PUFF.padIn);
        page.save().strokeRgb(PUFF.color).lineWidthIn(PUFF.widthPt / 72).dashIn(PUFF.dashPt.map((d) => d / 72));
        page.pathIn(path.start, path.segments, "S").restore();
      }
      drawKeyedOval(page, oval.cx, oval.cy, text);
    });
  }
}
