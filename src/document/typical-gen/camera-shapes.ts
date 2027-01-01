import type { PathSeg, SymbolAsset, SymbolPrim } from "./symbols/types.ts";

/**
 * Camera and mount line art drawn from the maker's published dimensions, for
 * products whose maker publishes no vector dimension drawing we can lift
 * (Verkada, i-PRO, Hanwha, and Axis parts not yet downloaded). Real inches,
 * same convention as symbols/camera-art.ts: origin on the mounting face, the
 * body hanging down (+y); wall mounts sit on a wall at x = 0 and reach left
 * (-x). Outline 0.25 pt, detail 0.18 pt; line work only, no fill.
 */

const OUT = 0.25;
const DETAIL = 0.18;
const K = 0.5523; // cubic handle for a quarter ellipse

class Pen {
  segs: PathSeg[] = [];
  M(x: number, y: number) { this.segs.push(["M", x, y]); return this; }
  L(x: number, y: number) { this.segs.push(["L", x, y]); return this; }
  C(a: number, b: number, c: number, d: number, e: number, f: number) { this.segs.push(["C", a, b, c, d, e, f]); return this; }
  Z() { this.segs.push(["Z"]); return this; }
  rect(x: number, y: number, w: number, h: number) { return this.M(x, y).L(x + w, y).L(x + w, y + h).L(x, y + h).Z(); }
  /** Lower half of an ellipse hanging from y: (cx - rx, y) round to (cx + rx, y). */
  bowl(cx: number, y: number, rx: number, ry: number, up = false) {
    const s = up ? -1 : 1;
    return this.M(cx - rx, y)
      .C(cx - rx, y + s * K * ry, cx - K * rx, y + s * ry, cx, y + s * ry)
      .C(cx + K * rx, y + s * ry, cx + rx, y + s * K * ry, cx + rx, y);
  }
  /** Trapezoid band from y0 (width w0) to y1 (width w1), centerd on x = 0. */
  band(y0: number, w0: number, y1: number, w1: number) { return this.M(-w0 / 2, y0).L(w0 / 2, y0).L(w1 / 2, y1).L(-w1 / 2, y1).Z(); }
}

function asset(source: string, outline: Pen, detail: Pen, anchors: Record<string, [number, number]> = {}): SymbolAsset {
  const prims: SymbolPrim[] = [{ t: "path", segs: outline.segs, w: OUT }];
  if (detail.segs.length) prims.push({ t: "path", segs: detail.segs, w: DETAIL });
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of prims) for (const s of p.segs) for (let i = 1; i + 1 < s.length; i += 2) xs.push(s[i] as number), ys.push(s[i + 1] as number);
  return { source, anchors: { min: [Math.min(...xs), Math.min(...ys)], max: [Math.max(...xs), Math.max(...ys)], ...anchors }, prims };
}

/** Fixed dome or mini dome: base, a band line, trim ring, then the dome bubble. */
export function dome(source: string, d: number, h: number, domeD = d * 0.62): SymbolAsset {
  const base = h * 0.48;
  const o = new Pen().band(0, d, base, d * 0.94);
  o.bowl(0, base + 0.12, domeD / 2, h - base - 0.12);
  const t = new Pen().M(-d * 0.485, base * 0.55).L(d * 0.485, base * 0.55).rect(-domeD * 0.56, base, domeD * 1.12, 0.12);
  return asset(source, o, t, { lens: [0, h * 0.8] });
}

/** Fisheye: a low disc with a small lens at its center. */
export function fisheye(source: string, d: number, h: number): SymbolAsset {
  const body = h * 0.82;
  const o = new Pen().band(0, d, body, d * 0.82).bowl(0, body, d * 0.13, h - body);
  const t = new Pen().M(-d * 0.47, body * 0.45).L(d * 0.47, body * 0.45);
  return asset(source, o, t, { lens: [0, h * 0.9] });
}

/** Multi-sensor (or dual-sensor): one wide housing with `heads` lens bubbles seen from the side. */
export function multiSensor(source: string, d: number, h: number, heads: number): SymbolAsset {
  const body = h * 0.55;
  const o = new Pen().band(0, d, body, d * 0.95);
  const pitch = (d * 0.84) / heads;
  const t = new Pen().M(-d * 0.48, body * 0.5).L(d * 0.48, body * 0.5);
  for (let i = 0; i < heads; i++) {
    const cx = -d * 0.42 + pitch * (i + 0.5);
    o.bowl(cx, body, pitch * 0.42, h - body);
    t.M(cx - pitch * 0.18, body + (h - body) * 0.45).L(cx + pitch * 0.18, body + (h - body) * 0.45);
  }
  return asset(source, o, t, { lens: [0, body + (h - body) / 2] });
}

/**
 * Bullet on its bracket. `wall`: plate on top (it turns onto the wall), neck,
 * body down the axis with the sun shield along one side. `standing`: plate at
 * the bottom (y = 0 up), body level on top, as on a canopy or door top.
 */
export function bullet(source: string, len: number, dia: number, plate: number, pose: "wall" | "standing" = "wall"): SymbolAsset {
  const neck = dia * 0.9;
  const o = new Pen();
  const t = new Pen();
  if (pose === "wall") {
    o.rect(-plate / 2, 0, plate, 0.4).rect(-dia * 0.2, 0.4, dia * 0.4, neck);
    const y0 = 0.4 + neck;
    o.rect(-dia / 2, y0, dia, len * 0.82).band(y0 + len * 0.82, dia * 0.9, y0 + len, dia * 0.9);
    t.M(dia / 2 + 0.25, y0 - 0.3).L(dia / 2 + 0.25, y0 + len + 0.4).M(-dia / 2, y0 + len * 0.25).L(dia / 2, y0 + len * 0.25);
    return asset(source, o, t, { lens: [0, y0 + len] });
  }
  o.rect(-plate / 2, -0.4, plate, 0.4).rect(-dia * 0.2, -0.4 - neck, dia * 0.4, neck);
  const yb = -0.4 - neck;
  o.rect(-len * 0.3, yb - dia, len * 0.85, dia).rect(len * 0.55, yb - dia * 0.95, len * 0.12, dia * 0.9);
  t.M(-len * 0.35, yb - dia - 0.25).L(len * 0.72, yb - dia - 0.25).M(-len * 0.1, yb - dia).L(-len * 0.1, yb);
  return asset(source, o, t, { lens: [len * 0.67, yb - dia / 2] });
}

/**
 * PTZ dome without its pendant cap: a short collar on top (y = 0, where the
 * cap locks on), the drum-shaped pan housing, then the tilt dome hanging under it.
 */
export function ptz(source: string, d: number, h: number): SymbolAsset {
  const collar = h * 0.1;
  const drum = h * 0.58;
  const o = new Pen().rect(-d * 0.28, 0, d * 0.56, collar).band(collar, d * 0.8, collar + drum, d);
  o.bowl(0, collar + drum, d * 0.42, h - collar - drum);
  const t = new Pen().M(-d * 0.45, collar + drum * 0.55).L(d * 0.45, collar + drum * 0.55).rect(-d * 0.46, collar + drum - 0.12, d * 0.92, 0.12);
  t.rect(-d * 0.09, collar + drum + (h - collar - drum) * 0.35, d * 0.18, (h - collar - drum) * 0.3);
  return asset(source, o, t, { lens: [0, h * 0.85] });
}

/** Modular or split sensor head (pinhole, elevator lens): a short cylinder, lens at its end. */
export function sensorHead(source: string, dia: number, len: number): SymbolAsset {
  const o = new Pen().rect(-dia / 2, 0, dia, len);
  const t = new Pen().M(-dia / 2, len * 0.3).L(dia / 2, len * 0.3).rect(-dia * 0.25, len - 0.02, dia * 0.5, 0.02);
  return asset(source, o, t, { lens: [0, len] });
}

/** Pendant cap: threaded neck on top (y = 0), cap flaring to the camera below. */
export function pendantCap(source: string, d: number, h: number, neck = 1.4): SymbolAsset {
  const n = h * 0.3;
  const o = new Pen().rect(-neck / 2, 0, neck, n).band(n, d * 0.62, h, d);
  const t = new Pen().M(-d * 0.45, h * 0.82).L(d * 0.45, h * 0.82);
  return asset(source, o, t, { camera: [0, h] });
}

/** Recessed ceiling mount: y = 0 is the ceiling face; the trim ring below it, the can above (-y). */
export function recessedCan(source: string, d: number, h: number, trim: number): SymbolAsset {
  const o = new Pen().rect(-trim / 2, 0, trim, 0.3).rect(-d / 2, -h, d, h);
  const t = new Pen().M(-d / 2 - 0.6, -0.35).L(-d / 2, -h * 0.6).M(d / 2 + 0.6, -0.35).L(d / 2, -h * 0.6).M(-d / 2, -h * 0.85).L(d / 2, -h * 0.85);
  return asset(source, o, t, { camera: [0, 0.3] });
}

/** Wall arm: wall plate at x = 0 (on a wall to the right), arm reaching left, thread down at its end. */
export function wallArm(source: string, reach: number, h: number, plate: number): SymbolAsset {
  const o = new Pen().rect(-0.35, -plate / 2, 0.35, plate);
  o.M(-0.35, -h / 2).L(-reach, -h / 2).L(-reach, h * 0.3).L(-0.35, h / 2);
  const tx = -reach + 1.2;
  o.rect(tx - 0.7, h * 0.3 - 0.05, 1.4, 0.75);
  const t = new Pen().M(-reach + 0.3, -h / 2).L(-reach + 0.3, h * 0.3);
  for (let y = h * 0.3 + 0.15; y < h * 0.3 + 0.7; y += 0.15) t.M(tx - 0.7, y).L(tx + 0.7, y);
  return asset(source, o, t, { thread: [tx, h * 0.3 + 0.7] });
}

/** Corner or pole bracket in side view: a box on the wall or pole at x = 0, the arm fixes at its left face. */
export function bracket(source: string, w: number, h: number, kind: "corner" | "pole"): SymbolAsset {
  const o = new Pen().rect(-w, -h / 2, w, h);
  const t = new Pen();
  if (kind === "corner") t.M(-w * 0.5, -h / 2).L(-w * 0.5, h / 2);
  else for (const f of [-0.3, 0.3]) t.rect(-w - 0.05, f * h - 0.25, w + 0.4, 0.5);
  return asset(source, o, t, { arm: [-w, 0] });
}

/**
 * Verkada ACC-MNT-XLARM-1 in side view, traced from Verkada's dimension
 * drawing (accessories catalog p.13: 215.9 mm reach, 183.4 mm tall plate):
 * the wall plate at x = 0 on the right, the arm sweeping left to the round
 * hub whose 1.5 in female NPT opens downward (`thread`), the body dropping
 * to the 3/4 in NPT conduit entry at the plate's foot.
 */
export function xlArm(source: string): SymbolAsset {
  const o = new Pen().rect(-0.47, -3.64, 0.47, 7.28);
  o.M(-0.47, -3.49).C(-0.62, -3.2, -0.72, -2.98, -0.93, -2.93).L(-7.49, -2.31).C(-7.9, -2.27, -8.3, -2.22, -8.5, -2.04).L(-8.5, -0.12).L(-6.31, -0.12).L(-6.28, -0.46);
  o.C(-6.25, -0.62, -6.1, -0.7, -5.98, -0.69).C(-4.4, -0.62, -2.7, -0.2, -2.19, 0.35).C(-1.9, 0.8, -1.8, 1.6, -1.77, 2.54).L(-1.68, 3.64).L(-0.47, 3.64);
  const t = new Pen().M(-0.34, -3.64).L(-0.34, 3.64).M(-7.49, -2.04).L(-7.49, -0.12);
  t.M(-0.67, -0.91).C(-0.9, -1.25, -1.1, -1.4, -1.35, -1.4).L(-7.07, -1.5).L(-7.49, -1.33);
  return asset(source, o, t, { thread: [-7.95, -0.12] });
}

/**
 * Verkada ACC-MNT-POLE-1 in side view, traced from Verkada's dimension drawing
 * (accessories catalog p.15): 7.7 in tall, 3.1 in deep; the mounting plate at
 * the left with a strap slot near each end, the saddle stepping in where it
 * meets the pole, the pole at x = 0 on the right. `arm`: the plate's middle.
 */
export function poleMount(source: string): SymbolAsset {
  const h = 7.7 / 2;
  const d = 3.1;
  const o = new Pen().M(-d, -h).L(-0.45, -h).L(0, -h + 0.45).L(0, -1.95).L(-0.75, -1.45).L(-0.75, 1.45).L(0, 1.95).L(0, h - 0.45).L(-0.45, h).L(-d, h).Z();
  const t = new Pen().M(-d + 0.12, -h).L(-d + 0.12, h);
  for (const y of [-h + 0.6, h - 1.6]) t.rect(-d + 0.3, y, 0.2, 1.0);
  // Pole straps through the slots, round the pole.
  for (const y of [-h + 1.1, h - 1.1]) t.rect(-d + 0.3, y - 0.12, d + 0.1, 0.24);
  return asset(source, o, t, { arm: [-d, 0] });
}

/** Back box or junction-box adapter on a wall at x = 0, reaching left by `d`. */
export function backBox(source: string, h: number, d: number): SymbolAsset {
  const o = new Pen().rect(-d, -h / 2, d, h);
  const t = new Pen().M(-d * 0.15, -h / 2).L(-d * 0.15, h / 2);
  return asset(source, o, t, { face: [-d, 0] });
}

/** Corner camera (elevator cab): a wedge in the corner at the origin, wall at x = 0 going down, ceiling at y = 0 going left. */
export function cornerWedge(source: string, a: number): SymbolAsset {
  const o = new Pen().M(0, 0).L(-a, 0).C(-a, a * 0.55, -a * 0.55, a, 0, a).Z();
  const t = new Pen().bowl(-a * 0.42, a * 0.42, a * 0.16, a * 0.16).M(-a * 0.58, a * 0.42).L(-a * 0.26, a * 0.42);
  return asset(source, o, t, { lens: [-a * 0.42, a * 0.5] });
}

/**
 * A maker's own side-view line art (symbols/verkada-side-art.ts), fitted to a
 * product's published width `d` and height `h`: centered on x = 0, mounting
 * face at y = 0, body hanging down. Line weights stay as lifted.
 */
export function sideArt(source: string, art: SymbolPrim[], d: number, h: number): SymbolAsset {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of art) for (const s of p.segs) for (let i = 1; i + 1 < s.length; i += 2) xs.push(s[i] as number), ys.push(s[i + 1] as number);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const sx = d / (x1 - x0);
  const sy = h / (y1 - y0);
  const cx = (x0 + x1) / 2;
  const r = (v: number) => Math.round(v * 1e4) / 1e4;
  const prims = art.map((p) => ({ ...p, segs: p.segs.map((s) => s.map((v, i) => (i === 0 ? v : i % 2 ? r(((v as number) - cx) * sx) : r(((v as number) - y0) * sy))) as PathSeg) }));
  return { source, anchors: { min: [-d / 2, 0], max: [d / 2, h], lens: [0, h * 0.82] }, prims };
}

/** A maker's mount side view (symbols/verkada-mount-art.ts) at `k` times its real size, anchors scaled with it. */
export function mountArt(source: string, art: { prims: SymbolPrim[]; anchors: Record<string, [number, number]> }, k = 1): SymbolAsset {
  const r = (v: number) => Math.round(v * k * 1e4) / 1e4;
  const prims = art.prims.map((p) => ({ ...p, segs: p.segs.map((s) => s.map((v, i) => (i === 0 ? v : r(v as number))) as PathSeg) }));
  const xs: number[] = [];
  const ys: number[] = [];
  for (const p of prims) for (const s of p.segs) for (let i = 1; i + 1 < s.length; i += 2) xs.push(s[i] as number), ys.push(s[i + 1] as number);
  const anchors: Record<string, [number, number]> = { min: [Math.min(...xs), Math.min(...ys)], max: [Math.max(...xs), Math.max(...ys)] };
  for (const [n, [x, y]] of Object.entries(art.anchors)) anchors[n] = [r(x), r(y)];
  return { source, anchors, prims };
}

/**
 * A camera drawn base up (as hung from a ceiling) turned onto a wall: its base
 * on the wall at x = 0 to the right, the body reaching left (-x). A camera that
 * fixes straight to a wall box (Verkada's CY53-E on ACC-MNT-YJBOX-1) hangs from
 * the box's camera face this way.
 */
export function onWall(art: SymbolAsset): SymbolAsset {
  const turn = (x: number, y: number): [number, number] => [-y, x];
  const seg = (s: PathSeg): PathSeg => (s[0] === "Z" ? s : s[0] === "C" ? ["C", ...turn(s[1], s[2]), ...turn(s[3], s[4]), ...turn(s[5], s[6])] : [s[0], ...turn(s[1], s[2])]);
  const prims = art.prims.map((p) => ({ ...p, segs: p.segs.map(seg) }));
  const anchors = Object.fromEntries(Object.entries(art.anchors).map(([n, [x, y]]) => [n, turn(x, y)]));
  const [x0, y0] = art.anchors.min ?? [0, 0];
  const [x1, y1] = art.anchors.max ?? [0, 0];
  return { source: art.source, anchors: { ...anchors, min: [-y1, x0], max: [-y0, x1] }, prims };
}

/**
 * An IR illuminator on its stirrup bracket (KAL-612 fixes 173): a flat housing `w` wide and `h` deep hung below the
 * bracket's arms, its LED window across the front. Origin on the mounting face, the body below, as a camera hangs.
 */
export function illuminator(source: string, w: number, h: number): SymbolAsset {
  const top = h * 0.22;
  const o = new Pen().rect(-w / 2, top, w, h - top);
  const t = new Pen().M(-w * 0.12, 0).L(-w * 0.12, top).M(w * 0.12, 0).L(w * 0.12, top).M(-w * 0.2, 0).L(w * 0.2, 0);
  t.rect(-w * 0.4, top + (h - top) * 0.25, w * 0.8, (h - top) * 0.5);
  for (let i = 1; i < 4; i++) t.M(-w * 0.4 + (w * 0.8 * i) / 4, top + (h - top) * 0.25).L(-w * 0.4 + (w * 0.8 * i) / 4, top + (h - top) * 0.75);
  return asset(source, o, t, { lens: [0, top + (h - top) / 2] });
}
