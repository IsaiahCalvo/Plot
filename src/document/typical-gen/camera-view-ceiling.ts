import { WEIGHT, pt, type Box, type Prim } from "./geometry.ts";
import { art, artAnchor, artBox, boxRect, clipAt, cord, hasAnchor, hatch, surfaceWords } from "./camera-draw.ts";
import { SLAB_H, TILE_H, VIEW_W, realSize, registerScene, viewScale, words, type Scene, type ViewEnv } from "./camera-view.ts";
import type { Callout } from "./camera-callouts.ts";

/** Ceiling views for any camera: recessed, surface and pendant (SE-011 SEC-O02 N3/P1, Galaxy N3/N4/N17, 550 N1/O1). */

/** Plenum drawn as SE-011 draws a 20 in plenum: 50.79 pt. */
const PLENUM = pt(50.79);

export function union(...bs: (Box | null | undefined)[]): Box {
  const xs = bs.filter((b): b is Box => !!b);
  const x0 = Math.min(...xs.map((b) => b.x));
  const y0 = Math.min(...xs.map((b) => b.y));
  return { x: x0, y: y0, w: Math.max(...xs.map((b) => b.x + b.w)) - x0, h: Math.max(...xs.map((b) => b.y + b.h)) - y0 };
}

/** Hatched slab across the view with its words, as SE-011. */
export function slab(env: ViewEnv, label = "Ceiling Slab"): Prim[] {
  const r = { x: env.x0, y: env.slabY, w: VIEW_W, h: SLAB_H };
  return [{ t: "rect", ...r, sw: WEIGHT.thin, tag: "slab" }, ...hatch(r, "hatch"), surfaceWords(env.x0, env.slabY - pt(3.35), env.view.surfaceLabel ?? label)];
}

/** Finished ceiling tile from x0 to x1 (paper), its words once at the view's left. */
export function tile(x0: number, x1: number, y: number, tag = "tile"): Prim {
  return { t: "rect", x: x0, y, w: x1 - x0, h: TILE_H, sw: WEIGHT.thin, fill: "#f2f2f2", tag };
}

/** Telecom outlet as a small box with the cords at each side; returns its center. */
export function outletBox(cx: number, cy: number): Prim {
  return boxRect(cx - pt(4.5), cy - pt(2.25), pt(9), pt(4.5), "outletBox");
}

/** The home cable out to the view's right edge with a sag, and its callout. */
export function homeCable(env: ViewEnv, from: [number, number], callouts: Callout[], prims: Prim[]) {
  const end = env.x0 + VIEW_W - pt(8);
  const mid: [number, number] = [(from[0] + end) / 2, from[1] + pt(5)];
  prims.push(cord([from, mid, [end, from[1] - pt(3)]], "homeCable"));
  const w = words(env, "home");
  if (w) callouts.push({ lines: w, target: [mid[0] + (end - mid[0]) * 0.35, mid[1] - pt(0.8)], side: 1, end: "tap", what: "cable" });
}

registerScene("recessed", (env: ViewEnv): Scene => {
  const { x0, slabY, parts } = env;
  const cam = parts.cam!;
  const kit = parts.mount("recessed");
  const c = realSize(cam);
  const k = realSize(kit);
  const s = (env.s = viewScale(cam, Math.max(c.w, k.w, k.h + c.h / 2)));
  const cx = x0 + VIEW_W / 2;
  const tileY = slabY + SLAB_H + PLENUM;
  const tb = tileY + TILE_H;
  const prims: Prim[] = [...slab(env)];
  const kitBox = kit?.art ? artBox(kit.art, cx, tb, s) : null;
  if (kit?.art) prims.push(...art(kit.art, cx, tb, s));
  const gap = kitBox ? kitBox.w * 0.42 : c.w * s * 0.48;
  prims.push(tile(x0, cx - gap, tileY), tile(cx + gap, x0 + VIEW_W, tileY), surfaceWords(x0, tileY - pt(1.74), "Finished Ceiling"));
  const drop = c.h * s * 0.5;
  if (cam.art) prims.push(...clipAt(art(cam.art, cx, tb + drop - c.h * s, s), "y", tb, "more"));
  const camBox: Box = { x: cx - (c.w * s) / 2, y: tb, w: c.w * s, h: drop };
  const callouts: Callout[] = [];
  const top = kitBox ?? camBox;
  const ox = cx + Math.max(top.w / 2, gap) + pt(16);
  const oy = tileY - pt(12);
  if (parts.outlet) {
    prims.push(outletBox(ox, oy));
    const from: [number, number] = [cx + top.w * 0.15, Math.max(top.y + pt(4), slabY + SLAB_H + pt(6))];
    prims.push(cord([from, [ox - pt(4.5), oy]], "patchCord"));
    const p = words(env, "patch");
    if (p) callouts.push({ lines: p, target: [(from[0] + ox) / 2 - pt(2), (from[1] + oy) / 2], side: -1, end: "tap", what: "patch" });
    callouts.push({ lines: words(env, "outlet")!, target: [ox, oy - pt(2.25)], side: 1, end: "arrow", what: "outlet" });
    homeCable(env, [ox + pt(4.5), oy], callouts, prims);
  }
  const bubbles: Scene["bubbles"] = [{ part: cam.id, at: [cx, tb + drop * 0.55] }];
  if (kit && kitBox) bubbles.push({ part: kit.id, at: [cx, kitBox.y + kitBox.h * 0.55] });
  return { prims, callouts, bubbles, focus: union(kitBox, camBox), bottom: tb + drop };
});

/** Surface: a box under the slab (or on the tile), any adapter, the camera under it. */
registerScene("surface", (env: ViewEnv): Scene => {
  const { x0, slabY, parts, view } = env;
  const cam = parts.cam!;
  const plate = parts.mount("box") ?? parts.mount("pendant");
  const c = realSize(cam);
  const a = realSize(plate);
  const s = (env.s = viewScale(cam, Math.max(c.w, c.h + a.h)));
  const cx = x0 + VIEW_W / 2;
  const prims: Prim[] = [...slab(env)];
  const bw = Math.max(c.w * s * 0.62, pt(24));
  const bh = pt(9);
  let face = slabY + SLAB_H + bh;
  let by = slabY + SLAB_H;
  if (view.finishedCeiling) {
    const tileY = slabY + SLAB_H + PLENUM;
    by = tileY - bh;
    face = tileY + TILE_H;
    prims.push(tile(x0, cx - bw / 2 + pt(2), tileY), tile(cx + bw / 2 - pt(2), x0 + VIEW_W, tileY), surfaceWords(x0, tileY - pt(1.74), "Finished Ceiling"));
  }
  const jbBox: Box = { x: cx - bw / 2, y: by, w: bw, h: bh };
  prims.push(boxRect(jbBox.x, jbBox.y, bw, bh, "surfaceJB"));
  let camY = face;
  let plateBox: Box | null = null;
  if (plate?.art) {
    prims.push(...art(plate.art, cx, face, s));
    plateBox = artBox(plate.art, cx, face, s);
    camY = hasAnchor(plate.art, "camera") ? artAnchor(plate.art, "camera", cx, face, s)[1] : plateBox.y + plateBox.h;
  }
  if (cam.art) prims.push(...art(cam.art, cx, camY, s));
  const camBox = cam.art ? artBox(cam.art, cx, camY, s) : { x: cx - (c.w * s) / 2, y: camY, w: c.w * s, h: c.h * s };
  const callouts: Callout[] = [];
  if (parts.jb) callouts.push({ lines: words(env, "jb")!, target: [jbBox.x, jbBox.y + bh * 0.6], side: -1, end: "arrow", what: "box" });
  if (parts.outlet) {
    const ox = cx + bw * 0.22;
    const oy = by + bh / 2;
    prims.push(boxRect(ox - pt(3), oy - pt(2), pt(6), pt(4), "outletBox"));
    prims.push(cord([[ox - pt(3), oy], [cx - bw * 0.1, oy + pt(2.5)]], "patchCord"));
    const p = words(env, "patch");
    if (p) callouts.push({ lines: p, target: [cx - bw * 0.1, oy + pt(2.5)], side: -1, end: "tap", what: "patch" });
    callouts.push({ lines: words(env, "outlet")!, target: [ox + pt(3), oy - pt(2)], side: 1, end: "arrow", what: "outlet" });
    homeCable(env, [jbBox.x + bw, by + pt(3)], callouts, prims);
  }
  const bubbles: Scene["bubbles"] = [{ part: cam.id, at: [cx, camBox.y + camBox.h * 0.62] }];
  if (plate && plateBox) bubbles.push({ part: plate.id, at: [cx + plateBox.w * 0.3, plateBox.y + plateBox.h / 2] });
  return { prims, callouts, bubbles, focus: union(jbBox, plateBox, camBox), bottom: camBox.y + camBox.h };
});
