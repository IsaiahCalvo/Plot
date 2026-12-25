import { WEIGHT, pt, type Box, type Prim } from "./geometry.ts";
import { art, artBox, boxRect, cord, hatch, surfaceWords } from "./camera-draw.ts";
import { TILE_H, VIEW_W, realSize, registerScene, viewScale, words, type Scene, type ViewEnv } from "./camera-view.ts";
import { tile, union } from "./camera-view-ceiling.ts";
import { wallBand } from "./camera-view-wall.ts";
import type { Callout } from "./camera-callouts.ts";

/** A camera standing on a door top or canopy (550 S1), and a pinhole sensor in a wall (550 R1). */

registerScene("topSurface", (env: ViewEnv): Scene => {
  const { x0, slabY, parts, view } = env;
  const cam = parts.cam!;
  env.s = viewScale(cam, realSize(cam).w * 1.2);
  const topY = slabY + pt(70);
  const deck: Box = { x: x0 + pt(20), y: topY, w: VIEW_W - pt(30), h: pt(6) };
  const prims: Prim[] = [{ t: "rect", ...deck, sw: WEIGHT.thin, tag: "slab" }, ...hatch(deck, "hatch"), surfaceWords(deck.x + deck.w, topY + pt(14), view.surfaceLabel ?? "Door Top", undefined, "end")];
  const cx = x0 + VIEW_W * 0.62;
  const callouts: Callout[] = [];
  let camBox: Box = { x: cx - pt(10), y: topY - pt(20), w: pt(20), h: pt(20) };
  if (cam.art) {
    prims.push(...art(cam.art, cx, topY, env.s));
    camBox = artBox(cam.art, cx, topY, env.s);
  }
  // Conduit along the deck to the camera base; cable on to the switch.
  const cy = topY - pt(2.5);
  prims.push({ t: "line", x1: deck.x + pt(10), y1: cy - pt(1.5), x2: cx - pt(6), y2: cy - pt(1.5), w: WEIGHT.thin, tag: "conduit" });
  prims.push({ t: "line", x1: deck.x + pt(10), y1: cy + pt(1.5), x2: cx - pt(6), y2: cy + pt(1.5), w: WEIGHT.thin, tag: "conduit" });
  callouts.push({ lines: view.conduit ?? ["3/4\" Conduit"], target: [(deck.x + cx) / 2, cy - pt(1.5)], side: -1, end: "arrow", what: "conduit" });
  prims.push(cord([[deck.x + pt(10), cy], [deck.x - pt(2), cy + pt(14)], [deck.x + pt(4), topY + pt(40)]], "homeCable"));
  const home = words(env, "home");
  if (home) callouts.push({ lines: home, target: [deck.x - pt(1), cy + pt(16)], side: -1, end: "tap", what: "cable" });
  return { prims, callouts, bubbles: [{ part: cam.id, at: [camBox.x + camBox.w * 0.45, camBox.y + camBox.h * 0.35] }], focus: camBox, bottom: topY + pt(44) };
});

registerScene("pinhole", (env: ViewEnv): Scene => {
  const { x0, slabY, parts, view } = env;
  const cam = parts.sensor ?? parts.cam!;
  const unit = parts.unit;
  env.s = viewScale(cam, unit ? realSize(unit).w * 1.2 : realSize(cam).w * 3, pt(90));
  const wallX = x0 + VIEW_W * 0.62;
  const ceilY = slabY + pt(48);
  const camY = ceilY + pt(50);
  const prims: Prim[] = [tile(x0 + pt(16), wallX, ceilY), surfaceWords(x0 + pt(16), ceilY + TILE_H + pt(7), "Finished Ceiling")];
  prims.push(...wallBand(view, wallX, slabY, camY + pt(46), view.surfaceLabel ?? "Wall"));
  const callouts: Callout[] = [];
  const bubbles: Scene["bubbles"] = [];
  let focus: Box = { x: wallX - pt(10), y: camY - pt(6), w: pt(10), h: pt(12) };
  if (cam.art) {
    // The sensor sits in the wall, its face flush with the wall face.
    prims.push(...art(cam.art, wallX + pt(2), camY, env.s, { rotate: 90 }));
    focus = artBox(cam.art, wallX + pt(2), camY, env.s, { rotate: 90 });
  }
  bubbles.push({ part: cam.id, at: [focus.x - pt(6), focus.y - pt(4)] });
  if (unit) {
    const ux = x0 + VIEW_W * 0.36;
    const u = unit.art ? { prims: art(unit.art, ux, ceilY, env.s), box: artBox(unit.art, ux, ceilY, env.s) } : { prims: [boxRect(ux - pt(18), ceilY - pt(10), pt(36), pt(10), "unit")], box: { x: ux - pt(18), y: ceilY - pt(10), w: pt(36), h: pt(10) } };
    prims.push(...u.prims);
    bubbles.push({ part: unit.id, at: [u.box.x + u.box.w * 0.7, u.box.y + u.box.h / 2] });
    focus = union(focus, u.box);
    prims.push(cord([[u.box.x + u.box.w, u.box.y + u.box.h * 0.5], [wallX + pt(5), ceilY - pt(4)], [wallX + pt(5), camY - pt(4)]], "manufacturedCable"));
    const mw = env.spec.cables.find((c) => c.from === unit.id && c.plugTo === cam.id)?.tickText;
    if (mw) callouts.push({ lines: [mw], target: [wallX + pt(5), (ceilY + camY) / 2], side: 1, end: "arrow", what: "patch" });
    if (parts.psu) {
      const p: Box = { x: u.box.x - pt(30), y: ceilY - pt(9), w: pt(20), h: pt(9) };
      prims.push(boxRect(p.x, p.y, p.w, p.h, "psu"), { t: "line", x1: p.x + p.w, y1: p.y + p.h / 2, x2: u.box.x, y2: p.y + p.h / 2, w: WEIGHT.box, tag: "psuCable" });
      callouts.push({ lines: [parts.psu.label], target: [p.x + p.w / 2, p.y + p.h], side: -1, end: "arrow", what: "unit" });
      focus = union(focus, p);
    }
    const home = words(env, "home");
    prims.push(cord([[u.box.x + u.box.w * 0.5, u.box.y], [u.box.x + u.box.w * 0.7, slabY + pt(4)], [x0 + VIEW_W - pt(4), slabY]], "homeCable"));
    if (home) callouts.push({ lines: home, target: [u.box.x + u.box.w * 0.7, slabY + pt(4)], side: 1, end: "tap", what: "cable" });
  }
  return { prims, callouts, bubbles, focus, bottom: camY + pt(46) };
});
