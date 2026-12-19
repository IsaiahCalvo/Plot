import { add, arc, clamp, cubics, cutLobe, dist, K, last, mix, path, smooth, split, type CloudShape, type Lobe, type P, type Run } from "./revision-cloud-core.ts";

/**
 * Survey's revision-cloud engine, part 2 (see revision-cloud-core.ts): one
 * straight row of scallops between two corners, with the hidden overlaps
 * trimmed and a short divider kept between crowns.
 */

/** Restore a visible divider without drawing the hidden native loop. */
export function replacementTail(prev: Lobe, crossing: number, d: number, u: P, inside?: P): P[] | undefined {
  const w = prev.width;
  const r = d / w;
  if (r <= 1e-8 || r >= 0.88 || prev.depth <= 1e-8) return undefined;
  const native = cutLobe(prev, crossing, 3);
  const nc = cubics(native);
  if (nc.length !== 2) return undefined;
  const alpha = smooth((r - 0.65) / 0.23);
  const length = 0.75 * prev.depth * smooth((r - 0.12) / 0.2);
  const slope = Math.sqrt(Math.max(0, 1 - r * r)) / (2 * (prev.depth / w) * Math.max(r, 1e-9));
  const bend = Math.min(0.4 * length, 0.25 * slope * length, 0.08 * w, d * 0.2);
  const center = mix(prev.start, prev.baseEnd!, 0.5);
  const inward = inside ?? { x: (center.x - prev.apex.x) / prev.depth, y: (center.y - prev.apex.y) / prev.depth };
  const p = native.start;
  const synthetic = [p, add(add(p, u, 0.3 * bend), inward, 0.2 * length), add(add(p, u, bend), inward, 0.6 * length), add(add(p, u, bend), inward, length)];
  return split(synthetic, 0.5).flatMap((c, j) => c.slice(1).map((v, k) => mix(v, nc[j]![k + 1]!, alpha)));
}

export function overlapAligned(lobes: readonly Lobe[], u: P): Lobe[] {
  const from = lobes.map(() => 0);
  const to = lobes.map((l) => l.controls.length / 3);
  const continuations: (P[] | undefined)[] = lobes.map(() => undefined);
  for (let i = 1; i < lobes.length; i++) {
    const prev = lobes[i - 1]!;
    const l = lobes[i]!;
    const w = l.width;
    const d = (l.start.x - prev.start.x) * u.x + (l.start.y - prev.start.y) * u.y;
    // Equal-radius ellipses cross half way between their centers.
    const target = clamp(1 - d / w, 0, 1);
    let t = Math.sqrt(target);
    for (let step = 0; step < 7 && target > 1e-12; step++) {
      const value = 3 * (1 - K) * t * t + (3 * K - 2) * t * t * t;
      const derivative = 6 * (1 - K) * t + 3 * (3 * K - 2) * t * t;
      t = clamp(t - (value - target) / Math.max(derivative, 1e-12), 0, 1);
    }
    from[i] = t;
    const crossing = 2 - t;
    to[i - 1] = crossing + (to[i - 1]! - crossing) * smooth((d / w - 0.65) / 0.23);
    const tail = replacementTail(prev, crossing, d, u);
    if (tail) {
      continuations[i - 1] = tail;
      to[i - 1] = crossing;
    }
  }
  return lobes.map((l, i) => {
    const cut = cutLobe(l, from[i]!, to[i]!);
    const tail = continuations[i];
    return tail ? { ...cut, end: last(tail), controls: [...cut.controls, ...tail] } : cut;
  });
}

/** Scallops from `start` to `end`. A short polygon side gets one capped crown (`shortCap`). */
export function runBetween(id: string, start: P, end: P, shape: CloudShape, shortCap = 0): Run {
  const length = dist(start, end);
  const target = Math.max(0.5, shape.size);
  if (length < 1e-8) return { id, d: "", lobes: [] };
  const u = { x: (end.x - start.x) / length, y: (end.y - start.y) / length };
  if (shortCap > 0 && length < target) return shortRun(id, start, end, shape, shortCap, u, length, target);
  const w = Math.max(Math.min(target, length), length / (1 + 2047 * 0.88));
  const pitch = 0.88 * w;
  const span = Math.max(0, length - w);
  const count = Math.floor(span / pitch + 1e-9) + 1;
  const fraction = Math.max(0, span / pitch - (count - 1));
  const eased = fraction ** 3 * (10 + fraction * (-15 + 6 * fraction));
  const rawCorrection = (fraction - eased) * pitch;
  const correction = shape.kind === "rectangle" && count === 2 ? rawCorrection / Math.hypot(1, rawCorrection / (0.08 * w)) : rawCorrection;
  const group = Math.min(3, count - 1);
  const offsets = Array.from({ length: count }, (_, i) => i * pitch + correction * (group ? Math.max(0, (i - (count - 1 - group)) / group) : 0));
  if (span - last(offsets) > 1e-7) offsets.push(span);
  const phase = Math.sin(Math.PI * fraction) ** 2;
  if (offsets.length > 2) {
    const neighbors = Math.min(5, offsets.length - 2);
    const first = offsets.length - 2 - neighbors;
    let step = Math.min(0.04 * w * phase, Math.max(0, pitch - (last(offsets) - offsets[offsets.length - 2]!)) / neighbors);
    for (let i = first + 1; i < offsets.length - 1; i++) step = Math.min(step, Math.max(0, offsets[i]! - offsets[i - 1]! - 0.831 * w));
    for (let i = first + 1; i < offsets.length - 1; i++) offsets[i] = offsets[i]! - step * (i - first);
  }
  const lobes = offsets.map((x) => arc(add(start, u, x), add(start, u, x + w), (shape.depth * w) / target, shape.side));
  return { id, d: path(overlapAligned(lobes, u)), lobes };
}

function shortRun(id: string, start: P, end: P, shape: CloudShape, shortCap: number, u: P, length: number, target: number): Run {
  const mid = mix(start, end, 0.5);
  const full = arc(add(mid, u, -target / 2), add(mid, u, target / 2), shape.depth, shape.side);
  // Select the central part of the original ellipse instead of shrinking it.
  let lo = 0;
  let hi = 1;
  for (let k = 0; k < 40; k++) {
    const t = (lo + hi) / 2;
    const a = 1 - t;
    const x = -a * a * a - 3 * a * a * t - 3 * K * a * t * t;
    if (x < -length / target) lo = t;
    else hi = t;
  }
  const from = (lo + hi) / 2;
  const fc = full.controls;
  const left = split([full.start, fc[0]!, fc[1]!, fc[2]!], from)[1];
  const right = split([fc[2]!, fc[3]!, fc[4]!, fc[5]!], 1 - from)[0];
  const cap = { start: left[0], controls: [...left.slice(1), ...right.slice(1)] };
  const delta = { x: start.x - cap.start.x, y: start.y - cap.start.y };
  const shift = (p: P): P => ({ x: p.x + delta.x, y: p.y + delta.y });
  const tailWeight = smooth((length / target - 0.75) / 0.25);
  const nativeEnd = full.baseEnd!;
  const controls = cap.controls.map(shift);
  controls[5] = end;
  for (const p of fc.slice(6)) controls.push({ x: end.x + (p.x - nativeEnd.x) * tailWeight, y: end.y + (p.y - nativeEnd.y) * tailWeight });
  const weight = shortCap * smooth((1 - length / target) / 0.2);
  const native = arc(start, end, (shape.depth * length) / target, shape.side);
  const blended = controls.map((p, i) => mix(native.controls[i]!, p, weight));
  const apex = mix(native.apex, shift(full.apex), weight);
  const lobe: Lobe = { ...native, controls: blended, apex, end: blended[8]!, depth: dist(apex, mid) };
  return { id, d: path([lobe]), lobes: [lobe] };
}
