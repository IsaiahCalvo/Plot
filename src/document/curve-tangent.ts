// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// crates/engine/src/cmd/curves.rs (TanObj, ttr, ttt). See vendor/cadcraft/README.md.
import type { Point } from "./geom.ts";
import { circleCircle, lineCircle, lineLineInfinite, type CircleIn } from "./curve-geom.ts";

/** Something a circle can touch: an infinite line, or a full circle (an Arc counts as its circle). */
export type TanObj = { readonly kind: "line"; readonly a: Point; readonly b: Point } | ({ readonly kind: "circle" } & CircleIn);

const EPS = 1e-9;

function project(a: Point, b: Point, p: Point): Point {
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  const t = ((p.xIn - a.xIn) * dx + (p.yIn - a.yIn) * dy) / (dx * dx + dy * dy);
  return { xIn: a.xIn + dx * t, yIn: a.yIn + dy * t };
}

const dist = (p: Point, q: Point): number => Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn);

/** Where a circle tangent to this object touches it. */
export function touchPoint(obj: TanObj, c: CircleIn): Point {
  const center = { xIn: c.cx, yIn: c.cy };
  if (obj.kind === "line") return project(obj.a, obj.b, center);
  let ux = c.cx - obj.cx;
  let uy = c.cy - obj.cy;
  const len = Math.hypot(ux, uy);
  if (len === 0) [ux, uy] = [1, 0];
  else [ux, uy] = [ux / len, uy / len];
  const p1 = { xIn: obj.cx + ux * obj.r, yIn: obj.cy + uy * obj.r };
  const p2 = { xIn: obj.cx - ux * obj.r, yIn: obj.cy - uy * obj.r };
  return Math.abs(dist(p1, center) - c.r) <= Math.abs(dist(p2, center) - c.r) ? p1 : p2;
}

/** How far a circle at `c` with radius `r` is from touching the object: 0 when tangent. */
function residual(obj: TanObj, c: Point, r: number): number {
  if (obj.kind === "line") return dist(project(obj.a, obj.b, c), c) - r;
  const d = dist(c, { xIn: obj.cx, yIn: obj.cy });
  return Math.min(Math.abs(d - (obj.r + r)), Math.abs(d - Math.abs(obj.r - r)));
}

/** The object moved out by `r` both ways: where a radius-`r` circle's center can sit. */
function offsets(obj: TanObj, r: number): TanObj[] {
  if (obj.kind === "line") {
    const len = dist(obj.a, obj.b);
    const nx = (-(obj.b.yIn - obj.a.yIn) / len) * r;
    const ny = ((obj.b.xIn - obj.a.xIn) / len) * r;
    const shift = (s: number): TanObj => ({ kind: "line", a: { xIn: obj.a.xIn + nx * s, yIn: obj.a.yIn + ny * s }, b: { xIn: obj.b.xIn + nx * s, yIn: obj.b.yIn + ny * s } });
    return [shift(1), shift(-1)];
  }
  const out: TanObj[] = [{ kind: "circle", cx: obj.cx, cy: obj.cy, r: obj.r + r }];
  if (Math.abs(obj.r - r) > EPS) out.push({ kind: "circle", cx: obj.cx, cy: obj.cy, r: Math.abs(obj.r - r) });
  return out;
}

function intersectTan(a: TanObj, b: TanObj): Point[] {
  if (a.kind === "line" && b.kind === "line") {
    const hit = lineLineInfinite(a.a, a.b, b.a, b.b);
    return hit ? [hit] : [];
  }
  if (a.kind === "line" && b.kind === "circle") return lineCircle(a.a, a.b, b).map((h) => h.point);
  if (a.kind === "circle" && b.kind === "line") return lineCircle(b.a, b.b, a).map((h) => h.point);
  return circleCircle(a as CircleIn, b as CircleIn);
}

/** How far a candidate's touch points sit from where he clicked. */
function score(c: CircleIn, objs: readonly (readonly [TanObj, Point])[]): number {
  return objs.reduce((sum, [obj, pick]) => sum + dist(touchPoint(obj, c), pick), 0);
}

/** A circle of radius `r` touching two objects, the one nearest the clicks; null when none fits. */
export function ttr(o1: TanObj, p1: Point, o2: TanObj, p2: Point, r: number): CircleIn | null {
  if (!(Number.isFinite(r) && r > EPS)) return null;
  const objs = [[o1, p1], [o2, p2]] as const;
  let best: { score: number; circle: CircleIn } | null = null;
  const tol = 1e-6 * Math.max(r, 1);
  for (const a of offsets(o1, r)) {
    for (const b of offsets(o2, r)) {
      for (const c of intersectTan(a, b)) {
        if (!Number.isFinite(c.xIn) || !Number.isFinite(c.yIn)) continue;
        if (Math.abs(residual(o1, c, r)) > tol || Math.abs(residual(o2, c, r)) > tol) continue;
        const circle = { cx: c.xIn, cy: c.yIn, r };
        const sc = score(circle, objs);
        if (!best || sc < best.score) best = { score: sc, circle };
      }
    }
  }
  return best?.circle ?? null;
}
