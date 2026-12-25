import { smoothInkCenterline } from "../vendor/survey-feel/inkSmoothing.js";
import type { Point } from "./shapes.ts";

/**
 * A steadier Pen. A redline drawn with a mouse or a trackpad shakes: each
 * small jerk of the hand is a tooth in the line, and every tooth is kept as
 * points in the job. Xournal++ calms the stroke as you draw (its stroke
 * stabilizer, an average over the last stretch of the line). Plot does the
 * same when the stroke is kept: each point is set to the average of the
 * stroke a few screen pixels either side of it, then points that add nothing
 * are dropped. The ends stay where you put them, and real corners stay sharp
 * because the average is short. Plot's own code: nothing is copied. Pure.
 */

/** How far either side of a point the average reaches, in screen pixels. */
const REACH_PX = 3;
/** A point closer than this to the line through its neighbours adds nothing, in screen pixels. */
const KEEP_PX = 0.5;

function dist(a: Point, b: Point): number {
  return Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);
}

/** Each point moved to the average of its run of neighbours lying within `reach` of it. */
function averaged(points: readonly Point[], reach: number): Point[] {
  return points.map((point, i) => {
    if (i === 0 || i === points.length - 1) return point;
    const r = reach;
    let sx = point.xIn;
    let sy = point.yIn;
    let n = 1;
    for (let j = i - 1; j >= 0 && dist(points[j]!, point) <= r; j -= 1) {
      sx += points[j]!.xIn;
      sy += points[j]!.yIn;
      n += 1;
    }
    for (let j = i + 1; j < points.length && dist(points[j]!, point) <= r; j += 1) {
      sx += points[j]!.xIn;
      sy += points[j]!.yIn;
      n += 1;
    }
    return { xIn: sx / n, yIn: sy / n };
  });
}

function offLine(p: Point, a: Point, b: Point): number {
  const len = dist(a, b);
  if (len === 0) return dist(p, a);
  return Math.abs((b.xIn - a.xIn) * (a.yIn - p.yIn) - (a.xIn - p.xIn) * (b.yIn - a.yIn)) / len;
}

/** Douglas and Peucker's thinning: keep only the points that bend the line by more than `tolerance`. */
function thinned(points: readonly Point[], tolerance: number): Point[] {
  if (points.length <= 2) return [...points];
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [from, to] = stack.pop()!;
    let worst = -1;
    let at = -1;
    for (let i = from + 1; i < to; i += 1) {
      const d = offLine(points[i]!, points[from]!, points[to]!);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (at > 0 && worst > tolerance) {
      keep[at] = true;
      stack.push([from, at], [at, to]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/**
 * The stroke with the hand's shake taken out, measured in screen pixels at
 * the zoom it was drawn at (`pxPerIn` is screen pixels per paper inch).
 */
export function steadyInk(points: readonly Point[], pxPerIn: number): Point[] {
  if (points.length < 3 || !(pxPerIn > 0)) return [...points];
  return thinned(averaged(points, REACH_PX / pxPerIn), KEEP_PX / pxPerIn);
}

const PT = 72;

/**
 * The stroke as Survey draws it (its inkSmoothing.js, copied): the shake out
 * first, then a curve through every point left, so no straight run shows. A
 * sharp turn stays sharp. The live stroke and the kept one both come from here.
 */
export function smoothInk(points: readonly Point[], pxPerIn: number): Point[] {
  const steady = steadyInk(points, pxPerIn);
  if (steady.length < 3) return steady;
  return smoothInkCenterline(steady.map((p) => ({ x: p.xIn * PT, y: p.yIn * PT }))).map((p) => ({ xIn: p.x / PT, yIn: p.y / PT }));
}
