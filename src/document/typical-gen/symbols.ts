import { DASH, TEXT, WEIGHT, pt, textWidth, type Prim } from "./geometry.ts";

/** Small wiring symbols, drawn the way Schneider draws them. Paper inches. */

/** Screw terminal: a circle with a slash, just inside a terminal strip's top edge. */
export function screwTerminal(x: number, y: number): Prim[] {
  const r = 0.028;
  return [
    { t: "circle", cx: x, cy: y, r, sw: WEIGHT.thin, fill: "#fff" },
    { t: "line", x1: x - r * 0.7, y1: y + r * 0.7, x2: x + r * 0.7, y2: y - r * 0.7, w: WEIGHT.thin },
  ];
}

/** Open terminal circle (pigtail devices and pass-through strips use filled dots). */
export function openTerminal(x: number, y: number): Prim {
  return { t: "circle", cx: x, cy: y, r: 0.028, sw: WEIGHT.thin, fill: "#fff" };
}

export function dot(x: number, y: number, r = 0.018): Prim {
  return { t: "circle", cx: x, cy: y, r, sw: WEIGHT.thin, fill: "#000", tag: "dot" };
}

/** Cable tick: a small ellipse around the cable with the code on a leader. */
export function cableTick(x: number, y: number, code: string, side: -1 | 1 = -1, bold = true): Prim[] {
  const lx = x + side * 0.12;
  return [
    { t: "ellipse", cx: x, cy: y, rx: 0.045, ry: 0.024, sw: WEIGHT.thin },
    { t: "poly", pts: [[x + side * 0.045, y], [x + side * 0.065, y - 0.035], [lx, y - 0.035]], w: WEIGHT.thin },
    { t: "text", x: lx + side * 0.01, y: y - 0.015, s: code, size: TEXT.body, anchor: side < 0 ? "end" : "start", bold },
  ];
}

/** Label box: a narrow upright rectangle with the cable label written sideways. */
export function labelBox(x: number, yTop: number, label: string): { prims: Prim[]; height: number } {
  const h = Math.max(0.45, textWidth(label, TEXT.body) + 0.12);
  const w = 0.1;
  return {
    height: h,
    prims: [
      { t: "rect", x: x - w / 2, y: yTop, w, h, sw: WEIGHT.thin, fill: "#fff" },
      { t: "text", x: x + pt(TEXT.body) * 0.35, y: yTop + h / 2, s: label, size: TEXT.body, anchor: "middle", rot: -90 },
    ],
  };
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

/** Contact symbol hanging under a terminal: two plates, a slash when normally closed. */
export function contact(x: number, yTop: number, closed: boolean): Prim[] {
  const w = 0.07;
  const out: Prim[] = [
    { t: "line", x1: x, y1: yTop, x2: x, y2: yTop + 0.1, w: WEIGHT.thin },
    { t: "line", x1: x - w, y1: yTop + 0.1, x2: x + w, y2: yTop + 0.1, w: WEIGHT.thin },
    { t: "line", x1: x - w, y1: yTop + 0.15, x2: x + w, y2: yTop + 0.15, w: WEIGHT.thin },
    { t: "line", x1: x, y1: yTop + 0.15, x2: x, y2: yTop + 0.3, w: WEIGHT.thin },
  ];
  if (closed) out.push({ t: "line", x1: x - 0.04, y1: yTop + 0.19, x2: x + 0.04, y2: yTop + 0.06, w: WEIGHT.thin });
  return out;
}

/** Coil symbol between two terminal lines (electric lock or strike). */
export function coil(xa: number, xb: number, y: number): Prim[] {
  const pts: [number, number][] = [[xa, y]];
  const loops = 4;
  const r = (xb - xa) / (loops * 2);
  for (let i = 0; i < loops; i++) {
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI - (Math.PI * k) / 8;
      pts.push([xa + r * (2 * i + 1) + r * Math.cos(a), y + r * Math.sin(a)]);
    }
  }
  return [
    { t: "poly", pts, w: WEIGHT.thin },
    { t: "line", x1: xa - 0.01, y1: y + r * 2.2, x2: xb + 0.01, y2: y + r * 2.2, w: WEIGHT.thin },
  ];
}

/** An RJ45 jack square (inside a box). */
export function jack(cx: number, cy: number, size = 0.18): Prim {
  return { t: "rect", x: cx - size / 2, y: cy - size / 2, w: size, h: size, sw: WEIGHT.thin };
}

/** An RJ45 plug: a small box with contact teeth, cable end on top or bottom. */
export function plug(cx: number, cy: number, facingDown: boolean): Prim[] {
  const w = 0.14;
  const h = 0.17;
  const y = cy - h / 2;
  const out: Prim[] = [{ t: "rect", x: cx - w / 2, y, w, h, sw: WEIGHT.thin, fill: "#fff" }];
  const ty = facingDown ? y + h - 0.06 : y + 0.02;
  for (let i = 0; i < 8; i++) {
    const tx = cx - w / 2 + 0.022 + i * 0.0137;
    out.push({ t: "line", x1: tx, y1: ty, x2: tx, y2: ty + 0.04, w: 0.2 });
  }
  return out;
}

export function dashedBox(x: number, y: number, w: number, h: number): Prim {
  return { t: "rect", x, y, w, h, sw: WEIGHT.thin, dash: DASH, tag: "junctionBox" };
}
