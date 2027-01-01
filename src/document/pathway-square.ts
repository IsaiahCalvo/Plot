/**
 * A route squared up: every leg runs along one of two axes at right angles, as a drafter draws a home run down a
 * corridor and into a room, not as a straight diagonal through the walls (Fort Lee and CPC, Nov 9 look pass, gap 12).
 * `deg` turns the axes for a building that sits at an angle on its plan (AutoCAD's SNAPANG): 0 is up and across the Sheet.
 */

export type RoutePoint = { readonly xIn: number; readonly yIn: number };

/** A leg this far off an axis (inches, across it) is left as drawn: it is square already. */
const SQUARE_TOL_IN = 0.02;

export function squaredRoute(points: readonly RoutePoint[], deg = 0): RoutePoint[] {
  if (points.length < 2) return [...points];
  const t = (deg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(t), Math.sin(t)];
  // Into the building's own frame and back.
  const turned = points.map((p) => ({ u: p.xIn * cos + p.yIn * sin, v: -p.xIn * sin + p.yIn * cos }));
  const out = [turned[0]!];
  for (let at = 1; at < turned.length; at += 1) {
    const from = out[out.length - 1]!;
    const to = turned[at]!;
    const [du, dv] = [to.u - from.u, to.v - from.v];
    if (Math.abs(du) > SQUARE_TOL_IN && Math.abs(dv) > SQUARE_TOL_IN) {
      // The long way first, then the short turn in: the elbow sits near the end it serves.
      out.push(Math.abs(du) >= Math.abs(dv) ? { u: to.u, v: from.v } : { u: from.u, v: to.v });
      out.push(to);
    } else {
      // Nearly square: snap it true so the next leg starts on the axis.
      out.push(at === turned.length - 1 ? to : Math.abs(du) <= SQUARE_TOL_IN ? { u: from.u, v: to.v } : { u: to.u, v: from.v });
    }
  }
  // A point on the straight line between its neighbors adds nothing.
  const kept = out.filter((p, i) => {
    const [a, b] = [out[i - 1], out[i + 1]];
    if (!a || !b) return true;
    return !((Math.abs(a.u - p.u) < 1e-9 && Math.abs(p.u - b.u) < 1e-9) || (Math.abs(a.v - p.v) < 1e-9 && Math.abs(p.v - b.v) < 1e-9));
  });
  const round = (n: number): number => Math.round(n * 1000) / 1000;
  return kept.map((p) => ({ xIn: round(p.u * cos - p.v * sin), yIn: round(p.u * sin + p.v * cos) }));
}
