import { DASH, TEXT, WEIGHT, pt, textWidth, wrap, type Box, type Prim } from "./geometry.ts";
import { homeRatingLines } from "./home-part.ts";
import { SE } from "./se011.ts";
import { cableTick } from "./symbols.ts";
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
  /** Terminal pitch 6.75 pt (the fan spreads 3.4 pt each side), block 4.5 pt past the end pins. */
  pitch: pt(6.75),
  pinPad: pt(4.5),
  /** Block 15.75 pt tall: group words' baseline 4.75 pt down, terminal words' 8.95 pt: Galaxy puts its short "+ -" at 9.16, and 6 pt capitals need 0.3 pt of air above the circles and below the group words, circles 11.81 pt. */
  blockH: pt(15.75),
  row1: pt(4.75),
  row2: pt(8.95),
  circleY: pt(11.81),
  /** Schneider's screw terminal: a 4.94 pt circle, 0.24 pt line, white inside, a 45° slash 3.2 pt long. */
  screwR: pt(2.47),
  slash: pt(1.59),
  /** Name: 6 pt Calibri, lines 7.2 pt apart, the last 4.06 pt left of the dashed box; no line longer than the box is tall (33 pt). */
  nameGap: pt(4.06),
  nameLine: pt(7.2),
  nameWrap: pt(33),
} as const;

const WORDS = { font: "calibri" } as const;

export interface SupplyGeo {
  part: PartSpec;
  /** Pins left to right: printed name, its word in the block, how the word sits, x from the cable, the conductors landing on it. */
  pins: { name: string; word: string; anchor: "start" | "middle" | "end"; wordDx: number; dx: number; colors: string[] }[];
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
  // Words centred over 6.75 pt pins when they fit; a pair whose words do not ("NC", "COM") keeps the pitch and
  // sets them outward from their pins; more than two fall back to a pitch wide enough for the words.
  const fits = rest.every((s, i) => i === 0 || (w(rest[i - 1]!) + w(s)) / 2 + pt(1) <= G.pitch);
  const flank = !fits && rest.length === 2;
  const pitch = fits || flank ? G.pitch : Math.max(G.pitch, ...rest.map((s) => w(s) + pt(1)));
  const span = (order.length - 1) * pitch;
  const near = pt(1.6);
  const pins = order.map((o, i) => {
    const anchor = flank ? (i === 0 ? "end" : "start") : "middle";
    return { name: o.name, word: rest[i]!, anchor, wordDx: flank ? (i === 0 ? near : -near) : 0, dx: -span / 2 + i * pitch, colors: o.colors } as const;
  });
  const extent = (p: (typeof pins)[number]) => {
    const x = p.dx + p.wordDx;
    const ww = w(p.word);
    return p.anchor === "end" ? [x - ww, x] : p.anchor === "start" ? [x, x + ww] : [x - ww / 2, x + ww / 2];
  };
  const hw = w(header) / 2;
  const lefts = [-span / 2 - G.pinPad, -hw - pt(2), ...pins.map((p) => extent(p)[0]! - pt(1.5))];
  const rights = [span / 2 + G.pinPad, hw + pt(2), ...pins.map((p) => extent(p)[1]! + pt(1.5))];
  const blockLeft = Math.min(...lefts);
  const blockW = Math.max(...rights) - blockLeft;
  // Box geometry from the meeting point up: converge, run past, the foot room, the block, the top pad.
  const y1 = -(G.converge + G.past);
  const blockBottom = y1 - G.padFoot;
  const y0 = blockBottom - G.blockH - G.padTop;
  const box = { x0: blockLeft - G.padLeft, x1: blockLeft + blockW + G.padRight, y0, y1 };
  const names = supplyNames(cable, part, Math.max(G.nameWrap, y1 - y0));
  const longest = Math.max(0, ...names.map((s) => w(s)));
  const mid = (y0 + y1) / 2;
  const top = Math.max(-y0, -(mid - longest / 2));
  const low = Math.min(-y1, -(mid + longest / 2));
  const left = box.x0 - G.nameGap - (names.length - 1) * G.nameLine - pt(4.5);
  return { part, pins, header, blockW, blockH: G.blockH, blockLeft, names, box, top, low, left, right: box.x1 };
}

/** Name lines, none longer than the box is tall: the name, the model, "(by others)", the rating ("3.5 A max"). */
function supplyNames(cable: CableSpec, part: PartSpec, width: number): string[] {
  const lines = (s: string) => wrap(s, TEXT.name, width, WORDS);
  const name = part.nameLines ? [...part.nameLines] : lines(part.label);
  // "Altronix, AL600ULACM": the model alone; the key list is where makers are named, and the block names the output.
  const model = part.productId && !/placeholder/i.test(part.productId) ? lines(part.productId.split(",").pop()!.trim()) : [];
  return [...name, ...model, ...(part.byOthers ? ["(by others)"] : []), ...homeRatingLines(cable, false).flatMap(lines)];
}

/** Draw the supply, its conductors and the code tag; the cable then runs down from (x, yc). Returns the dashed box. */
export function drawSupply(pen: Pen, cable: CableSpec, g: SupplyGeo, x: number, yc: number): Box {
  const box: Box = { x: x + g.box.x0, y: yc + g.box.y0, w: g.box.x1 - g.box.x0, h: g.box.y1 - g.box.y0 };
  pen.prims.push({ t: "rect", ...box, sw: WEIGHT.thin, dash: DASH, tag: `homePart:${g.part.id}` });
  const bTop = box.y + G.padTop;
  const bx = x + g.blockLeft;
  pen.prims.push({ t: "rect", x: bx, y: bTop, w: g.blockW, h: g.blockH, sw: WEIGHT.box, fill: "#fff", tag: "homeBlock" });
  const text = (s: string, tx: number, ty: number, tag: string): Prim => ({ t: "text", x: tx, y: ty, s, size: TEXT.name, anchor: "middle", font: "calibri", tag });
  if (g.header) pen.prims.push(text(g.header, x + (g.pins[0]!.dx + g.pins[g.pins.length - 1]!.dx) / 2, bTop + G.row1, "homeHeader"));
  const cy = bTop + G.circleY;
  const bBottom = bTop + g.blockH;
  // Circles first, so their white fill never hides the bottom of a terminal word.
  for (const p of g.pins) {
    const px = x + p.dx;
    pen.prims.push({ t: "circle", cx: px, cy, r: G.screwR, sw: 0.24, fill: "#fff", tag: "screwTerminal" });
    pen.prims.push({ t: "line", x1: px - G.slash, y1: cy + G.slash, x2: px + G.slash, y2: cy - G.slash, w: WEIGHT.wire, tag: "screwTerminal" });
  }
  for (const p of g.pins) pen.prims.push({ ...text(p.word, x + p.dx + p.wordDx, bTop + (g.header ? G.row2 : G.row1), "homeTerminal"), anchor: p.anchor } as Prim);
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
