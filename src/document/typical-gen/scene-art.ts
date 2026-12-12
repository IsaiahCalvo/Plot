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

/**
 * Where a part joins the one it hangs from: a cap's or bracket's camera seat,
 * a pole mount's arm face, an arm's thread. The camera seat comes first: an
 * L-bracket (ACC-MNT-LBRAC-1) has both, and its dome hangs under the plate.
 */
const JOINS = ["camera", "arm", "thread"] as const;

/**
 * Swapped parts as one mounting stack at their real sizes (TypicalSpec.sceneStack):
 * the first part fills its box (`a`, turned `a.rot`, kept in proportion and
 * hugging its mounting face); each next part, unturned, puts its origin on the
 * join of the part before, at the same scale. Arts are stored in real inches,
 * so a pendant cap lands on the arm's 1.5 in NPT thread and the camera under
 * the cap, as Verkada's install guides show them.
 */
export function placeStack(arts: string[], a: SceneArt, tag = "cameraArt"): Prim[] {
  const first = symbolAsset(arts[0]!);
  const r = (a.rot * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  const turn = (x: number, y: number): Pt => [x * c - y * s, x * s + y * c];
  const b = bboxOf(first.prims.map((p) => mapSegs(p.segs, turn)));
  const [X, Y, W, H] = a.box;
  const k = Math.min(W / Math.max(b.x1 - b.x0, 1e-6), H / Math.max(b.y1 - b.y0, 1e-6));
  let ox = X + (W - (b.x1 - b.x0) * k) / 2;
  let oy = Y + (H - (b.y1 - b.y0) * k) / 2;
  if (a.hug === "left") ox = X;
  if (a.hug === "right") ox = X + W - (b.x1 - b.x0) * k;
  if (a.hug === "top") oy = Y;
  if (a.hug === "bottom") oy = Y + H - (b.y1 - b.y0) * k;
  let at = (x: number, y: number): Pt => {
    const [tx, ty] = turn(x, y);
    return [ox + (tx - b.x0) * k, oy + (ty - b.y0) * k];
  };
  const out: Prim[] = [];
  arts.forEach((id, i) => {
    const asset = symbolAsset(id);
    if (i > 0) {
      const prev = symbolAsset(arts[i - 1]!);
      const join = JOINS.find((j) => prev.anchors[j]);
      const [jx, jy] = join ? at(...prev.anchors[join]!) : at(0, 0);
      at = (x: number, y: number): Pt => [jx + x * k, jy + y * k];
    }
    for (const p of asset.prims) out.push({ t: "path", segs: mapSegs(p.segs, at), w: p.w, fill: p.fill, dash: p.dash, ...(p.stroke ? { stroke: p.stroke } : {}), tag });
  });
  return out;
}
