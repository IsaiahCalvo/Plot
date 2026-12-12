// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// crates/engine/src/cmd/modify2.rs (fillet_curves, trim_for_fillet). See vendor/cadcraft/README.md.
import { angleContains, normalizeAngle, sweepCcw, type Point } from "./geom.ts";
import { circleCircle, lineCircle, lineLineInfinite } from "./curve-geom.ts";
import { touchPoint, ttr, type TanObj } from "./curve-tangent.ts";
import { isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import { requireViewportPoint, type ArcGeom, type CircleGeom, type LineGeom, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Fillet between Lines, Arcs and Circles, AutoCAD's way. The fillet circle
 * is found by moving each curve out by the radius and crossing the results;
 * of every circle that fits, the one whose touch points sit nearest the
 * clicks wins. A Line or Arc keeps the part he clicked and ends at the touch
 * point; a Circle is never cut. Radius 0 makes the sharp corner instead.
 */

type Curve = LineGeom | ArcGeom | CircleGeom;
type Unit = { x: number; y: number };

export function isFilletCurve(shape: Shape | undefined): shape is Shape & { geom: Curve } {
  return shape !== undefined && (shape.geom.kind === "line" || shape.geom.kind === "arc" || shape.geom.kind === "circle");
}

function tanObj(geom: Curve): TanObj {
  if (geom.kind === "line") return { kind: "line", a: geom.a, b: geom.b };
  return { kind: "circle", cx: geom.cx, cy: geom.cy, r: geom.r };
}

const unit = (x: number, y: number): Unit | null => {
  const len = Math.hypot(x, y);
  return len > 1e-12 ? { x: x / len, y: y / len } : null;
};

/** The curve cut or stretched to end at `t`, and the way it runs into `t`; null geometry leaves it as it was. */
function trimTo(geom: Curve, pick: Point, t: Point): { geom: Curve | null; dir: Unit | null } {
  if (geom.kind === "line") {
    const along = (end: Point) => (end.xIn - t.xIn) * (pick.xIn - t.xIn) + (end.yIn - t.yIn) * (pick.yIn - t.yIn);
    const keepA = along(geom.a) >= along(geom.b);
    const keep = keepA ? geom.a : geom.b;
    const dir = unit(t.xIn - keep.xIn, t.yIn - keep.yIn);
    if (!dir) return { geom: null, dir: null };
    return { geom: keepA ? { ...geom, b: t, mid: null } : { ...geom, a: t, mid: null }, dir };
  }
  if (geom.kind === "circle") return { geom: null, dir: null };
  const ta = Math.atan2(t.yIn - geom.cy, t.xIn - geom.cx);
  const ccwTan = { x: -(t.yIn - geom.cy) / geom.r, y: (t.xIn - geom.cx) / geom.r };
  const ap = Math.atan2(pick.yIn - geom.cy, pick.xIn - geom.cx);
  // On the Arc: keep the side of the touch point he clicked. Off it: stretch the nearer end.
  const keepStart = angleContains(geom.startRad, geom.endRad, ta)
    ? angleContains(geom.startRad, ta, ap)
    : sweepCcw(geom.endRad, ta) <= sweepCcw(ta, geom.startRad);
  const next: ArcGeom = keepStart ? { ...geom, endRad: normalizeAngle(ta) } : { ...geom, startRad: normalizeAngle(ta) };
  const sweep = normalizeAngle(next.endRad - next.startRad);
  if (sweep < 1e-6 || sweep > 2 * Math.PI - 1e-6) throw new Error("That fillet would use up the whole Arc. Type a smaller radius.");
  return { geom: next, dir: keepStart ? ccwTan : { x: -ccwTan.x, y: -ccwTan.y } };
}

function crossings(o1: TanObj, o2: TanObj): Point[] {
  if (o1.kind === "line" && o2.kind === "line") {
    const hit = lineLineInfinite(o1.a, o1.b, o2.a, o2.b);
    return hit ? [hit] : [];
  }
  if (o1.kind === "line" && o2.kind === "circle") return lineCircle(o1.a, o1.b, o2).map((h) => h.point);
  if (o1.kind === "circle" && o2.kind === "line") return lineCircle(o2.a, o2.b, o1).map((h) => h.point);
  return circleCircle(o1 as Extract<TanObj, { kind: "circle" }>, o2 as Extract<TanObj, { kind: "circle" }>);
}

/** With no click (an agent's action), the middle of a Line or Arc, or a Circle's east point. */
function somePoint(geom: Curve): Point {
  if (geom.kind === "line") return { xIn: (geom.a.xIn + geom.b.xIn) / 2, yIn: (geom.a.yIn + geom.b.yIn) / 2 };
  const rad = geom.kind === "arc" ? geom.startRad + sweepCcw(geom.startRad, geom.endRad) / 2 : 0;
  return { xIn: geom.cx + geom.r * Math.cos(rad), yIn: geom.cy + geom.r * Math.sin(rad) };
}

const gap = (a: Point, b: Point) => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);

export type CurveFilletInput = { firstId: string; secondId: string; firstAt?: Point; secondAt?: Point; radiusIn: number };

/** Fillet two Shapes when at least one is an Arc or Circle. One undo step: the action that calls it. */
export function filletCurvesOn(sheet: Sheet, input: CurveFilletInput): Sheet {
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) throw new Error("The Annotations Layer is locked on this Page. Unlock it in Layers first.");
  if (input.firstId === input.secondId) throw new Error("Pick two different Annotations");
  const first = sheet.shapes.find((shape) => shape.id === input.firstId);
  const second = sheet.shapes.find((shape) => shape.id === input.secondId);
  if (!isFilletCurve(first) || !isFilletCurve(second)) throw new Error("Fillet works on Lines, Arcs and Circles, or two sides of one Polyline");
  if (!(input.radiusIn >= 0) || !Number.isFinite(input.radiusIn)) throw new Error("Radius needs a length");
  const o1 = tanObj(first.geom);
  const o2 = tanObj(second.geom);
  const p1 = input.firstAt ?? somePoint(first.geom);
  const p2 = input.secondAt ?? somePoint(second.geom);
  let t1: Point;
  let t2: Point;
  let fillet: { cx: number; cy: number; r: number } | null = null;
  if (input.radiusIn === 0) {
    // The sharp corner: the crossing nearest his clicks.
    const hits = crossings(o1, o2).sort((a, b) => gap(a, p1) + gap(a, p2) - (gap(b, p1) + gap(b, p2)));
    if (!hits[0]) throw new Error("Those Annotations never meet");
    t1 = t2 = hits[0];
  } else {
    fillet = ttr(o1, p1, o2, p2, input.radiusIn);
    if (!fillet) throw new Error("No arc of that radius touches both Annotations. Type another radius.");
    t1 = touchPoint(o1, fillet);
    t2 = touchPoint(o2, fillet);
  }
  const cut1 = trimTo(first.geom, p1, t1);
  const cut2 = trimTo(second.geom, p2, t2);
  for (const point of [t1, t2]) requireViewportPoint(sheet, point, "Fillet");
  const arc = fillet ? filletArc(fillet, t1, t2, cut1.dir, cut2.dir) : null;
  const shapes = sheet.shapes.map((shape) => {
    if (shape.id === first.id && cut1.geom) return { ...shape, geom: cut1.geom };
    if (shape.id === second.id && cut2.geom) return { ...shape, geom: cut2.geom };
    return shape;
  });
  if (!arc) return { ...sheet, shapes };
  // AutoCAD's fillet arc takes the first Shape's Layer and line.
  const made: Shape = { id: crypto.randomUUID(), layerId: first.layerId, stroke: first.stroke, geom: arc };
  return { ...sheet, shapes: [...shapes, made] };
}

/** The fillet arc from one touch point to the other, running on from the way each curve arrives. */
function filletArc(c: { cx: number; cy: number; r: number }, t1: Point, t2: Point, d1: Unit | null, d2: Unit | null): ArcGeom {
  const a1 = Math.atan2(t1.yIn - c.cy, t1.xIn - c.cx);
  const a2 = Math.atan2(t2.yIn - c.cy, t2.xIn - c.cx);
  const ccw1 = { x: -(t1.yIn - c.cy), y: t1.xIn - c.cx };
  const ccw2 = { x: -(t2.yIn - c.cy), y: t2.xIn - c.cx };
  const ccw = d1 ? ccw1.x * d1.x + ccw1.y * d1.y > 0 : d2 ? -(ccw2.x * d2.x + ccw2.y * d2.y) > 0 : sweepCcw(a1, a2) <= Math.PI;
  const [startRad, endRad] = ccw ? [a1, a2] : [a2, a1];
  return { kind: "arc", cx: c.cx, cy: c.cy, r: c.r, startRad: normalizeAngle(startRad), endRad: normalizeAngle(endRad), construction: "cse" };
}
