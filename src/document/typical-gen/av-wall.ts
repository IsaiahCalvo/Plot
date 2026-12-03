import { TEXT, WEIGHT, pt, shift, type Prim } from "./geometry.ts";
import type { Callout } from "./camera-callouts.ts";
import { keyAt, stackCallouts, type ViewOut, inkBounds } from "./av-view-parts.ts";
import { deviceArt, deviceScale } from "./av-wall-art.ts";
import { N2, cableOverCeiling, conduit, grayWall, wallWord } from "./av-wall-n2.ts";
import { surfaceView } from "./av-wall-surface.ts";
import { deskTopView, deskView } from "./av-wall-desk.ts";
import { deskMicView } from "./av-wall-mic.ts";
import { floorView } from "./av-wall-floor.ts";
import type { AvContext, AvView, PartSpec } from "./types.ts";

/**
 * Wall sections for AV parts, built as SE-011 SEC-O01 N2's left view
 * ("Recessed Wall Mounted - Interior"), at N2's paper sizes (av-wall-n2.ts):
 * the thin gray wall with the finished ceiling capping its top; each device's
 * box through the wall, its back in the cavity; the 3/4" conduit in the
 * cavity on the top box, stopping under the ceiling with a break; the cable
 * over the ceiling, down the conduit, onto the Telecom Outlet in the box
 * (PoE) and out to the device as the patch cord, or straight out to the
 * device's terminals (analog). Devices are drawn N2's size with the key
 * bubble inside them. No floor and no dimension: heights are in the notes, as
 * N2 and M3 put them. Surface-mounted exterior and siren views are in
 * av-wall-surface.ts.
 */

type Co = Callout & { dy?: number };
const bi = { bold: true, italic: true } as const;
const GAP = 0.32;

export function wallView(view: AvView, ctx: AvContext, parts: PartSpec[], _aff: Record<string, number>, keys: Map<string, number>, x0: number, top: number): ViewOut {
  if (view.under === "desk") return deskView(view, ctx, parts, keys, x0, top);
  if (view.on === "deskMic") return deskMicView(view, ctx, parts, keys, x0, top);
  if (view.on === "desk") return deskTopView(view, ctx, parts, keys, x0, top);
  if (view.on === "floor") return floorView(view, ctx, parts, keys, x0, top);
  if (view.mount === "outdoor" || view.wall === "hatched") return surfaceView(view, ctx, parts, keys, x0, top);
  const out: Prim[] = [];
  const callouts: Co[] = [];
  const devices = parts.filter((p) => !p.art).sort((a, b) => b.mount.heightIn - a.mount.heightIn);
  const boxOf = (d: PartSpec) => parts.find((p) => p.id === d.within && (p.art === "backBox" || p.art === "weatherBox"));
  const wallL = x0 + N2.ceilingRun;
  const ceilY = top + pt(16) + 0.26;
  // Device centres down the wall: N2's first, then each next one clear of the one above.
  const ys: number[] = [];
  devices.forEach((d, i) => {
    const art = deviceArt(d, wallL, 0);
    if (!i) ys.push(ceilY + N2.firstDevice);
    else ys.push(ys[i - 1]! + Math.max(N2.boxH + GAP, (deviceArt(devices[i - 1]!, wallL, 0).h + art.h) / 2 + GAP));
  });
  const yBot = (ys[ys.length - 1] ?? ceilY) + N2.below;
  out.push({ t: "text", x: wallL + N2.wall / 2, y: top + pt(8), s: view.caption, size: TEXT.body, anchor: "middle", bold: true, tag: `view:${view.mount}` });
  // The wall, broken where each box goes through it.
  const cuts = devices.filter(boxOf).map((d, i) => [ys[devices.indexOf(d)]! - N2.boxH / 2, ys[devices.indexOf(d)]! + N2.boxH / 2] as const).sort((a, b) => a[0] - b[0]);
  let from = ceilY;
  for (const [a, b] of cuts) {
    out.push(grayWall(wallL, from, a));
    from = b;
  }
  out.push(grayWall(wallL, from, yBot), wallWord(wallL, yBot));
  // The finished ceiling runs over the wall's top and caps it.
  out.push({ t: "rect", x: wallL - N2.ceilingRun, y: ceilY, w: N2.ceilingRun + N2.wall, h: N2.ceiling, sw: WEIGHT.thin, fill: N2.gray, tag: "ceiling" });
  out.push({ t: "text", x: wallL - N2.ceilingRun + 0.046, y: ceilY + 0.1391, s: "Finished Ceiling", size: TEXT.body, ...bi, tag: "ceilingLabel" });
  const cx = wallL + N2.conduitX;
  const cableX = cx + 0.0313;
  let above = ceilY + N2.conduitTop;
  devices.forEach((d, i) => {
    const cy = ys[i]!;
    const box = boxOf(d);
    const art = deviceArt(d, wallL, cy);
    out.push(...art.prims);
    const k = keys.get(d.id);
    if (k) out.push(...keyAt(art.key[0], art.key[1], k));
    const guard = parts.find((p) => p.art === "guard" && p.within === d.id);
    if (guard) out.push(...guardArt(guard, d, wallL, cy, keys.get(guard.id)));
    if (!box) return;
    const bt = cy - N2.boxH / 2;
    const first = above === ceilY + N2.conduitTop;
    // Conduit on the box top, in the cavity: to above the finished ceiling from the top box, or up to the box above.
    if (first) {
      out.push(conduit(cx, above, bt), cableOverCeiling(cableX, above));
      callouts.push({ lines: ctx.cableCallout ?? [], target: [cableX - 0.0122, above - 0.255], side: 1, end: "tap", dy: -0.0994 });
      callouts.push({ lines: ["3/4\" Conduit to", "above finished ceiling"], target: [cx + N2.conduitW, above + Math.min(0.347, (bt - above) * 0.6)], side: 1, end: "arrow", dy: -0.25 });
    } else {
      out.push({ t: "rect", x: cx, y: above, w: N2.conduitW, h: bt - above, sw: WEIGHT.frame, fill: "#fff", tag: "conduit" });
      callouts.push({ lines: ["3/4\" Conduit"], target: [cx + N2.conduitW, (above + bt) / 2], side: 1, end: "arrow", dy: -0.08 });
    }
    out.push({ t: "line", x1: cableX, y1: above, x2: cableX - 0.009, y2: bt, w: WEIGHT.frame, tag: "fieldCable" });
    out.push({ t: "rect", x: wallL + N2.boxIn, y: bt, w: N2.boxW, h: N2.boxH, sw: WEIGHT.frame, fill: "#fff", tag: `box:${box.id}` });
    // In the box: the cable (or patch cord) on down and out to the device's back (N2's curve).
    const X = (dx: number) => wallL + dx;
    const Y = (dy: number) => bt + dy;
    out.push({ t: "path", segs: [["M", X(0.0902), Y(0)], ["C", X(0.0856), Y(0.0543), X(0.0765), Y(0.1055), X(0.0745), Y(0.1635)], ["C", X(0.0717), Y(0.2418), X(0.0815), Y(0.3324), X(0.0068), Y(0.2968)]], w: WEIGHT.frame, tag: "fieldCable" });
    if (d.terminals.some((t) => t.jack === "rj45")) {
      out.push({ t: "rect", x: X(0.0445), y: Y(0.0332), w: 0.0546, h: 0.1211, sw: WEIGHT.frame, fill: "#fff", tag: "telecomOutlet" });
      callouts.push({ lines: ["Telecom Outlet"], target: [X(0.0991), Y(0.0468)], side: 1, end: "arrow", dy: -0.1716 });
      callouts.push({ lines: ["CAT6 Patch Cord"], target: [X(0.0797), Y(0.2076)], side: 1, end: "tap", dy: -0.176 });
    }
    callouts.push({ lines: [box.label], target: [X(N2.boxIn + N2.boxW), Y(0.361)], side: 1, end: "arrow", dy: -0.111 });
    above = bt + N2.boxH;
  });
  out.push(...stackCallouts(callouts.filter((c) => c.lines.length), wallL + N2.column, pt(11.25)));
  const all = inkBounds(out);
  const dx = Math.max(0, x0 - all.x);
  return { prims: dx ? shift(out, dx, 0) : out, w: all.x + all.w - x0 + dx + pt(4), h: all.y + all.h - top + pt(4) };
}

/**
 * A wire guard (Sapling SAG-1200) over a wall device, from the side: the
 * cage stands off the wall past the device's face, its front and top and
 * bottom bars drawn bold, the wire mesh between the device and the front
 * thin. Same scale as the device. Keyed from the room side.
 */
function guardArt(guard: PartSpec, d: PartSpec, face: number, cy: number, key: number | undefined): Prim[] {
  const s = deviceScale(d);
  const gh = guard.size.h * s;
  const gd = guard.size.d * s;
  const top = cy - gh / 2;
  const fx = face - gd;
  const devFront = face - d.size.d * s;
  const tag = `part:${guard.id}`;
  const out: Prim[] = [{ t: "poly", pts: [[face, top], [fx, top], [fx, top + gh], [face, top + gh]], w: WEIGHT.box, tag }];
  // Mesh in front of the device: wires every sixth of the height and two across the depth.
  for (let i = 1; i < 6; i++) out.push({ t: "line", x1: fx, y1: top + (gh * i) / 6, x2: devFront - pt(1), y2: top + (gh * i) / 6, w: WEIGHT.thin, tag });
  for (const f of [1 / 3, 2 / 3]) out.push({ t: "line", x1: fx + (devFront - fx) * f, y1: top, x2: fx + (devFront - fx) * f, y2: top + gh, w: WEIGHT.thin, tag });
  if (key) out.push(...keyAt(fx, top + gh / 12, key, -pt(14), -pt(8)));
  return out;
}
