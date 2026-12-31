/**
 * Shapes a DXF floor plan turns into: open or closed paths of straight pieces and cubic
 * curves, and words. Cubic curves stay curves under any block transform (a stretched or
 * mirrored INSERT), so an arc in a block lands right without a special case. The bulge,
 * ellipse and spline maths follow CADCraft v0.6.2 `crates/geom` (PolyVertex bulge arcs,
 * Ellipse, Spline::eval), MIT OR Apache-2.0 (vendor/cadcraft/README.md).
 */

export type Pt = { readonly x: number; readonly y: number };
/** A piece to `to`: straight, or a cubic curve when it has both controls. */
export type DxfSeg = { readonly to: Pt; readonly c1?: Pt; readonly c2?: Pt };
export type DxfPath = { readonly from: Pt; readonly segs: readonly DxfSeg[]; readonly closed: boolean; /** The DXF layer it is drawn on, as the file names it. */ readonly layer?: string };
export type DxfText = {
  readonly at: Pt;
  /** Capital height, drawing units, as DXF stores it. */
  readonly height: number;
  /** Radians, counterclockwise from +x. */
  readonly rotation: number;
  readonly lines: readonly string[];
  readonly h: "left" | "center" | "right";
  readonly v: "baseline" | "bottom" | "middle" | "top";
  readonly widthFactor: number;
  /** MTEXT's box width for wrapping; 0 keeps each line whole. */
  readonly wrap: number;
  /** Baseline to baseline, as a multiple of the height. */
  readonly spacing: number;
  /** Each line's own height as a share of `height`, when the words change size part way. */
  readonly sizes?: readonly number[];
  /** Words set to run `across` units (TEXT Aligned and Fit): Aligned grows as tall as it gets wide, Fit only widens. */
  readonly fit?: { readonly across: number; readonly tall: boolean };
  /** The DXF layer it is drawn on, as the file names it. */
  readonly layer?: string;
};

/** x' = a x + c y + e, y' = b x + d y + f. */
export type Affine = readonly [number, number, number, number, number, number];
export const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];

export function apply(m: Affine, p: Pt): Pt {
  return { x: m[0] * p.x + m[2] * p.y + m[4], y: m[1] * p.x + m[3] * p.y + m[5] };
}

/** `m` after `n`: a point goes through n first. */
export function compose(m: Affine, n: Affine): Affine {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export const translate = (x: number, y: number): Affine => [1, 0, 0, 1, x, y];
export const scaleBy = (x: number, y: number): Affine => [x, 0, 0, y, 0, 0];
export const rotate = (r: number): Affine => [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0];

export function transformPath(m: Affine, path: DxfPath): DxfPath {
  return {
    from: apply(m, path.from),
    closed: path.closed,
    segs: path.segs.map((s) => (s.c1 && s.c2 ? { to: apply(m, s.to), c1: apply(m, s.c1), c2: apply(m, s.c2) } : { to: apply(m, s.to) })),
  };
}

export function transformText(m: Affine, text: DxfText): DxfText {
  const dir = { x: m[0] * Math.cos(text.rotation) + m[2] * Math.sin(text.rotation), y: m[1] * Math.cos(text.rotation) + m[3] * Math.sin(text.rotation) };
  const up = { x: -m[0] * Math.sin(text.rotation) + m[2] * Math.cos(text.rotation), y: -m[1] * Math.sin(text.rotation) + m[3] * Math.cos(text.rotation) };
  const across = Math.hypot(dir.x, dir.y) || 1;
  const tall = Math.hypot(up.x, up.y) || 1;
  const sized = { ...text, at: apply(m, text.at), height: text.height * tall, widthFactor: text.widthFactor * (across / tall), wrap: text.wrap * across, ...(text.fit ? { fit: { ...text.fit, across: text.fit.across * across } } : {}) };
  if (dir.x * up.y - dir.y * up.x >= 0) return { ...sized, rotation: Math.atan2(dir.y, dir.x) };
  return { ...sized, ...readableMirror(Math.atan2(dir.y, dir.x), Math.atan2(-up.x, up.y), text) };
}

/**
 * Words in a mirrored block stay readable, and cover the spot their mirror image
 * would: keep the run and hang them below it (a block flipped top to bottom), or
 * keep which way is up and run them back from the anchor (flipped side to side),
 * whichever leaves them nearer upright.
 */
export function readableMirror(run: number, upright: number, text: Pick<DxfText, "h" | "v">): Pick<DxfText, "rotation" | "h" | "v"> {
  if (Math.cos(run) >= Math.cos(upright) - 1e-9) {
    const v = text.v === "top" ? "baseline" : text.v === "middle" ? "middle" : "top";
    return { rotation: run, h: text.h, v };
  }
  return { rotation: upright, h: text.h === "left" ? "right" : text.h === "right" ? "left" : "center", v: text.v };
}

/**
 * Cubic pieces of an ellipse in its own frame from parameter t0 to t1 (radians, either way round):
 * p(t) = center + major cos t + minor sin t. A circle has major (r, 0) and minor (0, r).
 */
export function ellipsePath(center: Pt, major: Pt, minor: Pt, t0: number, t1: number): DxfPath {
  const sweep = t1 - t0;
  const n = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9));
  const step = sweep / n;
  const k = (4 / 3) * Math.tan(step / 4);
  const at = (c: number, s: number): Pt => ({ x: center.x + major.x * c + minor.x * s, y: center.y + major.y * c + minor.y * s });
  const segs: DxfSeg[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = t0 + i * step;
    const b = a + step;
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    segs.push({ c1: at(ca - k * sa, sa + k * ca), c2: at(cb + k * sb, sb - k * cb), to: at(cb, sb) });
  }
  const full = Math.abs(Math.abs(sweep) - 2 * Math.PI) < 1e-9;
  return { from: at(Math.cos(t0), Math.sin(t0)), segs, closed: full };
}

/** Counterclockwise arc from a0 to a1 (radians). */
export function arcPath(center: Pt, r: number, a0: number, a1: number): DxfPath {
  let end = a1;
  while (end <= a0 + 1e-12) end += 2 * Math.PI;
  return ellipsePath(center, { x: r, y: 0 }, { x: 0, y: r }, a0, end);
}

/** The arc a bulge draws from a to b: bulge is tan(included angle / 4), negative for clockwise. */
export function bulgeSegs(a: Pt, b: Pt, bulge: number): DxfSeg[] {
  const chord = Math.hypot(b.x - a.x, b.y - a.y);
  if (Math.abs(bulge) < 1e-12 || chord < 1e-12) return [{ to: b }];
  const theta = 4 * Math.atan(bulge);
  const r = chord / (2 * Math.sin(theta / 2));
  // The centre sits on the chord's bisector, toward the arc's inside.
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const d = r * Math.cos(theta / 2);
  const nx = -(b.y - a.y) / chord;
  const ny = (b.x - a.x) / chord;
  const center = { x: mx + nx * d, y: my + ny * d };
  const a0 = Math.atan2(a.y - center.y, a.x - center.x);
  const rr = Math.abs(r);
  const arc = ellipsePath(center, { x: rr, y: 0 }, { x: 0, y: rr }, a0, a0 + theta);
  // End exactly on the next vertex, so a closed outline closes.
  const segs = arc.segs.slice();
  const last = segs[segs.length - 1]!;
  segs[segs.length - 1] = { ...last, to: b };
  return segs;
}

export type BulgeVertex = { readonly x: number; readonly y: number; readonly bulge: number };

/** A polyline with bulges as one path. */
export function bulgePath(verts: readonly BulgeVertex[], closed: boolean): DxfPath | null {
  if (verts.length < 2 && !(closed && verts.length === 1)) return null;
  const segs: DxfSeg[] = [];
  const count = closed ? verts.length : verts.length - 1;
  for (let i = 0; i < count; i += 1) {
    const a = verts[i]!;
    const b = verts[(i + 1) % verts.length]!;
    segs.push(...bulgeSegs(a, { x: b.x, y: b.y }, a.bulge));
  }
  return { from: { x: verts[0]!.x, y: verts[0]!.y }, segs, closed };
}

/** A smooth path through points (Catmull-Rom as cubic pieces), so a sampled curve snaps as a curve. */
export function smoothPath(points: readonly Pt[], closed: boolean): DxfPath | null {
  const pts = points.filter((p, i) => i === 0 || Math.hypot(p.x - points[i - 1]!.x, p.y - points[i - 1]!.y) > 1e-12);
  if (pts.length < 2) return null;
  const n = pts.length;
  const get = (i: number): Pt => (closed ? pts[((i % n) + n) % n]! : pts[Math.min(n - 1, Math.max(0, i))]!);
  const segs: DxfSeg[] = [];
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i += 1) {
    const [p0, p1, p2, p3] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    segs.push({ c1: { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }, c2: { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }, to: p2 });
  }
  return { from: pts[0]!, segs, closed };
}

/** Every point and control of a path: the curve stays inside them. */
export function pathPoints(path: DxfPath): Pt[] {
  const out: Pt[] = [path.from];
  for (const s of path.segs) {
    if (s.c1 && s.c2) out.push(s.c1, s.c2);
    out.push(s.to);
  }
  return out;
}
