import { TEXT, WEIGHT, pt, textWidth, type Box, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { PLUG, TERMINAL_R, dashedBox, dot, plug, resistor } from "./symbols.ts";
import { connector, drawBox } from "./camera-boxes.ts";
import type { Pen } from "./wiring.ts";
import type { CableSpec, PartSpec, Terminal } from "./types.ts";

/**
 * Pieces of the AV wiring diagram (av-wiring.ts lays them out): the plug on a
 * cord, SE-011's telecom outlet with the patch cord down to the device, the
 * fan of a cable's conductors onto a device's screws or leads, the dashed
 * Junction Box, and a factory shorting clip. Cable conductors cross plainly,
 * as SE-011 SEC-M01 M3 draws its TRG lead over the 12V and GND leads (a dot
 * means a splice, nothing else). A jumper between a device's own screws hops
 * a wire it passes, as Edwards 5530M Fig. 7 draws (av-wiring-ends.ts).
 */

/** Width of a plain plug: RJ11, XLR, 3.5 mm, barrel, N or HDMI, drawn as a plain box like the barrel plug. */
const PLAIN_PLUG_W: Record<string, number> = { rj11: pt(10), xlr: pt(9), "3.5mm": pt(4), barrel: pt(6), n: pt(6), hdmi: pt(8) };

/** Plug of a cord at a jack: RJ45 as SE-011 draws it, a narrower RJ11, or a plain box (barrel, XLR, 3.5 mm, N). */
export function cordPlug(kind: Terminal["jack"], x: number, cy: number, facingDown: boolean): Prim[] {
  if (kind === "rj45" || kind === "bnc" || kind === "lc") return connector(x, cy, facingDown, kind);
  if (kind === "cord" || !kind) return [];
  const w = PLAIN_PLUG_W[kind] ?? pt(6);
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
const outletPart = (label: string): PartSpec => ({ id: "TO", kind: "telecomOutlet", label, productId: "", size: { w: 0, h: 0, d: 0 }, mount: { heightIn: 0, ref: "floor" }, slot: "wall", face: "both", terminals: [] });

/** The outlet (or a rack's patch panel) at x with its top at `top`, and the patch cord from its jack down to the plug over the device jack. */
export function outletAndPatch(pen: Pen, net: string, x: number, top: number, devPlugTop: number, label = "Telecom Outlet"): Box {
  const box: Box = { x: x - OUTLET.w / 2, y: top, w: OUTLET.w, h: OUTLET.h };
  pen.prims.push(...drawBox(outletPart(label), "outlet", box, false).prims);
  const upper = top + OUTLET.h + pt(4.5);
  pen.prims.push(...plug(x, upper + PLUG.h / 2, false));
  pen.seg(`${net}~patch`, x, upper + PLUG.h, x, devPlugTop, WEIGHT.cable);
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
  /** Pins that are flying leads: spliced at the fan end, the lead itself runs on down to the device. */
  leads: boolean[];
  /** The device the fan lands on, and its other screws' x: where an end-of-line resistor goes. */
  part?: string;
  across?: (terminal: string) => number | undefined;
}

/** Offset of a second wire under one screw, clear of the first wire's color word. */
const SECOND = pt(3.4);
/** Each further wire under one screw. */
export const MORE = pt(7);

/**
 * A cable's conductors fan from its end to the pins, each with its color
 * written on it. Where a line loops in and out of a device (Bogen's parallel
 * drawing), the second wire under a screw runs down beside the first and
 * meets it at the screw: two wires on one terminal, no splice dot. A flying
 * lead is spliced (dot) where the fan ends, inside the Junction Box.
 */
export function drawFan(pen: Pen, f: Fan, landed: Set<string>, key: (i: number) => string): void {
  const seg = (net: string, x1: number, y1: number, x2: number, y2: number) => fanSeg(pen, net, x1, y1, x2, y2);
  f.cable.conductors.forEach((k, i) => {
    const px = f.pins[i];
    if (px === undefined) return;
    const net = `${f.net}#${i}`;
    const id = key(i);
    if (f.leads[i]) {
      seg(net, f.x, f.cab, px, f.fanEnd);
      pen.prims.push(dot(px, f.fanEnd));
      if (landed.has(id)) return;
      landed.add(id);
      pen.seg(`${net}~lead`, px, f.fanEnd, px, f.devTop);
      // An end-of-line resistor across two flying leads (the 820 ohm bell resistor across a siren's leads).
      const lx = k.resistor?.mode === "parallel" && k.resistor.across && f.part && k.to[0]?.part === f.part ? f.across?.(k.resistor.across) : undefined;
      if (lx !== undefined) {
        const ry = f.fanEnd + (f.devTop - f.fanEnd) * 0.55;
        pen.prims.push(dot(px, ry), dot(lx, ry), ...resistor(Math.min(px, lx), ry, Math.max(px, lx), ry, k.resistor!.ohms, "resistor"));
        pen.resistors.push({ part: f.part!, x: (px + lx) / 2, y: ry });
      }
      return;
    }
    if (landed.has(id)) {
      // The second, third ... wire under one screw (a panel's AUX + feeding a keypad and two detectors) each run beside the last.
      let n = 1;
      while (landed.has(`${id}~${n}`)) n++;
      landed.add(`${id}~${n}`);
      // Wide enough apart that each wire keeps its color word clear of the next.
      const sx = px + SECOND + (n - 1) * MORE;
      seg(net, f.x, f.cab, sx, f.fanEnd);
      seg(net, sx, f.fanEnd, sx, f.devTop - pt(3));
      seg(net, sx, f.devTop - pt(3), px + pt(0.6), f.devTop);
      const cy = f.fanEnd + (f.devTop - f.fanEnd) * 0.25;
      // The first wire's color word moves down its wire when the two words would run into each other.
      if (n === 1) {
        for (const q of pen.prims) {
          if (q.t !== "text" || q.tag !== "color" || Math.abs(q.x - (px + SE.colorDx)) > 1e-6 || q.y < f.fanEnd || q.y > f.devTop) continue;
          const both = (textWidth(q.s, TEXT.body) + textWidth(k.color, TEXT.body)) / 2 + pt(1);
          if (q.y - cy < both) q.y = Math.min(cy + both, f.devTop - pt(3) - textWidth(q.s, TEXT.body) / 2);
        }
      }
      pen.prims.push({ t: "text", x: sx + SE.colorDx, y: cy, s: k.color, size: TEXT.body, rot: -90, anchor: "middle", halo: true, tag: "color" });
      return;
    }
    landed.add(id);
    seg(net, f.x, f.cab, px, f.fanEnd);
    // An end-of-line resistor sits at the device the conductor reaches first (its first landing), as the maker draws it.
    const eol = k.resistor && f.part && k.to[0]?.part === f.part ? k.resistor : undefined;
    if (eol?.mode === "series") {
      const r0 = f.fanEnd + (f.devTop - f.fanEnd) * 0.62;
      const r1 = Math.min(f.devTop - pt(2), r0 + pt(11));
      seg(net, px, f.fanEnd, px, r0);
      const art = resistor(px, r0, px, r1, eol.ohms, "resistor");
      // The value stands left of the zigzag, or right of it when another of the cable's wires runs there.
      const near = (side: number) => f.pins.some((q) => q !== undefined && (q - px) * side > 0.001 && (q - px) * side < pt(8));
      if (near(-1) && !near(1)) for (const q of art) if (q.t === "text") q.x = px + (px - q.x) + pt(3);
      pen.prims.push(...art);
      pen.resistors.push({ part: f.part!, x: px, y: (r0 + r1) / 2 });
      seg(net, px, r1, px, f.devTop);
      pen.prims.push({ t: "text", x: px + SE.colorDx, y: f.fanEnd + (r0 - f.fanEnd) / 2, s: k.color, size: TEXT.body, rot: -90, anchor: "middle", halo: true, tag: "color" });
      return;
    }
    seg(net, px, f.fanEnd, px, f.devTop);
    const lift = eol?.mode === "parallel" ? pt(6) : 0;
    pen.prims.push({ t: "text", x: px + SE.colorDx, y: (f.fanEnd + f.devTop) / 2 - pt(2) - lift, s: k.color, size: TEXT.body, rot: -90, anchor: "middle", halo: true, tag: "color" });
    const ax = eol?.mode === "parallel" && eol.across ? f.across?.(eol.across) : undefined;
    if (ax !== undefined) {
      // Across two screws, low over the box: down from the wire to the far screw, the zigzag between.
      const ry = f.devTop - pt(5);
      const art = resistor(px, ry, ax, ry, eol!.ohms, "resistor");
      const beside = art.find((q) => q.t === "text" && q.anchor !== "middle");
      // Its value stands right of the pair, or left of it when another wire of the cable drops there.
      const [lo, hi] = [Math.min(px, ax), Math.max(px, ax)];
      const wireAt = (a: number, b: number) => f.pins.some((q) => q !== undefined && q > a + 0.001 && q < b - 0.001);
      if (beside?.t === "text" && wireAt(hi, hi + pt(16)) && !wireAt(lo - pt(16), lo)) Object.assign(beside, { x: lo - pt(2), anchor: "end" });
      pen.prims.push(dot(px, ry), ...art, { t: "line", x1: ax, y1: ry, x2: ax, y2: f.devTop, w: WEIGHT.wire, tag: "resistor" });
      pen.resistors.push({ part: f.part!, x: (px + ax) / 2, y: ry });
    }
  });
}

/**
 * A conductor in a device's fan (or a jumper between its screws): drawn as a
 * wire, but tagged "fan:" so the collision checker reads it as line work. In
 * the fan, the in and out wires of a looped device must cross once (two
 * cables onto the same two screws cannot be drawn apart in the plane), and
 * Schneider draws such a crossing plainly. Text still may not touch it.
 */
export function fanSeg(pen: Pen, net: string, x1: number, y1: number, x2: number, y2: number): void {
  pen.prims.push({ t: "line", x1, y1, x2, y2, w: WEIGHT.wire, tag: `fan:${net}` });
  pen.segments.push({ net, x1, y1, x2, y2 });
}

/** A dashed box with its name sideways up its left side, as SE-011 labels "Junction Box". */
export function enclosure(box: Box, label: string): Prim[] {
  return [
    dashedBox(box.x, box.y, box.w, box.h),
    { t: "text", x: box.x - pt(3), y: box.y + box.h - pt(3.9), s: label, size: TEXT.body, rot: -90, tag: "jbLabel" },
  ];
}

/** A factory shorting clip over two adjacent screws (Bogen's TPU drawing rings COM and GND together). */
export function clipArt(ax: number, bx: number, cy: number): Prim {
  const r = TERMINAL_R + pt(0.7);
  const [l, h] = [Math.min(ax, bx), Math.max(ax, bx)];
  const k = r * 0.5523;
  return {
    t: "path",
    segs: [
      ["M", l, cy - r], ["L", h, cy - r],
      ["C", h + k, cy - r, h + r, cy - k, h + r, cy], ["C", h + r, cy + k, h + k, cy + r, h, cy + r],
      ["L", l, cy + r],
      ["C", l - k, cy + r, l - r, cy + k, l - r, cy], ["C", l - r, cy - k, l - k, cy - r, l, cy - r],
    ],
    w: WEIGHT.wire,
    tag: "shortingClip",
  };
}
