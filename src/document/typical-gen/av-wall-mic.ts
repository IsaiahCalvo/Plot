import { TEXT, WEIGHT, pt, shift, type Prim } from "./geometry.ts";
import type { Callout } from "./camera-callouts.ts";
import { inkBounds, keyAt, stackCallouts, type ViewOut } from "./av-view-parts.ts";
import { N2, cableOverCeiling, conduit, grayWall, wallWord } from "./av-wall-n2.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * A PoE desk microphone on its base on a desk or counter top, as a section
 * (a Nyquist NQ-ZPMS-G2 gooseneck paging mic, KAL-612 set 10 job 03): N2's
 * gray wall and finished ceiling, the desk top standing off the wall, the
 * base on the desk with its gooseneck and mic head, and a data outlet in a
 * box in the wall under the desk. The CAT 6 runs down the conduit in the wall
 * to the outlet; the base's patch cord drops behind the desk to the jack.
 * Bogen's information sheet: one RJ45 on the base, PoE, no other wire.
 * No dimension: the desk is by others; the box height is in the notes.
 */

type Co = Callout & { dy?: number };
const bi = { bold: true, italic: true } as const;
const MIC = { run: 0.9, thick: 0.05, drop: 1.25, below: 0.95, base: { w: 0.24, h: 0.05 }, neck: 0.34, head: { w: 0.05, h: 0.1 }, boxBelow: 0.55 } as const;

export function deskMicView(view: AvView, ctx: AvContext, parts: PartSpec[], keys: Map<string, number>, x0: number, top: number): ViewOut {
  const out: Prim[] = [];
  const callouts: Co[] = [];
  const wallL = x0 + N2.ceilingRun;
  const ceilY = top + pt(16) + 0.26;
  const deskY = ceilY + MIC.drop;
  const yBot = deskY + MIC.below;
  out.push({ t: "text", x: wallL + N2.wall / 2, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  out.push(grayWall(wallL, ceilY, yBot), wallWord(wallL, yBot));
  out.push({ t: "rect", x: wallL - N2.ceilingRun, y: ceilY, w: N2.ceilingRun + N2.wall, h: N2.ceiling, sw: WEIGHT.thin, fill: N2.gray, tag: "ceiling" });
  out.push({ t: "text", x: wallL - N2.ceilingRun + 0.046, y: ceilY + 0.1391, s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });
  const deskL = wallL - MIC.run;
  out.push({ t: "rect", x: deskL, y: deskY, w: MIC.run, h: MIC.thick, sw: WEIGHT.thin, fill: N2.gray, tag: "desk" });
  // The box in the wall under the desk, the outlet on its face; conduit and cable down to it.
  const box = parts.find((part) => part.kind === "mountKit");
  const mic = parts.find((part) => part !== box);
  const boxY = deskY + MIC.boxBelow - N2.boxH / 2;
  const cx = wallL + N2.conduitX;
  const cableX = cx + 0.0313;
  const above = ceilY + N2.conduitTop;
  out.push(conduit(cx, above, boxY), cableOverCeiling(cableX, above));
  out.push({ t: "line", x1: cableX, y1: above, x2: cableX, y2: boxY + N2.boxH / 2, w: WEIGHT.frame, tag: "fieldCable" });
  out.push({ t: "rect", x: wallL + N2.boxIn, y: boxY, w: N2.boxW, h: N2.boxH, sw: WEIGHT.box, fill: "#fff", tag: `part:${box?.id ?? "BOX"}` });
  // The mic: its base on the desk top, the gooseneck rising and leaning toward the talker, the head at its end.
  const bx = deskL + (MIC.run - MIC.base.w) / 2;
  const by = deskY - MIC.base.h;
  // A handheld mic (Purvis's 315-032003-131-E, V50) lies in its clip on the work surface, its cord down to the mic jack.
  const handheld = mic?.kind === "microphone";
  if (mic && handheld) {
    const clip = { w: 0.08, h: 0.035 };
    const cx0 = bx + (MIC.base.w - clip.w) / 2;
    out.push({ t: "rect", x: cx0, y: deskY - clip.h, w: clip.w, h: clip.h, sw: WEIGHT.box, fill: "#fff", tag: "micClip" });
    const body = { w: 0.26, h: 0.045 };
    const mx = bx + (MIC.base.w - body.w) / 2, my = deskY - clip.h - body.h;
    out.push({ t: "rect", x: mx, y: my, w: body.w, h: body.h, sw: WEIGHT.box, fill: "#fff", tag: `part:${mic.id}` });
    out.push({ t: "path", segs: [["M", mx + body.w, my + body.h / 2], ["L", wallL - 0.05, my + body.h / 2], ["L", wallL - 0.05, boxY + N2.boxH / 2], ["L", wallL + N2.boxIn, boxY + N2.boxH / 2]], w: WEIGHT.frame, tag: "micCord" });
    const k = keys.get(mic.id);
    if (k) out.push(...keyAt(mx, my + body.h / 2, k, -pt(16), -pt(10)));
  }
  if (mic && !handheld) {
    out.push({ t: "rect", x: bx, y: by, w: MIC.base.w, h: MIC.base.h, sw: WEIGHT.box, fill: "#fff", tag: `part:${mic.id}` });
    const nx = bx + MIC.base.w * 0.65;
    const hx = nx - 0.16, hy = by - MIC.neck;
    out.push({ t: "path", segs: [["M", nx, by], ["C", nx, by - MIC.neck * 0.6, nx - 0.04, hy + 0.06, hx + MIC.head.w, hy + MIC.head.h / 2]], w: WEIGHT.frame, tag: "gooseneck" });
    out.push({ t: "rect", x: hx, y: hy, w: MIC.head.w, h: MIC.head.h, sw: WEIGHT.box, fill: "#fff", tag: "micHead" });
    // The patch cord from the base's back, over the desk's back edge and down to the jack.
    out.push({ t: "path", segs: [["M", bx + MIC.base.w, by + MIC.base.h / 2], ["L", wallL - 0.05, by + MIC.base.h / 2], ["L", wallL - 0.05, boxY + N2.boxH / 2], ["L", wallL + N2.boxIn, boxY + N2.boxH / 2]], w: WEIGHT.frame, tag: "patchCord" });
    const k = keys.get(mic.id);
    if (k) out.push(...keyAt(bx, by + MIC.base.h / 2, k, -pt(16), -pt(10)));
  }
  callouts.push({ lines: ctx.cableCallout ?? [], target: [cableX - 0.0122, above - 0.255], side: 1, end: "tap", dy: -0.0994 });
  callouts.push({ lines: ["3/4\" Conduit to", "above finished ceiling"], target: [cx + N2.conduitW, above + 0.347], side: 1, end: "arrow", dy: -0.25 });
  callouts.push({ lines: handheld ? ["Work Surface", "(by others)"] : ["Desk or Counter", "(by others)"], target: [wallL - 0.12, deskY + MIC.thick / 2], side: 1, end: "arrow", dy: -0.1 });
  callouts.push({ lines: handheld ? ["Mic Jack,", "Cord to Mic"] : ["Telecom Outlet,", "Patch Cord to Base"], target: [wallL + N2.boxIn + N2.boxW, boxY + N2.boxH / 2], side: 1, end: "arrow", dy: 0.1 });
  out.push(...stackCallouts(callouts.filter((c) => c.lines.length), wallL + N2.column, pt(11.25)));
  const all = inkBounds(out);
  const dx = Math.max(0, x0 - all.x);
  return { prims: dx ? shift(out, dx, 0) : out, w: all.x + all.w - x0 + dx + pt(4), h: all.y + all.h - top + pt(4) };
}
