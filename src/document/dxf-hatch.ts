import { arcPath, bulgePath, ellipsePath, smoothPath, type DxfPath, type DxfSeg, type Pt } from "./dxf-geom.ts";
import type { DxfTag } from "./dxf-tags.ts";

/**
 * A HATCH's boundary loops as outlines; the fill and its pattern are left out,
 * as a floor plan underlay shows walls by their edges. The loop layout follows
 * CADCraft v0.6.2 `crates/io/src/dxf_read.rs` (`hatch`: polyline loops and
 * line, arc, ellipse and spline edges), MIT OR Apache-2.0 (vendor/cadcraft/README.md).
 */

const DEG = Math.PI / 180;
/** A hostile file could claim millions of loops; no real hatch has this many. */
const MAX_COUNT = 100_000;

class Cursor {
  i: number;
  readonly tags: readonly DxfTag[];
  constructor(tags: readonly DxfTag[], start: number) {
    this.tags = tags;
    this.i = start;
  }
  /** The value when the next tag has this code (and steps past it), else the fallback. */
  take(code: number, fallback = 0): number {
    const tag = this.tags[this.i];
    if (!tag || tag.code !== code) return fallback;
    this.i += 1;
    const n = Number(tag.value);
    return Number.isFinite(n) ? n : fallback;
  }
  point(code: number): Pt {
    return { x: this.take(code), y: this.take(code + 10) };
  }
  count(code: number): number {
    return Math.min(MAX_COUNT, Math.max(0, Math.trunc(this.take(code))));
  }
}

function edgePath(c: Cursor, kind: number): DxfPath | null {
  if (kind === 1) {
    const a = c.point(10);
    const b = c.point(11);
    return { from: a, segs: [{ to: b }], closed: false };
  }
  if (kind === 2) {
    const center = c.point(10);
    const r = c.take(40);
    const s = c.take(50) * DEG;
    const e = c.take(51) * DEG;
    const ccw = c.take(73, 1) !== 0;
    return r > 0 ? (ccw ? arcPath(center, r, s, e) : arcPath(center, r, -e, -s)) : null;
  }
  if (kind === 3) {
    const center = c.point(10);
    const major = c.point(11);
    const ratio = c.take(40, 1);
    const s = c.take(50) * DEG;
    const e = c.take(51) * DEG;
    const ccw = c.take(73, 1) !== 0;
    const minor = { x: -major.y * ratio, y: major.x * ratio };
    let [t0, t1] = ccw ? [s, e] : [-e, -s];
    while (t1 <= t0 + 1e-12) t1 += 2 * Math.PI;
    return Math.hypot(major.x, major.y) > 0 ? ellipsePath(center, major, minor, t0, t1) : null;
  }
  if (kind === 4) {
    c.take(94);
    const rational = c.take(73) !== 0;
    c.take(74);
    const knots = c.count(95);
    const controls = c.count(96);
    for (let k = 0; k < knots; k += 1) c.take(40);
    const pts: Pt[] = [];
    for (let k = 0; k < controls; k += 1) {
      pts.push(c.point(10));
      if (rational) c.take(42);
    }
    const fits = c.count(97);
    const fit: Pt[] = [];
    for (let k = 0; k < fits; k += 1) fit.push(c.point(11));
    c.point(12);
    c.point(13);
    return smoothPath(fit.length >= 2 ? fit : pts, false);
  }
  return null;
}

/** Join a loop's edges into one outline when they meet end to end. */
function joined(edges: readonly DxfPath[]): DxfPath[] {
  if (edges.length < 2) return edges.slice();
  const segs: DxfSeg[] = [];
  let at = edges[0]!.from;
  for (const edge of edges) {
    if (Math.hypot(edge.from.x - at.x, edge.from.y - at.y) > 1e-6) return edges.slice();
    segs.push(...edge.segs);
    at = edge.segs[edge.segs.length - 1]?.to ?? at;
  }
  return [{ from: edges[0]!.from, segs, closed: true }];
}

export function hatchPaths(tags: readonly DxfTag[], mirror: boolean): DxfPath[] {
  const start = tags.findIndex((tag) => tag.code === 91);
  if (start < 0) return [];
  const c = new Cursor(tags, start);
  const loops = c.count(91);
  const out: DxfPath[] = [];
  for (let l = 0; l < loops && c.i < tags.length; l += 1) {
    const flags = c.take(92);
    if ((flags & 2) !== 0) {
      const bulged = c.take(72) !== 0;
      const closed = c.take(73, 1) !== 0;
      const n = c.count(93);
      const verts: { x: number; y: number; bulge: number }[] = [];
      for (let k = 0; k < n; k += 1) {
        const p = c.point(10);
        verts.push({ x: p.x, y: p.y, bulge: bulged ? c.take(42) : 0 });
      }
      const path = bulgePath(verts, closed || verts.length > 2);
      if (path) out.push(path);
    } else {
      const n = c.count(93);
      const edges: DxfPath[] = [];
      for (let k = 0; k < n; k += 1) {
        const path = edgePath(c, c.take(72));
        if (path) edges.push(path);
      }
      out.push(...joined(edges));
    }
    // The boundary's source objects.
    const sources = c.count(97);
    for (let k = 0; k < sources; k += 1) if (c.tags[c.i]?.code === 330) c.i += 1;
  }
  if (!mirror) return out;
  const flip = (p: Pt): Pt => ({ x: -p.x, y: p.y });
  return out.map((p) => ({ from: flip(p.from), closed: p.closed, segs: p.segs.map((s) => (s.c1 && s.c2 ? { to: flip(s.to), c1: flip(s.c1), c2: flip(s.c2) } : { to: flip(s.to) })) }));
}
