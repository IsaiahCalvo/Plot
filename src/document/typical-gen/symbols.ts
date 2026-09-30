import { DASH, TEXT, WEIGHT, pt, textWidth, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { anchorAt, placeSymbol } from "./symbols/index.ts";

/**
 * Small wiring symbols. The shapes are Schneider's own, lifted from the SE-011
 * vector PDF (see symbols/schneider-symbols.ts); this file only places them.
 */

/** Screw terminal (circle with a slash) centred at (x, y). Its wire lands on the box top. */
export function screwTerminal(x: number, y: number): Prim[] {
  return placeSymbol("screwTerminal", x, y);
}

/** Pigtail terminal circle centred at (x, y). */
export function openTerminal(x: number, y: number): Prim[] {
  return placeSymbol("openTerminal", x, y);
}

/** Splice dot. `r` kept for callers that draw other dots; Schneider's is 1.69 pt. */
export function dot(x: number, y: number, r = pt(1.69)): Prim {
  return { t: "circle", cx: x, cy: y, r, sw: 0.24, fill: "#000", tag: "dot" };
}

/**
 * Cable code tag: an open ellipse on the cable with a leader to the code.
 * The ellipse is open, so the cable line runs straight through it.
 */
export function cableTick(x: number, y: number, code: string, side: -1 | 1 = -1): Prim[] {
  const id = side < 0 ? "cableTagLeft" : "cableTagRight";
  const [tx, ty] = anchorAt(id, side < 0 ? "textEnd" : "textStart", x, y);
  return [
    ...placeSymbol(id, x, y, { tag: "cableTag" }),
    { t: "text", x: tx, y: ty, s: code, size: TEXT.body, anchor: side < 0 ? "end" : "start", tag: "cableCode" },
  ];
}

/** Label box: Schneider's 6.75 x 40.5 pt upright rectangle, the label written sideways. */
export function labelBox(x: number, yTop: number, label: string): { prims: Prim[]; height: number } {
  // SE-011: 40.5 pt for "CR-D-xx-yy", 36 pt for "C-yy-zz": the words plus about 18 pt, in 4.5 pt steps.
  const h = Math.max(pt(36), Math.ceil((textWidth(label, TEXT.body) + pt(18)) / pt(4.5) - 1e-6) * pt(4.5));
  const prims: Prim[] = Math.abs(h - SE.labelH) > 1e-9
    ? [{ t: "rect", x: x - SE.labelW / 2, y: yTop, w: SE.labelW, h, sw: WEIGHT.thin, fill: "#fff" }]
    : placeSymbol("labelBox", x, yTop);
  prims.push({ t: "text", x: x + SE.colorDx, y: yTop + h / 2, s: label, size: TEXT.body, anchor: "middle", rot: -90 });
  return { height: h, prims };
}

/** A resistor zigzag between two points on a straight run (vertical or horizontal). */
export function resistor(x1: number, y1: number, x2: number, y2: number, ohms: number, tag = "resistor"): Prim[] {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const body = Math.min(0.16, len * 0.7);
  const lead = (len - body) / 2;
  const amp = 0.025;
  const pts: [number, number][] = [[x1, y1], [x1 + ux * lead, y1 + uy * lead]];
  const teeth = 6;
  for (let i = 1; i <= teeth; i++) {
    const s = lead + (body * (i - 0.5)) / teeth;
    const side = i % 2 ? 1 : -1;
    pts.push([x1 + ux * s - uy * amp * side, y1 + uy * s + ux * amp * side]);
  }
  pts.push([x1 + ux * (lead + body), y1 + uy * (lead + body)], [x2, y2]);
  const vertical = Math.abs(uy) > Math.abs(ux);
  const label = ohms >= 1000 ? `${ohms / 1000}kΩ` : `${ohms}Ω`;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  return [
    { t: "poly", pts, w: WEIGHT.thin, tag },
    vertical
      ? { t: "text", x: mx - 0.035, y: my, s: label, size: TEXT.body, rot: -90, anchor: "middle", tag: "resistorLabel" }
      : { t: "text", x: mx, y: my - 0.045, s: label, size: TEXT.body, anchor: "middle", tag: "resistorLabel" },
  ];
}

/**
 * Contact plates under a terminal, top plate at `yTop`: two plates for normally
 * open, the same with Schneider's slash for normally closed.
 */
export function contact(x: number, yTop: number, closed: boolean): Prim[] {
  return placeSymbol(closed ? "contactNC" : "contactNO", x, yTop, { tag: closed ? "contactNC" : "contactNO" });
}

/** Coil loops from xa to xb at y (Schneider's lock coil, stretched to the pin span), core line under it. */
export function coil(xa: number, xb: number, y: number): Prim[] {
  return placeSymbol("coil", xa, y, { scaleX: (xb - xa) / (2 * SE.pitch), tag: "coil" });
}

/** An RJ45 jack square (inside a box). SE-011: 18 pt square. */
export function jack(cx: number, cy: number, size = pt(18)): Prim {
  return { t: "rect", x: cx - size / 2, y: cy - size / 2, w: size, h: size, sw: WEIGHT.thin };
}

/** Plug size on SE-011: 13.5 x 18 pt. */
export const PLUG = { w: pt(13.5), h: pt(18) } as const;

/** An RJ45 plug centred at (cx, cy): eight 4.54 pt contact teeth at the jack end, 1.125 pt apart. */
export function plug(cx: number, cy: number, facingDown: boolean): Prim[] {
  const { w, h } = PLUG;
  const y = cy - h / 2;
  const out: Prim[] = [{ t: "rect", x: cx - w / 2, y, w, h, sw: WEIGHT.thin, fill: "#fff" }];
  const y0 = facingDown ? y + h - pt(4.54) : y;
  for (let i = 0; i < 8; i++) {
    const tx = cx - pt(3.94) + i * pt(1.125);
    out.push({ t: "line", x1: tx, y1: y0, x2: tx, y2: y0 + pt(4.54), w: WEIGHT.thin });
  }
  return out;
}

export function dashedBox(x: number, y: number, w: number, h: number): Prim {
  return { t: "rect", x, y, w, h, sw: WEIGHT.thin, dash: DASH, tag: "junctionBox" };
}
