import { WEIGHT, pt, type Box, type Prim } from "./geometry.ts";
import { art, artAnchor, artBox, boxRect, cord, hasAnchor } from "./camera-draw.ts";
import { SLAB_H, TILE_H, VIEW_W, realSize, registerScene, viewScale, words, type Scene, type ViewEnv } from "./camera-view.ts";
import { homeCable, slab, tile, union } from "./camera-view-ceiling.ts";
import type { Callout } from "./camera-callouts.ts";

/**
 * Pendant mounts (SE-011 N3 "Pendant Mounted - Interior", Galaxy N17) and the
 * shared piece every arm mount ends in: a pendant kit, or the camera straight
 * on the thread, hung from one point.
 */

export interface Hung {
  prims: Prim[];
  kitBox: Box | null;
  camBox: Box;
  bubbles: Scene["bubbles"];
}

/** Pendant kit (if the typical has one) from (x, y), the camera under it. */
export function hangCamera(env: ViewEnv, x: number, y: number): Hung {
  const { parts, s } = env;
  const cam = parts.cam!;
  const kit = parts.mount("pendant");
  const prims: Prim[] = [];
  let camY = y;
  let kitBox: Box | null = null;
  if (kit?.art) {
    prims.push(...art(kit.art, x, y, s));
    kitBox = artBox(kit.art, x, y, s);
    camY = hasAnchor(kit.art, "camera") ? artAnchor(kit.art, "camera", x, y, s)[1] : kitBox.y + kitBox.h;
  }
  const c = realSize(cam);
  if (cam.art) prims.push(...art(cam.art, x, camY, s));
  const camBox = cam.art ? artBox(cam.art, x, camY, s) : { x: x - (c.w * s) / 2, y: camY, w: c.w * s, h: c.h * s };
  const bubbles: Scene["bubbles"] = [{ part: cam.id, at: [x, camBox.y + camBox.h * 0.65] }];
  if (kit && kitBox) bubbles.push({ part: kit.id, at: [x, kitBox.y + kitBox.h * 0.55] });
  return { prims, kitBox, camBox, bubbles };
}

/** A pipe (conduit nipple or extension pipe) drawn as two lines, with a break when `broken`. */
export function pipe(x: number, y0: number, y1: number, half: number, broken: boolean): Prim[] {
  const out: Prim[] = [];
  if (!broken) {
    out.push({ t: "line", x1: x - half, y1: y0, x2: x - half, y2: y1, w: WEIGHT.box, tag: "pipe" });
    out.push({ t: "line", x1: x + half, y1: y0, x2: x + half, y2: y1, w: WEIGHT.box, tag: "pipe" });
    return out;
  }
  const m = (y0 + y1) / 2;
  for (const side of [-1, 1]) {
    out.push({ t: "line", x1: x + side * half, y1: y0, x2: x + side * half, y2: m - pt(3), w: WEIGHT.box, tag: "pipe" });
    out.push({ t: "line", x1: x + side * half, y1: m + pt(3), x2: x + side * half, y2: y1, w: WEIGHT.box, tag: "pipe" });
  }
  // Break mark across the pipe.
  out.push({ t: "poly", pts: [[x - half - pt(3), m], [x - pt(1.5), m], [x - pt(0.5), m - pt(3)], [x + pt(0.5), m + pt(3)], [x + pt(1.5), m], [x + half + pt(3), m]], w: WEIGHT.thin, tag: "break" });
  return out;
}

registerScene("pendant", (env: ViewEnv): Scene => {
  const { x0, slabY, parts, view } = env;
  const cam = parts.cam!;
  const kit = parts.mount("pendant");
  const c = realSize(cam);
  const k = realSize(kit);
  env.s = viewScale(cam, Math.max(c.w, k.w, c.h + k.h + 6));
  const cx = x0 + VIEW_W / 2;
  const prims: Prim[] = [...slab(env)];
  const bw = pt(24);
  const bh = pt(9);
  const jbBox: Box = { x: cx - bw / 2, y: slabY + SLAB_H, w: bw, h: bh };
  prims.push(boxRect(jbBox.x, jbBox.y, bw, bh, "surfaceJB"));
  const pipeTop = jbBox.y + bh;
  let pipeBottom = pipeTop + pt(42);
  if (view.finishedCeiling) {
    const tileY = slabY + SLAB_H + pt(50.79);
    pipeBottom = tileY + TILE_H + pt(34);
    prims.push(tile(x0, cx - pt(4), tileY), tile(cx + pt(4), x0 + VIEW_W, tileY));
    prims.push({ t: "text", x: x0, y: tileY - pt(1.74), s: "Finished Ceiling", size: 5.04, bold: true, italic: true, tag: "surface" });
  }
  const half = pt(2.4);
  prims.push(...pipe(cx, pipeTop, pipeBottom, half, !!view.finishedCeiling));
  // No pendant kit: the camera fixes to a box on the end of the conduit (SE-011 N3).
  const endBox: Box | null = kit ? null : { x: cx - bw / 2, y: pipeBottom, w: bw, h: bh };
  if (endBox) prims.push(boxRect(endBox.x, endBox.y, bw, bh, "pendantJB"));
  const hung = hangCamera(env, cx, pipeBottom + (endBox ? bh : 0));
  prims.push(...hung.prims);
  const callouts: Callout[] = [];
  if (parts.jb) callouts.push({ lines: words(env, "jb")!, target: [jbBox.x + bw, jbBox.y + bh * 0.6], side: 1, end: "arrow", what: "box" });
  if (parts.jb && endBox) callouts.push({ lines: words(env, "jb")!, target: [endBox.x + bw, endBox.y + bh * 0.4], side: 1, end: "arrow", what: "box2" });
  const pipeWords = view.conduit ?? ["3/4\" thread conduit"];
  callouts.push({ lines: pipeWords, target: [cx - half, (pipeTop + pipeBottom) / 2 + pt(6)], side: -1, end: "arrow", what: "conduit" });
  if (parts.outlet) {
    const ox = cx + bw * 0.22;
    const oy = jbBox.y + bh / 2;
    prims.push(boxRect(ox - pt(3), oy - pt(2), pt(6), pt(4), "outletBox"));
    prims.push(cord([[ox - pt(3), oy], [cx, oy + pt(3)]], "patchCord"));
    const p = words(env, "patch");
    if (p) callouts.push({ lines: p, target: [cx - pt(1), pipeTop + pt(6)], side: -1, end: "tap", what: "patch" });
    callouts.push({ lines: words(env, "outlet")!, target: [ox + pt(3), oy - pt(2)], side: 1, end: "arrow", what: "outlet" });
    homeCable(env, [jbBox.x + bw, jbBox.y + pt(3)], callouts, prims);
  }
  const pipePart = parts.mount("pipe");
  const bubbles = [...hung.bubbles];
  if (pipePart) bubbles.push({ part: pipePart.id, at: [cx, pipeTop + (pipeBottom - pipeTop) * 0.3] });
  return { prims, callouts, bubbles, focus: union(jbBox, endBox, hung.kitBox, hung.camBox), bottom: hung.camBox.y + hung.camBox.h };
});
