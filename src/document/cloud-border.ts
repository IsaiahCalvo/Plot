import { ellipseRing, isEllipse } from "./ellipse.ts";
import { cloudRing } from "./cloud.ts";
import { polylinePath } from "./polyline-arcs.ts";
import type { Point } from "./geom.ts";
import { parseSvgPath } from "./print-svg-path.ts";
import type { CloudKind } from "./revision-cloud-core.ts";
import { cloudRuns, makeCloudShape } from "./revision-cloud.ts";
import type { Shape } from "./shapes.ts";

/**
 * A cloud border on any closed Shape (docs/ui/build-v4/TOOLS-2.md), Survey's
 * way: cloud is a border style, not its own tool. Rectangle, closed polygon
 * and circle take it; the outline comes from Survey's engine
 * (revision-cloud.ts) and both the desk and the PDF read this one function.
 */

export type CloudSubpath = {
  readonly start: Point;
  readonly segments: readonly { readonly c1: Point; readonly c2: Point; readonly to: Point }[];
};

const PT = 72;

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
  return shape.geom.kind !== "cloud" && cloudFrame(shape) !== null;
}

/** Whether its line style can read Cloud: a Cloud's own does already. */
export function takesCloudStyle(shape: Shape): boolean {
  return shape.geom.kind === "cloud" || canCloud(shape);
}

/** Whether Plot draws this Shape with the cloud engine: a Cloud, or a closed Shape with the cloud border. */
export function drawsCloud(shape: Shape): boolean {
  return shape.geom.kind === "cloud" || (shape.border === "cloud" && canCloud(shape));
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

/** SVG path data for the desk, `px` screen units per paper inch. */
export function cloudBorderD(shape: Shape, px: number): string {
  const f = (v: number): string => (v * px).toFixed(2);
  return cloudBorderPaths(shape)
    .map((sub) => `M${f(sub.start.xIn)} ${f(sub.start.yIn)}${sub.segments.map((s) => `C${f(s.c1.xIn)} ${f(s.c1.yIn)} ${f(s.c2.xIn)} ${f(s.c2.yIn)} ${f(s.to.xIn)} ${f(s.to.yIn)}`).join("")}`)
    .join("");
}
