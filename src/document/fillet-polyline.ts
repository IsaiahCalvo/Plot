import { distanceToSegment, type Point } from "./geom.ts";
import { hasArcs } from "./polyline-arcs.ts";
import { chamferCorner, filletCorner } from "./fillet.ts";
import { isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import { rectCorners, requireViewportPoint, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Control sweep 6: Fillet and Chamfer on a Polyline's own corner, as AutoCAD
 * does. He clicks two sides of one Polyline (or Rectangle, which AutoCAD draws
 * as a Polyline) that meet at a corner. Chamfer cuts the corner with a straight
 * side. Plot's Polyline has no arc pieces, so Fillet rounds the corner with
 * short straight sides that follow the arc (one every 7.5° or less), and the
 * Shape stays one Polyline. A Rectangle becomes a closed Polyline.
 */

type Corner = { shapeId: string; firstAt: Point; secondAt: Point };

/** The Polyline's corners and whether it closes; a Rectangle reads as its four corners. */
function outline(shape: Shape): { points: Point[]; closed: boolean } | null {
  if (shape.geom.kind === "polyline" && hasArcs(shape.geom)) throw new Error("Fillet works on Polylines with straight sides. Explode this one first: its arcs become Arcs.");
  if (shape.geom.kind === "polyline") return { points: [...shape.geom.points], closed: shape.geom.closed };
  if (shape.geom.kind === "rectangle") return { points: [...rectCorners(shape.geom.a, shape.geom.b)], closed: true };
  return null;
}

/** The side nearest the click: side i runs from point i to point i + 1. */
function sideAt(points: readonly Point[], closed: boolean, at: Point): number {
  const count = closed ? points.length : points.length - 1;
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < count; i += 1) {
    const d = distanceToSegment(at, points[i]!, points[(i + 1) % points.length]!);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  }
  return best;
}

/** The corner two sides share, or null when they do not touch. */
function sharedCorner(first: number, second: number, sides: number, closed: boolean): number | null {
  if (Math.abs(first - second) === 1) return Math.max(first, second);
  if (closed && sides > 2 && ((first === 0 && second === sides - 1) || (second === 0 && first === sides - 1))) return 0;
  return null;
}

/** Points along the arc from one cut to the other, the short way round. */
function arcRun(cx: number, cy: number, r: number, from: Point, to: Point): Point[] {
  const start = Math.atan2(from.yIn - cy, from.xIn - cx);
  let sweep = Math.atan2(to.yIn - cy, to.xIn - cx) - start;
  while (sweep > Math.PI) sweep -= 2 * Math.PI;
  while (sweep < -Math.PI) sweep += 2 * Math.PI;
  const steps = Math.max(2, Math.ceil(Math.abs(sweep) / (Math.PI / 24)));
  const run: Point[] = [from];
  for (let k = 1; k < steps; k += 1) {
    const angle = start + (sweep * k) / steps;
    run.push({ xIn: cx + r * Math.cos(angle), yIn: cy + r * Math.sin(angle) });
  }
  run.push(to);
  return run;
}

/** Fillet (radius) or Chamfer (distance) one corner of a Polyline or Rectangle. */
export function cornerOnPolyline(sheet: Sheet, input: Corner & { tool: "fillet" | "chamfer"; size: number }): Sheet {
  const word = input.tool === "fillet" ? "Fillet" : "Chamfer";
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) {
    throw new Error("The Annotations Layer is locked on this Page. Unlock it in Layers first.");
  }
  const shape = sheet.shapes.find((candidate) => candidate.id === input.shapeId);
  const line = shape ? outline(shape) : null;
  if (!shape || !line) throw new Error(`${word} needs two Lines, or two sides of one Polyline`);
  const { points, closed } = line;
  const sides = closed ? points.length : points.length - 1;
  const first = sideAt(points, closed, input.firstAt);
  const second = sideAt(points, closed, input.secondAt);
  const at = first === second ? null : sharedCorner(first, second, sides, closed);
  if (at === null) throw new Error("Click two sides that meet at a corner");
  if (input.size === 0) throw new Error("That corner is already sharp. Type a size above 0.");
  const before = points[(at - 1 + points.length) % points.length]!;
  const corner = points[at]!;
  const after = points[(at + 1) % points.length]!;
  const ends = { a: before, b: corner };
  const next = { a: corner, b: after };
  const run =
    input.tool === "fillet"
      ? (() => {
          const cut = filletCorner(ends, next, input.size);
          return arcRun(cut.arc!.cx, cut.arc!.cy, cut.arc!.r, cut.first.b, cut.second.a);
        })()
      : (() => {
          const cut = chamferCorner(ends, next, input.size);
          return [cut.first.b, cut.second.a];
        })();
  for (const point of run) requireViewportPoint(sheet, point, word);
  const nextPoints = [...points.slice(0, at), ...run, ...points.slice(at + 1)];
  const fill = shape.geom.kind === "polyline" ? shape.geom.fill : undefined;
  const source = shape.geom.kind === "polyline" ? shape.geom.source : undefined;
  const geom = { kind: "polyline" as const, points: nextPoints, closed, ...(fill ? { fill } : {}), ...(source ? { source } : {}) };
  return { ...sheet, shapes: sheet.shapes.map((candidate) => (candidate.id === shape.id ? { ...candidate, geom } : candidate)) };
}
