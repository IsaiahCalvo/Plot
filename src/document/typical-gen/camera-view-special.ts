import { boxLabel } from "./box-label.ts";
import { WEIGHT, pt, type Box, type Prim } from "./geometry.ts";
import { art, artBox, boxRect, cord, hatch, surfaceWords } from "./camera-draw.ts";
import { SLAB_H, TILE_H, VIEW_W, realSize, registerScene, viewScale, type Scene, type ViewEnv } from "./camera-view.ts";
import { tile, union } from "./camera-view-ceiling.ts";
import { wallBand } from "./camera-view-wall.ts";
import type { Callout } from "./camera-callouts.ts";
import type { PartSpec } from "./types.ts";

/**
 * Elevator cab (SE-011 O1, Columbia O1, Galaxy O1, 550 E1), the elevator cab
 * corner camera (550 E2), a camera standing on a door top (550 S1) and a
 * pinhole sensor in a wall with its main unit over the ceiling (550 R1).
 */

/** A part's art, or a plain box at its catalog size, standing on (x, y). */
function standing(env: ViewEnv, p: PartSpec, x: number, y: number): { prims: Prim[]; box: Box } {
  const s = env.s;
  if (p.art) return { prims: art(p.art, x, y, s), box: artBox(p.art, x, y, s) };
  const w = Math.max(p.size.w * s, pt(22));
  const h = Math.max(p.size.h * s, pt(10));
  return { prims: [boxRect(x - w / 2, y - h, w, h, `unit:${p.id}`)], box: { x: x - w / 2, y: y - h, w, h } };
}

/** The camera or sensor head, hung from (x, y) (turned 90 degrees onto a wall when `wall`). */
function head(env: ViewEnv, p: PartSpec, x: number, y: number, wall = false): { prims: Prim[]; box: Box } {
  const o = wall ? { rotate: 90 } : {};
  if (p.art) return { prims: art(p.art, x, y, env.s, o), box: artBox(p.art, x, y, env.s, o) };
  const r = realSize(p);
  const b = wall ? { x: x - r.h * env.s, y: y - (r.w * env.s) / 2, w: r.h * env.s, h: r.w * env.s } : { x: x - (r.w * env.s) / 2, y, w: r.w * env.s, h: r.h * env.s };
  return { prims: [boxRect(b.x, b.y, b.w, b.h, `head:${p.id}`)], box: b };
}

const cableWords = (env: ViewEnv, from: string | undefined, to: string | undefined) =>
  env.spec.cables.find((c) => c.from === from && c.plugTo === to)?.tickText;

registerScene("elevatorCab", (env: ViewEnv): Scene => {
  const { x0, slabY, parts, view } = env;
  const cab = parts.sensor ?? parts.cam!;
  const unit = parts.unit;
  env.s = viewScale(cab, Math.max(realSize(cab).w, unit ? realSize(unit).w : 0) * 1.6);
  // The cab roof sits low enough that the units standing on it clear the caption.
  const roofY = slabY + pt(30);
  const roof: Box = { x: x0, y: roofY, w: VIEW_W * 0.86, h: SLAB_H };
  const wallX = roof.x + roof.w;
  const ceilY = roofY + SLAB_H + pt(16);
  const prims: Prim[] = [{ t: "rect", ...roof, sw: WEIGHT.thin, tag: "slab" }, ...hatch(roof, "hatch"), surfaceWords(x0, roofY - pt(3.35), view.surfaceLabel ?? "Cab Roof")];
  prims.push(...wallBand({ ...view, substrate: "metal" }, wallX, roofY, ceilY + pt(80), "Cab Wall"));
  prims.push(tile(x0 + pt(14), wallX, ceilY), surfaceWords(x0 + pt(14), ceilY + TILE_H + pt(7), "Elevator Ceiling"));
  const callouts: Callout[] = [];
  const bubbles: Scene["bubbles"] = [];
  const cx = x0 + VIEW_W * 0.42;
  const h = head(env, cab, cx, ceilY + TILE_H);
  prims.push(...h.prims);
  bubbles.push({ part: cab.id, at: [cx, h.box.y + h.box.h * 0.6] });
  let focus = h.box;
  let feed: [number, number] = [cx, ceilY];
  if (unit) {
    const u = standing(env, unit, x0 + VIEW_W * 0.6, roofY);
    prims.push(...u.prims);
    bubbles.push({ part: unit.id, at: [u.box.x + u.box.w * 0.25, u.box.y + u.box.h / 2] });
    callouts.push({ lines: [unit.label], target: [u.box.x + u.box.w, u.box.y + u.box.h * 0.4], side: 1, end: "arrow", what: "unit" });
    feed = [u.box.x, u.box.y + u.box.h * 0.6];
    focus = union(focus, u.box);
    if (parts.jb) {
      const jb: Box = { x: u.box.x - pt(8), y: u.box.y - pt(10), w: u.box.w + pt(16), h: u.box.h + pt(10) };
      prims.push(boxRect(jb.x, jb.y, jb.w, jb.h, "roofJB"));
      callouts.push({ lines: [boxLabel(parts.jb)], target: [jb.x + jb.w, jb.y + pt(3)], side: 1, end: "arrow", what: "box" });
      focus = union(focus, jb);
    }
  }
  const link = cableWords(env, unit?.id, cab.id) ?? cableWords(env, parts.outlet?.id, cab.id);
  const mid: [number, number] = [(feed[0] + cx) / 2 - pt(10), roofY - pt(6)];
  prims.push(cord([feed, mid, [cx, h.box.y]], "unitCable"));
  if (link) callouts.push({ lines: [link], target: mid, side: -1, end: "tap", what: "patch" });
  const travel: [number, number] = [x0 + pt(8), roofY - pt(16)];
  prims.push(cord([[feed[0], feed[1] - pt(4)], [(feed[0] + travel[0]) / 2, travel[1] - pt(6)], travel], "travelCable"));
  const tw = env.ctx.homeCallout;
  if (tw) callouts.push({ lines: tw, target: [(feed[0] + travel[0]) / 2, travel[1] - pt(6)], side: -1, end: "tap", what: "cable" });
  return { prims, callouts, bubbles, focus, bottom: ceilY + pt(80) };
});

registerScene("elevatorCorner", (env: ViewEnv): Scene => {
  const { x0, slabY, parts, view } = env;
  const cam = parts.cam!;
  env.s = viewScale(cam, realSize(cam).w * 1.3);
  const wallX = x0 + pt(40);
  const ceilTop = slabY + pt(22);
  const ceil: Box = { x: wallX, y: ceilTop, w: VIEW_W - pt(60), h: SLAB_H };
  const prims: Prim[] = [{ t: "rect", ...ceil, sw: WEIGHT.thin, tag: "slab" }, ...hatch(ceil, "hatch"), surfaceWords(ceil.x + ceil.w, ceilTop + SLAB_H + pt(7), view.surfaceLabel ?? "Elevator Cab Ceiling", undefined, "end")];
  prims.push(...wallBand({ ...view, substrate: "drywall" }, wallX - pt(10), ceilTop, ceilTop + pt(110), "Elevator Cab Wall"));
  const h = head(env, cam, wallX, ceilTop + SLAB_H);
  prims.push(...h.prims);
  const callouts: Callout[] = [];
  const bubbles: Scene["bubbles"] = [{ part: cam.id, at: [h.box.x + h.box.w * 0.4, h.box.y + h.box.h * 0.35] }];
  let focus = h.box;
  const unit = parts.unit;
  if (unit) {
    const jb: Box = { x: wallX + pt(70), y: ceilTop - pt(16), w: pt(30), h: pt(16) };
    prims.push(boxRect(jb.x, jb.y, jb.w, jb.h, "roofJB"));
    bubbles.push({ part: unit.id, at: [jb.x + jb.w / 2, jb.y + jb.h / 2] });
    if (parts.jb) callouts.push({ lines: [boxLabel(parts.jb)], target: [jb.x + jb.w / 2, jb.y], side: 1, end: "arrow", what: "box" });
    prims.push(cord([[jb.x, jb.y + jb.h / 2], [wallX + pt(10), ceilTop - pt(6)], [wallX + pt(4), ceilTop + SLAB_H + pt(4)]], "patchCord"));
    const pw = cableWords(env, unit.id, cam.id);
    if (pw) callouts.push({ lines: [pw], target: [wallX + pt(14), ceilTop - pt(5)], side: -1, end: "tap", what: "patch" });
    prims.push(cord([[jb.x + jb.w, jb.y + pt(4)], [jb.x + jb.w + pt(30), jb.y - pt(2)], [x0 + VIEW_W - pt(4), jb.y + pt(2)]], "travelCable"));
    if (env.ctx.homeCallout) callouts.push({ lines: env.ctx.homeCallout, target: [jb.x + jb.w + pt(30), jb.y - pt(2)], side: 1, end: "tap", what: "cable" });
    focus = union(focus, jb);
  }
  return { prims, callouts, bubbles, focus, bottom: ceilTop + pt(110) };
});
