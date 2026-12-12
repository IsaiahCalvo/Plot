import { arcToCubics } from "./print-svg-path.ts";
import type { Xy } from "./svg-matrix.ts";

/**
 * An SVG path's `d` as runs of points for SVG import: every command (M L H V
 * C S Q T A Z, absolute and relative) with curves and arcs flattened to short
 * straight steps no further than `tolerance` from the true curve. Each run is
 * one subpath; `closed` when it ends in Z.
 */

export type PathRun = { readonly points: readonly Xy[]; readonly closed: boolean };

const ARGS: Readonly<Record<string, number>> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

type Token = { readonly kind: "cmd"; readonly c: string } | { readonly kind: "num"; readonly v: number };

/**
 * The tokens of `d`; arc flags are read one digit at a time ("a5 5 0 015 5").
 * A broken part ends the list, as a browser stops drawing a path there.
 */
function tokens(d: string): Token[] {
  const out: Token[] = [];
  const number = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/;
  let i = 0;
  let cmd = "";
  let argIndex = 0;
  while (i < d.length) {
    const ch = d[i]!;
    if (/[\s,]/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      if (!(ch.toUpperCase() in ARGS)) break;
      out.push({ kind: "cmd", c: ch });
      cmd = ch.toUpperCase();
      argIndex = 0;
      i += 1;
      continue;
    }
    const flag = cmd === "A" && (argIndex % 7 === 3 || argIndex % 7 === 4);
    if (flag && (ch === "0" || ch === "1")) {
      out.push({ kind: "num", v: ch === "1" ? 1 : 0 });
      argIndex += 1;
      i += 1;
      continue;
    }
    const m = number.exec(d.slice(i));
    if (!m) break;
    out.push({ kind: "num", v: Number(m[0]) });
    argIndex += 1;
    i += m[0].length;
  }
  return out;
}

/** Steps along a cubic so no chord strays more than `tol` from it (from the control polygon's bend). */
function cubicSteps(p0: Xy, c1: Xy, c2: Xy, p1: Xy, tol: number): number {
  const ddx = Math.max(Math.abs(p0.x - 2 * c1.x + c2.x), Math.abs(c1.x - 2 * c2.x + p1.x));
  const ddy = Math.max(Math.abs(p0.y - 2 * c1.y + c2.y), Math.abs(c1.y - 2 * c2.y + p1.y));
  const bend = Math.hypot(ddx, ddy);
  return Math.min(256, Math.max(1, Math.ceil(Math.sqrt((0.75 * bend) / Math.max(tol, 1e-9)))));
}

function pushCubic(points: Xy[], p0: Xy, c1: Xy, c2: Xy, p1: Xy, tol: number): void {
  const n = cubicSteps(p0, c1, c2, p1, tol);
  for (let k = 1; k <= n; k += 1) {
    const t = k / n;
    const u = 1 - t;
    points.push({
      x: u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p1.x,
      y: u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p1.y,
    });
  }
}

function quadAsCubic(p0: Xy, q: Xy, p1: Xy): [Xy, Xy] {
  return [
    { x: p0.x + (2 / 3) * (q.x - p0.x), y: p0.y + (2 / 3) * (q.y - p0.y) },
    { x: p1.x + (2 / 3) * (q.x - p1.x), y: p1.y + (2 / 3) * (q.y - p1.y) },
  ];
}

/** Read `d` into runs. */
export function pathRuns(d: string, tolerance: number): PathRun[] {
  const list = tokens(d);
  const runs: PathRun[] = [];
  let points: Xy[] = [];
  let cur: Xy = { x: 0, y: 0 };
  let start: Xy = cur;
  let lastCubic: Xy | null = null;
  let lastQuad: Xy | null = null;
  let cmd = "";
  let i = 0;
  const end = (closed: boolean): void => {
    if (points.length >= 2) runs.push({ points, closed });
    points = [];
  };
  const num = (): number => (list[i++] as { v: number }).v;
  while (i < list.length) {
    const token = list[i]!;
    if (token.kind === "cmd") {
      cmd = token.c;
      i += 1;
    } else if (!cmd) break;
    const upper = cmd.toUpperCase();
    const rel = cmd !== upper;
    if (upper === "Z") {
      end(true);
      cur = start;
      points = [];
      lastCubic = lastQuad = null;
      if (token.kind !== "cmd") break;
      continue;
    }
    const count = ARGS[upper]!;
    if (i + count > list.length || list.slice(i, i + count).some((t) => t.kind !== "num")) break;
    const ox = rel ? cur.x : 0;
    const oy = rel ? cur.y : 0;
    const pt = (): Xy => ({ x: ox + num(), y: oy + num() });
    let cubic: Xy | null = null;
    let quad: Xy | null = null;
    if (upper === "M") {
      end(false);
      cur = start = pt();
      points = [cur];
      cmd = rel ? "l" : "L";
    } else {
      if (points.length === 0) points = [cur];
      if (upper === "L") {
        cur = pt();
        points.push(cur);
      } else if (upper === "H") {
        cur = { x: ox + num(), y: cur.y };
        points.push(cur);
      } else if (upper === "V") {
        cur = { x: cur.x, y: oy + num() };
        points.push(cur);
      } else if (upper === "C" || upper === "S") {
        const c1: Xy = upper === "C" ? pt() : lastCubic ? { x: 2 * cur.x - lastCubic.x, y: 2 * cur.y - lastCubic.y } : cur;
        const c2 = pt();
        const to = pt();
        pushCubic(points, cur, c1, c2, to, tolerance);
        cubic = c2;
        cur = to;
      } else if (upper === "Q" || upper === "T") {
        const q: Xy = upper === "Q" ? pt() : lastQuad ? { x: 2 * cur.x - lastQuad.x, y: 2 * cur.y - lastQuad.y } : cur;
        const to = pt();
        const [c1, c2] = quadAsCubic(cur, q, to);
        pushCubic(points, cur, c1, c2, to, tolerance);
        quad = q;
        cur = to;
      } else {
        const rx = num();
        const ry = num();
        const rot = num();
        const large = num() !== 0;
        const sweep = num() !== 0;
        const to = pt();
        let from = cur;
        for (const seg of arcToCubics(cur, rx, ry, rot, large, sweep, to)) {
          if (seg.kind === "C") {
            pushCubic(points, from, seg.c1, seg.c2, seg.to, tolerance);
            from = seg.to;
          } else if (seg.kind === "L") {
            points.push(seg.to);
            from = seg.to;
          }
        }
        cur = to;
      }
    }
    lastCubic = cubic;
    lastQuad = quad;
  }
  end(false);
  return runs.map((run) => ({ ...run, points: withoutRepeats(run.points, run.closed) }));
}

/** Drops points that sit on the one before, and a closing point on the start. */
function withoutRepeats(points: readonly Xy[], closed: boolean): Xy[] {
  const out: Xy[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.abs(last.x - p.x) > 1e-9 || Math.abs(last.y - p.y) > 1e-9) out.push(p);
  }
  if (closed && out.length > 2) {
    const a = out[0]!;
    const b = out[out.length - 1]!;
    if (Math.abs(a.x - b.x) <= 1e-9 && Math.abs(a.y - b.y) <= 1e-9) out.pop();
  }
  return out;
}
