import { add, area, arc, clamp, dist, mix, path, smooth, type CloudKind, type CloudShape, type Lobe, type P, type Run } from "./revision-cloud-core.ts";
import { bendAt, cornerRun, dockPolygonCorners } from "./revision-cloud-corners.ts";
import { bounds, overlapTails } from "./revision-cloud-join.ts";
import { runBetween } from "./revision-cloud-run.ts";

/**
 * Survey's revision-cloud engine for Plot (docs/ui/build-v4/TOOLS-2.md): a
 * cloud border on a rectangle, a polygon or an ellipse, the same outline on
 * the desk and in the PDF. The engine works in page points as Survey's does,
 * so every constant keeps its meaning; Plot hands it paper inches x 72.
 */

const PT = 72;
/** A scallop's width on paper, inches: Survey's 28 pt default is 0.39 in; Plot's old cloud used 0.3. */
export const CLOUD_SIZE_IN = 0.3;
/** Survey's roundness on its 2 to 40 scale; 12 is its default. */
export const CLOUD_DEPTH = 12;

function heading(points: readonly P[], i: number): number {
  const p = points[i]!;
  const prev = points[i ? i - 1 : points.length - 1]!;
  const next = points[i + 1 < points.length ? i + 1 : 0]!;
  const a = Math.atan2(p.y - prev.y, p.x - prev.x);
  const b = Math.atan2(next.y - p.y, next.x - p.x);
  let ax = Math.cos(a) + Math.cos(b);
  let ay = Math.sin(a) + Math.sin(b);
  if (Math.hypot(ax, ay) < 1e-6) {
    ax = Math.cos(b);
    ay = Math.sin(b);
  }
  return Math.atan2(ay, ax);
}

function clearanceAt(points: readonly P[], i: number): number {
  return Math.min(dist(points[i]!, points[(i + points.length - 1) % points.length]!), dist(points[i]!, points[(i + 1) % points.length]!));
}

export function makeCloudShape(kind: CloudKind, points: readonly P[], size = CLOUD_SIZE_IN * PT, depth = CLOUD_DEPTH): CloudShape {
  const side = area(points) < 0 ? -1 : 1;
  return {
    id: "cloud",
    kind,
    points,
    angles: points.map((_, i) => heading(points, i)),
    clearance: points.map((_, i) => clearanceAt(points, i)),
    bends: points.map((_, i) => bendAt(points, i)),
    size,
    depth,
    side,
  };
}

export function cloudRuns(input: CloudShape): Run[] {
  if (input.points.length < 2) return [];
  if (input.kind === "rectangle" && Math.min(bounds(input.points).width, bounds(input.points).height) < 0.001) return [];
  // Depth is stored on the legacy 2 to 40 scale; keep a usable curve at either end.
  const shape: CloudShape = { ...input, depth: input.size * (0.24 + 0.4 * clamp(input.depth / 40, 0, 1)) };
  if (shape.kind === "ellipse") return ellipseRuns(shape);
  const scales = shape.clearance.map((d) => Math.min(1, d / (3 * (shape.size / 2 + shape.depth))));
  const b = bounds(shape.points);
  const rectFit = shape.kind === "rectangle" ? { width: Math.min(shape.size, Math.min(b.width, b.height) / (Math.SQRT2 * (0.5 + shape.depth / shape.size) + 1)) } : undefined;
  const styles = scales.map((scale) => ({
    ...shape,
    size: rectFit?.width ?? shape.size * scale,
    depth: rectFit ? (shape.depth * rectFit.width) / shape.size : shape.depth * scale,
  }));
  const corners = shape.points.map((_, i) => cornerRun(shape, styles[i]!, i));
  if (shape.kind === "polygon") dockPolygonCorners(shape, corners);
  const docks = corners.map((r) => ({ start: r.lobes[0]!.start, end: r.lobes[r.lobes.length - 1]!.baseEnd ?? r.lobes[r.lobes.length - 1]!.end }));
  const result: Run[] = [];
  for (let i = 0; i < shape.points.length; i++) {
    result.push(corners[i]!);
    const j = (i + 1) % shape.points.length;
    const start = docks[i]!.end;
    const end = docks[j]!.start;
    const id = `${shape.id}:edge:${i}`;
    const scale = rectFit
      ? rectFit.width / shape.size
      : Math.max(Math.sqrt(styles[i]!.size * styles[j]!.size) / shape.size, Math.min(1, dist(shape.points[i]!, shape.points[j]!) / (3 * (shape.size / 2 + shape.depth))));
    let shortCap = 0;
    if (shape.kind === "polygon" && dist(start, end) < shape.size * scale) {
      const actualI = shape.bends[i]! * shape.side;
      const actualJ = shape.bends[j]! * shape.side;
      shortCap = smooth((actualI - 0.24) / 0.24) * smooth((actualJ - 0.24) / 0.24) * smooth((Math.PI - Math.abs(actualI)) / 0.4) * smooth((Math.PI - Math.abs(actualJ)) / 0.4);
    }
    result.push(runBetween(id, start, end, { ...shape, size: shape.size * scale, depth: shape.depth * scale }, shortCap));
  }
  return result;
}

function ellipseRuns(shape: CloudShape): Run[] {
  const b = bounds(shape.points);
  const rx = Math.max(0.01, b.width / 2);
  const ry = Math.max(0.01, b.height / 2);
  const cx = b.x + rx;
  const cy = b.y + ry;
  const opticalTarget = shape.size * Math.min(1, Math.min(b.width, b.height) / (3 * (shape.size / 2 + shape.depth)));
  const target = Math.max(0.5, opticalTarget);
  let radius = Math.max(0, opticalTarget * 0.5 - Math.min(rx, ry) ** 2 / Math.max(rx, ry));
  const samples: P[] = [];
  const lengths = [0];
  let length = 0;
  const sampleOutline = (): void => {
    const ex = Math.max(0.0001, rx - radius);
    const ey = Math.max(0.0001, ry - radius);
    samples.length = 0;
    lengths.length = 1;
    length = 0;
    for (let i = 0; i <= 2048; i++) {
      const t = (i / 2048) * Math.PI * 2;
      const nx = Math.cos(t) / ex;
      const ny = Math.sin(t) / ey;
      const norm = Math.hypot(nx, ny);
      const p = { x: cx + ex * Math.cos(t) + (radius * nx) / norm, y: cy + ey * Math.sin(t) + (radius * ny) / norm };
      samples.push(p);
      if (i) {
        length += dist(samples[i - 1]!, p);
        lengths.push(length);
      }
    }
  };
  sampleOutline();
  for (let pass = 0; pass < 4; pass++) {
    const fittedWidth = Math.max(length / 2048, Math.min(target * 0.88, length / 4)) / 0.88;
    const nextRadius = Math.max(0, fittedWidth * 0.5 - Math.min(rx, ry) ** 2 / Math.max(rx, ry));
    if (Math.abs(nextRadius - radius) < 1e-7) break;
    radius = nextRadius;
    sampleOutline();
  }
  const at = (f: number): P => {
    const want = f * length;
    let lo = 0;
    let hi = 2048;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid]! < want) lo = mid;
      else hi = mid;
    }
    return mix(samples[lo]!, samples[hi]!, (want - lengths[lo]!) / (lengths[hi]! - lengths[lo]! || 1));
  };
  const pitch = Math.max(length / 2048, Math.min(target * 0.88, length / 4));
  const w = pitch / 0.88;
  const count = Math.max(4, Math.floor(length / pitch + 1e-9));
  const fraction = Math.max(0, length / pitch - count);
  const eased = fraction ** 3 * (10 + fraction * (-15 + 6 * fraction));
  const correction = (fraction - eased) * pitch;
  const offsets = Array.from({ length: count }, (_, i) => i * pitch + correction * Math.max(0, (i - (count - 3)) / 3));
  if (fraction > 1e-8) offsets.push(count * pitch + correction);
  const phase = Math.sin(Math.PI * fraction) ** 2;
  const neighbors = Math.min(5, offsets.length - 1);
  const first = offsets.length - 1 - neighbors;
  let step = Math.min(0.04 * w * phase, Math.max(0, pitch - (length - offsets[offsets.length - 1]!)) / neighbors);
  for (let i = first + 1; i < offsets.length; i++) step = Math.min(step, Math.max(0, offsets[i]! - offsets[i - 1]! - 0.831 * w));
  for (let i = first + 1; i < offsets.length; i++) offsets[i] = offsets[i]! - step * (i - first);
  const lobes: Lobe[] = offsets.map((offset) => {
    const f = offset / length;
    const p = at((f - pitch / (2 * length) + 1) % 1);
    const q = at((f + pitch / (2 * length)) % 1);
    const center = mix(p, q, 0.5);
    const d = dist(p, q);
    const u = { x: (q.x - p.x) / Math.max(d, 1e-10), y: (q.y - p.y) / Math.max(d, 1e-10) };
    return arc(add(center, u, -w / 2), add(center, u, w / 2), (shape.depth * w) / shape.size);
  });
  return [{ id: `${shape.id}:curve`, d: path(overlapTails(lobes)), lobes }];
}
