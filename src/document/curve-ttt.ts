// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// crates/engine/src/cmd/curves.rs (solve3, Eq3, ttt). See vendor/cadcraft/README.md.
import { circleFrom3Points, type Point } from "./geom.ts";
import type { CircleIn } from "./curve-geom.ts";
import { touchPoint, type TanObj } from "./curve-tangent.ts";

type Vec3 = [number, number, number];
type Mat3 = [Vec3, Vec3, Vec3];

const det = (m: Mat3): number =>
  m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);

/** A 3×3 linear system by Cramer's rule, or null when it has no single answer. */
function solve3(m: Mat3, b: Vec3): Vec3 | null {
  const d = det(m);
  if (!Number.isFinite(d) || Math.abs(d) < 1e-14) return null;
  const out: Vec3 = [0, 0, 0];
  for (let k = 0; k < 3; k += 1) {
    const mk = m.map((row, i) => row.map((value, j) => (j === k ? b[i]! : value))) as Mat3;
    out[k] = det(mk) / d;
  }
  return out;
}

/** One signed tangency equation f(x, y, r) = 0 and its gradient. */
type Eq = (x: Vec3) => { f: number; g: Vec3 };

function variants(obj: TanObj): Eq[] {
  if (obj.kind === "line") {
    const len = Math.hypot(obj.b.xIn - obj.a.xIn, obj.b.yIn - obj.a.yIn);
    const nx = -(obj.b.yIn - obj.a.yIn) / len;
    const ny = (obj.b.xIn - obj.a.xIn) / len;
    const c = -(nx * obj.a.xIn + ny * obj.a.yIn);
    return [1, -1].map((s) => (x: Vec3) => ({ f: nx * x[0] + ny * x[1] + c - s * x[2], g: [nx, ny, -s] as Vec3 }));
  }
  const ring = (s: number, enclose: boolean): Eq => (x) => {
    const dx = x[0] - obj.cx;
    const dy = x[1] - obj.cy;
    const l = Math.max(Math.hypot(dx, dy), 1e-12);
    const g: [number, number] = [dx / l, dy / l];
    return enclose ? { f: l - (x[2] - obj.r), g: [g[0], g[1], -1] } : { f: l - (obj.r + s * x[2]), g: [g[0], g[1], -s] };
  };
  return [ring(1, false), ring(-1, false), ring(0, true)];
}

/** A circle touching three objects, the one nearest the clicks (Newton's method on every sign choice). */
export function ttt(objs: readonly [readonly [TanObj, Point], readonly [TanObj, Point], readonly [TanObj, Point]]): CircleIn | null {
  const [[o1, p1], [o2, p2], [o3, p3]] = objs;
  const cen = { xIn: (p1.xIn + p2.xIn + p3.xIn) / 3, yIn: (p1.yIn + p2.yIn + p3.yIn) / 3 };
  const dist = (a: Point, b: Point) => Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);
  const rad = (dist(cen, p1) + dist(cen, p2) + dist(cen, p3)) / 3;
  const starts: Vec3[] = [[cen.xIn, cen.yIn, Math.max(rad, 1e-3)]];
  try {
    const c = circleFrom3Points(p1, p2, p3);
    starts.push([c.cx, c.cy, c.r]);
  } catch {
    // Three clicks in a row: the centroid start alone.
  }
  const scale = Math.max(rad, dist(p1, p2), 1e-6);
  let best: { score: number; circle: CircleIn } | null = null;
  for (const e1 of variants(o1)) {
    for (const e2 of variants(o2)) {
      for (const e3 of variants(o3)) {
        for (const start of starts) {
          const x: Vec3 = [...start];
          let converged = false;
          for (let step = 0; step < 60; step += 1) {
            const [a, b, c] = [e1(x), e2(x), e3(x)];
            if (Math.max(Math.abs(a.f), Math.abs(b.f), Math.abs(c.f)) < 1e-11 * scale) {
              converged = true;
              break;
            }
            const dx = solve3([a.g, b.g, c.g], [-a.f, -b.f, -c.f]);
            if (!dx) break;
            for (let i = 0; i < 3; i += 1) x[i] = x[i]! + dx[i]!;
            if (!x.every(Number.isFinite)) break;
          }
          if (!converged || x[2] <= 1e-9 * scale || x[2] > 1e6 * scale) continue;
          const circle = { cx: x[0], cy: x[1], r: x[2] };
          const sc = objs.reduce((sum, [obj, pick]) => sum + dist(touchPoint(obj, circle), pick), 0);
          if (!best || sc < best.score - 1e-12) best = { score: sc, circle };
        }
      }
    }
  }
  return best?.circle ?? null;
}
