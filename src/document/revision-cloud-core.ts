/**
 * Survey's approved revision-cloud engine (survey/src/utils/revisionCloudGeometry.js,
 * itself from its studio at commit d1abe78), ported to TypeScript for closed
 * shapes only: rectangle, polygon, ellipse. Part 1: points, the scallop arc,
 * path text, and one straight run of scallops. Same math, same constants;
 * Survey's animation clock and open-path branches are left out.
 */

export type P = { readonly x: number; readonly y: number };

export type Lobe = {
  readonly start: P;
  readonly end: P;
  readonly baseEnd?: P;
  readonly apex: P;
  readonly width: number;
  readonly depth: number;
  readonly controls: readonly P[];
};

export type Run = { id: string; d: string; lobes: Lobe[] };

export type CloudKind = "rectangle" | "polygon" | "ellipse";

export type CloudShape = {
  readonly id: string;
  readonly kind: CloudKind;
  readonly points: readonly P[];
  readonly angles: readonly number[];
  readonly clearance: readonly number[];
  readonly bends: readonly number[];
  readonly size: number;
  readonly depth: number;
  readonly side: number;
};

export type Cubic = [P, P, P, P];

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const dist = (a: P, b: P): number => Math.hypot(a.x - b.x, a.y - b.y);
export const add = (a: P, b: P, k = 1): P => ({ x: a.x + b.x * k, y: a.y + b.y * k });
export const mix = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const sub = (a: P, b: P): P => ({ x: a.x - b.x, y: a.y - b.y });
export const cross = (a: P, b: P): number => a.x * b.y - a.y * b.x;
const num = (v: number): number => Number(v.toFixed(5));
export const xy = (p: P): string => `${num(p.x)} ${num(p.y)}`;
export const K = 0.5522847498307936;

export const smooth = (v: number): number => {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};

export function last<T>(list: readonly T[]): T {
  return list[list.length - 1]!;
}

export function area(points: readonly P[]): number {
  return points.reduce((s, p, i) => {
    const q = points[(i + 1) % points.length]!;
    return s + p.x * q.y - q.x * p.y;
  }, 0) / 2;
}

/** The scallop: half an ellipse over `start`..`end`, `depth` out, plus its round tail. */
export function arc(start: P, end: P, depth: number, side = 1): Lobe {
  const width = dist(start, end);
  const u = width > 1e-8 ? { x: (end.x - start.x) / width, y: (end.y - start.y) / width } : { x: 1, y: 0 };
  const n = { x: u.y * side, y: -u.x * side };
  const mid = mix(start, end, 0.5);
  const apex = add(mid, n, depth);
  const r = width / 2;
  const angle = 0.28;
  const k = (4 / 3) * Math.tan(angle / 4);
  const tail = add(add(mid, u, r * Math.cos(angle)), n, -depth * Math.sin(angle));
  return {
    start,
    baseEnd: end,
    end: tail,
    apex,
    width,
    depth,
    controls: [
      add(start, n, depth * K),
      add(apex, u, -r * K),
      apex,
      add(apex, u, r * K),
      add(end, n, depth * K),
      end,
      add(end, n, -depth * k),
      add(add(tail, u, r * Math.sin(angle) * k), n, depth * Math.cos(angle) * k),
      tail,
    ],
  };
}

/** Independent strokes keep the rounded end of each full-size scallop. */
export function path(lobes: readonly Lobe[]): string {
  let result = "";
  for (let j = 0; j < lobes.length; j++) {
    const l = lobes[j]!;
    if (j) result += " ";
    result += `M ${xy(l.start)} `;
    for (let i = 0; i < l.controls.length; i += 3) {
      if (i) result += " ";
      result += `C ${xy(l.controls[i]!)} ${xy(l.controls[i + 1]!)} ${xy(l.controls[i + 2]!)}`;
    }
  }
  return result;
}

export function corner(shape: CloudShape, i: number): Lobe {
  const p = shape.points[i]!;
  const angle = shape.angles[i]!;
  const u = { x: Math.cos(angle), y: Math.sin(angle) };
  const n = { x: u.y * shape.side, y: -u.x * shape.side };
  const center = add(p, n, -shape.depth);
  return arc(add(center, u, -shape.size / 2), add(center, u, shape.size / 2), shape.depth, shape.side);
}

export function split(c: readonly P[], t: number): [Cubic, Cubic] {
  const a = mix(c[0]!, c[1]!, t);
  const b = mix(c[1]!, c[2]!, t);
  const d = mix(c[2]!, c[3]!, t);
  const e = mix(a, b, t);
  const f = mix(b, d, t);
  const g = mix(e, f, t);
  return [
    [c[0]!, a, e, g],
    [g, f, d, c[3]!],
  ];
}

export function cubics(l: Lobe): Cubic[] {
  const result: Cubic[] = [];
  let p = l.start;
  for (let i = 0; i < l.controls.length; i += 3) {
    const c: Cubic = [p, l.controls[i]!, l.controls[i + 1]!, l.controls[i + 2]!];
    result.push(c);
    p = c[3];
  }
  return result;
}

export function cutLobe(l: Lobe, from: number, to: number): Lobe {
  const controls: P[] = [];
  let start = l.start;
  let end = l.end;
  for (let i = 0; i < l.controls.length / 3; i++) {
    const lo = clamp(from - i, 0, 1);
    const hi = clamp(to - i, 0, 1);
    if (hi - lo < 1e-9) continue;
    let c: readonly P[] = [i ? l.controls[3 * i - 1]! : l.start, l.controls[3 * i]!, l.controls[3 * i + 1]!, l.controls[3 * i + 2]!];
    if (hi < 1) c = split(c, hi)[0];
    if (lo > 0) c = split(c, lo / hi)[1];
    if (!controls.length) start = c[0]!;
    controls.push(c[1]!, c[2]!, c[3]!);
    end = c[3]!;
  }
  return { ...l, start, end, controls };
}
