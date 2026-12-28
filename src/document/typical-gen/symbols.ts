import { DASH, TEXT, WEIGHT, pt, textWidth, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { anchorAt, placeSymbol } from "./symbols/index.ts";

/**
 * Small wiring symbols. The shapes are Schneider's own, lifted from the SE-011
 * vector PDF (see symbols/schneider-symbols.ts); this file only places them.
 */

/** Radius of the terminal circle: 2.25 pt, SE-011's pigtail circle. */
export const TERMINAL_R = pt(2.25);

/**
 * A terminal, centred at (x, y): one plain open circle, the IEEE 315 / ANSI
 * terminal symbol. Screw, spring and pigtail terminals all draw this way, so
 * the drawing reads one way everywhere. Filled dots mean splices and
 * junctions only. (Schneider's slashed circle came from one pasted reader
 * block and is not used.)
 */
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

/**
 * One height for every label box on a typical, as SE-011 does: all four A1
 * boxes are 40.5 pt although "REX-D-xx-yy" is the longest; N1's "C-yy-zz" box
 * is 36 pt. Rule that gives both: the longest label plus at least 16 pt
 * (8 pt clear each end), rounded up to 4.5 pt, never under 36 pt.
 */
export function labelBoxHeight(labels: string[]): number {
  const w = Math.max(0, ...labels.map((s) => textWidth(s, TEXT.body)));
  return Math.max(pt(36), Math.ceil((w + pt(16)) / pt(4.5) - 1e-6) * pt(4.5));
}

/** Label box: Schneider's 6.75 pt wide upright rectangle, the label written sideways, centred. */
export function labelBox(x: number, yTop: number, label: string, h = labelBoxHeight([label]), textAt: "middle" | "bottom" = "middle"): { prims: Prim[]; height: number } {
  const prims: Prim[] = Math.abs(h - SE.labelH) > 1e-9
    ? [{ t: "rect", x: x - SE.labelW / 2, y: yTop, w: SE.labelW, h, sw: WEIGHT.thin, fill: "#fff", tag: "labelBox" }]
    : placeSymbol("labelBox", x, yTop, { tag: "labelBox" });
  // Door typicals (SE-011, Galaxy): the label starts 4 pt above the box end, so it sits low in the box.
  const low = textAt === "bottom";
  prims.push({ t: "text", x: x + SE.colorDx, y: low ? yTop + h - pt(4) : yTop + h / 2, s: label, size: TEXT.body, anchor: low ? "start" : "middle", rot: -90, tag: "labelText" });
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
  // Between two screws closer than its own words, the value goes beside the far one, not over both wires.
  if (!vertical && textWidth(label, TEXT.body) + pt(1) > len) {
    return [
      { t: "poly", pts, w: WEIGHT.thin, tag },
      { t: "text", x: Math.max(x1, x2) + pt(3.5), y: my + pt(1.6), s: label, size: TEXT.body, tag: "resistorLabel" },
    ];
  }
  return [
    { t: "poly", pts, w: WEIGHT.thin, tag },
    vertical
      ? { t: "text", x: mx - 0.05, y: my, s: label, size: TEXT.body, rot: -90, anchor: "middle", tag: "resistorLabel" }
      : { t: "text", x: mx, y: my - 0.05, s: label, size: TEXT.body, anchor: "middle", tag: "resistorLabel" },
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
