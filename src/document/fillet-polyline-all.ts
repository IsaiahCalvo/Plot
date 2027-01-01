// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// crates/engine/src/cmd/modify2.rs (fillet_polyline). See vendor/cadcraft/README.md.
import type { Point } from "./geom.ts";
import { hasArcs } from "./polyline-arcs.ts";
import { isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import { rectCorners, requireViewportPoint, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * AutoCAD's Fillet or Chamfer with the Polyline option: every corner of one
 * Polyline (or Rectangle) at once. A corner whose two sides have no room for
 * the cut is left sharp, as AutoCAD does. Plot's Polyline has no arc pieces,
 * so a round corner is short straight sides along the arc, 7.5° or less each,
 * the way the one-corner Fillet draws it (fillet-polyline.ts).
 */

/** A bend this small is left alone: it is a straight run, or the steps of a corner already rounded. */
const MIN_TURN_RAD = (8 * Math.PI) / 180;
const STEP_RAD = Math.PI / 24;

type Unit = { x: number; y: number };

function outline(shape: Shape): { points: Point[]; closed: boolean } | null {
  if (shape.geom.kind === "polyline" && hasArcs(shape.geom)) throw new Error("Fillet works on Polylines with straight sides. Explode this one first: its arcs become Arcs.");
  if (shape.geom.kind === "polyline") return { points: [...shape.geom.points], closed: shape.geom.closed };
  if (shape.geom.kind === "rectangle") return { points: [...rectCorners(shape.geom.a, shape.geom.b)], closed: true };
  return null;
}

function toward(from: Point, to: Point): Unit | null {
  const len = Math.hypot(to.xIn - from.xIn, to.yIn - from.yIn);
  return len > 1e-9 ? { x: (to.xIn - from.xIn) / len, y: (to.yIn - from.yIn) / len } : null;
}

const along = (p: Point, u: Unit, d: number): Point => ({ xIn: p.xIn + u.x * d, yIn: p.yIn + u.y * d });

/** Points on the arc from `from` to `to` about `c`, the short way round, ends included. */
function arcSteps(c: Point, r: number, from: Point, to: Point): Point[] {
  const start = Math.atan2(from.yIn - c.yIn, from.xIn - c.xIn);
  let sweep = Math.atan2(to.yIn - c.yIn, to.xIn - c.xIn) - start;
  while (sweep > Math.PI) sweep -= 2 * Math.PI;
  while (sweep < -Math.PI) sweep += 2 * Math.PI;
  const steps = Math.max(2, Math.ceil(Math.abs(sweep) / STEP_RAD));
  const run = [from];
  for (let k = 1; k < steps; k += 1) {
    const rad = start + (sweep * k) / steps;
    run.push({ xIn: c.xIn + r * Math.cos(rad), yIn: c.yIn + r * Math.sin(rad) });
  }
  run.push(to);
  return run;
}

export type PolylineCornersInput = { shapeId: string; tool: "fillet" | "chamfer"; size: number };

/** Every corner of the Polyline filleted (radius) or chamfered (distance). Throws when no corner has room. */
export function allCornersOnPolyline(sheet: Sheet, input: PolylineCornersInput): Sheet {
  const word = input.tool === "fillet" ? "radius" : "distance";
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) throw new Error("The Annotations Layer is locked on this Page. Unlock it in Layers first.");
  const shape = sheet.shapes.find((candidate) => candidate.id === input.shapeId);
  const line = shape ? outline(shape) : null;
  if (!shape || !line) throw new Error("Click a Polyline or a Rectangle");
  if (!(input.size > 0) || !Number.isFinite(input.size)) throw new Error(`Type a ${word} above 0. The corners are already sharp.`);
  const { points, closed } = line;
  const n = points.length;
  const at = (i: number) => points[((i % n) + n) % n]!;
  const cut = new Array<number>(n).fill(0);
  const half = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i += 1) {
    if (!closed && (i === 0 || i === n - 1)) continue;
    const u1 = toward(at(i), at(i - 1));
    const u2 = toward(at(i), at(i + 1));
    if (!u1 || !u2) continue;
    const inside = Math.acos(Math.min(1, Math.max(-1, u1.x * u2.x + u1.y * u2.y)));
    if (Math.PI - inside < MIN_TURN_RAD || inside < 1e-6) continue;
    half[i] = inside / 2;
    cut[i] = input.tool === "fillet" ? input.size / Math.tan(inside / 2) : input.size;
  }
  // A side too short for the cuts at both its ends keeps both corners sharp.
  const sides = closed ? n : n - 1;
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % n;
    const length = Math.hypot(at(j).xIn - at(i).xIn, at(j).yIn - at(i).yIn);
    if (cut[i]! + cut[j]! > length + 1e-9) cut[i] = cut[j] = 0;
  }
  const next: Point[] = [];
  let done = 0;
  for (let i = 0; i < n; i += 1) {
    const corner = at(i);
    if (cut[i]! <= 1e-12) {
      next.push(corner);
      continue;
    }
    const u1 = toward(corner, at(i - 1))!;
    const u2 = toward(corner, at(i + 1))!;
    const t1 = along(corner, u1, cut[i]!);
    const t2 = along(corner, u2, cut[i]!);
    if (input.tool === "chamfer") next.push(t1, t2);
    else {
      const bis = toward({ xIn: 0, yIn: 0 }, { xIn: u1.x + u2.x, yIn: u1.y + u2.y })!;
      next.push(...arcSteps(along(corner, bis, input.size / Math.sin(half[i]!)), input.size, t1, t2));
    }
    done += 1;
  }
  if (done === 0) throw new Error(`No corner has room for that ${word}. Type a smaller one.`);
  for (const point of next) requireViewportPoint(sheet, point, input.tool === "fillet" ? "Fillet" : "Chamfer");
  const fill = shape.geom.kind === "polyline" ? shape.geom.fill : undefined;
  const source = shape.geom.kind === "polyline" ? shape.geom.source : undefined;
  const geom = { kind: "polyline" as const, points: next, closed, ...(fill ? { fill } : {}), ...(source ? { source } : {}) };
  return { ...sheet, shapes: sheet.shapes.map((candidate) => (candidate.id === shape.id ? { ...candidate, geom } : candidate)) };
}
