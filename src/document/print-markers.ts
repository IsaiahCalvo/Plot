import { isLayerHidden } from "./layers.ts";
import { HALO_COLOR } from "./halo.ts";
import { markerNumber } from "./model.ts";
import type { PathPointIn, PathSegmentIn, PdfPageBuilder } from "./pdf-write.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * A Marker as src/sheet/notes.ts `markerSvg` draws it: a 40 x 32 SVG fitted
 * (meet) into a 0.55 x 0.42 in button that stands 0.22 in left of and 0.32 in
 * above the Marker's point (src/styles/draw.css `.marker-mark`). A filled
 * #16324f triangle, the note number in bold at (30, 22), and for a puff a
 * dashed #c23b22 ellipse round the triangle.
 */
const BOX = { w: 0.55, h: 0.42, dx: -0.22, dy: -0.32 };
const VIEW = { w: 40, h: 32 };
const UNIT = Math.min(BOX.w / VIEW.w, BOX.h / VIEW.h);
const INSET = { x: (BOX.w - VIEW.w * UNIT) / 2, y: (BOX.h - VIEW.h * UNIT) / 2 };
const TRIANGLE: readonly [number, number][] = [[6, 26], [16, 4], [26, 26]];
const PUFF = { cx: 16, cy: 16, rx: 15, ry: 12, width: 1.4, dash: [2.4, 1.6] };
/** `.marker-number`: 11 px in the SVG's own units, unscaled at 100%. */
const NUMBER = { x: 30, y: 22, size: 11 };
const MARK = "#16324f";
/** `.marker-triangle` stroke-width, in the SVG's units. */
const EDGE = 2.4;
const PUFF_RED = "#c23b22";
const K = 0.5522847498;

/** The marker's SVG units to paper inches, for a Marker at (xIn, yIn). */
export function markerUnitToPaper(xIn: number, yIn: number): (u: number, v: number) => PathPointIn {
  const ox = xIn + BOX.dx + INSET.x;
  const oy = yIn + BOX.dy + INSET.y;
  return (u, v) => ({ xIn: ox + u * UNIT, yIn: oy + v * UNIT });
}

export function markerNumberSizePt(): number {
  return NUMBER.size * UNIT * 72;
}

function ellipse(at: (u: number, v: number) => PathPointIn): { start: PathPointIn; segments: PathSegmentIn[] } {
  const { cx, cy, rx, ry } = PUFF;
  // SVG starts an ellipse's dashes at its right-hand point and runs clockwise.
  const quarter = (sx: number, sy: number, ex: number, ey: number, c1: [number, number], c2: [number, number]): PathSegmentIn => ({
    kind: "C",
    c1: at(c1[0], c1[1]),
    c2: at(c2[0], c2[1]),
    to: at(ex, ey),
  });
  return {
    start: at(cx + rx, cy),
    segments: [
      quarter(cx + rx, cy, cx, cy + ry, [cx + rx, cy + K * ry], [cx + K * rx, cy + ry]),
      quarter(cx, cy + ry, cx - rx, cy, [cx - K * rx, cy + ry], [cx - rx, cy + K * ry]),
      quarter(cx - rx, cy, cx, cy - ry, [cx - rx, cy - K * ry], [cx - K * rx, cy - ry]),
      quarter(cx, cy - ry, cx + rx, cy, [cx + K * rx, cy - ry], [cx + rx, cy - K * ry]),
    ],
  };
}

export function drawMarkers(page: PdfPageBuilder, sheet: Sheet): void {
  const view = viewportBoxInches(sheet);
  for (const marker of sheet.markers) {
    if (isLayerHidden(sheet.layerStates, marker.layerId)) {
      continue;
    }
    const at = markerUnitToPaper(view.x + marker.xIn, view.y + marker.yIn);
    if (marker.puff) {
      const path = ellipse(at);
      page.save().strokeRgb(PUFF_RED).lineWidthIn(PUFF.width * UNIT).dashIn(PUFF.dash.map((d) => d * UNIT));
      page.pathIn(path.start, path.segments, "S").restore();
    }
    const [first, ...rest] = TRIANGLE.map(([u, v]) => at(u, v));
    const sides = rest.map((to) => ({ kind: "L" as const, to }));
    // `.marker-triangle`: a white edge painted under the fill, then the fill.
    page.save().strokeRgb(HALO_COLOR).lineWidthIn(EDGE * UNIT).dashIn([]).raw("1 j");
    page.pathIn(first!, sides, "s").restore();
    page.fillRgb(MARK).pathIn(first!, sides, "f");
    const number = markerNumber(sheet.notes, marker);
    const label = at(NUMBER.x, NUMBER.y);
    page.haloTextIn({
      xIn: label.xIn,
      yIn: label.yIn,
      text: number === null ? "?" : String(number),
      sizePt: markerNumberSizePt(),
      font: "F2",
      color: MARK,
      halo: HALO_COLOR,
    });
  }
}
