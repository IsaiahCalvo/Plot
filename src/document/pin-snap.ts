import { ellipseCenter, isEllipse } from "./ellipse.ts";
import type { Point } from "./geom.ts";
import { geomSegments, shownBox, type Box, type Shape } from "./shapes.ts";

/**
 * Where Visio's pin can snap, with the words Plot shows beside the snap mark.
 *
 * The model is Inkscape's rotation center and Visio's pin (both take the pin
 * to an object's own points, not only its box): every member of a pick
 * offers its own center, a circle's center, each corner and each side's
 * middle, and the box round the whole pick offers its nine points. Excalidraw
 * (MIT, packages/excalidraw/snapping.ts) measures its reach in screen px over
 * the zoom; Plot does the same. Nothing here is copied code.
 * docs/research/handles-rotate-anchor.md section 8.
 */

export type StopKind = "center" | "corner" | "middle";

export type PinStop = {
  readonly point: Point;
  readonly kind: StopKind;
  /** What Plot writes beside the mark: "Center of circle". */
  readonly label: string;
  /** Lower wins a tie: a member's own point beats the pick's box. */
  readonly rank: number;
};

const mid = (a: Point, b: Point): Point => ({ xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 });

/** The nine points of a box: its center, four corners and four side middles. */
export function boxStops(box: Box, noun: string, rank = 2): PinStop[] {
  const x = [box.xIn, box.xIn + box.widthIn / 2, box.xIn + box.widthIn];
  const y = [box.yIn, box.yIn + box.heightIn / 2, box.yIn + box.heightIn];
  const out: PinStop[] = [{ point: { xIn: x[1]!, yIn: y[1]! }, kind: "center", label: `Center of ${noun}`, rank }];
  for (const i of [0, 2]) for (const j of [0, 2]) out.push({ point: { xIn: x[i]!, yIn: y[j]! }, kind: "corner", label: `Corner of ${noun}`, rank });
  out.push(
    { point: { xIn: x[1]!, yIn: y[0]! }, kind: "middle", label: `Middle of ${noun} side`, rank },
    { point: { xIn: x[1]!, yIn: y[2]! }, kind: "middle", label: `Middle of ${noun} side`, rank },
    { point: { xIn: x[0]!, yIn: y[1]! }, kind: "middle", label: `Middle of ${noun} side`, rank },
    { point: { xIn: x[2]!, yIn: y[1]! }, kind: "middle", label: `Middle of ${noun} side`, rank },
  );
  return out;
}

/** A closed outline's corners, side middles and center (the average of its corners). */
export function ringStops(points: readonly Point[], noun: string, rank = 1): PinStop[] {
  if (points.length === 0) return [];
  const out: PinStop[] = points.map((point) => ({ point, kind: "corner" as const, label: `Corner of ${noun}`, rank }));
  points.forEach((a, i) => out.push({ point: mid(a, points[(i + 1) % points.length]!), kind: "middle", label: `Middle of ${noun} side`, rank }));
  const cx = points.reduce((sum, p) => sum + p.xIn, 0) / points.length;
  const cy = points.reduce((sum, p) => sum + p.yIn, 0) / points.length;
  out.push({ point: { xIn: cx, yIn: cy }, kind: "center", label: `Center of ${noun}`, rank });
  return out;
}

export function circleStops(center: Point, noun = "circle", rank = 0): PinStop[] {
  return [{ point: center, kind: "center", label: `Center of ${noun}`, rank }];
}

/** Every point one Shape offers the pin. */
export function shapeStops(shape: Shape): PinStop[] {
  const geom = shape.geom;
  if (geom.kind === "dimension") return [];
  if (geom.kind === "circle") return circleStops({ xIn: geom.cx, yIn: geom.cy });
  if (isEllipse(geom)) return circleStops(ellipseCenter(geom), "ellipse");
  if (geom.kind === "arc") {
    const end = (rad: number): Point => ({ xIn: geom.cx + Math.cos(rad) * geom.r, yIn: geom.cy + Math.sin(rad) * geom.r });
    return [
      ...circleStops({ xIn: geom.cx, yIn: geom.cy }, "arc"),
      { point: end(geom.startRad), kind: "corner", label: "End of arc", rank: 1 },
      { point: end(geom.endRad), kind: "corner", label: "End of arc", rank: 1 },
    ];
  }
  const segs = geomSegments(geom);
  if (segs.length === 0) return boxStops(shownBox(shape), "shape", 1);
  const closed = segs.length > 1 && samePoint(segs[0]![0], segs[segs.length - 1]![1]);
  if (closed) return ringStops(segs.map(([a]) => a), nounFor(segs.length, geom.kind === "rectangle"));
  const out: PinStop[] = [];
  segs.forEach(([a, b], i) => {
    if (i === 0) out.push({ point: a, kind: "corner", label: "End of line", rank: 1 });
    out.push({ point: b, kind: "corner", label: i === segs.length - 1 ? "End of line" : "Corner of line", rank: 1 });
    out.push({ point: mid(a, b), kind: "middle", label: "Middle of line", rank: 1 });
  });
  return out;
}

function samePoint(a: Point, b: Point): boolean {
  return Math.abs(a.xIn - b.xIn) < 1e-9 && Math.abs(a.yIn - b.yIn) < 1e-9;
}

export function nounFor(corners: number, rect = false): string {
  if (rect) return "rectangle";
  if (corners === 3) return "triangle";
  return "shape";
}

/**
 * The stop nearest the pointer within `reachIn`. Stops on the same spot keep
 * the best rank, so a circle's center reads "Center of circle", not the box's.
 */
export function nearestStop(stops: readonly PinStop[], raw: Point, reachIn: number): PinStop | null {
  let best: { stop: PinStop; d: number } | null = null;
  const same = reachIn * 0.05;
  for (const stop of stops) {
    const d = Math.hypot(stop.point.xIn - raw.xIn, stop.point.yIn - raw.yIn);
    if (d > reachIn) continue;
    if (!best || d < best.d - same || (Math.abs(d - best.d) <= same && stop.rank < best.stop.rank)) best = { stop, d };
  }
  return best?.stop ?? null;
}
