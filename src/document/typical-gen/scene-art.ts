import type { PathSeg, Prim } from "./geometry.ts";
import { symbolAsset } from "./symbols/index.ts";
import type { SceneArt } from "./scenes/types.ts";

/**
 * Crisp vector art in Schneider's outline box. The maker's line work (Axis
 * dimension drawings, symbols/camera-art.ts; drawn shapes for makers without
 * one, camera-shape-set.ts) is turned to the pose Schneider shows, then fitted
 * to the ink bounds of his raster: stretched to the box when it is the same
 * product (outline, size and position match his), kept in proportion against
 * the mounting face when the device is swapped for another product.
 */

type Pt = [number, number];

function bboxOf(segs: PathSeg[][]): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const ss of segs)
    for (const sg of ss)
      for (let i = 1; i + 1 < sg.length; i += 2) {
        const x = sg[i] as number;
        const y = sg[i + 1] as number;
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }
  return { x0, y0, x1, y1 };
}

function mapSegs(segs: PathSeg[], f: (x: number, y: number) => Pt): PathSeg[] {
  return segs.map((sg): PathSeg => {
    if (sg[0] === "Z") return sg;
    if (sg[0] === "C") {
      const [a, b] = f(sg[1], sg[2]);
      const [c, d] = f(sg[3], sg[4]);
      const [e, g] = f(sg[5], sg[6]);
      return ["C", a, b, c, d, e, g];
    }
    const [a, b] = f(sg[1], sg[2]);
    return [sg[0], a, b];
  });
}

/** The art `artId` placed in a scene art box. `same`: Schneider's own product (fit the box exactly). */
export function placeArt(artId: string, a: SceneArt, same: boolean, tag = "cameraArt"): Prim[] {
  const asset = symbolAsset(artId);
  const r = (a.rot * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  const turned = asset.prims.map((p) => mapSegs(p.segs, (x, y) => [x * c - y * s, x * s + y * c]));
  const b = bboxOf(turned);
  const bw = Math.max(b.x1 - b.x0, 1e-6);
  const bh = Math.max(b.y1 - b.y0, 1e-6);
  const [X, Y, W, H] = a.box;
  let sx = W / bw;
  let sy = H / bh;
  const ratio = sx / sy;
  if (!same || ratio > 1.3 || ratio < 1 / 1.3) sx = sy = Math.min(sx, sy);
  const w = bw * sx;
  const h = bh * sy;
  let ox = X + (W - w) / 2;
  let oy = Y + (H - h) / 2;
  if (a.hug === "left") ox = X;
  if (a.hug === "right") ox = X + W - w;
  if (a.hug === "top") oy = Y;
  if (a.hug === "bottom") oy = Y + H - h;
  return asset.prims.map((p, k): Prim => ({
    t: "path",
    segs: mapSegs(turned[k]!, (x, y) => [ox + (x - b.x0) * sx, oy + (y - b.y0) * sy]),
    w: p.w,
    fill: p.fill,
    dash: p.dash,
    ...(p.stroke ? { stroke: p.stroke } : {}),
    tag,
  }));
}
