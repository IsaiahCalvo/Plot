import { cloudBorderPaths, drawsCloud, isWords } from "./cloud-border.ts";
import { bulgeArc, hasArcs, polySegments, type BulgedPolyline } from "./polyline-arcs.ts";
import { calloutLeaderRuns, headFrom, lineRun, runShortOfEnd, type HeadStyle, type Shape } from "./shapes.ts";
import { cloudOutline } from "./cloud.ts";
import { bodyInsetIn, gridHeadInk, headSizeIn, isGridHead, openHeadPoints, solidHeadPoints } from "./drawing-geometry.ts";
import type { PathPointIn, PathSegmentIn } from "./pdf-write.ts";
import { linkLines, stickyFigure } from "./placed-marks.ts";
import { distance, type Point } from "./geom.ts";
import { calloutArrow } from "./callout-head.ts";
import { inkOutline } from "./ink-outline.ts";

/**
 * The printed outline of each Shape, in viewport inches, built from the same
 * rules `svgForShape` in src/sheet/draw-ui.ts paints with. Screen-pixel floors
 * (head size) are read at 100%, the zoom where one paper inch is 96 px.
 */
export const PRINT_ZOOM = 1;

export type PrintPath = {
  readonly start: PathPointIn;
  readonly segments: readonly PathSegmentIn[];
  readonly closed: boolean;
  /** stroke: the Shape's stroke; fill: a solid head in the stroke color. */
  readonly paint: "stroke" | "fill";
  /** Heads are their own marks on screen and never take the dash. */
  readonly undashed?: true;
  /** More closed rings filled with this one as one path, so a see-through stroke never darkens where they meet. */
  readonly rings?: readonly (readonly Point[])[];
};

function polyPath(points: readonly Point[], closed: boolean, paint: "stroke" | "fill" = "stroke"): PrintPath | null {
  const first = points[0];
  if (!first) {
    return null;
  }
  return {
    start: first,
    segments: points.slice(1).map((to) => ({ kind: "L" as const, to })),
    closed,
    paint,
  };
}

/** A clockwise-on-screen arc (y down) from `startRad` through `sweep` radians, as cubics. */
export function arcSegments(cx: number, cy: number, r: number, startRad: number, sweep: number): { start: Point; segments: PathSegmentIn[] } {
  const pieces = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2)));
  const step = sweep / pieces;
  const k = (4 / 3) * Math.tan(step / 4);
  const at = (a: number): Point => ({ xIn: cx + Math.cos(a) * r, yIn: cy + Math.sin(a) * r });
  const segments: PathSegmentIn[] = [];
  for (let i = 0; i < pieces; i += 1) {
    const a0 = startRad + step * i;
    const a1 = a0 + step;
    const p0 = at(a0);
    const p1 = at(a1);
    segments.push({
      kind: "C",
      c1: { xIn: p0.xIn - k * r * Math.sin(a0), yIn: p0.yIn + k * r * Math.cos(a0) },
      c2: { xIn: p1.xIn + k * r * Math.sin(a1), yIn: p1.yIn - k * r * Math.cos(a1) },
      to: p1,
    });
  }
  return { start: at(startRad), segments };
}

/** A Polyline with arc segments: straight pieces and true arcs (as cubics), one path. */
function bulgedPath(geom: BulgedPolyline): PrintPath | null {
  const first = geom.points[0];
  if (!first) return null;
  const segments: PathSegmentIn[] = [];
  for (const seg of polySegments(geom)) {
    const arc = bulgeArc(seg.a, seg.b, seg.bulge);
    if (!arc) segments.push({ kind: "L", to: seg.b });
    else segments.push(...arcSegments(arc.cx, arc.cy, arc.r, Math.atan2(seg.a.yIn - arc.cy, seg.a.xIn - arc.cx), arc.sweep).segments);
  }
  return { start: first, segments, closed: geom.closed && geom.points.length > 2, paint: "stroke" };
}

function headSize(from: Point, to: Point, weightIn: number): number {
  const lengthIn = Math.hypot(to.xIn - from.xIn, to.yIn - from.yIn);
  return headSizeIn({ weightIn, zoom: PRINT_ZOOM, lengthIn });
}

/** One arrowhead, sized and styled as the screen draws it. */
export function headPath(from: Point, to: Point, weightIn: number, style: HeadStyle = "solid"): PrintPath {
  if (isGridHead(style)) {
    const ink = gridHeadInk(style, { at: to, angleRad: Math.atan2(to.yIn - from.yIn, to.xIn - from.xIn), weightIn, lengthIn: distance(from, to) });
    if (ink.kind === "path") return { ...polyPath(ink.points, ink.closed, ink.fill ? "fill" : "stroke")!, undashed: true };
    const ring = arcSegments(ink.center.xIn, ink.center.yIn, ink.r, 0, Math.PI * 2);
    return { start: ring.start, segments: ring.segments, closed: true, paint: "stroke", undashed: true };
  }
  const size = headSize(from, to, weightIn);
  if (style === "openCircle") {
    const arc = arcSegments(to.xIn, to.yIn, size / 2, 0, Math.PI * 2);
    return { start: arc.start, segments: arc.segments, closed: true, paint: "stroke", undashed: true };
  }
  const angle = Math.atan2(to.yIn - from.yIn, to.xIn - from.xIn);
  if (style === "vShape") {
    const lengthIn = Math.hypot(to.xIn - from.xIn, to.yIn - from.yIn);
    return { ...polyPath(openHeadPoints({ at: to, angleRad: angle, weightIn, lengthIn }), false)!, undashed: true };
  }
  const pts = solidHeadPoints({ at: to, angleRad: angle, sizeIn: size });
  return { ...polyPath(pts, true, style === "openTriangle" ? "stroke" : "fill")!, undashed: true };
}

/** Survey's scallops, one open stroke each, the same outline the desk paints. */
export function cloudPrintPaths(shape: Shape): PrintPath[] {
  return cloudBorderPaths(shape).map((sub) => ({ start: sub.start, segments: sub.segments.map((s) => ({ kind: "C" as const, ...s })), closed: false, paint: "stroke" as const }));
}

/** Every stroked or filled path the screen paints for this Shape, in viewport inches. */
export function shapePrintPaths(shape: Shape): PrintPath[] {
  const geom = shape.geom;
  const weight = shape.stroke.weightIn;
  const out: (PrintPath | null)[] = [];
  // Clouded words keep their plain box here: their cloud is drawn with the words (cloudPrintPaths).
  if (drawsCloud(shape) && !isWords(shape)) return cloudPrintPaths(shape);
  if (geom.kind === "line" || geom.kind === "arrow") {
    const heads = geom.kind === "arrow" ? geom.heads : null;
    const inset = (end: "a" | "b", on: boolean, style: HeadStyle = "solid"): number => (on ? bodyInsetIn(style, weight, headSize(headFrom(geom, end), geom[end], weight), distance(headFrom(geom, end), geom[end])) : 0);
    const drawn = runShortOfEnd(runShortOfEnd(lineRun(geom), inset("b", heads?.end === true, heads?.endStyle)).reverse(), inset("a", heads?.start === true, heads?.startStyle)).reverse();
    out.push(polyPath(drawn, false));
    if (heads?.end) {
      out.push(headPath(headFrom(geom, "b"), geom.b, weight, heads.endStyle));
    }
    if (heads?.start) {
      out.push(headPath(headFrom(geom, "a"), geom.a, weight, heads.startStyle));
    }
  } else if (geom.kind === "matchline") {
    // The line only; its labels name a Sheet, so print-match-lines.ts sets them with the Project in hand.
    out.push(polyPath([geom.a, geom.b], false));
  } else if (shape.sticky && stickyFigure(shape)) {
    const note = stickyFigure(shape)!;
    out.push(polyPath(note.bubble, true), ...note.lines.map((line) => polyPath(line, false)));
  } else if (linkLines(shape)) {
    out.push(...linkLines(shape)!.map((line) => polyPath(line, false)));
  } else if (geom.kind === "polyline") {
    // A hatch region prints its Fill only; the lines it filled print their own edges.
    if (geom.region !== "hatch") out.push(hasArcs(geom) ? bulgedPath(geom) : polyPath(geom.points, geom.closed));
  } else if (geom.kind === "pen") {
    if (geom.widths) {
      const [first, ...rings] = inkOutline(geom.points, geom.widths, weight);
      const path = first && polyPath(first, true, "fill");
      if (path) out.push({ ...path, undashed: true, rings });
    } else {
      out.push(polyPath(geom.points, false));
    }
  } else if (geom.kind === "rectangle") {
    const x0 = Math.min(geom.a.xIn, geom.b.xIn);
    const y0 = Math.min(geom.a.yIn, geom.b.yIn);
    const x1 = Math.max(geom.a.xIn, geom.b.xIn);
    const y1 = Math.max(geom.a.yIn, geom.b.yIn);
    out.push(polyPath([{ xIn: x0, yIn: y0 }, { xIn: x1, yIn: y0 }, { xIn: x1, yIn: y1 }, { xIn: x0, yIn: y1 }], true));
  } else if (geom.kind === "circle") {
    const arc = arcSegments(geom.cx, geom.cy, geom.r, 0, Math.PI * 2);
    out.push({ start: arc.start, segments: arc.segments, closed: true, paint: "stroke" });
  } else if (geom.kind === "arc") {
    let sweep = geom.endRad - geom.startRad;
    if (sweep <= 0) {
      sweep += Math.PI * 2;
    }
    const arc = arcSegments(geom.cx, geom.cy, geom.r, geom.startRad, sweep);
    out.push({ start: arc.start, segments: arc.segments, closed: false, paint: "stroke" });
  } else if (geom.kind === "curve") {
    const first = geom.cubics[0];
    if (first) {
      out.push({
        start: first.p0,
        segments: geom.cubics.map((c) => ({ kind: "C" as const, c1: c.c1, c2: c.c2, to: c.p1 })),
        closed: geom.ellipse === true,
        paint: "stroke",
      });
    }
  } else if (geom.kind === "cloud") {
    out.push(polyPath(cloudOutline(geom.a, geom.b, geom.points, shape.stroke.bumpIn), true));
  } else if (geom.kind === "text" || geom.kind === "callout") {
    const { origin: o, widthIn: w, heightIn: h } = geom;
    if (geom.kind === "callout") {
      for (const run of calloutLeaderRuns(geom)) {
        const { line, head } = calloutArrow(geom, run, weight);
        out.push(polyPath(line, false));
        if (head) out.push(headPath(run[1]!, run[0]!, head.weightIn, head.style));
      }
    }
    out.push(polyPath([o, { xIn: o.xIn + w, yIn: o.yIn }, { xIn: o.xIn + w, yIn: o.yIn + h }, { xIn: o.xIn, yIn: o.yIn + h }], true));
  }
  return out.filter((path): path is PrintPath => path !== null);
}
