import type { Point } from "./geom.ts";

/**
 * A Polyline's rounded corner is short straight sides along the arc, 7.5° or
 * less each (fillet-polyline.ts, fillet-polyline-all.ts), because Plot's
 * Polyline has no arc pieces. A grip on every one of those vertices paints a
 * blob. AutoCAD's arc piece has a grip at each end and one in its middle, so a
 * run of gentle bends keeps those three and the rest go quiet.
 */

/** A bend under this is a round's step (the Polyline Fillet leaves it alone too). */
const GENTLE_RAD = (8 * Math.PI) / 180;
/** A chain of this many sides or fewer keeps every grip: it is not a round. */
const SHORT_RUN = 3;

function bend(prev: Point, at: Point, next: Point): number | null {
  const ax = at.xIn - prev.xIn;
  const ay = at.yIn - prev.yIn;
  const bx = next.xIn - at.xIn;
  const by = next.yIn - at.yIn;
  const la = Math.hypot(ax, ay);
  const lb = Math.hypot(bx, by);
  if (la < 1e-9 || lb < 1e-9) return null;
  const cos = (ax * bx + ay * by) / (la * lb);
  return Math.acos(Math.min(1, Math.max(-1, cos)));
}

/**
 * Indexes of the vertices inside a round that get no grip. A round is a chain
 * of sides the same length (the arc's chords) meeting at gentle bends; a
 * straight side between two rounds is longer, so it ends the chain.
 */
export function quietRoundVertices(points: readonly Point[], closed: boolean): Set<number> {
  const n = points.length;
  const quiet = new Set<number>();
  const sides = closed ? n : n - 1;
  if (sides < SHORT_RUN + 1) return quiet;
  const at = (i: number) => points[((i % n) + n) % n]!;
  const len = (j: number) => Math.hypot(at(j + 1).xIn - at(j).xIn, at(j + 1).yIn - at(j).yIn);
  // Side j chains on to side j+1 through vertex j+1.
  const chains = (j: number): boolean => {
    if (!closed && j + 1 >= sides) return false;
    const b = bend(at(j), at(j + 1), at(j + 2));
    const a = len(j);
    const c = len(j + 1);
    return b !== null && b < GENTLE_RAD && Math.abs(a - c) <= 0.02 * Math.max(a, c);
  };
  const links = Array.from({ length: sides }, (_, j) => chains(j));
  const round = (first: number, count: number): void => {
    // `count` sides from side `first`: vertices first .. first+count.
    if (count <= SHORT_RUN) return;
    const middle = Math.floor(count / 2);
    for (let k = 1; k < count; k += 1) if (k !== middle) quiet.add((first + k) % n);
  };
  if (closed && links.every(Boolean)) {
    // A ring of even, gentle sides (a round drawn as a Polygon): its four quarter points.
    const keep = new Set([0, Math.round(n / 4), Math.round(n / 2), Math.round((3 * n) / 4)]);
    for (let i = 0; i < n; i += 1) if (!keep.has(i)) quiet.add(i);
    return quiet;
  }
  // On a closed ring, start just after a break so no chain wraps the seam.
  const start = closed ? (links.findIndex((l) => !l) + 1) % sides : 0;
  let first = start;
  let count = 0;
  for (let k = 0; k < sides; k += 1) {
    const j = (start + k) % sides;
    if (count === 0) first = j;
    count += 1;
    if (!links[j]) {
      round(first, count);
      count = 0;
    }
  }
  if (count > 0) round(first, count);
  return quiet;
}

/** True when a side's ghost grip sits inside a round: one of its ends has no grip. */
export function quietSide(quiet: ReadonlySet<number>, after: number, count: number): boolean {
  return quiet.has(after) || quiet.has((after + 1) % count);
}
