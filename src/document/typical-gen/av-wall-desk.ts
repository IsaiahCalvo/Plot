import { TEXT, WEIGHT, pt, shift, type Prim } from "./geometry.ts";
import type { Callout } from "./camera-callouts.ts";
import { inkBounds, keyAt, stackCallouts, type ViewOut } from "./av-view-parts.ts";
import { N2, cableOverCeiling, conduit, grayWall, wallWord } from "./av-wall-n2.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * A button fixed under a desk or counter top (a discreet duress button), as a
 * section: N2's gray wall and finished ceiling, the desk top standing off the
 * wall, the button on its underside near the front edge, and the cable down
 * the conduit in the wall and along the underside to the button. No
 * dimension: the desk is by others and its height is the furniture's.
 */

type Co = Callout & { dy?: number };
const bi = { bold: true, italic: true } as const;
const DESK = { run: 0.62, thick: 0.05, drop: 1.5, below: 0.9, button: { w: 0.14, h: 0.07, in: 0.07 } } as const;

export function deskView(view: AvView, ctx: AvContext, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const callouts: Co[] = [];
  const wallL = x0 + N2.ceilingRun;
  const ceilY = top + pt(16) + 0.26;
  const deskY = ceilY + DESK.drop;
  const yBot = deskY + DESK.below;
  out.push({ t: "text", x: wallL + N2.wall / 2, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  out.push(grayWall(wallL, ceilY, yBot), wallWord(wallL, yBot));
  out.push({ t: "rect", x: wallL - N2.ceilingRun, y: ceilY, w: N2.ceilingRun + N2.wall, h: N2.ceiling, sw: WEIGHT.thin, fill: N2.gray, tag: "ceiling" });
  out.push({ t: "text", x: wallL - N2.ceilingRun + 0.046, y: ceilY + 0.1391, s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });
  // The desk top, against the wall's room face.
  const deskL = wallL - DESK.run;
  out.push({ t: "rect", x: deskL, y: deskY, w: DESK.run, h: DESK.thick, sw: WEIGHT.thin, fill: N2.gray, tag: "desk" });
  const under = deskY + DESK.thick;
  // Conduit in the wall from above the ceiling to the desk; the cable down it and along the underside.
  const cx = wallL + N2.conduitX;
  const cableX = cx + 0.0313;
  const above = ceilY + N2.conduitTop;
  out.push(conduit(cx, above, under + 0.03), cableOverCeiling(cableX, above));
  const device = parts[0];
  const bx = deskL + DESK.button.in;
  if (device) {
    out.push({ t: "path", segs: [["M", cableX, above], ["L", cableX, under + 0.015], ["L", bx + DESK.button.w, under + 0.015]], w: WEIGHT.frame, tag: "fieldCable" });
    out.push({ t: "rect", x: bx, y: under, w: DESK.button.w, h: DESK.button.h, sw: WEIGHT.box, fill: "#fff", tag: `part:${device.id}` });
    const k = keys.get(device.id);
    if (k) out.push(...keyAt(bx + DESK.button.w / 2, under + DESK.button.h, k, -pt(10), pt(22)));
  }
  callouts.push({ lines: ctx.cableCallout ?? [], target: [cableX - 0.0122, above - 0.255], side: 1, end: "tap", dy: -0.0994 });
  callouts.push({ lines: ["3/4\" Conduit to", "above finished ceiling"], target: [cx + N2.conduitW, above + 0.347], side: 1, end: "arrow", dy: -0.25 });
  callouts.push({ lines: ["Desk or Counter", "(by others)"], target: [wallL - 0.12, deskY + DESK.thick / 2], side: 1, end: "arrow", dy: -0.3 });
  callouts.push({ lines: ["Cable fixed under", "the desk top"], target: [wallL - 0.25, under + 0.015], side: 1, end: "tap", dy: 0.22 });
  out.push(...stackCallouts(callouts.filter((c) => c.lines.length), wallL + N2.column, pt(11.25)));
  const all = inkBounds(out);
  const dx = Math.max(0, x0 - all.x);
  return { prims: dx ? shift(out, dx, 0) : out, w: all.x + all.w - x0 + dx + pt(4), h: all.y + all.h - top + pt(4) };
}
