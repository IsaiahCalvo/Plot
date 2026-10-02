import { TEXT, WEIGHT, pt, textWidth, type Prim } from "../typical-gen/geometry.ts";
import { keyAt, floorDim } from "../typical-gen/av-view-parts.ts";
import { rect } from "../typical-gen/net-draw.ts";
import type { ClosetGear, GearItem } from "./gear.ts";

/**
 * A wall layout the way Schneider draws one (RCH SEC-G02, 550 Madison
 * SEC-G01): fire-rated plywood by others, 6 in above the floor (the
 * engineer's T-200 rule), a 4 x 4 wiring trough across the top with the
 * incoming home runs, each enclosure a plain box to its real size with its
 * tag, key bubble and H x W x D, 2 in EMT nipples to the trough, 2 in gaps,
 * the 20 A receptacle and fire alarm tie-in by others. 1:16.
 */

export const R = 1 / 16;
const PLY_W = 48;
const PLY_H = 96;
const PLY_AFF = 6;
const GAP = 2;
const MARGIN = 3;
const TROUGH = 4;

export type Placed = { readonly item: GearItem; readonly x: number; readonly y: number };

/**
 * Inches on the plywood from its top-left. One row under the trough, top
 * edges level and 2 in apart, as RCH SEC-G02 hangs its enclosures; a sheet is
 * added while the row is too wide (up to four). Past that, a second row, and
 * its nipples run up the gap beside the box above.
 */
export function packWall(items: readonly GearItem[]): { sheets: number; placed: Placed[] } {
  const top = MARGIN + TROUGH + 8;
  const rowW = items.reduce((s, g) => s + g.size.w, 0) + GAP * Math.max(0, items.length - 1);
  const sheets = Math.min(4, Math.max(1, Math.ceil((rowW + 2 * MARGIN) / PLY_W)));
  const width = sheets * PLY_W - 2 * MARGIN;
  const placed: Placed[] = [];
  let x = MARGIN, y = top, rowH = 0;
  for (const item of items) {
    if (x + item.size.w > MARGIN + width && x > MARGIN) { x = MARGIN; y += rowH + GAP * 3; rowH = 0; }
    placed.push({ item, x, y });
    x += item.size.w + GAP;
    rowH = Math.max(rowH, item.size.h);
  }
  return { sheets, placed };
}

const inch = (n: number) => `${Math.round(n * 10) / 10}"`;
export const sizeText = (g: GearItem) => `${inch(g.size.h)}x${inch(g.size.w)}x${inch(g.size.d)} (HxWxD)`;

function fits(s: string, w: number, size = TEXT.body, bold = false): boolean {
  return textWidth(s, size, { bold }) <= w - pt(3);
}

function enclosure(p: Placed, x0: number, y0: number, key: number | undefined): Prim[] {
  const g = p.item;
  const x = x0 + p.x * R, y = y0 + p.y * R, w = g.size.w * R, h = g.size.h * R;
  const out: Prim[] = [rect(x, y, w, h, `gear:${g.key}`, WEIGHT.box, "#ffffff")];
  // EMT nipple pair up to the trough.
  const cx = x + w / 2;
  const first = p.y <= MARGIN + TROUGH + 8;
  const nx = first ? cx : x + w + R; // a second-row box runs up the gap on its right
  for (const dx of [-R, R]) out.push({ t: "line", x1: nx + dx, y1: first ? y : y + pt(4), x2: nx + dx, y2: y0 + (MARGIN + TROUGH) * R, w: WEIGHT.thin, tag: "nipple" });
  if (!first) out.push({ t: "line", x1: x + w, y1: y + pt(4), x2: nx + R, y2: y + pt(4), w: WEIGHT.thin, tag: "nipple" });
  const words = [g.tag, g.kind === "rack" ? g.label : g.partNumber, g.byOthers ? "(by others)" : ""].filter(Boolean);
  const inside = words.every((s, k) => fits(s, w, TEXT.body, k === 0)) && h > pt(30);
  if (inside) {
    words.forEach((s, k) => out.push({ t: "text", x: cx, y: y + pt(7 + k * 6), s, size: TEXT.body, anchor: "middle", bold: k === 0, tag: "gearWords" }));
    if (fits(sizeText(g), w) && h > pt(44)) out.push({ t: "text", x: cx, y: y + h - pt(3), s: sizeText(g), size: TEXT.body * 0.8, anchor: "middle", tag: "gearSize" });
  } else {
    // Too small for its words (an AC12): they go beside it on the right.
    words.forEach((s, k) => out.push({ t: "text", x: x + w + pt(3), y: y + pt(5 + k * 6), s, size: TEXT.body, bold: k === 0, tag: "gearWords" }));
  }
  if (g.kind === "rack") out.push({ t: "text", x: cx, y: y + h / 2 + pt(8), s: "See rack elevation", size: TEXT.body, anchor: "middle", italic: true, tag: "gearWords" });
  if (key !== undefined) out.push(...keyAt(inside ? cx : x + w / 2, y + h / 2, key));
  return out;
}

/** The wall layout drawing; y grows down from 0. */
export function wallPrims(gear: ClosetGear, keyOf: (g: GearItem) => number | undefined): Prim[] {
  const { sheets, placed } = packWall(gear.wall);
  const out: Prim[] = [];
  const x0 = pt(40);
  const y0 = pt(28);
  const plyW = sheets * PLY_W * R;
  const floorY = y0 + (PLY_H + PLY_AFF) * R;
  for (let s = 0; s < sheets; s += 1) out.push(rect(x0 + s * PLY_W * R, y0, PLY_W * R, PLY_H * R, "plywood", WEIGHT.box, "#eeeeee"));
  out.push({ t: "text", x: x0 + plyW / 2, y: y0 + PLY_H * R - pt(4), s: `Fire-Rated Plywood, ${sheets} Sheet${sheets > 1 ? "s" : ""}, 8'x4' (HxW) (by others)`, size: TEXT.body, anchor: "middle", italic: true, tag: "plywoodLabel" });
  // The trough and the incoming home runs.
  const ty = y0 + MARGIN * R;
  out.push(rect(x0 + MARGIN * R, ty, plyW - 2 * MARGIN * R, TROUGH * R, "trough", WEIGHT.box, "#ffffff"));
  out.push({ t: "text", x: x0 + plyW / 2, y: ty + TROUGH * R / 2 + pt(1.8), s: "4\"x4\" Wiring Trough", size: TEXT.body * 0.8, anchor: "middle", tag: "troughLabel" });
  const runs = gear.runs.map((r) => `(${r.count}) ${r.code}`).join(", ");
  if (runs) {
    for (const dx of [0.25, 0.5, 0.75]) {
      const ax = x0 + plyW * dx;
      out.push({ t: "line", x1: ax, y1: y0 - pt(14), x2: ax, y2: ty, w: WEIGHT.thin, tag: "incoming" });
      out.push({ t: "poly", pts: [[ax - pt(1.6), ty - pt(4)], [ax, ty], [ax + pt(1.6), ty - pt(4)]], w: WEIGHT.thin, closed: true, fill: "#000", tag: "arrow" });
    }
    out.push({ t: "text", x: x0 + plyW / 2, y: y0 - pt(17), s: `Incoming Cables: ${runs}`, size: TEXT.body, anchor: "middle", tag: "incomingWords" });
  }
  for (const p of placed) out.push(...enclosure(p, x0, y0, keyOf(p.item)));
  // By others along the bottom of the plywood.
  const by = y0 + (PLY_H - 10) * R;
  const box = (bx: number, words: string, tag: string) => [rect(bx, by, 4 * R, 4 * R, tag, WEIGHT.thin), { t: "text" as const, x: bx + 6 * R, y: by + 2 * R + pt(1.8), s: words, size: TEXT.body, tag }];
  out.push(...box(x0 + MARGIN * R, "20A Dedicated Quad Receptacle (by EC)", "receptacle"));
  if (gear.wall.some((g) => g.kind === "controller" || g.kind === "lockPower" || g.kind === "unified")) out.push(...box(x0 + MARGIN * R, "Fire Alarm Tie-In (by others)", "fireTie").map((p) => ({ ...p, y: (p as { y: number }).y - 6 * R })));
  // Floor, the plywood's height above it.
  out.push({ t: "line", x1: x0 - pt(20), y1: floorY, x2: x0 + plyW + pt(10), y2: floorY, w: WEIGHT.box, tag: "floor" });
  out.push({ t: "text", x: x0 - pt(18), y: floorY + pt(7), s: "Finished Floor", size: TEXT.body, bold: true, italic: true });
  out.push(...floorDim(x0 - pt(10), x0, y0, floorY, PLY_H + PLY_AFF));
  out.push({ t: "text", x: x0 + plyW / 2, y: floorY + pt(7), s: `${sheets * 4}'-0" wide, bottom 6" above floor`, size: TEXT.body, anchor: "middle", tag: "widthWords" });
  return out;
}
