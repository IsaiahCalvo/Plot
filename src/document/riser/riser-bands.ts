import { closetOwnLabel, sameBuilding } from "../closets.ts";
import { BACKBONE_LANE_GAP, U } from "./riser-geom.ts";
import { textWidth, wrapHead, wrapLabel } from "./riser-items.ts";
import type { DoorBranch, RiserClosetInfo, RiserGroup, RiserModel, DirectRun } from "./riser-model.ts";

/**
 * Floor bands, Schneider's anatomy, in u (riser-geom.ts). A band per floor,
 * highest at the top. Across the band sit columns, one per closet that shares
 * the floor (Galaxy's West and East, Rock Center's two Tele Rooms). A closet
 * keeps its column on every floor, so its trunks run straight up and down,
 * and every group is drawn in its home closet's column. Lines never cross a
 * box: each column owns its own strip of the Sheet.
 */

export type ColumnGeom = {
  readonly x0: number;
  readonly f: number;
  readonly labelRight: number;
  readonly tickLeft: number;
  readonly trunkLeft: number;
  readonly boxX: number;
  readonly boxW: number;
  readonly trunkRight: number;
  readonly tickRight: number;
  readonly labelLeft: number;
  readonly end: number;
};

export type GroupRow = { readonly group: RiserGroup; readonly lines: readonly string[]; readonly h: number; /** A field panel's door branches, drawn under its words. */ readonly subs?: readonly SubRow[] };
/** A door branch off a field panel's branch: its words, and how far under the panel's branch it runs (u). */
export type SubRow = { readonly branch: DoorBranch; readonly lines: readonly string[]; readonly off: number };

/** How far a door branch's words stand in from its panel's (u). */
export const SUB_INDENT = 26;
/** From a line of words to the door branch under it: room for the branch's cable code over its line (u). */
export const SUB_DROP = 13;
/** `direct`: gear a non-data run lands on (the LENS cabinet, the amplifier), fed straight off the closet's feed, not from the patch panel. */
export type StackItem = { readonly lines: readonly string[]; readonly side: string; readonly w: number; readonly h: number; readonly direct?: DirectRun; /** Gear from his own layout: a box with words, no runs. */ readonly hand?: true };
export type ClosetBox = { readonly info: RiserClosetInfo; readonly stack: readonly StackItem[]; readonly w: number; readonly h: number; readonly headsBelow?: true; /** Columns the head-end gear stands in (headColumns); absent: one. */ readonly headCols?: number };
export type BandColumn = { readonly left: readonly GroupRow[]; readonly right: readonly GroupRow[]; readonly box: ClosetBox | null };
export type Band = { readonly building: string; readonly floor: number; readonly cols: readonly BandColumn[]; readonly h: number; /** Clear room kept over the floor line (u), in `h`: backbones between rows of closets run there. */ readonly foot?: number };
export type BuildingLayout = {
  readonly columns: readonly ColumnGeom[];
  readonly columnOf: ReadonlyMap<string, number>;
  readonly bands: readonly Band[];
  /** How far the columns shrank from C01's (1 = Schneider's own widths). */
  readonly f: number;
  /** Each column's width before shrinking (u). */
  readonly spans: readonly number[];
};

/**
 * Part of a building's closets, drawn on a Sheet of their own when too many stand abreast on one floor
 * (riser-pages.ts). `first`: this part also takes the groups with no closet.
 */
export type ClosetPart = { readonly ids: ReadonlySet<string>; readonly first: boolean };

/** Text width in u at the riser's 5 pt. */
export function widthU(value: string, bold = false): number {
  return textWidth(value, U.textPt, bold) * 72;
}

/** Who furnishes it, in the riser's lower case: "(by others)", "(by contractor)", "(owner furnished, contractor installs)". */
const FURNISH_WORDS = /^(?:by others|by contractor|owner furnished, contractor installs)$/i;

/**
 * "SW (by others)" as two lines; "PP (C6)" as "PP" with its cable code beside it. The owner's switch words go on two
 * lines under the name, split at the comma, so its box stays the width of the others (set 10 job 03 bug B3).
 */
export function stackItem(content: string): StackItem {
  const match = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(content.trim());
  const name = (match?.[1] ?? content).trim();
  const raw = match?.[2]?.trim() ?? "";
  const inner = FURNISH_WORDS.test(raw) ? raw.toLowerCase() : raw;
  const code = /^[A-Z]{1,2}\d{1,2}[A-Z]?$/.test(inner);
  const said = inner.includes(", ") && FURNISH_WORDS.test(inner) ? [`(${inner.slice(0, inner.indexOf(", ") + 1)}`, `${inner.slice(inner.indexOf(", ") + 2)})`] : [`(${inner})`];
  const lines = inner && !code ? [name, ...said] : [name];
  const w = Math.max(U.itemW, ...lines.map((one) => widthU(one) + 2));
  return { lines, side: code ? inner : "", w, h: Math.max(U.itemH, lines.length * U.linePitch + 6) };
}

/** A non-data run's gear as a stack item: its words, boxed when the gear is in this closet. */
function directItem(run: DirectRun): StackItem {
  const w = Math.max(U.itemW, ...run.lines.map((one) => widthU(one) + 2));
  return { lines: run.lines, side: "", w, h: Math.max(U.itemH, run.lines.length * U.linePitch + 6), direct: run };
}

/** A rack or box from his own layout: its words in a box, fed by no run. */
function handItem(lines: readonly string[]): StackItem {
  const w = Math.max(U.itemW, ...lines.map((one) => widthU(one) + 2));
  return { lines, side: "", w, h: Math.max(U.itemH, lines.length * U.linePitch + 6), hand: true };
}

/** Room between the surge protector and the switch when they sit in line. */
export const INLINE_GAP = 18;

/**
 * A pole or outdoor box's surge protector and switch (closet-apply.ts gives
 * them "Surge (DTK-MRJPOE)" and "SW (NetWay)"): the camera cable lands on the
 * surge protector, then on the port, so the two sit in line, surge first
 * (UI audit 18). Their indexes, or null.
 */
export function surgeInLine(stack: readonly StackItem[]): readonly [number, number] | null {
  const plain = (item: StackItem) => !item.direct && !item.hand;
  const surge = stack.findIndex((item) => plain(item) && /^surge\b/i.test(item.lines[0] ?? ""));
  const sw = stack.findIndex((item) => plain(item) && /^sw\b/i.test(item.lines[0] ?? ""));
  return surge >= 0 && sw >= 0 ? [surge, sw] : null;
}

export type StackSlot = { readonly dx: number; readonly dy: number };

/** Where each stack item sits from the stack's top left: one under the next, but the surge and switch in line. */
export function stackSlots(stack: readonly StackItem[]): StackSlot[] {
  const pair = surgeInLine(stack);
  const order = pair ? [pair[0], ...stack.map((_, i) => i).filter((i) => i !== pair[0])] : stack.map((_, i) => i);
  const slots: StackSlot[] = new Array(stack.length);
  let dy = 0;
  let first = true;
  for (const index of order) {
    const item = stack[index]!;
    if (pair && index === pair[1]) {
      const surge = stack[pair[0]]!;
      slots[index] = { dx: surge.w + INLINE_GAP, dy: slots[pair[0]]!.dy + (surge.h - item.h) / 2 };
      continue;
    }
    if (!first) dy += U.stackGap;
    first = false;
    const tall = pair && index === pair[0] ? Math.max(item.h, stack[pair[1]]!.h) : item.h;
    slots[index] = { dx: 0, dy: dy + (tall - item.h) / 2 };
    dy += tall;
  }
  return slots;
}

function stackExtent(stack: readonly StackItem[]): { w: number; h: number } {
  const slots = stackSlots(stack);
  return {
    w: Math.max(U.itemW, ...stack.map((item, i) => slots[i]!.dx + item.w + (item.side ? widthU(item.side) + 2 : 0))),
    h: Math.max(0, ...stack.map((item, i) => slots[i]!.dy + item.h)),
  };
}

function stackWidth(stack: readonly StackItem[]): number {
  return stackExtent(stack).w;
}

/** The widest code line a direct run carries over its hook ("(16) L3,"), 0 with none. */
export function directCodeWidth(stack: readonly StackItem[]): number {
  let wide = 0;
  for (const item of stack) {
    const codes = item.direct?.code.trim() ? item.direct.code.split(", ") : [];
    codes.forEach((code, k) => (wide = Math.max(wide, widthU(k < codes.length - 1 ? `${code},` : code, true))));
  }
  return wide;
}

/** Edge of the box to the fork line, the fork line to the words, and the words to the gear (code gap and tick). */
export const DIRECT_EDGE_U = 5;
export const DIRECT_CLEAR_U = 1.8;
export const DIRECT_TICK_U = 4;

/**
 * How far into the box the stack starts. A narrow column (closets side by side) still leaves room for a direct
 * run's words between the fork line and its gear: the fork ran through "(8) U1," (look pass nine, Nov 10).
 */
export function stackLeft(stack: readonly StackItem[], f: number, info?: Pick<RiserClosetInfo, "feedCodes">): number {
  const wide = directCodeWidth(stack);
  return Math.max(U.stackX * f, wide ? DIRECT_EDGE_U + DIRECT_CLEAR_U + wide + U.codeGap + DIRECT_TICK_U : 0, feedCodeRoom(info?.feedCodes));
}

/** The feed's tick stands this far short of the patch panel, and its words this far inside the box's edge (riser-draw-links.ts). */
export const FEED_TICK_U = 5;
export const FEED_EDGE_U = 3;

/**
 * Room the left feed's count wants between the box's edge and the patch panel: its widest part on a line of its
 * own ("(24) A1X,"), the gap to the tick and the tick. Closets side by side had less, and the count ran out
 * across the box's dashed side (Englewood Parks, Snack Shop, Nov 10).
 */
export function feedCodeRoom(codes: readonly string[] | undefined): number {
  if (!codes?.length) return 0;
  const wide = Math.max(...codes.map((code, k) => widthU(k < codes.length - 1 ? `${code},` : code, true)));
  return FEED_EDGE_U + wide + U.codeGap + FEED_TICK_U + 1;
}

/** How far into the box the head-end column starts. */
export function headOffset(stack: readonly StackItem[], f: number, info?: Pick<RiserClosetInfo, "feedCodes">): number {
  return Math.max(U.headX * f, stackLeft(stack, f, info) + stackWidth(stack) + 34);
}

/** Where the head-end column starts under the stack, when it drops below it (headsBelow). */
export function headsBelowTop(stack: readonly StackItem[]): number {
  return U.stackTop + stackExtent(stack).h + U.stackGap;
}

/**
 * A closet's box. The head-end gear (ACPs, NVRs, amplifiers) stands in a column right of the patch panel and switch;
 * when the column is narrower than that (`maxW`: ten IDFs abreast on Watchung's C01 leave 39 u a box), the gear drops
 * under the switch instead, so it stays inside its closet's box and the last box never runs into the title block
 * (Watchung Hills and Kent, Nov 9 audit).
 */
/** The most head-end gear in one column: past it the gear stands in more columns, side by side. */
export const HEAD_COL_MAX = 8;
/** Room between two columns of head-end gear for the feed lane, its tick and code (u). */
export const HEAD_COL_GAP = 44;
/** Room under the columns for the run that feeds the later ones (u). */
export const HEAD_BUS_U = 10;

/**
 * Columns and rows for a closet's head-end gear. One column to eight; more stand in columns of equal height, so
 * Cape May PD's 23 panels are three columns of eight, not one column the height of the Sheet.
 */
export function headColumns(count: number): { cols: number; rows: number } {
  const cols = Math.max(1, Math.ceil(count / HEAD_COL_MAX));
  return { cols, rows: Math.ceil(count / cols) };
}

/**
 * How far a closet drops in the Sheet's top band so its door-side count, stacked a part a line over the feed
 * ("(1) L1," ... "(1) E1"), stays under the notes at the Sheet's top edge ("To IDF 1 (Boiler Room) ... (See C02)"):
 * the two met on St Leos' School Building once the riser drew bigger (look pass twelve, Nov 10).
 */
export function countDrop(info: RiserClosetInfo, geom: Pick<ColumnGeom, "boxX" | "boxW" | "trunkRight">): number {
  const codes = info.rightCodes ?? [];
  if (codes.length < 2 || !info.headEnd.some((head) => !head.system)) return 0;
  // The room riser-draw-links.ts rightFeedLabel has before the trunk; the same greedy fill of lines.
  const room = geom.trunkRight - (geom.boxX + geom.boxW + 24 + U.codeGap) - 3;
  if (widthU(codes.join(", "), true) <= room) return 0;
  let lines = 0;
  let last = "";
  for (const part of codes) {
    if (lines > 0 && widthU(`${last}, ${part}`, true) <= room) last = `${last}, ${part}`;
    else {
      lines += 1;
      last = part;
    }
  }
  const rise = 5.1 + (lines - 1) * U.linePitch + 5;
  return Math.max(0, 26 + rise - (U.headTop + U.headH / 2) - U.closetTop);
}

/** The least a closet's box can be and still hold its parts: the stack, with any head-end gear dropped under it. */
export function closetLeastWidth(info: RiserClosetInfo, f: number): number {
  const stack = [...info.closet.contents.map(stackItem), ...(info.direct ?? []).map(directItem), ...(info.hand ?? []).map(handItem)];
  const headW = info.headEnd.length > 0 ? Math.max(U.itemW, ...info.headEnd.map((item) => widthU(item.name) + 6)) : 0;
  return stackLeft(stack, f, info) + Math.max(stackWidth(stack), headW) + 6;
}

export function closetBoxSize(info: RiserClosetInfo, f: number, maxW = Infinity): { w: number; h: number; stack: StackItem[]; headsBelow?: true; headCols?: number } {
  const stack = [...info.closet.contents.map(stackItem), ...(info.direct ?? []).map(directItem), ...(info.hand ?? []).map(handItem)];
  const heads = info.headEnd.length;
  const top = heads > 0 ? U.stackTopHead : U.stackTop;
  const stackH = stackExtent(stack).h;
  const headW = Math.max(U.itemW, ...info.headEnd.map((item) => widthU(item.name) + 6));
  const one = heads > 0 ? headOffset(stack, f, info) + headW + 12 : stackLeft(stack, f, info) + stackWidth(stack) + 20;
  const { cols, rows } = headColumns(heads);
  const wide = one + (cols - 1) * (headW + HEAD_COL_GAP);
  // Columns side by side when they fit the closet's column; else one column, as before.
  const many = cols > 1 && wide <= maxW + 0.01;
  const inner = many ? wide : one;
  if (many) {
    const h = Math.max(top + stackH, U.headTop + (rows - 1) * U.headPitch + U.headH + HEAD_BUS_U) + U.closetPad;
    return { w: inner, h: Math.max(h, U.closetMinH), stack, headCols: cols };
  }
  if (heads > 0 && inner > maxW + 0.01) {
    const h = headsBelowTop(stack) + (heads - 1) * U.headPitch + U.headH + U.closetPad;
    return { w: stackLeft(stack, f, info) + Math.max(stackWidth(stack), headW) + 6, h: Math.max(h, U.closetMinH), stack, headsBelow: true };
  }
  const h = Math.max(top + stackH, heads > 0 ? U.headTop + (heads - 1) * U.headPitch + U.headH : 0) + U.closetPad;
  return { w: inner, h: Math.max(h, U.closetMinH), stack };
}

/** Each closet's column: on its floor, closets take columns in the job's order, the main closet first. */
/**
 * The closets on one floor, left to right: the main closet first, then the
 * rest as the job lists them (Plot's order), or where he dragged them.
 */
export function floorMates<T extends { readonly closet: { readonly buildingFloor: number }; readonly main: boolean; readonly order?: number }>(here: readonly T[], floor: number): T[] {
  const plot = here.filter((info) => info.closet.buildingFloor === floor).sort((a, b) => Number(b.main) - Number(a.main));
  const key = new Map(plot.map((info, index) => [info, info.order ?? index]));
  return [...plot].sort((a, b) => key.get(a)! - key.get(b)! || plot.indexOf(a) - plot.indexOf(b));
}

export function closetColumns(model: RiserModel, building: string, only?: ClosetPart): { columnOf: Map<string, number>; count: number } {
  const here = model.closets.filter((info) => sameBuilding(info.closet.building, building) && (!only || only.ids.has(info.closet.id)));
  const columnOf = new Map<string, number>();
  let count = 1;
  for (const floor of new Set(here.map((info) => info.closet.buildingFloor))) {
    const mates = floorMates(here, floor);
    mates.forEach((info, index) => columnOf.set(info.closet.id, index));
    count = Math.max(count, mates.length);
  }
  return { columnOf, count };
}

/** A column with access groups spans C01's full 700 u; one without stops after its box. */
const SPAN_NO_RIGHT = 470;

/**
 * A column with no field runs on its left gives that room up, all but this much before its box: South Amboy's
 * access riser (two closets, doors only) kept 194 u of blank paper left of each closet and drew at 0.7 of the
 * size the Sheet had room for (look pass twelve, Nov 10).
 */
const NO_LEFT_PAD = 40;
const NO_LEFT_CUT = U.col.boxX - NO_LEFT_PAD;

function columnGeom(x: number, colW: number, span: number, f: number, boxW: number, cut = 0): ColumnGeom {
  const x0 = x + (colW - span * f) / 2 - cut * f;
  const c = U.col;
  const boxX = x0 + c.boxX * f;
  // Room past the box for the backbone lane (12 u) and the access feed's tick and count before the trunk.
  const trunkRight = Math.max(x0 + c.trunkRight * f, boxX + boxW + 52);
  return {
    x0,
    f,
    labelRight: x0 + c.labelRight * f,
    tickLeft: x0 + c.tickLeft * f,
    trunkLeft: x0 + c.trunkLeft * f,
    boxX,
    boxW,
    trunkRight,
    tickRight: trunkRight + (c.tickRight - c.trunkRight),
    labelLeft: trunkRight + (c.labelLeft - c.trunkRight) * Math.max(f, 0.75),
    end: x + colW,
  };
}

function rows(groups: readonly RiserGroup[], widthUnits: number): GroupRow[] {
  return groups.map((group) => {
    const width = widthUnits / 72;
    // His retyped label keeps his line breaks and wraps only a line too long for the column.
    const lines = group.words
      ? group.words.split("\n").flatMap((line) => (line.trim() ? wrapLabel(line.trim(), width, U.textPt) : []))
      : [...wrapHead(group.head, width, U.textPt), ...wrapLabel(group.tags, width, U.textPt)];
    // Each door branch starts under the words before it, its own words stood in from the panel's.
    let last = (lines.length - 1) * U.linePitch;
    const subs = (group.doorBranches ?? []).map((branch): SubRow => {
      const words = [...wrapHead(branch.head, width - SUB_INDENT / 72, U.textPt), ...wrapLabel(branch.tags, width - SUB_INDENT / 72, U.textPt)];
      const off = last + SUB_DROP;
      last = off + (words.length - 1) * U.linePitch;
      return { branch, lines: words, off };
    });
    return { group, lines, h: last + U.linePitch + U.rowGap, ...(subs.length > 0 ? { subs } : {}) };
  });
}

/** Clear room a closet box keeps from its column's edge (u), as a column of its own room leaves: its backbone lanes and their counts stand there. */
const BOX_EDGE_U = 40;

export function buildingLayout(model: RiserModel, building: string, widthUnits: number, only?: ClosetPart): BuildingLayout {
  const entry = model.buildings.find((item) => sameBuilding(item.name, building));
  if (!entry) return { columns: [], columnOf: new Map(), bands: [], f: 1, spans: [] };
  const { columnOf, count } = closetColumns(model, building, only);
  const here = model.closets.filter((info) => sameBuilding(info.closet.building, building) && (!only || only.ids.has(info.closet.id)));
  const known = new Set(model.closets.map((info) => info.closet.id));
  // A part draws its own closets' groups; the first part also takes a group whose closet is not in the job.
  const mine = (closetId: string): boolean => !only || only.ids.has(closetId) || (only.first && !known.has(closetId));
  const inCol = (col: number) => here.filter((info) => (columnOf.get(info.closet.id) ?? 0) === col);
  const wide = Array.from({ length: count }, (_, col) => {
    const ids = new Set(inCol(col).map((info) => info.closet.id));
    const right = model.groups.some((group) => group.side === "right" && ids.has(group.closetId)) || inCol(col).some((info) => info.headEnd.length > 0);
    return right || count === 1 ? U.col.span : SPAN_NO_RIGHT;
  });
  const narrow = wide.map((span) => span === SPAN_NO_RIGHT);
  const cuts = wide.map((_, col) => {
    const ids = new Set(inCol(col).map((info) => info.closet.id));
    const left = model.groups.some((group) => group.side === "left" && sameBuilding(group.building, building) && mine(group.closetId) && (ids.has(group.closetId) || (col === 0 && !columnOf.has(group.closetId))));
    // One closet a floor already draws as wide as the Sheet lets it; the cut is for closets side by side.
    return left || count === 1 ? 0 : NO_LEFT_CUT;
  });
  const lay = (spans: readonly number[]) => {
  const total = spans.reduce((sum, span) => sum + span, 0);
  const f = Math.min(widthUnits / total, 1.35);
  let x = 0;
  const columns = spans.map((span, col) => {
    const colW = (span / total) * widthUnits;
    // A column with no access side takes C01's narrower second closet (127 u), and always stops 40 u short of its edge.
    // The least width shrinks with the column, as every other part of it does, so two closets abreast leave the
    // right-side words the room the left side gets (UI audit 2); a box still grows to hold its contents.
    const least = (narrow[col] ? 127 : U.col.boxW) * Math.min(f, 1);
    const room = colW - (columnGeom(x, colW, spans[col]!, f, 0, cuts[col]).boxX - x) - 40;
    // Never narrower than its own parts, whatever the column leaves: Englewood's "NETWAYSP8WP PoE+ Switch" stuck out
    // past its closet's edge (look pass nine). With the gear dropped under the stack that is the least a box can be.
    // Its name under it ends before its backbone lane, 12 u past its side (West Milford park: "Parking Lot Pole
    // (Existing Pole near the Parking Lot)" ran through its own dashed wireless lane).
    const named = (info: RiserClosetInfo) => widthU(closetOwnLabel(info.closet), true) + 6 + 3 - BACKBONE_LANE_GAP;
    const tight = Math.max(0, ...inCol(col).map((info) => closetLeastWidth(info, f)));
    const boxW = Math.max(Math.min(Math.max(least, ...inCol(col).map((info) => closetBoxSize(info, f).w)), Math.max(room, least, tight)), ...inCol(col).map(named));
    const geom = columnGeom(x, colW, span, f, boxW, cuts[col]);
    x += colW;
    return geom;
  });
  return { f, columns };
  };
  // A box its own gear holds wider than its column gives its column the room, and every column shrinks to pay
  // for it: the third pole enclosure at West Milford park (job 57) ran past the Sheet's edge into the title block.
  const spans = wide.map((span, col) => span - cuts[col]!);
  let grown = spans;
  let { f, columns } = lay(spans);
  // A wide box also pushes its column's right-hand words toward the next column: three closets on one floor left
  // "To Card Readers" one word a line, the third closet's past the Sheet's edge (KAL-612 set 6, job 03 C01). A column
  // grows only when its right-hand words could not fit: the lead of each label ("To Card Readers") and its longest
  // word stay on one line. A column whose words fit draws as before.
  const rightNeed = Array.from({ length: count }, (_, col) => {
    const ids = new Set(inCol(col).map((info) => info.closet.id));
    const groups = model.groups.filter((group) => group.side === "right" && sameBuilding(group.building, building) && mine(group.closetId) && ids.has(group.closetId));
    const pieces = groups.flatMap((group) => [group.head.split("(")[0]!.trim(), ...`${group.head} ${group.tags}`.split(/\s+/)]);
    return Math.max(0, ...pieces.filter(Boolean).map((piece) => widthU(piece)));
  });
  const wordsOver = (geom: ColumnGeom, col: number): number => (narrow[col] || rightNeed[col]! === 0 ? 0 : geom.labelLeft + rightNeed[col]! + 8 - geom.end);
  for (let pass = 0; pass < 8; pass += 1) {
    const over = columns.map((geom, col) => Math.max(0, geom.boxX + geom.boxW + BOX_EDGE_U - geom.end, wordsOver(geom, col)));
    if (over.every((value) => value < 0.5)) break;
    grown = grown.map((span, col) => span + over[col]! / f);
    ({ f, columns } = lay(grown));
  }
  const bands = entry.floors.map((floor, level): Band => {
    const cols = columns.map((geom, col): BandColumn => {
      const groups = model.groups.filter((group) => sameBuilding(group.building, building) && group.floor === floor && mine(group.closetId) && (columnOf.get(group.closetId) ?? 0) === col);
      const info = here.find((one) => one.closet.buildingFloor === floor && (columnOf.get(one.closet.id) ?? 0) === col);
      const size = info ? closetBoxSize(info, geom.f, geom.boxW) : null;
      return {
        left: rows(groups.filter((group) => group.side === "left"), geom.labelRight - geom.x0 - 8),
        right: rows(groups.filter((group) => group.side === "right"), geom.end - geom.labelLeft - 8),
        box: info && size ? { info, stack: size.stack, w: geom.boxW, h: size.h, ...(size.headsBelow ? { headsBelow: true as const } : {}), ...(size.headCols ? { headCols: size.headCols } : {}) } : null,
      };
    });
    const need = cols.map((col, index) =>
      Math.max(
        U.rowHead + col.left.reduce((sum, row) => sum + row.h, 0) + U.rowFoot,
        U.rowHead + col.right.reduce((sum, row) => sum + row.h, 0) + U.rowFoot,
        // Only the Sheet's top band has edge notes over it (countDrop).
        col.box ? U.closetTop + (level === 0 ? countDrop(col.box.info, columns[index]!) : 0) + col.box.h + 27 : 0,
      ),
    );
    return { building, floor, cols, h: Math.max(U.bandMin, ...need) };
  });
  // A part leaves out the floors it has nothing on.
  const drawn = only ? bands.filter((band) => band.cols.some((col) => col.box || col.left.length > 0 || col.right.length > 0)) : bands;
  return { columns, columnOf, bands: drawn.length > 0 ? drawn : bands, f, spans };
}
