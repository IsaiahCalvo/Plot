import type { Point } from "./geom.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import type { PolylineFill, Shape } from "./shapes.ts";

/**
 * A traced building's fill (trace.ts), the same on the desk and the issued
 * PDF. Gray is a light tone that leaves black symbols easy to read. Hatch is
 * thin 45° lines, the way a site plan marks a building. White blanks a
 * courtyard drawn over the building's own fill.
 */
export const FILL_GRAY = "#e4e4e4";
export const FILL_WHITE = "#ffffff";
export const HATCH_COLOR = "#555555";
export const HATCH_SPACING_IN = 0.08;
export const HATCH_WEIGHT_IN = 0.005;

/** The fill a Shape carries, or null: only closed Polylines hold one. */
export function shapeFill(shape: Shape): { fill: PolylineFill; points: readonly Point[] } | null {
  const geom = shape.geom;
  if (geom.kind !== "polyline" || !geom.closed || !geom.fill || geom.points.length < 3) {
    return null;
  }
  return { fill: geom.fill, points: geom.points };
}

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

/** Paints a fill under the Shape's stroke on the PDF page. `dx`, `dy` put Viewport inches on the page. */
export function paintShapeFill(page: PdfPageBuilder, shape: Shape, dx: number, dy: number): void {
  const found = shapeFill(shape);
  if (!found) {
    return;
  }
  const ring = found.points.map((p) => ({ xIn: p.xIn + dx, yIn: p.yIn + dy }));
  const start = ring[0]!;
  const segments = ring.slice(1).map((to) => ({ kind: "L" as const, to }));
  page.save();
  if (found.fill === "hatch") {
    page.pathIn(start, [...segments, { kind: "L", to: start }], "W n");
    page.dashIn([]).strokeRgb(HATCH_COLOR).lineWidthIn(HATCH_WEIGHT_IN);
    for (const [a, b] of hatchLines(ring)) {
      page.pathIn(a, [{ kind: "L", to: b }], "S");
    }
  } else {
    page.fillRgb(found.fill === "gray" ? FILL_GRAY : FILL_WHITE).pathIn(start, segments, "f");
  }
  page.restore();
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

/** The same fill as SVG under the Shape's stroke on the desk, `px` per inch. */
export function shapeFillSvg(shape: Shape, px: number): string {
  const found = shapeFill(shape);
  if (!found) {
    return "";
  }
  const d = `${found.points.map((p, i) => `${i === 0 ? "M" : "L"}${p.xIn * px} ${p.yIn * px}`).join(" ")} Z`;
  if (found.fill !== "hatch") {
    return `<path class="shape-fill" d="${d}" fill="${found.fill === "gray" ? FILL_GRAY : FILL_WHITE}" stroke="none" pointer-events="none" />`;
  }
  const clip = `fill-${shape.id.replace(/[^A-Za-z0-9_-]/g, "")}`;
  const lines = hatchLines(found.points)
    .map(([a, b]) => `M${a.xIn * px} ${a.yIn * px}L${b.xIn * px} ${b.yIn * px}`)
    .join("");
  return `<clipPath id="${clip}"><path d="${d}" /></clipPath><path class="shape-fill" d="${lines}" clip-path="url(#${clip})" fill="none" stroke="${HATCH_COLOR}" stroke-width="${HATCH_WEIGHT_IN * px}" pointer-events="none" />`;
}
