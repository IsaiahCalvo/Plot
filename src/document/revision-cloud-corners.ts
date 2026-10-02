import { add, arc, clamp, corner, cubics, dist, last, mix, path, split, type CloudShape, type Lobe, type P, type Run } from "./revision-cloud-core.ts";
import { joinConcave } from "./revision-cloud-join.ts";

/**
 * Survey's revision-cloud engine, part 4 (see revision-cloud-core.ts): the
 * crown or valley at each corner, and on a polygon, two close corners sharing
 * one arch before they overlap.
 */

export function bendAt(points: readonly P[], i: number): number {
  const p = points[i]!;
  const a = points[(i + points.length - 1) % points.length]!;
  const b = points[(i + 1) % points.length]!;
  const d = Math.atan2(b.y - p.y, b.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x);
  return Math.atan2(Math.sin(d), Math.cos(d));
}

/** One corner's run: a full crown when it turns outward, a joined valley when it turns in. */
export function cornerRun(shape: CloudShape, style: CloudShape, i: number): Run {
  const p = shape.points[i]!;
  const id = `${shape.id}:corner:${i}`;
  const convex = corner(style, i);
  const signedBend = shape.bends[i]! * shape.side;
  if (signedBend >= 0.24) return { id, d: path([convex]), lobes: [convex] };
  const bend = shape.bends[i]!;
  const a = shape.angles[i]! - bend / 2;
  const b = shape.angles[i]! + bend / 2;
  const prev: Run = { id, d: "", lobes: [arc(add(p, { x: Math.cos(a), y: Math.sin(a) }, -style.size), p, style.depth, shape.side)] };
  const next: Run = { id, d: "", lobes: [arc(p, add(p, { x: Math.cos(b), y: Math.sin(b) }, style.size), style.depth, shape.side)] };
  // The outgoing lobe owns the corner's trailing end.
  prev.lobes = prev.lobes.map((l) => ({ ...l, end: l.baseEnd!, controls: l.controls.slice(0, 6) }));
  joinConcave(prev, next);
  const join = last(prev.lobes).end;
  const shift = { x: p.x - join.x, y: p.y - join.y };
  const move = (v: P): P => add(v, shift);
  const lobes: Lobe[] = [...prev.lobes, ...next.lobes].map((l) => ({
    ...l,
    start: move(l.start),
    end: move(l.end),
    apex: move(l.apex),
    baseEnd: l.baseEnd ? move(l.baseEnd) : undefined,
    controls: l.controls.map(move),
  }));
  if (signedBend <= -0.48) return { id, d: path(lobes), lobes };
  // Keep every outward corner a full crown; blend to a valley only once it turns inward.
  const cc = cubics(convex);
  const from = [...split(cc[0]!, 0.5), ...split(cc[1]!, 0.5), cc[2]!];
  const to = lobes.flatMap(cubics);
  if (to.length === 5) {
    const f = clamp(-signedBend / 0.48, 0, 1);
    const t = f * f * (3 - 2 * f);
    const controls = from.flatMap((c, j) => c.slice(1).map((q, k) => mix(q, to[j]![k + 1]!, t)));
    const l: Lobe = { ...convex, start: mix(convex.start, lobes[0]!.start, t), end: last(controls), baseEnd: mix(convex.baseEnd!, last(lobes).baseEnd!, t), controls };
    return { id, d: path([l]), lobes: [l] };
  }
  return { id, d: path(lobes), lobes };
}

type Flat = Lobe & { controls: P[] };

function flatten(run: Run): Flat {
  return { ...run.lobes[0]!, end: last(run.lobes).end, baseEnd: last(run.lobes).baseEnd, controls: run.lobes.flatMap((l) => [...l.controls]) };
}

function repack(original: readonly Lobe[], flat: Flat): Lobe[] {
  let offset = 0;
  let start = flat.start;
  return original.map((old, k) => {
    const controls = flat.controls.slice(offset, offset + old.controls.length);
    offset += old.controls.length;
    const l: Lobe = { ...old, start, controls, end: last(controls), baseEnd: k === original.length - 1 ? flat.baseEnd : old.baseEnd };
    start = l.end;
    return l;
  });
}

/** Before close polygon corners overlap, let their facing halves share one arch. */
export function dockPolygonCorners(shape: CloudShape, cornerRuns: Run[]): void {
  for (let i = 0; i < shape.points.length; i++) {
    const j = (i + 1) % shape.points.length;
    const A = shape.points[i]!;
    const B = shape.points[j]!;
    const L = dist(A, B);
    const f = clamp((2.4 * shape.size - L) / (1.2 * shape.size), 0, 1);
    const t = f * f * (3 - 2 * f);
    if (!t) continue;
    const prev = cornerRuns[i]!;
    const next = cornerRuns[j]!;
    const a = flatten(prev);
    const b = flatten(next);
    const aIndex = a.controls.length === 9 ? 2 : a.controls.length === 15 ? 5 : -1;
    const anchorIndex = b.controls.length === 9 ? 2 : b.controls.length === 15 ? 5 : -1;
    if (aIndex < 0 || anchorIndex < 0 || dist(a.controls[aIndex]!, A) > 1e-6 || dist(b.controls[anchorIndex]!, B) > 1e-6) continue;
    const u = { x: (B.x - A.x) / (L || 1), y: (B.y - A.y) / (L || 1) };
    const n = { x: u.y * shape.side, y: -u.x * shape.side };
    const alignment = (dx: number, dy: number): number => (dx * u.x + dy * u.y) / Math.max(1e-9, Math.hypot(dx, dy));
    const ac = a.controls[aIndex + 1]!;
    const bc = b.controls[anchorIndex - 1]!;
    const facing = Math.min(alignment(ac.x - A.x, ac.y - A.y), alignment(B.x - bc.x, B.y - bc.y));
    const g = clamp(facing / 0.5, 0, 1);
    const bowScale = 0.15 + 0.85 * g * g * (3 - 2 * g);
    const tangent = (dx: number, dy: number): number => {
      const longitudinal = dx * u.x + dy * u.y;
      const transverse = dx * n.x + dy * n.y;
      return clamp(transverse / Math.max(1e-9, 0.2 * Math.hypot(dx, dy), longitudinal), -1, 1);
    };
    const ka = tangent(ac.x - A.x, ac.y - A.y);
    const kb = tangent(B.x - bc.x, B.y - bc.y);
    const bow = Math.min(0.35 * L, 1.35 * shape.depth);
    const curve = [A, add(add(A, u, L / 3), n, bowScale * Math.max(bow, (ka * L) / 3)), add(add(B, u, -L / 3), n, bowScale * Math.max(bow, (-kb * L) / 3)), B];
    const [left, right] = split(curve, 0.5);
    const dock = left[3];
    const leftCount = (a.controls.length - aIndex - 1) / 3 - 1;
    const leftControls = (leftCount === 2 ? split(left, 0.5) : [left]).flatMap((c) => c.slice(1));
    const aa: Flat = {
      ...a,
      baseEnd: mix(a.baseEnd!, dock, t),
      end: mix(a.end, dock, t),
      controls: a.controls.map((p, k) => (k <= aIndex ? p : mix(p, k < a.controls.length - 3 ? leftControls[k - aIndex - 1]! : dock, t))),
    };
    const prefix = (anchorIndex === 5 ? split(right, 0.5) : [right]).flatMap((c) => c.slice(1));
    const bb: Flat = { ...b, start: mix(b.start, dock, t), controls: b.controls.map((p, k) => (k <= anchorIndex ? mix(p, prefix[k]!, t) : p)) };
    prev.lobes = repack(prev.lobes, aa);
    prev.d = path(prev.lobes);
    next.lobes = repack(next.lobes, bb);
    next.d = path(next.lobes);
  }
}
