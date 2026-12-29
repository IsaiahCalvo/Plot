import type { Point } from "./geom.ts";
import { hatchRuns } from "./hatch.ts";
import type { PdfPageBuilder } from "./pdf-write.ts";
import { fillOf, fillRings, HATCH_LINE_IN, type FillStyle, type PaintFill } from "./fill-style.ts";
import type { Shape } from "./shapes.ts";

/**
 * Paints a Fill over rings (outer first, holes after, even-odd), the same on
 * the desk (SVG) and the issued PDF: Solid is one filled path; Hatch is the
 * pattern's strokes (hatch.ts) clipped to the rings. `under` lays a color
 * beneath a hatch (a hatched wall hides the plan under it, as before).
 */

export type FillOptions = { readonly under?: string; readonly lineIn?: number };

type Rings = readonly (readonly Point[])[];

const segmentCache = new WeakMap<object, { key: string; segments: [Point, Point][] }>();

/** The hatch strokes cut to the rings (holes left empty), cached per rings array (Shapes are immutable). */
export function fillSegments(style: Extract<PaintFill, { kind: "hatch" }>, rings: Rings): [Point, Point][] {
  const key = `${style.pattern}:${style.scale}:${style.angleDeg}`;
  const hit = segmentCache.get(rings);
  if (hit && hit.key === key) return hit.segments;
  const segments = hatchRuns(style.pattern, rings, style.scale, style.angleDeg);
  segmentCache.set(rings, { key, segments });
  return segments;
}

function n(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

function esc(value: string): string {
  return value.replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function ringsD(rings: Rings, px: number): string {
  return rings
    .filter((ring) => ring.length >= 2)
    .map((ring) => `${ring.map((p, i) => `${i === 0 ? "M" : "L"}${n(p.xIn * px)} ${n(p.yIn * px)}`).join(" ")} Z`)
    .join(" ");
}

let clipSeq = 0;

/** The Fill as SVG at `px` per inch. `cls` names it for the desk's CSS and tests. */
export function fillSvg(style: FillStyle, rings: Rings, px: number, cls: string, options: FillOptions = {}): string {
  if (style.kind === "none" || rings.length === 0) return "";
  const d = ringsD(rings, px);
  // Opacity under 1 sets the whole Fill's group opacity, so a hatch's crossings never darken (UI audit 20).
  const alpha = style.opacity !== undefined && style.opacity < 1 ? ` opacity="${n(style.opacity)}" data-fill-opacity="${n(style.opacity)}"` : "";
  const tag = `class="${cls}" data-fill-kind="${style.kind}"${alpha}`;
  if (style.kind === "solid") {
    return `<path ${tag} data-fill-color="${esc(style.color)}" d="${d}" fill="${esc(style.color)}" fill-rule="evenodd" stroke="none" pointer-events="none" />`;
  }
  const id = `hatch-clip-${++clipSeq}`;
  const lines = fillSegments(style, rings)
    .map(([a, b]) => `M${n(a.xIn * px)} ${n(a.yIn * px)}L${n(b.xIn * px)} ${n(b.yIn * px)}`)
    .join("");
  const below = style.under ?? (options.under ? { color: options.under } : null);
  const under = below ? `<path class="hatch-under" d="${d}" fill="${esc(below.color)}"${below.opacity !== undefined && below.opacity < 1 ? ` fill-opacity="${n(below.opacity)}"` : ""} fill-rule="evenodd" stroke="none" />` : "";
  const width = n((options.lineIn ?? HATCH_LINE_IN) * px);
  return `<g ${tag} data-fill-pattern="${esc(style.pattern)}" data-fill-color="${esc(style.color)}" pointer-events="none"><clipPath id="${id}"><path d="${d}" clip-rule="evenodd" /></clipPath>${under}<path class="hatch-lines" d="${lines}" clip-path="url(#${id})" fill="none" stroke="${esc(style.color)}" stroke-width="${width}" stroke-linecap="round" /></g>`;
}

/** The same Fill on the PDF page. `dx`, `dy` put Viewport inches on the page. */
export function paintFill(page: PdfPageBuilder, style: FillStyle, rings: Rings, dx = 0, dy = 0, options: FillOptions = {}): void {
  if (style.kind === "none" || rings.length === 0) return;
  const moved = dx === 0 && dy === 0 ? rings : rings.map((ring) => ring.map((p) => ({ xIn: p.xIn + dx, yIn: p.yIn + dy })));
  page.save();
  if (style.opacity !== undefined && style.opacity < 1) page.fillAlpha(style.opacity).strokeAlpha(style.opacity);
  if (style.kind === "solid") {
    page.fillRgb(style.color).ringsIn(moved, "f*");
    page.restore();
    return;
  }
  const below = style.under ?? (options.under ? { color: options.under } : null);
  if (below) {
    if (below.opacity !== undefined && below.opacity < 1) page.fillAlpha(below.opacity * (style.opacity ?? 1));
    page.fillRgb(below.color).ringsIn(moved, "f*");
  }
  page.ringsIn(moved, "W* n");
  page.dashIn([]).roundStroke().strokeRgb(style.color).lineWidthIn(options.lineIn ?? HATCH_LINE_IN);
  for (const [a, b] of fillSegments(style, rings)) {
    page.pathIn({ xIn: a.xIn + dx, yIn: a.yIn + dy }, [{ kind: "L", to: { xIn: b.xIn + dx, yIn: b.yIn + dy } }], "S");
  }
  page.restore();
}

const ringCache = new WeakMap<Shape, Rings>();

function shapeRings(shape: Shape): Rings | null {
  const hit = ringCache.get(shape);
  if (hit) return hit;
  const rings = fillRings(shape);
  if (!rings) return null;
  ringCache.set(shape, rings);
  return rings;
}

/** A Shape's own Fill on the desk, under its outline. Walls paint theirs in the wall scene. */
export function shapeFillSvg(shape: Shape, px: number): string {
  if (shape.geom.kind === "wall") return "";
  const rings = shapeRings(shape);
  return rings ? fillSvg(fillOf(shape), rings, px, "shape-fill") : "";
}

/** A Shape's own Fill on the PDF, under its outline. */
export function paintShapeFill(page: PdfPageBuilder, shape: Shape, dx: number, dy: number): void {
  if (shape.geom.kind === "wall") return;
  const rings = shapeRings(shape);
  if (rings) paintFill(page, fillOf(shape), rings, dx, dy);
}

const coversPlan = (fill: FillStyle): boolean => fill.kind === "solid" || (fill.kind === "hatch" && fill.under !== undefined);

/**
 * The Shapes whose solid Fill lies over a Wall: they paint under the walls, so a traced building's
 * gray does not hide the walls drawn inside it (broken-feel audit, 2026-11-12: Walls printed hollow
 * under the outline). Desk and PDF share this, so both stack the same way. A Wipeout is the way to hide a wall.
 */
export function shapesUnderWalls(shapes: readonly Shape[]): ReadonlySet<string> {
  const walls = shapes.flatMap((shape) => (shape.geom.kind === "wall" ? [shape.geom] : []));
  const under = new Set<string>();
  if (walls.length === 0) return under;
  for (const shape of shapes) {
    if (shape.geom.kind === "wall" || shape.wipeout || shape.sticky || !coversPlan(fillOf(shape))) continue;
    const rings = shapeRings(shape);
    const ring = rings?.[0];
    if (!ring || ring.length < 3) continue;
    const xs = ring.map((p) => p.xIn);
    const ys = ring.map((p) => p.yIn);
    const box = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    const hit = walls.some((wall) => Math.max(wall.a.xIn, wall.b.xIn) >= box.x0 && Math.min(wall.a.xIn, wall.b.xIn) <= box.x1 && Math.max(wall.a.yIn, wall.b.yIn) >= box.y0 && Math.min(wall.a.yIn, wall.b.yIn) <= box.y1);
    if (hit) under.add(shape.id);
  }
  return under;
}
