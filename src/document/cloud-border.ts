import { ellipseRing, isEllipse } from "./ellipse.ts";
import { cloudRing } from "./cloud.ts";
import { polylinePath } from "./polyline-arcs.ts";
import type { Point } from "./geom.ts";
import { parseSvgPath } from "./print-svg-path.ts";
import type { CloudKind } from "./revision-cloud-core.ts";
import { cloudRuns, makeCloudShape } from "./revision-cloud.ts";
import { textBordered } from "./text-background.ts";
import type { Shape } from "./shapes.ts";

/**
 * A cloud border on any closed Shape (docs/ui/build-v4/TOOLS-2.md), Survey's
 * way: cloud is a border style, not its own tool. Rectangle, closed polygon
 * and circle take it; the outline comes from Survey's engine
 * (revision-cloud.ts) and both the desk and the PDF read this one function.
 * A Text box and a Callout's box take it too, as in Survey (KAL-1001, P-1):
 * the box's own frame, so the leader and its arrowhead stay as they are.
 */

export type CloudSubpath = {
  readonly start: Point;
  readonly segments: readonly { readonly c1: Point; readonly c2: Point; readonly to: Point }[];
};

const PT = 72;

export const CLOUD_REFUSAL = "Only a rectangle, a closed shape, an ellipse, a text box or a callout takes a cloud border.";

/** What the engine sees a Shape as, or null when it can't wear a cloud. */
export function cloudFrame(shape: Shape): { kind: CloudKind; points: Point[] } | null {
  const geom = shape.geom;
  if (geom.kind === "rectangle") {
    const x0 = Math.min(geom.a.xIn, geom.b.xIn);
    const y0 = Math.min(geom.a.yIn, geom.b.yIn);
    const x1 = Math.max(geom.a.xIn, geom.b.xIn);
    const y1 = Math.max(geom.a.yIn, geom.b.yIn);
    return { kind: "rectangle", points: [{ xIn: x0, yIn: y0 }, { xIn: x1, yIn: y0 }, { xIn: x1, yIn: y1 }, { xIn: x0, yIn: y1 }] };
  }
  if (geom.kind === "text" || geom.kind === "callout") {
    const { origin: o, widthIn: w, heightIn: h } = geom;
    return { kind: "rectangle", points: [o, { xIn: o.xIn + w, yIn: o.yIn }, { xIn: o.xIn + w, yIn: o.yIn + h }, { xIn: o.xIn, yIn: o.yIn + h }] };
  }
  if (geom.kind === "polyline" && geom.closed && geom.points.length >= 3) return { kind: "polygon", points: polylinePath(geom) };
  // The Cloud tool's own shape: its box, or its own ring once a corner moved alone.
  if (geom.kind === "cloud") return geom.points && geom.points.length >= 3 ? { kind: "polygon", points: [...geom.points] } : { kind: "rectangle", points: cloudRing(geom) };
  if (geom.kind === "circle") {
    const { cx, cy, r } = geom;
    return { kind: "ellipse", points: [{ xIn: cx - r, yIn: cy - r }, { xIn: cx + r, yIn: cy - r }, { xIn: cx + r, yIn: cy + r }, { xIn: cx - r, yIn: cy + r }] };
  }
  if (isEllipse(geom)) {
    // An upright one runs Survey's ellipse border; a turned one follows its outline.
    const [right, , left] = geom.cubics.map((c) => c.p0);
    const upright = Math.abs(right!.yIn - left!.yIn) < 1e-6 || Math.abs(right!.xIn - left!.xIn) < 1e-6;
    if (!upright) return { kind: "polygon", points: ellipseRing(geom) };
    const ring = geom.cubics.map((c) => c.p0);
    const xs = ring.map((p) => p.xIn);
    const ys = ring.map((p) => p.yIn);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    return { kind: "ellipse", points: [{ xIn: x0, yIn: y0 }, { xIn: x1, yIn: y0 }, { xIn: x1, yIn: y1 }, { xIn: x0, yIn: y1 }] };
  }
  return null;
}

/** Whether this Shape can take a cloud border. A Cloud is always one, so it has no choice to make. */
export function canCloud(shape: Shape): boolean {
  if (shape.geom.kind === "polyline" && shape.geom.region === "hatch") return false;
  // Words lifted off a page Plot drew have no box of their own, and a Stamp keeps its look.
  if (shape.stamp || (shape.geom.kind === "text" && shape.geom.face)) return false;
  return shape.geom.kind !== "cloud" && cloudFrame(shape) !== null;
}

/** Whether its line style can read Cloud: a Cloud's own does already. */
export function takesCloudStyle(shape: Shape): boolean {
  return shape.geom.kind === "cloud" || canCloud(shape);
}

/** Whether Plot draws this Shape with the cloud engine: a Cloud, or a closed Shape with the cloud border. */
export function drawsCloud(shape: Shape): boolean {
  if (shape.geom.kind === "text" || shape.geom.kind === "callout") return shape.border === "cloud" && canCloud(shape) && textBordered(shape.geom);
  return shape.geom.kind === "cloud" || (shape.border === "cloud" && canCloud(shape));
}

/** A cloud round words is the look of a note. It marks no revision, so it has no triangle, and Issue leaves it alone. */
export function marksRevision(shape: Shape): boolean {
  return drawsCloud(shape) && !isWords(shape);
}

/** A Text box or Callout: its cloud goes with its words, over the Devices (print-shapes.ts, draw-ui.ts). */
export function isWords(shape: Shape): boolean {
  return shape.geom.kind === "text" || shape.geom.kind === "callout";
}

const cache = new WeakMap<Shape, readonly CloudSubpath[]>();

/** The scalloped outline, in paper inches: one subpath per stroke, as Survey draws it. */
export function cloudBorderPaths(shape: Shape): readonly CloudSubpath[] {
  const hit = cache.get(shape);
  if (hit) return hit;
  const frame = cloudFrame(shape);
  if (!frame) return [];
  const points = frame.points.map((p) => ({ x: p.xIn * PT, y: p.yIn * PT }));
  // Drop repeated corners: the engine needs a real turn at each one.
  const clean = points.filter((p, i) => {
    const q = points[(i + 1) % points.length]!;
    return Math.hypot(p.x - q.x, p.y - q.y) > 1e-6;
  });
  if (clean.length < (frame.kind === "polygon" ? 3 : 2)) return [];
  const out: CloudSubpath[] = [];
  for (const run of cloudRuns(makeCloudShape(frame.kind, clean, shape.stroke.bumpIn === undefined ? undefined : shape.stroke.bumpIn * PT))) {
    if (!run.d) continue;
    let current: { start: Point; segments: { c1: Point; c2: Point; to: Point }[] } | null = null;
    const pt = (p: { x: number; y: number }): Point => ({ xIn: p.x / PT, yIn: p.y / PT });
    for (const seg of parseSvgPath(run.d)) {
      if (seg.kind === "M") {
        current = { start: pt(seg.to), segments: [] };
        out.push(current);
      } else if (seg.kind === "C" && current) {
        current.segments.push({ c1: pt(seg.c1), c2: pt(seg.c2), to: pt(seg.to) });
      }
    }
  }
  cache.set(shape, out);
  return out;
}

/** The white behind clouded words: one closed run round the bumps. Null when there is no cloud. */
export function cloudFillPath(shape: Shape): { start: Point; segments: ({ kind: "L"; to: Point } | { kind: "C"; c1: Point; c2: Point; to: Point })[] } | null {
  const paths = cloudBorderPaths(shape);
  if (paths.length < 3) return null;
  return {
    start: paths[0]!.start,
    segments: paths.flatMap((sub, i) => [...(i ? [{ kind: "L" as const, to: sub.start }] : []), ...sub.segments.map((s) => ({ kind: "C" as const, ...s }))]),
  };
}

const rings = new WeakMap<Shape, Point[]>();
const RING_STEPS = 6;

/**
 * The outline of the bumps as points, for a Fill (fill-style.ts): its color stops at the bumps, as
 * Survey's does. A bump's short tail runs on inside the next one, so each stops where the next starts.
 */
export function cloudFillRing(shape: Shape): Point[] | null {
  const hit = rings.get(shape);
  if (hit) return hit;
  const paths = cloudBorderPaths(shape);
  if (paths.length < 3) return null;
  const ring = paths.flatMap((sub, i) => {
    const next = paths[(i + 1) % paths.length]!.start;
    const run = samples(sub);
    const gap = (p: Point): number => Math.hypot(p.xIn - next.xIn, p.yIn - next.yIn);
    let end = run.length - 1;
    for (let k = Math.floor(run.length / 2); k < run.length; k += 1) if (gap(run[k]!) < gap(run[end]!)) end = k;
    return run.slice(0, end + 1);
  });
  rings.set(shape, ring);
  return ring;
}

function samples(sub: CloudSubpath): Point[] {
  const out: Point[] = [sub.start];
  for (const seg of sub.segments) {
    const from = out[out.length - 1]!;
    for (let i = 1; i <= RING_STEPS; i += 1) {
      const t = i / RING_STEPS;
      const u = 1 - t;
      const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      out.push({ xIn: a * from.xIn + b * seg.c1.xIn + c * seg.c2.xIn + d * seg.to.xIn, yIn: a * from.yIn + b * seg.c1.yIn + c * seg.c2.yIn + d * seg.to.yIn });
    }
  }
  return out;
}

export function cloudFillD(shape: Shape, px: number): string {
  const f = (p: Point): string => `${(p.xIn * px).toFixed(2)} ${(p.yIn * px).toFixed(2)}`;
  const run = cloudFillPath(shape);
  return run ? `M${f(run.start)}${run.segments.map((s) => (s.kind === "L" ? `L${f(s.to)}` : `C${f(s.c1)} ${f(s.c2)} ${f(s.to)}`)).join("")}Z` : "";
}

/** SVG path data for the desk, `px` screen units per paper inch. */
export function cloudBorderD(shape: Shape, px: number): string {
  const f = (v: number): string => (v * px).toFixed(2);
  return cloudBorderPaths(shape)
    .map((sub) => `M${f(sub.start.xIn)} ${f(sub.start.yIn)}${sub.segments.map((s) => `C${f(s.c1.xIn)} ${f(s.c1.yIn)} ${f(s.c2.xIn)} ${f(s.c2.yIn)} ${f(s.to.xIn)} ${f(s.to.yIn)}`).join("")}`)
    .join("");
}
