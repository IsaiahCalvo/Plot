import { arcPath, bulgePath, ellipsePath, type BulgeVertex, type DxfPath, type DxfText } from "./dxf-geom.ts";
import { hatchPaths } from "./dxf-hatch.ts";
import { splinePath } from "./dxf-spline.ts";
import { Tags, type DxfTag } from "./dxf-tags.ts";
import { mtextOf, textOf } from "./dxf-text.ts";

/**
 * One DXF entity's lines and words in its own coordinates (model space, or its
 * block's). Ported from CADCraft v0.6.2 `crates/io/src/dxf_read.rs` (`entity`:
 * the LINE, CIRCLE, ARC, ELLIPSE, LWPOLYLINE, SOLID and LEADER arms, with their
 * mirrored-OCS rules), MIT OR Apache-2.0 (vendor/cadcraft/README.md). POLYLINE
 * and INSERT take the records after them, so dxf-read.ts walks those.
 */

export type DxfShapes = { readonly paths: DxfPath[]; readonly texts: DxfText[] };

/** A 2D entity drawn in the OCS of extrusion (0, 0, -1): its x runs the other way in the world. */
export function mirroredOcs(t: Tags): boolean {
  return t.num(230, 1) < 0;
}

const DEG = Math.PI / 180;

function lwVertices(tags: readonly DxfTag[], mirror: boolean): BulgeVertex[] {
  const out: { x: number; y: number; bulge: number }[] = [];
  for (const tag of tags) {
    const n = Number(tag.value);
    const v = Number.isFinite(n) ? n : 0;
    if (tag.code === 10) out.push({ x: mirror ? -v : v, y: 0, bulge: 0 });
    else if (tag.code === 20 && out.length > 0) out[out.length - 1]!.y = v;
    else if (tag.code === 42 && out.length > 0) out[out.length - 1]!.bulge = mirror ? -v : v;
  }
  return out;
}

/** A POLYLINE's VERTEX records as one path; meshes and spline frames draw nothing. */
export function polylinePath(head: Tags, vertices: readonly Tags[]): DxfPath | null {
  const flags = head.int(70);
  if ((flags & (16 | 64)) !== 0) return null;
  const mirror = (flags & 8) === 0 && mirroredOcs(head);
  const verts: BulgeVertex[] = [];
  for (const v of vertices) {
    // 16: a spline's frame point, not on the line.
    if ((v.int(70) & 16) !== 0) continue;
    const x = v.num(10);
    verts.push({ x: mirror ? -x : x, y: v.num(20), bulge: (mirror ? -1 : 1) * v.num(42) });
  }
  return bulgePath(verts, (flags & 1) !== 0);
}

/** The shapes of one plain entity, or null for a kind Plot does not draw. */
export function entityShapes(type: string, tags: readonly DxfTag[]): DxfShapes | null {
  const t = new Tags(tags);
  const mirror = mirroredOcs(t);
  const mx = (x: number): number => (mirror ? -x : x);
  const one = (path: DxfPath | null): DxfShapes => ({ paths: path ? [path] : [], texts: [] });
  switch (type) {
    case "LINE":
      return one({ from: { x: t.num(10), y: t.num(20) }, segs: [{ to: { x: t.num(11), y: t.num(21) } }], closed: false });
    case "CIRCLE": {
      const r = Math.abs(t.num(40, 1));
      return r > 0 ? one(ellipsePath({ x: mx(t.num(10)), y: t.num(20) }, { x: r, y: 0 }, { x: 0, y: r }, 0, 2 * Math.PI)) : null;
    }
    case "ARC": {
      const r = Math.abs(t.num(40, 1));
      if (!(r > 0)) return null;
      let a0 = t.num(50) * DEG;
      let a1 = t.num(51, 360) * DEG;
      // Mirrored OCS: the angles run the other way round.
      if (mirror) [a0, a1] = [Math.PI - a1, Math.PI - a0];
      return one(arcPath({ x: mx(t.num(10)), y: t.num(20) }, r, a0, a1));
    }
    case "ELLIPSE": {
      const major = { x: t.num(11), y: t.num(21) };
      const ratio = Math.min(1, Math.max(1e-9, t.num(40, 1)));
      // The minor axis is extrusion x major: under (0, 0, -1) it points the other way.
      const side = mirror ? -1 : 1;
      const minor = { x: -major.y * ratio * side, y: major.x * ratio * side };
      const t0 = t.num(41, 0);
      let t1 = t.num(42, 2 * Math.PI);
      while (t1 <= t0 + 1e-12) t1 += 2 * Math.PI;
      if (t1 - t0 > 2 * Math.PI) t1 = t0 + 2 * Math.PI;
      if (Math.hypot(major.x, major.y) === 0) return null;
      return one(ellipsePath({ x: t.num(10), y: t.num(20) }, major, minor, t0, t1));
    }
    case "LWPOLYLINE":
      return one(bulgePath(lwVertices(tags, mirror), (t.int(70) & 1) !== 0));
    case "SPLINE":
      return one(splinePath(t));
    case "SOLID":
    case "TRACE": {
      // Corners go 1, 2, 4, 3 round the outline (DXF's bow-tie order).
      const p = (code: number) => ({ x: mx(t.num(code)), y: t.num(code + 10) });
      const c4 = t.has(13) ? p(13) : p(12);
      return one({ from: p(10), segs: [{ to: p(11) }, { to: c4 }, { to: p(12) }], closed: true });
    }
    case "LEADER": {
      const pts = t.points(10);
      if (pts.length < 2) return null;
      return one({ from: pts[0]!, segs: pts.slice(1).map((to) => ({ to })), closed: false });
    }
    case "HATCH":
      return { paths: hatchPaths(tags, mirror), texts: [] };
    case "TEXT":
    case "ATTRIB": {
      // An invisible attribute (flag 1) never shows.
      if (type === "ATTRIB" && (t.int(70) & 1) !== 0) return null;
      const text = textOf(t, mirror);
      return text ? { paths: [], texts: [text] } : null;
    }
    case "MTEXT": {
      const text = mtextOf(t, mirror);
      return text ? { paths: [], texts: [text] } : null;
    }
    default:
      return null;
  }
}
