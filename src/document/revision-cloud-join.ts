import { cross, cubics, cutLobe, dist, last, mix, path, smooth, split, sub, type Cubic, type Lobe, type P, type Run } from "./revision-cloud-core.ts";
import { replacementTail } from "./revision-cloud-run.ts";

/**
 * Survey's revision-cloud engine, part 3 (see revision-cloud-core.ts): where
 * two scallops cross, the join at an inward corner, and the trimmed tails
 * round an ellipse.
 */

const coordinate = (a: number, b: number, c: number, d: number, t: number): number => {
  const ab = a + (b - a) * t;
  const bc = b + (c - b) * t;
  const cd = c + (d - c) * t;
  const abc = ab + (bc - ab) * t;
  const bcd = bc + (cd - bc) * t;
  return abc + (bcd - abc) * t;
};
const at = (c: Cubic, t: number): P => ({ x: coordinate(c[0].x, c[1].x, c[2].x, c[3].x, t), y: coordinate(c[0].y, c[1].y, c[2].y, c[3].y, t) });
const derivative = (a: number, b: number, c: number, d: number, t: number): number => {
  const ab = b - a;
  const bc = c - b;
  const cd = d - c;
  const abc = ab + (bc - ab) * t;
  const bcd = bc + (cd - bc) * t;
  return (abc + (bcd - abc) * t) * 3;
};
const tangent = (c: Cubic, t: number): P => ({ x: derivative(c[0].x, c[1].x, c[2].x, c[3].x, t), y: derivative(c[0].y, c[1].y, c[2].y, c[3].y, t) });

export function bounds(points: readonly P[]): { x: number; y: number; width: number; height: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const { x, y } of points) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

export function intersect(a: Cubic, b: Cubic): { t: number; u: number } | undefined {
  const ab = bounds(a);
  const bb = bounds(b);
  if (ab.x > bb.x + bb.width || bb.x > ab.x + ab.width || ab.y > bb.y + bb.height || bb.y > ab.y + ab.height) return undefined;
  const N = 16;
  const ap = Array.from({ length: N + 1 }, (_, i) => at(a, i / N));
  const bp = Array.from({ length: N + 1 }, (_, i) => at(b, i / N));
  for (let i = 0; i < N; i++) {
    const p = ap[i]!;
    const rx = ap[i + 1]!.x - p.x;
    const ry = ap[i + 1]!.y - p.y;
    for (let j = 0; j < N; j++) {
      const q = bp[j]!;
      const vx = bp[j + 1]!.x - q.x;
      const vy = bp[j + 1]!.y - q.y;
      const den = rx * vy - ry * vx;
      if (Math.abs(den) < 1e-10) continue;
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const x = (dx * vy - dy * vx) / den;
      const y = (dx * ry - dy * rx) / den;
      if (x < 0 || x > 1 || y < 0 || y > 1) continue;
      let t = (i + x) / N;
      let u = (j + y) / N;
      for (let k = 0; k < 10; k++) {
        const delta = sub(at(b, u), at(a, t));
        const da = tangent(a, t);
        const db = tangent(b, u);
        const det = cross(da, db);
        if (Math.abs(det) < 1e-12) break;
        t += cross(delta, db) / det;
        u += cross(delta, da) / det;
      }
      if (t > 1e-7 && t < 1 - 1e-7 && u > 1e-7 && u < 1 - 1e-7 && dist(at(a, t), at(b, u)) < 1e-5) return { t, u };
    }
  }
  return undefined;
}

/** Outward arcs overlap at an inward corner: keep their outer pieces, drop the hidden loop. */
export function joinConcave(prev: Run, next: Run): void {
  for (let i = Math.max(0, prev.lobes.length - 2); i < prev.lobes.length; i++) {
    const ac = cubics(prev.lobes[i]!);
    for (let ai = 0; ai < ac.length; ai++) {
      for (let j = Math.min(1, next.lobes.length - 1); j >= 0; j--) {
        const bc = cubics(next.lobes[j]!);
        for (let bi = bc.length - 1; bi >= 0; bi--) {
          const hit = intersect(ac[ai]!, bc[bi]!);
          if (!hit) continue;
          const left = split(ac[ai]!, hit.t)[0];
          const right = split(bc[bi]!, hit.u)[1];
          right[0] = left[3];
          const a = prev.lobes[i]!;
          const b = next.lobes[j]!;
          prev.lobes = [...prev.lobes.slice(0, i), { ...a, end: left[3], controls: [...ac.slice(0, ai), left].flatMap((c) => c.slice(1)) }];
          next.lobes = [{ ...b, start: left[3], controls: [right, ...bc.slice(bi + 1)].flatMap((c) => c.slice(1)) }, ...next.lobes.slice(j + 1)];
          prev.d = path(prev.lobes);
          next.d = path(next.lobes);
          return;
        }
      }
    }
  }
}

function ellipseIntersection(a: Cubic, b: Cubic, axis: P, canonical: boolean): { t: number; u: number } | undefined {
  let ax0 = Infinity, ax1 = -Infinity, ay0 = Infinity, ay1 = -Infinity, bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
  const origin = a[0];
  for (let i = 0; i < 4; i++) {
    const dx = a[i]!.x - origin.x, dy = a[i]!.y - origin.y, x = dx * axis.x + dy * axis.y, y = dx * axis.y - dy * axis.x;
    ax0 = Math.min(ax0, x); ax1 = Math.max(ax1, x); ay0 = Math.min(ay0, y); ay1 = Math.max(ay1, y);
    const ex = b[i]!.x - origin.x, ey = b[i]!.y - origin.y, u = ex * axis.x + ey * axis.y, v = ex * axis.y - ey * axis.x;
    bx0 = Math.min(bx0, u); bx1 = Math.max(bx1, u); by0 = Math.min(by0, v); by1 = Math.max(by1, v);
  }
  const eps = 1e-9;
  if (ax0 > bx1 + eps || bx0 > ax1 + eps || ay0 > by1 + eps || by0 > ay1 + eps) return undefined;
  return canonical ? adjacentIntersection(a, b, axis) : intersect(a, b);
}

function adjacentIntersection(a: Cubic, b: Cubic, axis: P): { t: number; u: number } | undefined {
  const along = (p: P): number => p.x * axis.x + p.y * axis.y;
  const forward = (c: readonly P[]): boolean => c.slice(1).every((p, i) => (p.x - c[i]!.x) * axis.x + (p.y - c[i]!.y) * axis.y >= -1e-12);
  if (!forward(a) || !forward(b)) return intersect(a, b);
  const ah = split(a, 0.5);
  const bh = split(b, 0.5);
  const transverse = (c: readonly P[], sign: number): boolean => c.slice(1).every((p, i) => sign * ((p.x - c[i]!.x) * axis.y - (p.y - c[i]!.y) * axis.x) >= -1e-12);
  if (along(ah[0][3]) >= along(b[0]) || along(bh[0][3]) <= along(a[3]) || !transverse(ah[1], -1) || !transverse(bh[0], 1)) return intersect(a, b);
  let t = 0.75;
  let u = 0.25;
  for (let k = 0; k < 5; k++) {
    const delta = sub(at(b, u), at(a, t));
    const da = tangent(a, t);
    const db = tangent(b, u);
    const det = cross(da, db);
    if (Math.abs(det) < 1e-12) return intersect(a, b);
    t += cross(delta, db) / det;
    u += cross(delta, da) / det;
    if (t < -0.5 || t > 1.5 || u < -0.5 || u > 1.5) return intersect(a, b);
  }
  if (t > 1e-7 && t < 1 - 1e-7 && u > 1e-7 && u < 1 - 1e-7 && dist(at(a, t), at(b, u)) < 1e-8) return { t, u };
  return intersect(a, b);
}

/** Round an ellipse: hide only the leading branch below each crossing. */
export function overlapTails(lobes: readonly Lobe[]): Lobe[] {
  const from = lobes.map(() => 0);
  const to = lobes.map((l) => l.controls.length / 3);
  const continuations: (P[] | undefined)[] = lobes.map(() => undefined);
  for (let i = 0; i < lobes.length; i++) {
    const j = (i + lobes.length - 1) % lobes.length;
    const prev = lobes[j]!;
    const l = lobes[i]!;
    const ac = cubics(prev);
    const bc = cubics(l);
    const axis = { x: (prev.baseEnd!.x - prev.start.x) / prev.width, y: (prev.baseEnd!.y - prev.start.y) / prev.width };
    let found = false;
    for (let a = ac.length - 1; a >= 0 && !found; a--) {
      for (let b = 0; b < bc.length; b++) {
        const hit = ellipseIntersection(ac[a]!, bc[b]!, axis, a === 1 && b === 0);
        if (!hit) continue;
        from[i] = b + hit.u;
        const d = dist(mix(prev.start, prev.baseEnd!, 0.5), mix(l.start, l.baseEnd!, 0.5));
        const crossing = a + hit.t;
        to[j] = crossing + (to[j]! - crossing) * smooth((d / l.width - 0.65) / 0.23);
        const pc = mix(prev.start, prev.baseEnd!, 0.5);
        const lc = mix(l.start, l.baseEnd!, 0.5);
        const nx = (pc.x - prev.apex.x) / prev.depth + (lc.x - l.apex.x) / l.depth;
        const ny = (pc.y - prev.apex.y) / prev.depth + (lc.y - l.apex.y) / l.depth;
        const normalLength = Math.hypot(nx, ny);
        if (a === 1 && b === 0 && normalLength > 1) {
          const tail = replacementTail(prev, crossing, d, axis, { x: nx / normalLength, y: ny / normalLength });
          if (tail) {
            const tailCurve: Lobe = { ...prev, start: cutLobe(prev, 0, crossing).end, end: last(tail), controls: tail };
            const nextCubics = cubics(cutLobe(l, from[i]!, 3));
            const loops = cubics(tailCurve).some((x) => nextCubics.some((y) => ellipseIntersection(x, y, axis, false)));
            if (!loops) {
              continuations[j] = tail;
              to[j] = crossing;
            }
          }
        }
        found = true;
        break;
      }
    }
  }
  return lobes.map((l, i) => {
    const cut = cutLobe(l, from[i]!, to[i]!);
    const tail = continuations[i];
    return tail ? { ...cut, end: last(tail), controls: [...cut.controls, ...tail] } : cut;
  });
}
