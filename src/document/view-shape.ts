/**
 * A view's frame as any closed shape (AutoCAD's VPCLIP with a polygon,
 * docs/ui/viewports/DESIGN.md "Polygon clip"). The shape is stored as points
 * from 0 to 1 across the frame's box, so moving or resizing the frame moves
 * or stretches the shape with it; the box is always the shape's bounds.
 * Pure: no DOM.
 */

export type Pt = { readonly xIn: number; readonly yIn: number };
export type UV = { readonly u: number; readonly v: number };
export type Box = { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number };

/** Points nearer than this to the one before are one point, paper inches. */
const SAME_IN = 0.02;
/** The smallest a shaped view's box may be, each way, paper inches (ENLARGED_MIN_IN). */
export const SHAPE_MIN_IN = 1;

export class ViewShapeError extends Error {
  readonly name = "ViewShapeError";
}

export function boundsOf(points: readonly Pt[]): Box {
  const xs = points.map((p) => p.xIn);
  const ys = points.map((p) => p.yIn);
  const xIn = Math.min(...xs);
  const yIn = Math.min(...ys);
  return { xIn, yIn, widthIn: Math.max(...xs) - xIn, heightIn: Math.max(...ys) - yIn };
}

/** Twice the signed area; the sign says which way the points run. */
function area2(points: readonly Pt[]): number {
  let sum = 0;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]!;
    sum += a.xIn * b.yIn - b.xIn * a.yIn;
  });
  return sum;
}

function cross(o: Pt, a: Pt, b: Pt): number {
  return (a.xIn - o.xIn) * (b.yIn - o.yIn) - (a.yIn - o.yIn) * (b.xIn - o.xIn);
}

function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
}

/** True when two edges that do not share a corner cross each other. */
export function selfCrosses(points: readonly Pt[]): boolean {
  const n = points.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (segmentsCross(points[i]!, points[(i + 1) % n]!, points[j]!, points[(j + 1) % n]!)) return true;
    }
  }
  return false;
}

/** Drops repeated points, the closing point and points on a straight line. */
export function cleanShape(points: readonly Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of points) {
    if (!Number.isFinite(p.xIn) || !Number.isFinite(p.yIn)) throw new ViewShapeError("Each point of the shape needs two numbers");
    const last = out.at(-1);
    if (!last || Math.hypot(p.xIn - last.xIn, p.yIn - last.yIn) > SAME_IN) out.push(p);
  }
  while (out.length > 1 && Math.hypot(out[0]!.xIn - out.at(-1)!.xIn, out[0]!.yIn - out.at(-1)!.yIn) <= SAME_IN) out.pop();
  // A point in the middle of a straight edge adds nothing.
  let changed = true;
  while (changed && out.length > 3) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      const a = out[(i + out.length - 1) % out.length]!;
      const b = out[i]!;
      const c = out[(i + 1) % out.length]!;
      const len = Math.hypot(c.xIn - a.xIn, c.yIn - a.yIn) || 1;
      if (Math.abs(cross(a, b, c)) / len < 1e-6) {
        out.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return out;
}

/** What is wrong with a shape, in words he can act on, or null when it is fine. */
export function shapeProblem(points: readonly Pt[]): string | null {
  if (points.length < 3) return "A view's shape needs at least three points.";
  if (selfCrosses(points)) return "The shape's edges cross. Draw it so no edge crosses another.";
  const box = boundsOf(points);
  if (box.widthIn < SHAPE_MIN_IN || box.heightIn < SHAPE_MIN_IN) return `The shape is too small. Make it at least ${SHAPE_MIN_IN} in across each way.`;
  if (Math.abs(area2(points)) / 2 < 0.25) return "The shape is too thin to show anything. Give it more room.";
  return null;
}

/** True when the shape is just its own box, so the view can stay a plain rectangle. */
export function isBoxShape(points: readonly Pt[]): boolean {
  if (points.length !== 4) return false;
  const box = boundsOf(points);
  const on = (p: Pt) =>
    (Math.abs(p.xIn - box.xIn) < 1e-6 || Math.abs(p.xIn - box.xIn - box.widthIn) < 1e-6) && (Math.abs(p.yIn - box.yIn) < 1e-6 || Math.abs(p.yIn - box.yIn - box.heightIn) < 1e-6);
  return points.every(on);
}

export function toUv(points: readonly Pt[], box: Box): UV[] {
  return points.map((p) => ({ u: (p.xIn - box.xIn) / box.widthIn, v: (p.yIn - box.yIn) / box.heightIn }));
}

export function fromUv(uv: readonly UV[], box: Box): Pt[] {
  return uv.map((p) => ({ xIn: box.xIn + p.u * box.widthIn, yIn: box.yIn + p.v * box.heightIn }));
}

/** Even-odd test: is the point inside the closed shape? */
export function insideShape(points: readonly Pt[], q: Pt): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]!;
    const b = points[j]!;
    if (a.yIn > q.yIn !== b.yIn > q.yIn && q.xIn < ((b.xIn - a.xIn) * (q.yIn - a.yIn)) / (b.yIn - a.yIn) + a.xIn) inside = !inside;
  }
  return inside;
}

/** How far a point is from the shape's outline, paper inches. */
export function distanceToShape(points: readonly Pt[], q: Pt): number {
  let best = Infinity;
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]!;
    const dx = b.xIn - a.xIn;
    const dy = b.yIn - a.yIn;
    const t = Math.max(0, Math.min(1, ((q.xIn - a.xIn) * dx + (q.yIn - a.yIn) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(q.xIn - a.xIn - t * dx, q.yIn - a.yIn - t * dy));
  });
  return best;
}

export type Corner = "top-left" | "top-right" | "bottom-right" | "bottom-left";
export const CORNERS: readonly Corner[] = ["top-left", "top-right", "bottom-right", "bottom-left"];

/**
 * The frame's box with one corner cut out as a square-cornered notch, the
 * way a view steps around a title or a schedule. The notch is a third of
 * each side unless he gives its size.
 */
export function notchShape(box: Box, corner: Corner, widthIn = box.widthIn / 3, heightIn = box.heightIn / 3): Pt[] {
  if (!(widthIn > 0 && heightIn > 0 && widthIn < box.widthIn && heightIn < box.heightIn)) {
    throw new ViewShapeError("The notch must be smaller than the view each way.");
  }
  const { xIn: x, yIn: y, widthIn: W, heightIn: H } = box;
  const p = (xIn: number, yIn: number): Pt => ({ xIn, yIn });
  switch (corner) {
    case "top-left":
      return [p(x + widthIn, y), p(x + W, y), p(x + W, y + H), p(x, y + H), p(x, y + heightIn), p(x + widthIn, y + heightIn)];
    case "top-right":
      return [p(x, y), p(x + W - widthIn, y), p(x + W - widthIn, y + heightIn), p(x + W, y + heightIn), p(x + W, y + H), p(x, y + H)];
    case "bottom-right":
      return [p(x, y), p(x + W, y), p(x + W, y + H - heightIn), p(x + W - widthIn, y + H - heightIn), p(x + W - widthIn, y + H), p(x, y + H)];
    case "bottom-left":
      return [p(x, y), p(x + W, y), p(x + W, y + H), p(x + widthIn, y + H), p(x + widthIn, y + H - heightIn), p(x, y + H - heightIn)];
  }
}

/** "top-right", "tr", "top right" to a corner, or null. */
export function cornerOf(text: string): Corner | null {
  const t = text.trim().toLowerCase().replace(/[\s_]+/g, "-");
  const short: Record<string, Corner> = { tl: "top-left", tr: "top-right", br: "bottom-right", bl: "bottom-left" };
  return short[t] ?? (CORNERS.includes(t as Corner) ? (t as Corner) : null);
}
