import { normalizeAngle, sweepCcw, type Point } from "./geom.ts";
import { hasArcs, polylinePath } from "./polyline-arcs.ts";
import { rectCorners, type Shape, type ShapeGeom } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * AutoCAD's OVERKILL (Autodesk Help, "OVERKILL (Command)" and "Delete Duplicate Objects Dialog Box"):
 * "Removes duplicate or overlapping lines, arcs, and polylines. Also, combines partially overlapping
 * or contiguous ones." What it does, as Autodesk lists it:
 * - "Duplicate copies of objects are deleted."
 * - "Arcs drawn over portions of circles are deleted."
 * - "Lines that partially overlap and are drawn at the same angle are combined into a single line."
 * - "Duplicate line or arc segments that overlap polyline segments are deleted."
 * Its settings: Tolerance, the properties to ignore, Optimize segments within polylines (duplicate
 * vertices go), Combine co-linear objects that partially overlap, and Combine co-linear objects when
 * aligned end to end. Plot's polylines have no widths or arc segments, so the width option and
 * "Do not break polylines" have nothing to act on here.
 */

export type OverkillIgnore = "color" | "layer" | "linetype" | "lineweight" | "transparency";

export type OverkillOptions = {
  /** Paper inches; numbers this close count as the same. */
  readonly tolerance: number;
  readonly ignore: readonly OverkillIgnore[];
  readonly optimize: boolean;
  readonly partial: boolean;
  readonly endToEnd: boolean;
};

/** The dialog's starting values: AutoCAD's are Tolerance 0.000001, Optimize and Combine partial on, End to end off. */
export const OVERKILL_DEFAULTS: OverkillOptions = { tolerance: 0.000001, ignore: [], optimize: true, partial: true, endToEnd: false };

export type OverkillResult = { readonly sheet: Sheet; readonly deleted: number; readonly combined: number; readonly kept: string[] };

function propsKey(shape: Shape, ignore: readonly OverkillIgnore[]): string {
  const skip = new Set(ignore);
  return JSON.stringify([
    skip.has("layer") ? null : shape.layerId,
    skip.has("color") ? null : shape.stroke.color.toLowerCase(),
    skip.has("lineweight") ? null : Math.round(shape.stroke.weightIn * 1e6),
    skip.has("linetype") ? null : shape.stroke.dash,
    skip.has("transparency") ? null : (shape.stroke.opacity ?? 1),
    // Not AutoCAD properties, but a Fill or cloud border is part of what he sees: never merge those away.
    shape.fill ?? null,
    shape.border ?? null,
  ]);
}

const near = (a: number, b: number, tol: number): boolean => Math.abs(a - b) <= tol;
const samePt = (a: Point, b: Point, tol: number): boolean => near(a.xIn, b.xIn, tol) && near(a.yIn, b.yIn, tol);

function ring(geom: ShapeGeom): { points: readonly Point[]; closed: boolean } | null {
  if (geom.kind === "polyline") return { points: polylinePath(geom), closed: geom.closed };
  if (geom.kind === "rectangle") return { points: rectCorners(geom.a, geom.b), closed: true };
  if (geom.kind === "line" && geom.mid === null) return { points: [geom.a, geom.b], closed: false };
  return null;
}

function samePoints(a: readonly Point[], b: readonly Point[], closed: boolean, tol: number): boolean {
  if (a.length !== b.length) return false;
  const n = a.length;
  const tries = closed ? n : 1;
  for (const flip of [false, true]) {
    for (let shift = 0; shift < tries; shift += 1) {
      let ok = true;
      for (let i = 0; i < n && ok; i += 1) {
        const j = flip ? (closed ? (shift - i + n * 2) % n : n - 1 - i) : (i + shift) % n;
        ok = samePt(a[i]!, b[j]!, tol);
      }
      if (ok) return true;
    }
  }
  return false;
}

function sameAngle(a: number, b: number, tol: number): boolean {
  const d = normalizeAngle(a - b);
  return d <= tol || Math.PI * 2 - d <= tol;
}

/** "Duplicate copies of objects": the same geometry, a Line either way round, a closed outline from any corner. */
export function sameGeom(a: ShapeGeom, b: ShapeGeom, tol: number): boolean {
  const ra = ring(a);
  const rb = ring(b);
  if (ra && rb) return ra.closed === rb.closed && samePoints(ra.points, rb.points, ra.closed, tol);
  if (a.kind === "circle" && b.kind === "circle") return near(a.cx, b.cx, tol) && near(a.cy, b.cy, tol) && near(a.r, b.r, tol);
  if (a.kind === "arc" && b.kind === "arc") {
    return near(a.cx, b.cx, tol) && near(a.cy, b.cy, tol) && near(a.r, b.r, tol) && sameAngle(a.startRad, b.startRad, tol / Math.max(a.r, 1e-9)) && sameAngle(a.endRad, b.endRad, tol / Math.max(a.r, 1e-9));
  }
  if (a.kind !== b.kind) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

type Seg = { a: Point; b: Point };

/** Is the whole of `seg` on `on` (within tol)? */
function covers(on: Seg, seg: Seg, tol: number): boolean {
  const dx = on.b.xIn - on.a.xIn;
  const dy = on.b.yIn - on.a.yIn;
  const len = Math.hypot(dx, dy);
  if (len < 1e-12) return false;
  const at = (p: Point): { t: number; off: number } => ({
    t: ((p.xIn - on.a.xIn) * dx + (p.yIn - on.a.yIn) * dy) / len,
    off: Math.abs((p.xIn - on.a.xIn) * dy - (p.yIn - on.a.yIn) * dx) / len,
  });
  const p = at(seg.a);
  const q = at(seg.b);
  return p.off <= tol && q.off <= tol && Math.min(p.t, q.t) >= -tol && Math.max(p.t, q.t) <= len + tol;
}

function segmentsOf(points: readonly Point[], closed: boolean): Seg[] {
  const out: Seg[] = [];
  for (let i = 1; i < points.length; i += 1) out.push({ a: points[i - 1]!, b: points[i]! });
  if (closed && points.length > 2) out.push({ a: points[points.length - 1]!, b: points[0]! });
  return out;
}

type Line = Shape & { geom: Extract<ShapeGeom, { kind: "line" }> };
type Arc = Shape & { geom: Extract<ShapeGeom, { kind: "arc" }> };

export function overkillOn(sheet: Sheet, shapeIds: readonly string[], options: OverkillOptions): OverkillResult {
  const tol = Math.max(options.tolerance, 1e-9);
  const ids = new Set(shapeIds);
  const work = new Map<string, Shape>();
  const order = sheet.shapes.filter((s) => ids.has(s.id));
  for (const s of order) work.set(s.id, s);
  const gone = new Set<string>();
  let combined = 0;
  const key = (s: Shape): string => propsKey(s, options.ignore);

  // 1. Duplicate copies: the first drawn stays.
  for (let i = 0; i < order.length; i += 1) {
    const a = order[i]!;
    if (gone.has(a.id)) continue;
    for (let j = i + 1; j < order.length; j += 1) {
      const b = order[j]!;
      if (!gone.has(b.id) && key(a) === key(b) && sameGeom(a.geom, b.geom, tol)) gone.add(b.id);
    }
  }
  const live = (): Shape[] => order.filter((s) => !gone.has(s.id)).map((s) => work.get(s.id)!);

  // 2. Optimize segments within polylines: duplicate vertices go, and a Line lying on a side goes.
  if (options.optimize) {
    for (const s of live()) {
      // A Polyline with arcs keeps its vertices: each one holds an arc's end.
      if (s.geom.kind !== "polyline" || hasArcs(s.geom)) continue;
      const pts = s.geom.points.filter((p, i, all) => i === 0 || !samePt(p, all[i - 1]!, tol));
      if (s.geom.closed && pts.length > 1 && samePt(pts[0]!, pts[pts.length - 1]!, tol)) pts.pop();
      if (pts.length !== s.geom.points.length && pts.length >= 2) work.set(s.id, { ...s, geom: { ...s.geom, points: pts } });
    }
    const outlines = live().filter((s) => s.geom.kind === "polyline" || s.geom.kind === "rectangle");
    for (const s of live()) {
      if (s.geom.kind !== "line" || s.geom.mid !== null) continue;
      const seg = { a: s.geom.a, b: s.geom.b };
      const hit = outlines.find((o) => o.id !== s.id && key(o) === key(s) && segmentsOf(ring(o.geom)!.points, ring(o.geom)!.closed).some((side) => covers(side, seg, tol)));
      if (hit) gone.add(s.id);
    }
  }

  // 3. Lines at the same angle on one line: one inside another goes; partial overlaps and (if asked) end to end combine.
  const lines = live().filter((s): s is Line => s.geom.kind === "line" && s.geom.mid === null && !s.geom.aGlue && !s.geom.bGlue);
  const used = new Set<string>();
  for (const first of lines) {
    if (used.has(first.id) || gone.has(first.id)) continue;
    const { a, b } = first.geom;
    const len = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn);
    if (len < 1e-9) continue;
    const ux = (b.xIn - a.xIn) / len;
    const uy = (b.yIn - a.yIn) / len;
    const off = (p: Point): number => Math.abs((p.xIn - a.xIn) * uy - (p.yIn - a.yIn) * ux);
    const t = (p: Point): number => (p.xIn - a.xIn) * ux + (p.yIn - a.yIn) * uy;
    const group = lines.filter((l) => !used.has(l.id) && !gone.has(l.id) && key(l) === key(first) && off(l.geom.a) <= tol && off(l.geom.b) <= tol);
    for (const l of group) used.add(l.id);
    if (group.length < 2) continue;
    const spans = group
      .map((l) => ({ l, lo: Math.min(t(l.geom.a), t(l.geom.b)), hi: Math.max(t(l.geom.a), t(l.geom.b)) }))
      .sort((p, q) => p.lo - q.lo || q.hi - p.hi);
    let run = { ...spans[0]!, grown: false };
    const flush = (): void => {
      if (!run.grown) return;
      const at = (s: number): Point => ({ xIn: a.xIn + ux * s, yIn: a.yIn + uy * s });
      const g = run.l.geom;
      // Keep the Line's own way round.
      const forward = t(g.b) >= t(g.a);
      work.set(run.l.id, { ...run.l, geom: { ...g, a: at(forward ? run.lo : run.hi), b: at(forward ? run.hi : run.lo) } });
      combined += 1;
    };
    for (const next of spans.slice(1)) {
      if (next.hi <= run.hi + tol) {
        gone.add(next.l.id);
      } else if (next.lo < run.hi - tol ? options.partial : next.lo <= run.hi + tol && options.endToEnd) {
        gone.add(next.l.id);
        run = { ...run, hi: next.hi, grown: true };
      } else {
        flush();
        run = { ...next, grown: false };
      }
    }
    flush();
  }

  // 4. Arcs: one over a Circle or inside another Arc goes; overlapping Arcs combine as Lines do.
  const circles = live().filter((s) => s.geom.kind === "circle");
  const arcs = live().filter((s): s is Arc => s.geom.kind === "arc");
  const sameRound = (p: { cx: number; cy: number; r: number }, q: { cx: number; cy: number; r: number }): boolean => near(p.cx, q.cx, tol) && near(p.cy, q.cy, tol) && near(p.r, q.r, tol);
  for (const arc of arcs) {
    if (circles.some((c) => c.geom.kind === "circle" && key(c) === key(arc) && sameRound(c.geom, arc.geom))) gone.add(arc.id);
  }
  const arcUsed = new Set<string>();
  for (const first of arcs) {
    if (gone.has(first.id) || arcUsed.has(first.id)) continue;
    const group = arcs.filter((x) => !gone.has(x.id) && !arcUsed.has(x.id) && key(x) === key(first) && sameRound(x.geom, first.geom));
    for (const x of group) arcUsed.add(x.id);
    if (group.length < 2) continue;
    const base = first.geom.startRad;
    const angTol = tol / Math.max(first.geom.r, 1e-9);
    const spans = group
      .map((x) => {
        const lo = normalizeAngle(x.geom.startRad - base);
        return { x, lo, hi: lo + sweepCcw(x.geom.startRad, x.geom.endRad) };
      })
      .sort((p, q) => p.lo - q.lo || q.hi - p.hi);
    let run = { ...spans[0]!, grown: false };
    const flush = (): void => {
      if (!run.grown) return;
      if (run.hi - run.lo >= Math.PI * 2 - angTol) {
        const g = run.x.geom;
        work.set(run.x.id, { ...run.x, geom: { kind: "circle", cx: g.cx, cy: g.cy, r: g.r, construction: "radius" } });
      } else {
        work.set(run.x.id, { ...run.x, geom: { ...run.x.geom, startRad: normalizeAngle(base + run.lo), endRad: normalizeAngle(base + run.hi) } });
      }
      combined += 1;
    };
    for (const next of spans.slice(1)) {
      if (next.hi <= run.hi + angTol) gone.add(next.x.id);
      else if (next.lo < run.hi - angTol ? options.partial : next.lo <= run.hi + angTol && options.endToEnd) {
        gone.add(next.x.id);
        run = { ...run, hi: next.hi, grown: true };
      } else {
        flush();
        run = { ...next, grown: false };
      }
    }
    flush();
  }

  const shapes = sheet.shapes.filter((s) => !gone.has(s.id)).map((s) => work.get(s.id) ?? s);
  const kept = order.filter((s) => !gone.has(s.id)).map((s) => s.id);
  return { sheet: { ...sheet, shapes }, deleted: gone.size, combined, kept };
}
