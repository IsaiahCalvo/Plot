import type { Point } from "./geom.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import type { Shape } from "./shapes.ts";

/**
 * A traced building's old fills, now Fill styles (fill-style.ts): gray and white
 * are Solid, hatch is ANSI31. The painters live in fill-paint.ts; these names stay
 * for the callers that already import them.
 */
export { FILL_GRAY, FILL_WHITE, HATCH_COLOR } from "./fill-style.ts";
export { paintShapeFill, shapeFillSvg } from "./fill-paint.ts";
export const HATCH_SPACING_IN = 0.08;
export const HATCH_WEIGHT_IN = 0.005;

/**
 * The hatch lines that cross a ring's box, 45° rising to the right on the page,
 * `spacing` apart. Each is a long enough segment; the caller clips to the ring.
 */
export function hatchLines(points: readonly Point[], spacing = HATCH_SPACING_IN): [Point, Point][] {
  const xs = points.map((p) => p.xIn);
  const ys = points.map((p) => p.yIn);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const y0 = Math.min(...ys);
  const y1 = Math.max(...ys);
  const lines: [Point, Point][] = [];
  // Lines x + y = c, from the box's top-left corner sum to its bottom-right.
  const first = Math.floor((x0 + y0) / spacing) * spacing;
  for (let c = first; c <= x1 + y1 + 1e-9 && lines.length < 4000; c += spacing) {
    lines.push([
      { xIn: c - y0, yIn: y0 },
      { xIn: c - y1, yIn: y1 },
    ]);
  }
  return lines;
}

/** The credit an OpenStreetMap outline carries (ODbL). A hand-traced outline needs none. */
export const OSM_CREDIT = "Outline from OpenStreetMap";
export const OSM_CREDIT_PT = 6;

/** Where the credit sits, Viewport inches. Null for any other Shape. */
export function osmCreditAt(shape: Shape): Point | null {
  const geom = shape.geom;
  if (geom.kind !== "polyline" || geom.source !== "osm" || geom.points.length === 0) {
    return null;
  }
  // Just under the lowest corner, so it sits by the building even when the building is turned.
  const low = geom.points.reduce((a, b) => (b.yIn > a.yIn ? b : a));
  return { xIn: low.xIn - 0.5, yIn: low.yIn + 0.04 + OSM_CREDIT_PT / 72 };
}

export function paintOsmCredit(page: PdfPageBuilder, shape: Shape, dx: number, dy: number): void {
  const at = osmCreditAt(shape);
  if (at) {
    // A white halo keeps it readable over a printed photo.
    page.haloTextIn({ xIn: at.xIn + dx, yIn: at.yIn + dy, text: OSM_CREDIT, sizePt: OSM_CREDIT_PT, color: "#333333", halo: "#ffffff" });
  }
}

export function osmCreditSvg(shape: Shape, px: number): string {
  const at = osmCreditAt(shape);
  return at
    ? `<text class="osm-credit" x="${at.xIn * px}" y="${at.yIn * px}" font-family="Arial, Helvetica, sans-serif" font-size="${(OSM_CREDIT_PT / 72) * px}" fill="#333" stroke="#fff" stroke-width="${0.02 * px}" paint-order="stroke" pointer-events="none">${OSM_CREDIT}</text>`
    : "";
}
