import { TEXT, WEIGHT, pt, shift, type Prim } from "./geometry.ts";
import type { Callout } from "./camera-callouts.ts";
import { inkBounds, keyAt, stackCallouts, type ViewOut } from "./av-view-parts.ts";
import { N2, cableOverCeiling, conduit, grayWall, wallWord } from "./av-wall-n2.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * A switch fixed to the floor under an overhead door (GRI 200-36, Type I33), as a section at the door's side: N2's gray
 * wall and finished ceiling, the floor, the door's bottom edge coming down beside the wall with the magnet on it, the
 * switch on the floor under the magnet, and its armored lead along the floor and up the wall to a junction box, where
 * the zone's cable comes down the conduit in the wall (GRI 200/250 series data sheet: floor mount, 36 in armored
 * cable, 2-1/2 in gap). No dimension: the gap is the maker's and the door is by others.
 */

type Co = Callout & { dy?: number };
const bi = { bold: true, italic: true } as const;
const FLOOR = { drop: 2.3, run: 0.95, slab: 0.06, door: { x: 0.55, w: 0.05, up: 0.85 }, gap: 0.09, sw: { w: 0.26, h: 0.05 }, mag: { w: 0.14, h: 0.04 }, box: { w: 0.12, h: 0.16, up: 0.55 } } as const;

export function floorView(view: AvView, ctx: AvContext, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const callouts: Co[] = [];
  const wallL = x0 + FLOOR.run;
  const ceilY = top + pt(16) + 0.26;
  const floorY = ceilY + FLOOR.drop;
  out.push({ t: "text", x: wallL + N2.wall / 2, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  out.push(grayWall(wallL, ceilY, floorY), wallWord(wallL, floorY - 0.2));
  out.push({ t: "rect", x: wallL - N2.ceilingRun, y: ceilY, w: N2.ceilingRun + N2.wall, h: N2.ceiling, sw: WEIGHT.thin, fill: N2.gray, tag: "ceiling" });
  out.push({ t: "text", x: wallL - N2.ceilingRun + 0.046, y: ceilY + 0.1391, s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });
  // The floor slab under the room and the wall.
  out.push({ t: "rect", x: wallL - FLOOR.run, y: floorY, w: FLOOR.run + N2.wall + 0.2, h: FLOOR.slab, sw: WEIGHT.thin, fill: N2.gray, tag: "floor" });
  // The door's bottom edge, down to the gap over the switch, with the magnet on it.
  const doorX = wallL - FLOOR.door.x;
  const swY = floorY - FLOOR.sw.h;
  const magY = swY - FLOOR.gap - FLOOR.mag.h;
  const doorBot = magY;
  out.push({ t: "rect", x: doorX, y: doorBot - FLOOR.door.up, w: FLOOR.door.w, h: FLOOR.door.up, sw: WEIGHT.thin, fill: N2.gray, tag: "door" });
  const swX = doorX + FLOOR.door.w / 2 - FLOOR.sw.w / 2;
  out.push({ t: "rect", x: doorX + FLOOR.door.w / 2 - FLOOR.mag.w / 2, y: magY, w: FLOOR.mag.w, h: FLOOR.mag.h, sw: WEIGHT.box, fill: "#fff", tag: "magnet" });
  const device = parts[0];
  if (device) {
    out.push({ t: "rect", x: swX, y: swY, w: FLOOR.sw.w, h: FLOOR.sw.h, sw: WEIGHT.box, fill: "#fff", tag: `part:${device.id}` });
    const k = keys.get(device.id);
    if (k) out.push(...keyAt(swX, swY + FLOOR.sw.h / 2, k, -pt(14), -pt(10)));
  }
  // The junction box on the wall's room face; the armored lead along the floor and up the wall to it.
  const boxX = wallL - FLOOR.box.w;
  const boxY = floorY - FLOOR.box.up - FLOOR.box.h;
  out.push({ t: "rect", x: boxX, y: boxY, w: FLOOR.box.w, h: FLOOR.box.h, sw: WEIGHT.box, fill: "#fff", tag: "junctionBox" });
  const leadY = floorY - 0.015;
  const leadX = wallL - FLOOR.box.w / 2;
  out.push({ t: "path", segs: [["M", swX + FLOOR.sw.w, leadY], ["L", leadX, leadY], ["L", leadX, boxY + FLOOR.box.h]], w: WEIGHT.frame, dash: [0.03, 0.02], tag: "armoredLead" });
  // Conduit in the wall from above the ceiling to the box; the zone cable down it.
  const cx = wallL + N2.conduitX;
  const cableX = cx + 0.0313;
  const above = ceilY + N2.conduitTop;
  out.push(conduit(cx, above, boxY + FLOOR.box.h / 2), cableOverCeiling(cableX, above));
  out.push({ t: "line", x1: cx, y1: boxY + FLOOR.box.h / 2, x2: wallL, y2: boxY + FLOOR.box.h / 2, w: WEIGHT.frame, tag: "conduitStub" });
  callouts.push({ lines: ctx.cableCallout ?? [], target: [cableX - 0.0122, above - 0.255], side: 1, end: "tap", dy: -0.0994 });
  callouts.push({ lines: ["3/4\" Conduit to", "above finished ceiling"], target: [cx + N2.conduitW, above + 0.347], side: 1, end: "arrow", dy: -0.25 });
  callouts.push({ lines: ["Overhead Door", "(by others)"], target: [doorX + FLOOR.door.w, doorBot - FLOOR.door.up / 2], side: 1, end: "arrow", dy: -0.1 });
  callouts.push({ lines: ["Magnet on the door's", "bottom edge"], target: [doorX + FLOOR.door.w / 2 + FLOOR.mag.w / 2, magY + FLOOR.mag.h / 2], side: 1, end: "arrow", dy: -0.05 });
  callouts.push({ lines: ["Junction Box", "(by others)"], target: [wallL, boxY + FLOOR.box.h / 2], side: 1, end: "arrow", dy: 0 });
  callouts.push({ lines: ["36 in armored lead", "fixed to the floor"], target: [(swX + FLOOR.sw.w + leadX) / 2, leadY], side: 1, end: "tap", dy: 0.15 });
  out.push(...stackCallouts(callouts.filter((c) => c.lines.length), wallL + N2.column, pt(11.25)));
  const all = inkBounds(out);
  const dx = Math.max(0, x0 - all.x);
  return { prims: dx ? shift(out, dx, 0) : out, w: all.x + all.w - x0 + dx + pt(4), h: all.y + all.h - top + pt(4) };
}
