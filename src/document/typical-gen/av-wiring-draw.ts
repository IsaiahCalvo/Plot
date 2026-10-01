import { TEXT, WEIGHT, pt, type Box, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { PLUG, dashedBox, dot, plug } from "./symbols.ts";
import { drawBox } from "./camera-boxes.ts";
import { hopSeg } from "./av-hop.ts";
import type { Pen } from "./wiring.ts";
import type { CableSpec, PartSpec, Terminal } from "./types.ts";

/**
 * Pieces of the AV wiring diagram (av-wiring.ts lays them out): the plug on a
 * cord, SE-011's telecom outlet with the patch cord down to the device, the
 * fan of a cable's conductors onto a device's screws or leads, and the dashed
 * box each device sits in.
 */

/** Plug of a cord at a jack: RJ45 as SE-011 draws it, a narrower RJ11, or a barrel power plug. */
export function cordPlug(kind: Terminal["jack"], x: number, cy: number, facingDown: boolean): Prim[] {
  if (kind === "rj45") return plug(x, cy, facingDown);
  if (kind === "cord" || !kind) return [];
  const w = kind === "rj11" ? pt(10) : pt(6);
  const h = PLUG.h;
  const out: Prim[] = [{ t: "rect", x: x - w / 2, y: cy - h / 2, w, h, sw: WEIGHT.thin, fill: "#fff", tag: `plug:${kind}` }];
  if (kind === "rj11") {
    const y0 = facingDown ? cy + h / 2 - pt(4.54) : cy - h / 2;
    for (let i = 0; i < 4; i++) out.push({ t: "line", x1: x - pt(1.7) + i * pt(1.125), y1: y0, x2: x - pt(1.7) + i * pt(1.125), y2: y0 + pt(4.54), w: WEIGHT.thin });
  }
  return out;
}

/** Telecom outlet (SE-011 N1: 58.5 x 72 pt, jack near its bottom, name sideways on its left). */
export const OUTLET = { w: pt(58.5), h: pt(72) } as const;
const OUTLET_PART: PartSpec = { id: "TO", kind: "telecomOutlet", label: "Telecom Outlet", productId: "", size: { w: 0, h: 0, d: 0 }, mount: { heightIn: 0, ref: "floor" }, slot: "wall", face: "both", terminals: [] };

/** The outlet at x with its top at `top`, and the patch cord from its jack down to the plug over the device jack. */
export function outletAndPatch(pen: Pen, net: string, x: number, top: number, devPlugTop: number): Box {
  const box: Box = { x: x - OUTLET.w / 2, y: top, w: OUTLET.w, h: OUTLET.h };
  pen.prims.push(...drawBox(OUTLET_PART, "outlet", box, false).prims);
  const upper = top + OUTLET.h + pt(4.5);
  pen.prims.push(...plug(x, upper + PLUG.h / 2, false));
  hopSeg(pen, `${net}~patch`, x, upper + PLUG.h, x, devPlugTop, WEIGHT.cable);
  return box;
}

export interface Fan {
  cable: CableSpec;
  net: string;
  /** Where the cable ends and its conductors open out. */
  x: number;
  cab: number;
  fanEnd: number;
  devTop: number;
  /** Pin x per conductor (undefined: the conductor does not land on this device). */
  pins: (number | undefined)[];
  /** Pins that are flying leads: always spliced at the fan end, no color word on the lead. */
  leads: boolean[];
}

/**
 * A cable's conductors fan from its end to the pins. The first conductor to
 * reach a pin runs down to it with its color written on it; a second one
 * meets it there with a splice dot. Leads are spliced where the fan ends.
 */
export function drawFan(pen: Pen, f: Fan, landed: Set<string>, key: (i: number) => string): void {
  f.cable.conductors.forEach((k, i) => {
    const px = f.pins[i];
    if (px === undefined) return;
    const net = `${f.net}#${i}`;
    hopSeg(pen, net, f.x, f.cab, px, f.fanEnd);
    const id = key(i);
    if (landed.has(id) || f.leads[i]) {
      pen.prims.push(dot(px, f.fanEnd));
      if (landed.has(id)) return;
    }
    landed.add(id);
    hopSeg(pen, net, px, f.fanEnd, px, f.devTop);
    if (!f.leads[i]) pen.prims.push({ t: "text", x: px + SE.colorDx, y: (f.fanEnd + f.devTop) / 2, s: k.color, size: TEXT.body, rot: -90, anchor: "middle", halo: true, tag: "color" });
  });
}

/** A dashed enclosure with its name sideways up its left side, as SE-011 labels "Junction Box". */
export function enclosure(box: Box, label: string): Prim[] {
  return [
    dashedBox(box.x, box.y, box.w, box.h),
    { t: "text", x: box.x - pt(3), y: box.y + box.h - pt(3.9), s: label, size: TEXT.body, rot: -90, tag: "jbLabel" },
  ];
}
