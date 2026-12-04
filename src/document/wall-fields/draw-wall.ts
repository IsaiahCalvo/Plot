import { TEXT, WEIGHT, pt, textWidth, type Prim } from "../typical-gen/geometry.ts";
import { keyAt, floorDim } from "../typical-gen/av-view-parts.ts";
import { rect } from "../typical-gen/net-draw.ts";
import type { ClosetGear, GearItem } from "./gear.ts";

/**
 * Wall layout line weights by role, Schneider's on 11x17 (tokens.json pages.wallLayout.lines):
 * plywood 0.25, enclosures and trough 0.72, conduit 0.5. The G Sheet prints them at these
 * weights whatever scale the wall takes (wall-fields/layout.ts `printedWeights`).
 */
export const WALL_WEIGHT = { plywood: 0.25, enclosure: 0.72, trough: 0.72, conduit: 0.5, thin: 0.25 } as const;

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
const TOP = MARGIN + TROUGH + 8;

/**
 * A box that stands on a wall shelf (a tower UPS, Davion gap 7): the shelf's
 * board and brackets take this much, inches, under it. Chief's and Rack
 * Solutions' UPS wall shelves run a 3/4 in board on 2 to 3 in brackets.
 */
const SHELF = 3;
export function onShelf(g: Pick<GearItem, "kind" | "units">): boolean {
  return g.kind === "ups" && g.units === undefined;
}
const shelfIn = (g: GearItem): number => (onShelf(g) ? SHELF : 0);

/** `lane`: the x, inches, of the gap right of the box's column, where a lower box runs its nipples up. */
export type Placed = { readonly item: GearItem; readonly x: number; readonly y: number; readonly lane: number };

/**
 * Inches on the plywood from its top-left: boxes in columns under the trough,
 * top edges level, 2 in apart, on as few 4 x 8 sheets as hold them (up to
 * six). A box under another runs its nipples up the gap on its right.
 */
export function packWall(items: readonly GearItem[]): { sheets: number; placed: Placed[] } {
  const top = TOP;
  const bottom = PLY_H - 16; // the receptacle and tie-in sit below
  let last: Placed[] = [];
  for (let sheets = 1; sheets <= 6; sheets += 1) {
    const right = sheets * PLY_W - MARGIN;
    const placed: { item: GearItem; x: number; y: number; lane: number }[] = [];
    let x = MARGIN, colW = 0, y = top, ok = true, colStart = 0;
    const closeColumn = () => { for (const p of placed.slice(colStart)) p.lane = x + colW + (GAP + 2) / 2; colStart = placed.length; };
    for (const item of items) {
      const { w, h } = item.size;
      if (y > top && y + h > bottom) { closeColumn(); x += colW + GAP + 2; colW = 0; y = top; }
      if (x + w > right) { ok = false; break; }
      placed.push({ item, x, y, lane: 0 });
      // Words printed under a narrow box (an injector, an AC12) are part of its column, so the boxes below run their
      // nipples up clear of them, not through "ACC-POE-90W-NA" (the PoE++ injectors, 2026-11-03).
      colW = Math.max(colW, w, wordsInside(item) ? 0 : wordsWidth(item) / R);
      // A box too small for its words prints them under it: leave room so the next box clears them.
      y += h + shelfIn(item) + GAP + (wordsInside(item) ? 0 : wordsBelowIn(item));
    }
    closeColumn();
    last = placed;
    if (ok) return { sheets, placed: moved(placed, sheets) };
  }
  return { sheets: 6, placed: moved(last, 6) };
}

/** Boxes he moved (gear-overrides.ts) by his offset from where Plot packed them, kept on the plywood. */
function moved(placed: Placed[], sheets: number): Placed[] {
  return placed.map((p) => {
    const off = p.item.offset;
    if (!off) return p;
    const x = Math.min(Math.max(0, p.x + off.dxIn), Math.max(0, sheets * PLY_W - p.item.size.w));
    const y = Math.min(Math.max(0, p.y + off.dyIn), Math.max(0, PLY_H - p.item.size.h));
    return { ...p, x, y, lane: p.lane + (x - p.x) };
  });
}

/**
 * Where a box just added should sit on the plywood, inches from where Plot packs it, or null
 * when Plot's spot is clear. Plot packs as if no box had moved, so one he moved there sat under
 * the new box (LPS-1 over a moved ACP-1-01, riser walk 2026-10-21). The new box takes the next
 * clear spot instead, as draw.io's getFreeInsertPoint steps a new shape on until nothing lies
 * under it. The step that adds it keeps that as its offset, so a box dragged over it later
 * never shoves it: a drop in Visio leaves the shapes already on the page alone.
 */
export function addedOffset(items: readonly GearItem[], key: string): { dxIn: number; dyIn: number } | null {
  const { sheets, placed } = packWall(items);
  const at = placed.findIndex((p) => p.item.key === key);
  const p = placed[at];
  const others = placed.filter((_, j) => j !== at);
  if (!p || !others.some((q) => overlaps(p, q))) return null;
  const spot = clearSpot(p, others, sheets);
  return spot ? { dxIn: spot.x - p.x, dyIn: spot.y - p.y } : null;
}

/** A box's footprint, inches: its face, and the words a short box prints under it. */
function footprint(p: Pick<Placed, "item" | "x" | "y">): { x0: number; y0: number; x1: number; y1: number } {
  const below = wordsInside(p.item) ? 0 : wordsBelowIn(p.item);
  return { x0: p.x - (onShelf(p.item) ? 1 : 0), y0: p.y, x1: p.x + p.item.size.w + (onShelf(p.item) ? 1 : 0), y1: p.y + p.item.size.h + shelfIn(p.item) + below };
}

/** Closer than the 2 in gap Plot keeps between boxes. */
function overlaps(a: Pick<Placed, "item" | "x" | "y">, b: Pick<Placed, "item" | "x" | "y">): boolean {
  const p = footprint(a), q = footprint(b);
  return p.x0 < q.x1 + GAP && q.x0 < p.x1 + GAP && p.y0 < q.y1 + GAP && q.y0 < p.y1 + GAP;
}

/** The first spot, down each column under the trough and then right, as Plot packs, where the box clears every other. */
function clearSpot(p: Placed, others: readonly Placed[], sheets: number): { x: number; y: number } | null {
  const { w, h } = p.item.size;
  for (let x = MARGIN; x + w <= sheets * PLY_W - MARGIN; x += GAP) {
    for (let y = TOP; y + h <= PLY_H - 16; y += GAP) {
      if (!others.some((q) => overlaps({ item: p.item, x, y }, q))) return { x, y };
    }
  }
  return null;
}

const inch = (n: number) => `${Math.round(n * 10) / 10}"`;
export const sizeText = (g: GearItem) => `${inch(g.size.h)}x${inch(g.size.w)}x${inch(g.size.d)} (HxWxD)`;

function fits(s: string, w: number, size = TEXT.body, bold = false): boolean {
  return textWidth(s, size, { bold }) <= w - pt(3);
}

function wordsOf(g: GearItem): string[] {
  // An existing rack's label already says "(by others)": say it once.
  const name = g.kind === "rack" ? g.label : g.partNumber;
  return [g.tag, name, g.byOthers && !/\(by others\)\s*$/.test(name) ? "(by others)" : ""].filter(Boolean);
}

function wordsInside(g: GearItem): boolean {
  const w = g.size.w * R;
  return wordsOf(g).every((s, k) => fits(s, w, TEXT.body, k === 0)) && g.size.h * R > pt(30);
}

const WORD_PITCH = 6;

/** Plywood inches a short box's words take under it, so the next box down clears them (bughunt 2, finding 16). */
function wordsBelowIn(g: GearItem): number {
  return pt(wordsOf(g).length * WORD_PITCH + 3) / R;
}

/** The words' widest line, paper inches. */
function wordsWidth(g: GearItem): number {
  return Math.max(...wordsOf(g).map((s, k) => textWidth(s, TEXT.body, { bold: k === 0 })));
}

/** Boxes the EC wires to 120 VAC: supplies, enclosures and powered controllers; not PoE boxes or line-cord gear. */
export function hardWired(g: GearItem): boolean {
  return g.kind === "unified" || g.kind === "lockPower" || (g.kind === "controller" && g.amps !== undefined);
}

function enclosure(p: Placed, x0: number, y0: number, key: number | undefined): Prim[] {
  const g = p.item;
  const x = x0 + p.x * R, y = y0 + p.y * R, w = g.size.w * R, h = g.size.h * R;
  const out: Prim[] = [rect(x, y, w, h, `gear:${g.key}`, WALL_WEIGHT.enclosure, "#ffffff")];
  const cx = x + w / 2;
  const first = p.y <= TOP;
  const nx = first ? cx : x0 + p.lane * R; // a lower box runs up the gap right of its column
  const shelf = onShelf(g);
  if (shelf) {
    // The shelf: a board an inch past the box each side, and a bracket under each end. A UPS plugs in, so no conduit runs up.
    const board = 0.75 * R, bx0 = x - R, bx1 = x + w + R, by = y + h;
    out.push(rect(bx0, by, bx1 - bx0, board, "shelf", WALL_WEIGHT.enclosure, "#ffffff"));
    const drop = (SHELF - 0.75) * R;
    for (const [ex, dir] of [[bx0 + 0.25 * R, 1], [bx1 - 0.25 * R, -1]] as const) {
      out.push({ t: "line", x1: ex, y1: by + board, x2: ex, y2: by + board + drop, w: WALL_WEIGHT.conduit, tag: "shelf" });
      out.push({ t: "line", x1: ex, y1: by + board + drop, x2: ex + dir * drop, y2: by + board, w: WALL_WEIGHT.conduit, tag: "shelf" });
    }
  } else {
    // EMT nipple pair up to the trough.
    for (const dx of [-R, R]) out.push({ t: "line", x1: nx + dx, y1: first ? y : y + pt(4), x2: nx + dx, y2: y0 + (MARGIN + TROUGH) * R, w: WALL_WEIGHT.conduit, tag: "nipple" });
    if (!first) for (const dy of [pt(3), pt(5)]) out.push({ t: "line", x1: x + w, y1: y + dy, x2: nx + (dy === pt(3) ? R : -R), y2: y + dy, w: WALL_WEIGHT.conduit, tag: "nipple" });
  }
  const words = wordsOf(g);
  const inside = wordsInside(g);
  if (inside) {
    words.forEach((s, k) => out.push({ t: "text", x: cx, y: y + pt(7 + k * 6), s, size: TEXT.body, anchor: "middle", bold: k === 0, tag: "gearWords" }));
    if (fits(sizeText(g), w) && h > pt(44)) out.push({ t: "text", x: cx, y: y + h - pt(3), s: sizeText(g), size: TEXT.body, anchor: "middle", tag: "gearSize" });
  } else {
    // Too small for its words (an AC12, a UTI1): beside it on the right when its column has the room, clear of the
    // nipples along its top; else under it, in the room packWall left.
    const columnRight = x0 + (p.lane - (GAP + 2) / 2) * R;
    const beside = columnRight - (x + w) - pt(6) >= wordsWidth(g);
    const top = first ? pt(8) : pt(11);
    words.forEach((s, k) => out.push(beside
      ? { t: "text", x: x + w + pt(3), y: y + top + pt(k * WORD_PITCH), s, size: TEXT.body, bold: k === 0, tag: "gearWords" }
      : { t: "text", x, y: y + h + (shelf ? SHELF * R : 0) + pt(6 + k * WORD_PITCH), s, size: TEXT.body, bold: k === 0, tag: "gearWords" }));
  }
  if (g.kind === "rack") out.push({ t: "text", x: cx, y: y + h / 2 + pt(8), s: "See rack elevation", size: TEXT.body, anchor: "middle", italic: true, tag: "gearWords" });
  // The key sits mid-box, or under the words when a short box (an AC12) would put it on them.
  if (key !== undefined) out.push(...keyAt(inside ? cx : x + w / 2, inside ? Math.max(y + h / 2, y + pt(7 + (words.length - 1) * WORD_PITCH + 9)) : y + h / 2, key));
  // Hard-wired boxes take 120 VAC from a junction box at their lower right, fed by the EC (SE-011 SEC-G02).
  if (hardWired(g)) {
    const j = 2 * R;
    out.push(rect(x + w - j * 0.5, y + h - j * 1.5, j, j, "jbox", WEIGHT.thin, "#ffffff"));
    out.push({ t: "text", x: x + w + j * 0.5 + pt(1), y: y + h - j * 0.5 + pt(1.5), s: "J", size: TEXT.body, tag: "jbox" });
  }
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
  for (let s = 0; s < sheets; s += 1) out.push(rect(x0 + s * PLY_W * R, y0, PLY_W * R, PLY_H * R, "plywood", WALL_WEIGHT.plywood, "#f2f2f2"));
  // Each sheet names itself in its lower left corner, as SE-011 SEC-G02 labels its plywood,
  // so no words sit across the seam between two sheets.
  for (let s = 0; s < sheets; s += 1) out.push({ t: "text", x: x0 + s * PLY_W * R + pt(4), y: y0 + PLY_H * R - pt(4), s: "3/4\" Fire-Rated Plywood, 8' x 4' (HxW), by others", size: TEXT.body, italic: true, tag: "plywoodLabel" });
  // The trough and the incoming home runs.
  const ty = y0 + MARGIN * R;
  out.push(rect(x0 + MARGIN * R, ty, plyW - 2 * MARGIN * R, TROUGH * R, "trough", WALL_WEIGHT.trough, "#ffffff"));
  out.push({ t: "text", x: x0 + plyW / 2, y: ty + TROUGH * R / 2 + pt(1.8), s: "4\"x4\" Wiring Trough", size: TEXT.body, anchor: "middle", tag: "troughLabel" });
  const local = gear.runs.map((r) => `(${r.count}) ${r.code}`).join(", ");
  // Door cables that ride the backbone in from another closet to a panel here (bughunt 17).
  const over = (gear.arriving ?? []).map((a) => `${a.runs.map((r) => `(${r.count}) ${r.code}`).join(", ")} from ${a.from}`);
  const runs = [local, ...over].filter(Boolean).join("; ");
  if (runs) {
    for (const dx of [0.25, 0.5, 0.75]) {
      const ax = x0 + plyW * dx;
      out.push({ t: "line", x1: ax, y1: y0 - pt(14), x2: ax, y2: ty, w: WALL_WEIGHT.conduit, tag: "incoming" });
      out.push({ t: "poly", pts: [[ax - pt(1.6), ty - pt(4)], [ax, ty], [ax + pt(1.6), ty - pt(4)]], w: WEIGHT.thin, closed: true, fill: "#000", tag: "arrow" });
    }
    out.push({ t: "text", x: x0 + plyW / 2, y: y0 - pt(17), s: `Incoming Cables: ${runs}`, size: TEXT.body, anchor: "middle", tag: "incomingWords" });
  }
  for (const p of placed) out.push(...enclosure(p, x0, y0, keyOf(p.item)));
  // By others along the bottom of the plywood.
  const by = y0 + (PLY_H - 10) * R;
  const box = (bx: number, words: string, tag: string) => [rect(bx, by, 4 * R, 4 * R, tag, WEIGHT.thin), { t: "text" as const, x: bx + 6 * R, y: by + 2 * R + pt(1.8), s: words, size: TEXT.body, tag }];
  out.push(...box(x0 + MARGIN * R, "20A Dedicated Quad Receptacle (by EC)", "receptacle"));
  const busX = x0 + plyW - pt(56);
  out.push(rect(busX, by, pt(39), pt(4), "groundingBusbar", WEIGHT.thin, "#ffffff"));
  for (let offset = 4; offset < 39; offset += 5) {
    out.push({ t: "circle", cx: busX + pt(offset), cy: by + pt(2), r: pt(0.7), sw: WEIGHT.thin, tag: "groundingLug" });
  }
  out.push({ t: "text", x: busX + pt(19.5), y: by - pt(2), s: "TMGB / TGB (verify location)", size: TEXT.body, anchor: "middle", tag: "groundingLabel" });
  if (gear.wall.some(hardWired)) out.push({ t: "text", x: x0, y: floorY + pt(18), s: "J: 120 VAC junction box, fed in 3/4\" EMT from a dedicated 20 A circuit (by EC)", size: TEXT.body, tag: "jboxNote" });
  // Battery wireless locks have no lock power for a fire alarm to drop: a wireless-only Trove1 kit takes no tie-in.
  if (!gear.noFireTie && gear.wall.some((g) => (g.kind === "controller" || g.kind === "lockPower" || g.kind === "unified") && !/T1MK1F4/.test(g.partNumber))) out.push(...box(x0 + MARGIN * R, "Fire Alarm Tie-In (by others)", "fireTie").map((p) => ({ ...p, y: (p as { y: number }).y - 6 * R })));
  // Floor, the plywood's height above it.
  out.push({ t: "line", x1: x0 - pt(20), y1: floorY, x2: x0 + plyW + pt(10), y2: floorY, w: WEIGHT.box, tag: "floor" });
  out.push({ t: "text", x: x0 - pt(18), y: floorY + pt(7), s: "Finished Floor", size: TEXT.body, bold: true, italic: true });
  // SE-011 SEC-G02 dimensions the boxes themselves: their full height down the
  // left and their full width over the top, tick to tick, so the installer
  // can lay the group out on the plywood. The plywood's height from the floor
  // moves out past it.
  const extent = equipmentExtent(placed);
  if (extent) {
    const top = y0 + extent.y0 * R, bottom = y0 + extent.y1 * R, left = x0 + extent.x0 * R, right = x0 + extent.x1 * R;
    out.push(...tickDim({ x: x0 - pt(10), y: top }, { x: x0 - pt(10), y: bottom }, extent.y1 - extent.y0, [x0 + extent.topLeft * R, x0 + extent.bottomLeft * R], "equipmentHeight"));
    const over = y0 + (MARGIN + TROUGH + 3) * R;
    // The nipples that run up through the width's line: its figure is written clear of them.
    const through = out.flatMap((p) => (p.t === "line" && p.tag === "nipple" && Math.abs(p.x1 - p.x2) < 1e-9 && Math.min(p.y1, p.y2) < over && Math.max(p.y1, p.y2) > over - pt(8) ? [p.x1] : []));
    out.push(...tickDim({ x: left, y: over }, { x: right, y: over }, extent.x1 - extent.x0, [extent.leftTop * R + y0, extent.rightTop * R + y0], "equipmentWidth", through));
  }
  out.push(...floorDim(extent ? x0 - pt(10) - dimRoom(extent.y1 - extent.y0) : x0 - pt(10), x0, y0, floorY, PLY_H + PLY_AFF));
  out.push({ t: "text", x: x0 + plyW / 2, y: floorY + pt(7), s: `${sheets * 4}'-0" wide, bottom 6" above floor`, size: TEXT.body, anchor: "middle", tag: "widthWords" });
  return out;
}

/** Where the boxes reach on the plywood, inches from its top left; with each end's top for its extension line. */
function equipmentExtent(placed: readonly Placed[]): { x0: number; x1: number; y0: number; y1: number; leftTop: number; rightTop: number; topLeft: number; bottomLeft: number } | null {
  if (placed.length === 0) return null;
  const left = placed.reduce((a, b) => (b.x < a.x ? b : a));
  const right = placed.reduce((a, b) => (b.x + b.item.size.w > a.x + a.item.size.w ? b : a));
  const foot = (p: Placed) => p.y + p.item.size.h + shelfIn(p.item);
  const top = placed.reduce((a, b) => (b.y < a.y || (b.y === a.y && b.x < a.x) ? b : a));
  const bottom = placed.reduce((a, b) => (foot(b) > foot(a) ? b : a));
  return {
    x0: left.x,
    x1: right.x + right.item.size.w,
    y0: Math.min(...placed.map((p) => p.y)),
    y1: foot(bottom),
    leftTop: left.y,
    rightTop: right.y,
    topLeft: top.x,
    bottomLeft: bottom.x,
  };
}

/** A length as SE-011 writes the wall layouts': feet and inches to the eighth, 4'-1 5/8" or 1'-10". */
export function feetInches(inches: number): string {
  const r = Math.round(inches * 8) / 8;
  const ft = Math.floor(r / 12);
  const rest = r - ft * 12;
  const whole = Math.floor(rest);
  const eighths = Math.round((rest - whole) * 8);
  const g = eighths === 0 ? 1 : eighths % 4 === 0 ? 4 : eighths % 2 === 0 ? 2 : 1;
  const frac = eighths === 0 ? "" : ` ${eighths / g}/${8 / g}`;
  return ft > 0 ? `${ft}'-${whole}${frac}"` : `${whole}${frac}"`;
}

/** Room a vertical tick dimension's words take left of its line. */
const dimRoom = (inches: number): number => textWidth(feetInches(inches), TEXT.body) + pt(9);

/**
 * A dimension as SE-011 draws the wall layouts': a thin line between two
 * 45-degree ticks, extension lines to what it measures, the length written
 * beside a vertical line and over a level one. `reach`: where the extension
 * lines end, x for a vertical dimension, y for a level one.
 */
function tickDim(a: { x: number; y: number }, b: { x: number; y: number }, inches: number, reach: readonly [number, number], tag: string, avoid: readonly number[] = []): Prim[] {
  const tick = pt(2.2);
  const level = Math.abs(b.y - a.y) < 1e-9;
  const out: Prim[] = [{ t: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y, w: WEIGHT.thin, tag }];
  for (const [end, to] of [[a, reach[0]], [b, reach[1]]] as const) {
    out.push({ t: "line", x1: end.x - tick, y1: end.y + tick, x2: end.x + tick, y2: end.y - tick, w: WALL_WEIGHT.conduit, tag });
    if (level) out.push({ t: "line", x1: end.x, y1: end.y - pt(3), x2: end.x, y2: to, w: WEIGHT.thin, tag: "dimExt" });
    else out.push({ t: "line", x1: end.x - pt(3), y1: end.y, x2: to, y2: end.y, w: WEIGHT.thin, tag: "dimExt" });
  }
  const words = feetInches(inches);
  out.push(level
    ? levelFigure(avoid, (a.x + b.x) / 2, Math.min(a.x, b.x), Math.max(a.x, b.x), a.y - pt(2), words)
    : { t: "text", x: a.x - pt(2.5), y: (a.y + b.y) / 2 + pt(1.8), s: words, size: TEXT.body, anchor: "end", tag: "dimension" });
  return out;
}

/**
 * A level dimension's figure along its line: in the middle, or at the nearest spot to it between the
 * ticks where no line in `avoid` runs through the words. A nipple pair to the trough ran through a lone
 * rack's width, "1'-11 3/8"" (look pass 10: Somerset G02, Saddle River G01, Watchung G02). On a wall with
 * no clear spot (a row of boxes, a nipple pair every few inches) it stays in the middle on a halo, as a
 * typical's mounting height does over its wires.
 */
function levelFigure(avoid: readonly number[], mid: number, from: number, to: number, y: number, words: string): Prim {
  const half = textWidth(words, TEXT.body) / 2 + pt(1.5);
  const clear = (x: number): boolean => avoid.every((v) => v < x - half || v > x + half);
  const figure = (x: number, halo: boolean): Prim => ({ t: "text", x, y, s: words, size: TEXT.body, anchor: "middle", ...(halo ? { halo: true } : {}), tag: "dimension" });
  if (clear(mid)) return figure(mid, false);
  const step = pt(1);
  for (let d = step; mid - d - half >= from || mid + d + half <= to; d += step) {
    if (mid - d - half >= from && clear(mid - d)) return figure(mid - d, false);
    if (mid + d + half <= to && clear(mid + d)) return figure(mid + d, false);
  }
  return figure(mid, true);
}
