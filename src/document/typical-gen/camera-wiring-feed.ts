import { TEXT, WEIGHT, pt, type Box, type Prim } from "./geometry.ts";
import { openTerminal, TERMINAL_R } from "./symbols.ts";
import type { Pen } from "./wiring.ts";
import type { CableSpec, PartSpec } from "./types.ts";

/**
 * A power cable from a supply to a chain part beside it (a fiber pole's
 * media converter fed on F1): every conductor its code has, drawn as the
 * door typicals draw a cable. The jacket runs between the boxes with its
 * code on a tag oval; at each end it breaks out into its conductors, each
 * with its color word, landing on an open terminal named as the product
 * prints it (+V and -V on the supply, DC+ and DC- on the converter).
 */

const sign = (s: string) => s.replace("-", "−");

/** A tall oval across a horizontal cable, its code above it on a short leader. */
function tagOval(x: number, y: number, code: string): Prim[] {
  const rx = pt(1.6);
  const ry = pt(4);
  const k = 0.5523;
  const d = `M${x} ${y - ry}C${x + k * rx} ${y - ry} ${x + rx} ${y - k * ry} ${x + rx} ${y}C${x + rx} ${y + k * ry} ${x + k * rx} ${y + ry} ${x} ${y + ry}C${x - k * rx} ${y + ry} ${x - rx} ${y + k * ry} ${x - rx} ${y}C${x - rx} ${y - k * ry} ${x - k * rx} ${y - ry} ${x} ${y - ry}Z`;
  const segs: Extract<Prim, { t: "path" }>["segs"] = [];
  for (const m of d.matchAll(/([MCZ])([^MCZ]*)/g)) {
    const n = m[2]!.trim() ? m[2]!.trim().split(/\s+/).map(Number) : [];
    if (m[1] === "M") segs.push(["M", n[0]!, n[1]!]);
    else if (m[1] === "C") segs.push(["C", n[0]!, n[1]!, n[2]!, n[3]!, n[4]!, n[5]!]);
    else segs.push(["Z"]);
  }
  return [
    { t: "path", segs, w: WEIGHT.thin, fill: "#fff", tag: "cableTag" },
    { t: "line", x1: x, y1: y - ry, x2: x + pt(4), y2: y - ry - pt(5), w: WEIGHT.thin, tag: "cableTag" },
    { t: "text", x: x + pt(5), y: y - ry - pt(5.5), s: code, size: TEXT.body, tag: "cableCode" },
  ];
}

/**
 * Draw `c` from the supply box `sb` (right) to the fed box `b` (left).
 * Conductors break out `fan` in from each box and land on terminals just
 * inside it, one pitch apart around the cable's line `y`.
 */
export function drawFeed(pen: Pen, c: CableSpec, supply: PartSpec, fed: PartSpec, b: Box, sb: Box, y: number): Prim[] {
  const out: Prim[] = [];
  const n = c.conductors.length;
  const pitch = pt(12);
  // Long enough that each color word stands one text height clear of both box edges (edc-library-reaudit, N13).
  const fan = pt(26);
  const clear = pt(5);
  const x0 = b.x + b.w;
  const x1 = sb.x;
  const ys = c.conductors.map((_, i) => y + (i - (n - 1) / 2) * pitch);
  const inset = pt(5);
  // The jacket between the two breakouts.
  pen.seg(c.id, x0 + fan + pt(6), y, x1 - fan - pt(6), y, WEIGHT.cable);
  out.push(...tagOval((x0 + x1) / 2, y, c.code));
  c.conductors.forEach((k, i) => {
    const net = `${c.id}#${i}`;
    const cy = ys[i]!;
    const at = (part: PartSpec) => k.to.find((r) => r.part === part.id)?.terminal;
    const left = at(fed);
    const right = at(supply);
    // Fed end: terminal inside the box edge, the conductor in to it, then the breakout to the jacket.
    pen.path(net, [[x0 + fan + pt(6), y], [x0 + fan, cy], [x0 - inset + TERMINAL_R, cy]]);
    pen.path(net, [[x1 - fan - pt(6), y], [x1 - fan, cy], [x1 + inset - TERMINAL_R, cy]]);
    out.push(...openTerminal(x0 - inset, cy), ...openTerminal(x1 + inset, cy));
    if (left) out.push({ t: "text", x: x0 - inset - pt(3.5), y: cy + pt(1.6), s: sign(left), size: TEXT.body, anchor: "end", tag: "terminalName" });
    if (right) out.push({ t: "text", x: x1 + inset + pt(3.5), y: cy + pt(1.6), s: sign(right), size: TEXT.body, anchor: "start", tag: "terminalName" });
    // Color words over each conductor, both ends, one text height in from the box edge.
    out.push({ t: "text", x: x0 + clear, y: cy - pt(1.5), s: k.color, size: TEXT.body, anchor: "start", tag: "conductorColor" });
    out.push({ t: "text", x: x1 - clear, y: cy - pt(1.5), s: k.color, size: TEXT.body, anchor: "end", tag: "conductorColor" });
  });
  return out;
}
