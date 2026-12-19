import { TEXT, WEIGHT, pt, type Box, type Prim } from "./geometry.ts";
import { anchorAt, placeSymbol, symbolAsset, type Placement } from "./symbols/index.ts";
import type { PathSeg } from "./symbols/types.ts";

/**
 * Drawing helpers for the camera mounting views (camera-view.ts): manufacturer
 * art placed at view scale, hatches for slabs and walls, clipping art at a
 * ceiling or wall face, and the italic surface words Schneider writes.
 */

/** Art placed at real size times `scale` (paper inches per real inch). */
export function art(id: string, x: number, y: number, scale: number, o: Omit<Placement, "scale"> = {}): Prim[] {
  return placeSymbol(id, x, y, { ...o, scale, tag: o.tag ?? `art:${id}` });
}

/** Where an art anchor lands. `min`/`max` give the corners of the art's ink box. */
export function artAnchor(id: string, name: string, x: number, y: number, scale: number, o: Omit<Placement, "scale"> = {}): [number, number] {
  return anchorAt(id, name, x, y, { ...o, scale });
}

export function hasAnchor(id: string, name: string): boolean {
  return !!symbolAsset(id).anchors[name];
}

/** Ink box of placed art, from its min/max anchors (any quarter turn). */
export function artBox(id: string, x: number, y: number, scale: number, o: Omit<Placement, "scale"> = {}): Box {
  const a = artAnchor(id, "min", x, y, scale, o);
  const b = artAnchor(id, "max", x, y, scale, o);
  const x0 = Math.min(a[0], b[0]);
  const y0 = Math.min(a[1], b[1]);
  return { x: x0, y: y0, w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) };
}

/** Real-size width and height of an art (before turning). */
export function artSize(id: string): { w: number; h: number } {
  const a = symbolAsset(id).anchors;
  return { w: a.max![0] - a.min![0], h: a.max![1] - a.min![1] };
}

/**
 * Keep only the part of each path on one side of a line (y = c, or x = c):
 * a dome below the ceiling face, a sensor in front of the wall. Straight
 * pieces are cut exactly; curves that cross are split into short lines.
 */
export function clipAt(prims: Prim[], axis: "x" | "y", c: number, keep: "less" | "more"): Prim[] {
  const v = (x: number, y: number) => (axis === "y" ? y : x);
  const ok = (x: number, y: number) => (keep === "more" ? v(x, y) >= c - 1e-9 : v(x, y) <= c + 1e-9);
  const cut = (x1: number, y1: number, x2: number, y2: number): [number, number] => {
    const t = (c - v(x1, y1)) / (v(x2, y2) - v(x1, y1));
    return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
  };
  return prims.flatMap((p): Prim[] => {
    if (p.t !== "path") return [p];
    const out: PathSeg[] = [];
    let cur: [number, number] = [0, 0];
    let pen = false;
    const lineTo = (x: number, y: number) => {
      const a = ok(cur[0], cur[1]);
      const b = ok(x, y);
      if (a && b) {
        if (!pen) out.push(["M", cur[0], cur[1]]);
        out.push(["L", x, y]);
        pen = true;
      } else if (a !== b) {
        const m = cut(cur[0], cur[1], x, y);
        if (a) {
          if (!pen) out.push(["M", cur[0], cur[1]]);
          out.push(["L", m[0], m[1]]);
          pen = false;
        } else {
          out.push(["M", m[0], m[1]], ["L", x, y]);
          pen = true;
        }
      } else pen = false;
      cur = [x, y];
    };
    let start = cur;
    for (const s of p.segs) {
      if (s[0] === "M") { cur = start = [s[1], s[2]]; pen = false; }
      else if (s[0] === "L") lineTo(s[1], s[2]);
      else if (s[0] === "Z") lineTo(start[0], start[1]);
      else {
        const [x0, y0] = cur;
        const all = [[x0, y0], [s[1], s[2]], [s[3], s[4]], [s[5], s[6]]].every(([x, y]) => ok(x!, y!));
        if (all) {
          if (!pen) out.push(["M", x0, y0]);
          out.push(s);
          pen = true;
          cur = [s[5], s[6]];
          continue;
        }
        for (let k = 1; k <= 8; k++) {
          const t = k / 8, u = 1 - t;
          lineTo(u * u * u * x0 + 3 * u * u * t * s[1] + 3 * u * t * t * s[3] + t * t * t * s[5], u * u * u * y0 + 3 * u * u * t * s[2] + 3 * u * t * t * s[4] + t * t * t * s[6]);
        }
      }
    }
    return out.length ? [{ ...p, segs: out }] : [];
  });
}

/** 45 degree hatch inside a box (SE-011's slab pattern, 6 pt pitch); `cross` adds the other diagonal (stone). */
export function hatch(b: Box, tag: string, pitch = pt(6), cross = false): Prim[] {
  const out: Prim[] = [];
  const dirs = cross ? [1, -1] : [1];
  for (const d of dirs) {
    for (let k = -b.h + pitch / 2; k < b.w; k += pitch) {
      // A 45 degree run across the box's full height, cut to the box.
      const a: [number, number] = d > 0 ? [b.x + k, b.y + b.h] : [b.x + k, b.y];
      const z: [number, number] = d > 0 ? [b.x + k + b.h, b.y] : [b.x + k + b.h, b.y + b.h];
      const s = clipSeg(a, z, b);
      if (s) out.push({ t: "line", x1: s[0], y1: s[1], x2: s[2], y2: s[3], w: cross ? 0.35 : 0.55, tag });
    }
  }
  return out;
}

/** Liang-Barsky: the part of a segment inside a box, or null. */
export function clipSeg(a: [number, number], z: [number, number], b: Box): [number, number, number, number] | null {
  let t0 = 0, t1 = 1;
  const dx = z[0] - a[0], dy = z[1] - a[1];
  const edges: [number, number][] = [[-dx, a[0] - b.x], [dx, b.x + b.w - a[0]], [-dy, a[1] - b.y], [dy, b.y + b.h - a[1]]];
  for (const [p, q] of edges) {
    if (Math.abs(p) < 1e-12) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  if (t1 - t0 < 1e-6) return null;
  return [a[0] + t0 * dx, a[1] + t0 * dy, a[0] + t1 * dx, a[1] + t1 * dy];
}

/** Italic bold surface words ("Ceiling Slab", "Finished Ceiling"), Schneider's camera sheet style. */
export function surfaceWords(x: number, y: number, s: string, rot?: number, anchor: "start" | "middle" | "end" = "start"): Prim {
  return { t: "text", x, y, s, size: TEXT.body, bold: true, italic: true, anchor, ...(rot ? { rot } : {}), tag: "surface" };
}

/** A plain box in section (junction box, back box, outlet), 0.5 pt. */
export function boxRect(x: number, y: number, w: number, h: number, tag: string): Prim {
  return { t: "rect", x, y, w, h, sw: WEIGHT.box, tag };
}

/** A cable in a view: a smooth run through the given points (Schneider's 0.5 pt cord). */
export function cord(pts: [number, number][], tag = "cord"): Prim {
  const segs: PathSeg[] = [["M", pts[0]![0], pts[0]![1]]];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!;
    const [bx, by] = pts[i]!;
    const mx = (ax + bx) / 2;
    segs.push(["C", mx, ay, mx, by, bx, by]);
  }
  return { t: "path", segs, w: WEIGHT.box, tag };
}
