import { DASH, TEXT, WEIGHT, pt, textWidth, wrap, type Box, type Prim } from "./geometry.ts";
import { homeRatingLines } from "./home-part.ts";
import { SE } from "./se011.ts";
import { cableTick, openTerminal, TERMINAL_R } from "./symbols.ts";
import type { CableSpec, PartSpec } from "./types.ts";
import type { Pen } from "./wiring.ts";

/**
 * A head-end supply at the top of its home run, as Galaxy SEC-L12 (Door Type
 * B5, page 136) draws its "Local Lock Power Supply (by others)": a dashed box
 * round a 0.5 pt terminal block, a group word over the terminals ("OUT"), a
 * word over each, open terminal circles, the name sideways on the left. Here
 * the block holds the terminals L4 lands on, named as printed (`homeTerminals`),
 * and the conductors leave its foot, colour words in the dashed box, then
 * converge into the cable at its code tag. Measured on page 136, points.
 */
const G = {
  /** Dashed box: 3.37 pt over and right of the block, 8.44 pt left, 12.38 pt under (the colour words' room). */
  padTop: pt(3.37),
  padLeft: pt(8.44),
  padRight: pt(3.37),
  padFoot: pt(12.38),
  /** Colour words centred 6.15 pt from the block. */
  colorFromBlock: pt(6.15),
  /** Conductors run 0.7 pt past the dashed box, then converge into the cable over 4.5 pt. */
  past: pt(0.7),
  converge: pt(4.5),
  /** The code tag sits 2.1 pt along the cable from where the conductors meet. */
  tag: pt(2.1),
  /** Terminal pitch 6.75 pt, block 4.5 pt past the end pins. */
  pitch: pt(6.75),
  pinPad: pt(4.5),
  /** Group word baseline 5.25 pt under the block top; a second row 5.4 pt under it. */
  row1: pt(5.25),
  row: pt(5.4),
  /** Block foot 1.47 pt under the circles. */
  foot: pt(1.47),
  /** Name: 6 pt Calibri, lines 7.2 pt apart, the last 4.06 pt left of the dashed box. */
  nameGap: pt(4.06),
  nameLine: pt(7.2),
  nameWrap: pt(38),
} as const;

const WORDS = { font: "calibri" } as const;

export interface SupplyGeo {
  part: PartSpec;
  /** Pins left to right: printed name, x from the cable, the conductors (colours) landing on it. */
  pins: { name: string; word: string; dx: number; colors: string[] }[];
  header: string;
  blockW: number;
  blockH: number;
  blockLeft: number;
  names: string[];
  /** Dashed box, relative to the cable x and to the point the conductors meet (y up is negative). */
  box: { x0: number; x1: number; y0: number; y1: number };
  /** Highest point of the drawing above the meeting point (positive). */
  top: number;
  /** Lowest wide part (dashed box or name) above the meeting point (positive). */
  low: number;
  /** Leftmost and rightmost x from the cable, the name included. */
  left: number;
  right: number;
}

/** The words the terminals share in front ("OUTPUT 1"), whole words only, and what is left of each. */
export function splitCommon(names: string[]): { header: string; rest: string[] } {
  if (names.length < 2) return { header: "", rest: names };
  const words = names.map((n) => n.split(/\s+/));
  let k = 0;
  while (words.every((w) => k < w.length - 1 && w[k] === words[0]![k])) k++;
  return { header: words[0]!.slice(0, k).join(" "), rest: words.map((w) => w.slice(k).join(" ")) };
}

export function supplyGeo(cable: CableSpec, part: PartSpec): SupplyGeo {
  const map = cable.homeTerminals ?? {};
  const order: { name: string; colors: string[] }[] = [];
  for (const k of cable.conductors) {
    const name = map[k.color];
    if (!name) continue;
    const hit = order.find((o) => o.name === name);
    if (hit) hit.colors.push(k.color);
    else order.push({ name, colors: [k.color] });
  }
  const { header, rest } = splitCommon(order.map((o) => o.name));
  const w = (s: string) => textWidth(s, TEXT.name, WORDS);
  const pitch = Math.max(G.pitch, ...rest.map((s) => w(s) + pt(2.5)));
  const span = (order.length - 1) * pitch;
  const pins = order.map((o, i) => ({ name: o.name, word: rest[i]!, dx: -span / 2 + i * pitch, colors: o.colors }));
  const blockW = Math.max(span + 2 * G.pinPad, w(header) + pt(4), ...rest.map((s) => w(s) + pt(4)));
  const rows = header ? 2 : 1;
  const circleCy = G.row1 + (rows - 1) * G.row + pt(0.5) + TERMINAL_R;
  const blockH = circleCy + TERMINAL_R + G.foot;
  const blockLeft = -blockW / 2;
  // Box geometry from the meeting point up: converge, run past, the foot room, the block, the top pad.
  const y1 = -(G.converge + G.past);
  const blockBottom = y1 - G.padFoot;
  const y0 = blockBottom - blockH - G.padTop;
  const box = { x0: blockLeft - G.padLeft, x1: blockLeft + blockW + G.padRight, y0, y1 };
  const names = supplyNames(cable, part);
  const longest = Math.max(0, ...names.map((s) => w(s)));
  const mid = (y0 + y1) / 2;
  const top = Math.max(-y0, -(mid - longest / 2));
  const low = Math.min(-y1, -(mid + longest / 2));
  const left = box.x0 - G.nameGap - (names.length - 1) * G.nameLine - pt(4.5);
  return { part, pins, header, blockW, blockH, blockLeft, names, box, top, low, left, right: box.x1 };
}

/** Name lines: the part's name, its product, "(by others)", then each rated port. */
function supplyNames(cable: CableSpec, part: PartSpec): string[] {
  const name = part.nameLines ? [...part.nameLines] : wrap(part.label, TEXT.name, G.nameWrap, WORDS);
  const product = part.productId && !/placeholder/i.test(part.productId) ? [part.productId] : [];
  return [...name, ...product, ...(part.byOthers ? ["(by others)"] : []), ...homeRatingLines(cable)];
}

/** Draw the supply, its conductors and the code tag; the cable then runs down from (x, yc). Returns the dashed box. */
export function drawSupply(pen: Pen, cable: CableSpec, g: SupplyGeo, x: number, yc: number): Box {
  const box: Box = { x: x + g.box.x0, y: yc + g.box.y0, w: g.box.x1 - g.box.x0, h: g.box.y1 - g.box.y0 };
  pen.prims.push({ t: "rect", ...box, sw: WEIGHT.thin, dash: DASH, tag: `homePart:${g.part.id}` });
  const bTop = box.y + G.padTop;
  const bx = x + g.blockLeft;
  pen.prims.push({ t: "rect", x: bx, y: bTop, w: g.blockW, h: g.blockH, sw: WEIGHT.box, fill: "#fff", tag: "homeBlock" });
  const text = (s: string, tx: number, ty: number, tag: string): Prim => ({ t: "text", x: tx, y: ty, s, size: TEXT.name, anchor: "middle", font: "calibri", tag });
  const rows = g.header ? 2 : 1;
  if (g.header) pen.prims.push(text(g.header, x + (g.pins[0]!.dx + g.pins[g.pins.length - 1]!.dx) / 2, bTop + G.row1, "homeHeader"));
  const cy = bTop + G.row1 + (rows - 1) * G.row + pt(0.5) + TERMINAL_R;
  const bBottom = bTop + g.blockH;
  for (const p of g.pins) {
    const px = x + p.dx;
    pen.prims.push(text(p.word, px, bTop + G.row1 + (rows - 1) * G.row, "homeTerminal"));
    pen.prims.push(...openTerminal(px, cy));
    pen.prims.push({ t: "line", x1: px, y1: cy + TERMINAL_R, x2: px, y2: bBottom, w: WEIGHT.wire, tag: "pinStub" });
  }
  // Conductors out of the block foot, straight through the dashed box, converging into the cable.
  const run = box.y + box.h + G.past;
  g.pins.forEach((p) => {
    const px = x + p.dx;
    const i = cable.conductors.findIndex((k) => k.color === p.colors[0]);
    pen.path(`${cable.id}#${i}`, [[px, bBottom], [px, run], [x, yc]]);
    pen.prims.push({ t: "text", x: px + SE.colorDx, y: bBottom + G.colorFromBlock, s: p.colors.join("/"), size: TEXT.body, rot: -90, anchor: "middle", halo: true, tag: "color" });
  });
  pen.prims.push(...cableTick(x, yc + G.tag, cable.code, -1));
  // Name sideways on the left, centred on the dashed box, the last line nearest it.
  const n = g.names.length;
  g.names.forEach((s, i) =>
    pen.prims.push({ t: "text", x: box.x - G.nameGap - (n - 1 - i) * G.nameLine, y: box.y + box.h / 2, s, size: TEXT.name, rot: -90, anchor: "middle", font: "calibri", tag: "homeName" }),
  );
  return box;
}
