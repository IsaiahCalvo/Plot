// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// crates/engine/src/cmd/curves.rs (Chain::of, Chain::len, Chain::at_length_in). See vendor/cadcraft/README.md.
import { isEllipse } from "./ellipse.ts";
import { distance, projectOnSegment, sweepCcw, type Point } from "./geom.ts";
import { geomPoints, rectCorners, type PolylineGeom, type ShapeGeom } from "./shapes.ts";
import { bulgeArc, hasArcs, polySegments } from "./polyline-arcs.ts";

/**
 * A Shape or a Pathway seen as one run of straight and round pieces, so a
 * point can be found at any distance along it: Path array (edit-path-array.ts)
 * spaces Blocks down it. Arcs and Circles stay round here, so a Block lands on
 * the curve itself, not on a chord.
 */

type LineSeg = { readonly kind: "line"; readonly a: Point; readonly b: Point };
/** `sweep` is signed: the angle runs from `start` to `start + sweep` (the model's angle, y down). */
type ArcSeg = { readonly kind: "arc"; readonly cx: number; readonly cy: number; readonly r: number; readonly start: number; readonly sweep: number };
type Seg = LineSeg | ArcSeg;

export type Chain = { readonly segs: readonly Seg[]; readonly closed: boolean };

/** A spot on a chain: the point, and the way the chain runs there (degrees, clockwise from east on the page). */
export type ChainSpot = { readonly point: Point; readonly headingDeg: number };

function segLength(seg: Seg): number {
  return seg.kind === "line" ? distance(seg.a, seg.b) : Math.abs(seg.sweep) * seg.r;
}

function lines(points: readonly Point[], closed: boolean): Chain {
  const pts = closed && points.length > 2 ? [...points, points[0]!] : [...points];
  const segs: Seg[] = [];
  for (let i = 1; i < pts.length; i += 1) segs.push({ kind: "line", a: pts[i - 1]!, b: pts[i]! });
  return { segs, closed };
}

/** A Polyline's run, its arc segments round. */
function bulgedChain(geom: PolylineGeom): Chain {
  if (!hasArcs(geom)) return lines(geom.points, geom.closed);
  const segs: Seg[] = polySegments(geom).map((seg): Seg => {
    const arc = bulgeArc(seg.a, seg.b, seg.bulge);
    if (!arc) return { kind: "line", a: seg.a, b: seg.b };
    return { kind: "arc", cx: arc.cx, cy: arc.cy, r: arc.r, start: Math.atan2(seg.a.yIn - arc.cy, seg.a.xIn - arc.cx), sweep: arc.sweep };
  });
  return { segs, closed: geom.closed };
}

/** The run a Shape makes, or null for one that is not a run (a text box, a Device symbol). */
export function chainOfGeom(geom: ShapeGeom): Chain | null {
  switch (geom.kind) {
    case "line":
    case "arrow":
      return lines(geom.mid ? [geom.a, geom.mid, geom.b] : [geom.a, geom.b], false);
    case "polyline":
      return geom.points.length >= 2 ? bulgedChain(geom) : null;
    case "rectangle":
      return lines(rectCorners(geom.a, geom.b), true);
    case "arc":
      return { segs: [{ kind: "arc", cx: geom.cx, cy: geom.cy, r: geom.r, start: geom.startRad, sweep: sweepCcw(geom.startRad, geom.endRad) }], closed: false };
    case "circle":
      return { segs: [{ kind: "arc", cx: geom.cx, cy: geom.cy, r: geom.r, start: 0, sweep: Math.PI * 2 }], closed: true };
    case "curve": {
      const pts = geomPoints(geom);
      if (isEllipse(geom)) return lines(pts.slice(0, -1), true);
      return pts.length >= 2 ? lines(pts, false) : null;
    }
    default:
      return null;
  }
}

/** A Pathway's run, from its first point. */
export function chainOfPoints(points: readonly Point[]): Chain | null {
  return points.length >= 2 ? lines(points, false) : null;
}

export function chainLength(chain: Chain): number {
  return chain.segs.reduce((sum, seg) => sum + segLength(seg), 0);
}

/** The same run walked from its far end. */
export function reversedChain(chain: Chain): Chain {
  const segs = [...chain.segs].reverse().map((seg): Seg => (seg.kind === "line" ? { kind: "line", a: seg.b, b: seg.a } : { ...seg, start: seg.start + seg.sweep, sweep: -seg.sweep }));
  return { segs, closed: chain.closed };
}

function spotOn(seg: Seg, t: number): ChainSpot {
  if (seg.kind === "line") {
    const point = { xIn: seg.a.xIn + (seg.b.xIn - seg.a.xIn) * t, yIn: seg.a.yIn + (seg.b.yIn - seg.a.yIn) * t };
    return { point, headingDeg: (Math.atan2(seg.b.yIn - seg.a.yIn, seg.b.xIn - seg.a.xIn) * 180) / Math.PI };
  }
  const angle = seg.start + seg.sweep * t;
  const point = { xIn: seg.cx + Math.cos(angle) * seg.r, yIn: seg.cy + Math.sin(angle) * seg.r };
  const tangent = angle + (seg.sweep >= 0 ? Math.PI / 2 : -Math.PI / 2);
  return { point, headingDeg: (tangent * 180) / Math.PI };
}

/** The spot `along` inches from the chain's start, held to its two ends. */
export function spotAt(chain: Chain, along: number): ChainSpot | null {
  let run = 0;
  let last: Seg | null = null;
  for (const seg of chain.segs) {
    const len = segLength(seg);
    // A piece of no length cannot hold the point; the next one with length does.
    if (len < 1e-12) continue;
    last = seg;
    if (along <= run + len + 1e-9) return spotOn(seg, Math.min(1, Math.max(0, (along - run) / len)));
    run += len;
  }
  return last ? spotOn(last, 1) : null;
}

/** How far along the chain the point on it nearest `point` sits. */
export function alongOf(chain: Chain, point: Point): number {
  let run = 0;
  let best = { gap: Number.POSITIVE_INFINITY, along: 0 };
  for (const seg of chain.segs) {
    const len = segLength(seg);
    if (seg.kind === "line") {
      const hit = projectOnSegment(point, seg.a, seg.b);
      if (hit.distance < best.gap) best = { gap: hit.distance, along: run + hit.t * len };
    } else {
      // Sampling an arc is plenty to tell which end a click is nearer.
      const steps = Math.max(64, Math.ceil(Math.abs(seg.sweep) * 128));
      for (let i = 0; i <= steps; i += 1) {
        const gap = distance(spotOn(seg, i / steps).point, point);
        if (gap < best.gap) best = { gap, along: run + (i / steps) * len };
      }
    }
    run += len;
  }
  return best.along;
}
