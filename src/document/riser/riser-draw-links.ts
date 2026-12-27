import { floorAbove, floorBelow } from "../floor-label.ts";
import { sameBuilding } from "../closets.ts";
import { FEED_EDGE_U, FEED_TICK_U, SUB_INDENT, widthU } from "./riser-bands.ts";
import { codeLabel } from "./riser-box.ts";
import { drawBackbones, WIRELESS_DASH, type EdgeNote } from "./riser-draw-backbones.ts";
import type { BuildingPage, DrawInput, Placed, PlacedRow } from "./riser-draw.ts";
import { U, type Units } from "./riser-geom.ts";
import { line, roundedPath, text, type RiserItem, type RiserTrace } from "./riser-items.ts";
import { buildingName, type RiserPage } from "./riser-pages.ts";
import { addCables, cableCountText, floorNameIn } from "./riser-words.ts";
import { patched } from "./riser-model.ts";
import { withBuilding } from "../closet-words.ts";

/**
 * The cables on a building Sheet, C01's way. Each group's branch runs from a
 * slash at its label, through its coded tick, and bends into its home
 * closet's trunk; the trunk runs to the closet's feed, which carries the
 * bundle count into the box. A trunk whose closet is on another Sheet runs to
 * the Sheet's edge, with "To 5th Floor (See C02 for Continuation)" over it.
 */

export const TOP_EDGE_U = 22.7;

/** The page index holding a floor of a building, or -1. */
export function pageOfFloor(pages: readonly RiserPage[], building: string, floor: number): number {
  // By each band's own building: a shared Sheet draws several (riser-pages.ts sharedPage).
  return pages.findIndex((page) => page.kind === "building" && page.bands.some((band) => band.floor === floor && sameBuilding(band.building, building)));
}

/**
 * The page that draws a closet's box, or -1. A floor with more closets abreast than fit runs over several
 * Sheets (riser-pages.ts), so the floor alone does not say which.
 */
export function pageOfCloset(pages: readonly RiserPage[], closet: { readonly id: string; readonly buildingFloor: number }): number {
  return pages.findIndex((page) => page.kind === "building" && page.columnOf.has(closet.id) && page.bands.some((band) => band.floor === closet.buildingFloor));
}

export const bottomEdgeU = (placed: Pick<Placed, "bands" | "floors">): number => placed.bands.get(placed.floors[placed.floors.length - 1]!)!.bottom + 5;

/** A trunk on its closet's page that also takes groups from another building's page: the building and floor they print on. */
type Away = { building: string; floor: number };
type Trunk = { away?: Away; /** Which way the feed turns into the trunk at its end, times its bend's radius (u); 0 or none when it meets a trunk that runs on. */ feedTurn?: number; col: number; side: "left" | "right"; closetId: string; rows: PlacedRow[]; feed: number | null; ends: number[]; x: number; lo: number; hi: number };

function slash(u: Units, x: number, y: number, trace?: RiserTrace): RiserItem {
  return line(u.x(x - 1.15), u.x(y + 2.25), u.x(x + 1.15), u.x(y - 2.25), u.pt(U.lineW), trace);
}

/** A continuation note over (or under) a trunk's end: three lines, centered on it. */
export function continuation(u: Units, x: number, top: boolean, y: number, lines: readonly string[], lastU = TOP_EDGE_U - 3.7): RiserItem[] {
  // Under the last floor line the words start clear of the slash: 8.5 u down, as Columbia's C02 sets its note.
  const first = top ? Math.max(U.noteTop + 1.5, lastU - (lines.length - 1) * U.linePitch) : y + 8.5;
  const out: RiserItem[] = lines.map((value, index) => {
    const sup = index === 0 ? /^To (\d+)(st|nd|rd|th) Floor/.exec(value) : null;
    return text(u.x(x), u.x(first + index * U.linePitch), value, { size: u.pt(U.textPt), anchor: "middle", ...(sup ? { sup: [3 + sup[1]!.length, 5 + sup[1]!.length] as const } : {}) });
  });
  const end = top ? TOP_EDGE_U : y;
  out.push(line(u.x(x + 5.9), u.x(end - 2), u.x(x - 6.2), u.x(end + 2.1), u.pt(U.lineW)));
  return out;
}

/**
 * How far a row's bend runs along its trunk toward the feed (u, signed). When every row stands on one side of the feed,
 * the feed bends into the trunk too, so a row near it takes half the drop: NCC C01's one row, 15 u under the feed, ran
 * its bend on up past the feed's and left two stubs (KAL-973).
 */
function rowBend(trunk: Pick<Trunk, "feed" | "ends" | "rows">, y: number): number {
  const target = trunk.feed ?? trunk.ends[0]!;
  const drop = target - y;
  if (Math.abs(drop) <= 0.5) return 0;
  const all = [...trunk.rows.map((row) => row.y), ...trunk.ends].filter((at) => Math.abs(at - target) > 0.5);
  const turns = trunk.feed !== null && (all.every((at) => at > target) || all.every((at) => at < target));
  return Math.sign(drop) * (turns ? Math.min(U.bend, Math.abs(drop) / 2) : U.bend);
}

/** A run with one bend, stopped where the bend ends: the trunk carries on from there. */
function bentInto(points: readonly (readonly [number, number])[], r: number, widthPt: number, trace: RiserTrace, end: "first" | "last"): RiserItem {
  const run = roundedPath(points, r, widthPt, trace);
  if (run.kind !== "path") return run;
  if (end === "last") return { ...run, segments: run.segments.slice(0, -1) };
  const [start, ...rest] = run.segments;
  return { ...run, x: start!.x, y: start!.y, segments: rest };
}

function trunks(input: DrawInput, page: BuildingPage, placed: Placed): Trunk[] {
  const high = Math.max(...placed.floors);
  const low = Math.min(...placed.floors);
  const bottom = bottomEdgeU(placed);
  const out: Trunk[] = [];
  const keys = new Set(placed.rows.map((row) => `${row.col}|${row.side}|${row.group.closetId}`));
  for (const info of input.model.closets) {
    const col = page.columnOf.get(info.closet.id);
    if (col === undefined || !placed.boxes.has(info.closet.id)) continue;
    for (const side of ["left", "right"] as const) if (info.bundles[side].length > 0) keys.add(`${col}|${side}|${info.closet.id}`);
    for (const group of input.model.groups) if (group.closetId === info.closet.id && !sameBuilding(group.building, page.building)) keys.add(`${col}|${group.side}|${info.closet.id}`);
  }
  for (const key of keys) {
    const [colText, side, closetId] = key.split("|") as [string, "left" | "right", string];
    const col = Number(colText);
    const rows = placed.rows.filter((row) => row.col === col && row.side === side && row.group.closetId === closetId);
    const box = placed.boxes.get(closetId);
    const closet = input.model.closets.find((info) => info.closet.id === closetId)?.closet;
    const ends: number[] = [];
    const elsewhere = input.model.groups.filter((group) => group.closetId === closetId && group.side === side && sameBuilding(group.building, page.building) && !placed.floors.includes(group.floor));
    if (!box) ends.push(!closet || !sameBuilding(closet.building, page.building) || closet.buildingFloor > high ? TOP_EDGE_U : bottom);
    if (elsewhere.some((group) => group.floor > high)) ends.push(TOP_EDGE_U);
    if (elsewhere.some((group) => group.floor < low)) ends.push(bottom);
    // Cameras in the lot homed to a pole enclosure print on the lot's own page; the closet's page shows their cables coming in (bughunt 14).
    const remote = box ? input.model.groups.find((group) => group.closetId === closetId && group.side === side && !sameBuilding(group.building, page.building)) : undefined;
    if (remote && !ends.includes(TOP_EDGE_U)) ends.push(TOP_EDGE_U);
    const feed = box ? (side === "left" ? box.anchors.left.y : box.anchors.right.y) : null;
    if (rows.length === 0 && ends.length === 0) continue;
    out.push({ col, side, closetId, rows, feed, ends, x: 0, lo: 0, hi: 0, ...(remote ? { away: { building: remote.building, floor: remote.floor } } : {}) });
  }
  // Span of each trunk, then a lane per trunk so two never overlap (C01 runs two side by side).
  for (const trunk of out) {
    const target = trunk.feed ?? trunk.ends[0]!;
    // A row level with the feed runs straight on through it and adds nothing to the trunk's span.
    const bent = trunk.rows.filter((row) => trunk.feed === null || Math.abs(row.y - trunk.feed) > 0.5);
    const ys = [...bent.map((row) => row.y + rowBend(trunk, row.y)), ...trunk.ends];
    // A feed at the trunk's end bends into it, so the trunk starts where that bend ends, not at the feed's level.
    if (trunk.feed !== null) {
      const above = ys.some((y) => y < trunk.feed! - 0.5);
      const below = ys.some((y) => y > trunk.feed! + 0.5);
      // A row close under (or over) the feed shares the drop with it, half each.
      const turn = Math.min(U.bend, ...bent.map((row) => Math.abs(row.y - trunk.feed!) / 2));
      ys.push(above && below ? trunk.feed : above ? trunk.feed - turn : below ? trunk.feed + turn : trunk.feed);
      trunk.lo = Math.min(...ys);
      trunk.hi = Math.max(...ys);
      if (!above && !below) trunk.lo = trunk.hi = trunk.feed;
      trunk.feedTurn = above && below ? 0 : above ? -turn : below ? turn : 0;
      continue;
    }
    trunk.lo = Math.min(...ys);
    trunk.hi = Math.max(...ys);
  }
  const lanes = new Map<string, { lo: number; hi: number }[][]>();
  for (const trunk of [...out].sort((a, b) => a.lo - b.lo)) {
    const key = `${trunk.col}|${trunk.side}`;
    const used = lanes.get(key) ?? [];
    let k = used.findIndex((spans) => spans.every((span) => trunk.lo > span.hi + 4 || trunk.hi < span.lo - 4));
    if (k < 0) k = used.push([]) - 1;
    used[k]!.push({ lo: trunk.lo, hi: trunk.hi });
    lanes.set(key, used);
    const geom = page.columns[trunk.col]!;
    // A dragged closet's trunks go with it; the runs of other floors reach out to them.
    const over = placed.boxes.get(trunk.closetId)?.dx ?? 0;
    trunk.x = (trunk.side === "left" ? geom.trunkLeft + (k % 4) * U.col.trunkStep : geom.trunkRight - (k % 4) * U.col.trunkStep) + over;
  }
  return out;
}

function branchItems(input: DrawInput, page: BuildingPage, trunk: Trunk, row: PlacedRow): RiserItem[] {
  const { u } = input;
  const geom = page.columns[row.col]!;
  const trace: RiserTrace = { kind: "group", key: row.group.key };
  const off = input.offsets[row.group.key];
  const dx = (off?.dxIn ?? 0) / u.k;
  const dy = (off?.dyIn ?? 0) / u.k;
  const left = row.side === "left";
  const over = row.dx ?? 0;
  const tickX = (left ? geom.tickLeft : geom.tickRight) + over;
  const start = left ? Math.min(geom.labelRight + over + U.col.slash + dx, tickX - 10) : Math.max(geom.labelLeft + over - 4.2 + dx, tickX + 10);
  const bend = rowBend(trunk, row.y);
  const points: [number, number][] = [[u.x(start), u.x(row.y)], [u.x(trunk.x), u.x(row.y)]];
  // Reach on past the bend so its full radius fits; the drawn run stops where the bend ends.
  if (bend) points.push([u.x(trunk.x), u.x(row.y + 2 * bend)]);
  // A branch across a point-to-point radio link draws dashed, as the link between closets does (job 151).
  const run = bend ? bentInto(points, u.x(Math.abs(bend)), u.pt(U.lineW), trace, "last") : roundedPath(points, u.x(U.bend), u.pt(U.lineW), trace);
  const out: RiserItem[] = [row.group.wireless ? ({ ...run, dash: [u.x(WIRELESS_DASH[0]), u.x(WIRELESS_DASH[1])] } as RiserItem) : run, slash(u, start, row.y, trace)];
  if (Math.abs(dy) > 2) out.push(line(u.x(start), u.x(row.y), u.x(start + (left ? -3 : 3)), u.x(row.y + dy + 1), u.pt(U.lineW), trace));
  // A tick marks a cable; a radio link carries none, so its branch only says which it is.
  if (!row.group.wireless) out.push({ kind: "tick", cx: u.x(tickX), cy: u.x(row.y), rx: u.x(U.tickRx), ry: u.x(U.tickRy), widthPt: u.pt(U.lineW), trace });
  out.push(...codeLabel(u, tickX, row.y, row.group.codeText, row.side, trace));
  out.push(...subBranchItems(u, row, start, dx, dy, trace));
  return out;
}

/** Where a door branch leaves its panel's branch: just short of the panel's slash (u). */
const SUB_TEE = 4;
/** A door branch's tick, in from where it turns off its panel's branch (u). */
const SUB_TICK = 11;

/**
 * A field panel's doors (blind test 01 round 5, bug 1): each runs down off the panel's branch, short of its slash, and
 * out to its own slash and words, with its own tick and cable code, as a branch off a trunk does.
 */
function subBranchItems(u: Units, row: PlacedRow, start: number, dx: number, dy: number, trace: RiserTrace): RiserItem[] {
  const s = row.side === "left" ? -1 : 1;
  const tee = start - s * SUB_TEE;
  return (row.subs ?? []).flatMap((sub) => {
    const y = row.y + sub.off + dy;
    const end = start + s * SUB_INDENT;
    return [
      roundedPath([[u.x(tee), u.x(row.y)], [u.x(tee), u.x(y)], [u.x(end), u.x(y)]], u.x(U.bend / 2), u.pt(U.lineW), trace),
      slash(u, end, y, trace),
      { kind: "tick", cx: u.x(tee + s * SUB_TICK), cy: u.x(y), rx: u.x(U.tickRx), ry: u.x(U.tickRy), widthPt: u.pt(U.lineW), trace } as RiserItem,
      ...codeLabel(u, tee + s * SUB_TICK, y, sub.branch.codeText, row.side, trace),
    ];
  });
}

function feedItems(input: DrawInput, page: BuildingPage, trunk: Trunk, where: Placed, all: readonly Trunk[] = [trunk]): RiserItem[] {
  const { u } = input;
  const box = where.boxes.get(trunk.closetId);
  if (!box || trunk.feed === null) return [];
  const info = input.model.closets.find((item) => item.closet.id === trunk.closetId)!;
  const trace: RiserTrace = { kind: "closet", id: trunk.closetId };
  const y = trunk.feed;
  const turn = trunk.feedTurn ?? 0;
  const anchor = trunk.side === "left" ? box.anchors.left : box.anchors.right;
  const points: [number, number][] = [];
  if (turn) points.push([u.x(trunk.x), u.x(y + 2 * turn)]);
  points.push([u.x(trunk.x), u.x(y)], [u.x(anchor.x), u.x(y)]);
  const out: RiserItem[] = [turn ? bentInto(points, u.x(Math.abs(turn)), u.pt(U.lineW), trace, "first") : roundedPath(points, u.x(U.bend), u.pt(U.lineW), trace)];
  // The feed meets a trunk that runs on up and down: a dot says the lines join, not cross (Alpine C01 IDF-2,
  // where a row level with the feed made it a four-way meeting that read as two runs crossing).
  if (!turn && trunk.lo < y - 0.5 && trunk.hi > y + 0.5) out.push({ kind: "tick", cx: u.x(trunk.x), cy: u.x(y), rx: u.x(U.dotR), ry: u.x(U.dotR), widthPt: u.pt(U.lineW), trace, dot: true });
  // Past the fork only the data runs go on to the patch panel; strobe and speaker runs have their own ticks (ruling 2026-10-02).
  const codeOf = (id: string) => input.cableTypes.find((type) => type.id === id)?.code ?? "";
  const own = trunk.side === "left" && info.direct?.length ? info.bundles.left.filter((item) => patched(codeOf(item.cableTypeId))) : info.bundles[trunk.side];
  // An intercom's network cable comes in on the door side and lands on the switch through the patch panel too (bughunt 26).
  const bundle = trunk.side === "left" && info.patchedRight ? addCables([...own], info.patchedRight) : own;
  const count = cableCountText(bundle, input.cableTypes);
  // Room for "(15) A1" between the box's edge and the tick, as C01 leaves room for "(8) A1".
  // On the right, a count whose longest part does not fit before a trunk that runs on both ways slides its tick
  // toward the box (not past 8 u off its edge), so its words keep off the trunk (Alpine C01 IDF-2: "(4) LX, (2) EX").
  // Another closet's trunk standing between the box and this one, over the words' height, bounds them too
  // (riser thread, Nov 13: Devices sent to a closet on another floor put a trunk through the count).
  const parts = count.split(", ");
  const widest = Math.max(...parts.map((part) => widthU(`${part},`, true)));
  const wordsTop = y - 5.1 - parts.length * U.linePitch;
  const wall = Math.min(trunk.x, ...all.filter((other) => other !== trunk && other.col === trunk.col && other.side === "right" && other.x > box.x + box.w && other.x < trunk.x && other.hi > wordsTop && other.lo < y).map((other) => other.x));
  const rightTx = Math.max(box.x + box.w + 8, Math.min(box.x + box.w + 24, wall - widest - U.codeGap - 3));
  const tx0 = trunk.side === "left" ? Math.min(box.x + Math.max(U.feedTick * page.columns[trunk.col]!.f, widthU(count) + U.codeGap + 4), anchor.x - FEED_TICK_U) : rightTx;
  // With a fork (riser-box.ts, at 45% of the way in), the data tick sits past it.
  const tx = trunk.side === "left" && info.direct?.length ? Math.min(Math.max(tx0, box.x + (anchor.x - box.x) * 0.45 + 6), anchor.x - FEED_TICK_U) : tx0;
  // A row level with the feed carries the code itself: one tick on one cable, as Galaxy's door run.
  // (C01 keeps both on the left: "A1 (Typ.)" on the row and "(8) A1" inside the box.) Only when that row is
  // all the trunk carries: with more rows (Alpine IDF-2's LX and EX) the feed holds them all and prints its count.
  const level = trunk.side === "right" && trunk.ends.length === 0 && trunk.rows.length === 1 && Math.abs(trunk.rows[0]!.y - y) < 0.5;
  if (count && !level) {
    out.push({ kind: "tick", cx: u.x(tx), cy: u.x(y), rx: u.x(U.tickRx), ry: u.x(U.tickRy), widthPt: u.pt(U.lineW), trace });
    out.push(...(trunk.side === "right" ? rightFeedLabel(u, tx, y, count, { x: wall, lo: trunk.lo, hi: trunk.hi }, trace, rightFeedRoom(input, page, where, trunk, y, all, tx)) : leftFeedLabel(u, tx, y, count, box.x, trace)));
  }
  return out;
}

/**
 * The left feed's count, inside its closet's box (UI audit 22: the MDF's
 * "(3) A7, (21) A1" ran out across the box's dashed side). One line when it
 * fits between the box's side and the tick, else broken at its commas into
 * lines stacked up over the feed.
 */
export function leftFeedLabel(u: Units, tx: number, y: number, count: string, boxX: number, trace: RiserTrace): RiserItem[] {
  const room = tx - U.codeGap - boxX - FEED_EDGE_U;
  if (widthU(count, true) <= room) return codeLabel(u, tx, y, count, "left", trace);
  const lines: string[] = [];
  for (const part of count.split(", ")) {
    const last = lines.at(-1);
    if (last !== undefined && widthU(`${last}, ${part}`, true) <= room) lines[lines.length - 1] = `${last}, ${part}`;
    else lines.push(part);
  }
  const hooked = codeLabel(u, tx, y, lines[lines.length - 1]!, "left", trace);
  const above = lines.slice(0, -1).map((value, k) => text(u.x(tx - U.codeGap), u.x(y - 5.1 - (lines.length - 1 - k) * U.linePitch), `${value},`, { size: u.pt(U.textPt), anchor: "end", trace, bold: true }));
  return [...hooked, ...above];
}

/** A count broken at its commas into lines no wider than the room (one part a line at the least). */
function fillLines(count: string, room: number): string[] {
  const lines: string[] = [];
  for (const part of count.split(", ")) {
    const last = lines.at(-1);
    if (last !== undefined && widthU(`${last}, ${part}`, true) <= room) lines[lines.length - 1] = `${last}, ${part}`;
    else lines.push(part);
  }
  return lines;
}

/** Letters' height over their baseline (u), and the gap kept under a floor line. */
const CAP_U = 4;
const CEILING_GAP_U = 1;

/**
 * What bounds a right feed's count besides its own trunk: the floor line over the feed, and the slash of a
 * row whose words hang beside the feed, where a count under the line would run into them.
 */
export function rightFeedRoom(input: DrawInput, page: BuildingPage, where: Placed, trunk: Trunk, y: number, others: readonly Trunk[] = [], tx = -Infinity): { ceiling?: number; underTo?: number } {
  const band = [...where.bands.values()].find((item) => item.top <= y && y <= item.bottom);
  const geom = page.columns[trunk.col]!;
  const slashes = where.rows
    .filter((row) => row.col === trunk.col && row.side === "right" && row.y < y + 8.4 + 4 * U.linePitch && (row.wordsBottom ?? row.y + 12) > y)
    .map((row) => geom.labelLeft + (row.dx ?? 0) - 4.2 + (input.offsets[row.group.key]?.dxIn ?? 0) / input.u.k);
  // Another trunk running down past the feed, right of the tick, bounds the words under the line too (riser walk,
  // Nov 14: St Leos's door runs sent to IDF 1 put the Lower Level trunk through "(3) L1, (3) L3, (3) L4").
  const lanes = others.filter((other) => other !== trunk && other.col === trunk.col && other.side === "right" && other.x > tx + U.codeGap && other.lo < y + 8.4 + 4 * U.linePitch && other.hi > y).map((other) => other.x);
  const walls = [...slashes, ...lanes];
  return { ceiling: band?.top, underTo: walls.length ? Math.min(...walls) : undefined };
}

/**
 * The right feed's count, clear of its own trunk (bughunt 4, item 8: "(5) L,
 * (1) A1, (1) L2 ..." sat across the vertical line). Over the feed when it
 * fits before the trunk or the trunk runs only down; under it when the trunk
 * runs only up; else broken at its commas into lines that fit, stacked up.
 * Under the line it stops short of a row's slash beside it (St Leos C2: the
 * count ran into "CR-P1-01"); stacked up, lines that would cross the floor
 * line over the feed go under it instead (Cape May PD C1: "(18) L1,").
 */
export function rightFeedLabel(u: Units, tx: number, y: number, count: string, trunk: Pick<Trunk, "x" | "lo" | "hi">, trace: RiserTrace, bounds: { ceiling?: number; underTo?: number } = {}): RiserItem[] {
  const room = trunk.x - (tx + U.codeGap) - 3;
  const up = trunk.lo < y - 0.5;
  const down = trunk.hi > y + 0.5;
  const words = (value: string, x: number, at: number, comma: boolean) => text(u.x(x), u.x(at), comma ? `${value},` : value, { size: u.pt(U.textPt), anchor: "start", trace, bold: true });
  // A count too long for the room before the trunk breaks into lines even when the trunk runs only down:
  // the clinic's "(1) L1, (2) L3 ... (1) E2" ran across the trunk into the first row's "L1,L3,L4 (Typ.)" (bughunt 15).
  if (widthU(count, true) <= room || (!up && !down)) return codeLabel(u, tx, y, count, "right", trace);
  if (!down) {
    // Mirror the hook under the line: the trunk leaves upward, so below is clear up to a row's slash.
    const bottom = y + U.tickRy;
    const hy = bottom + U.hookUp;
    const under = (bounds.underTo ?? Infinity) - (tx + U.codeGap) - 3;
    // Under the line only what stands below bounds the words; the own trunk leaves upward. Narrower than the widest
    // part, the words take the room before the trunk instead, as before.
    const widest = Math.max(...count.split(", ").map((part) => widthU(`${part},`, true)));
    const lines = widthU(count, true) <= under ? [count] : fillLines(count, Number.isFinite(under) && under >= widest ? under : Math.max(under, room));
    return [
      roundedPath([[u.x(tx), u.x(bottom)], [u.x(tx + U.hookUp), u.x(hy)], [u.x(tx + U.hookUp + U.hookOver), u.x(hy)]], 0, u.pt(U.lineW), trace),
      ...lines.map((value, k) => words(value, tx + U.codeGap, y + 8.4 + k * U.linePitch, k < lines.length - 1)),
    ];
  }
  const lines = fillLines(count, room);
  let above = lines.length - 1;
  const ceiling = bounds.ceiling;
  if (ceiling !== undefined) while (above > 0 && y - 5.1 - above * U.linePitch - CAP_U < ceiling + CEILING_GAP_U) above -= 1;
  const last = lines.length - 1;
  const [first, ...rest] = codeLabel(u, tx, y, above < last ? `${lines[above]!},` : lines[above]!, "right", trace);
  return [
    first!,
    ...rest,
    ...lines.slice(0, above).map((value, k) => words(value, tx + U.codeGap, y - 5.1 - (above - k) * U.linePitch, true)),
    ...lines.slice(above + 1).map((value, k) => words(value, tx + U.codeGap, y + 8.4 + k * U.linePitch, above + 1 + k < last)),
  ];
}

export function drawLinks(input: DrawInput, page: BuildingPage, where: Placed): RiserItem[] {
  const { u } = input;
  const out: RiserItem[] = [];
  const all = trunks(input, page, where);
  const high = Math.max(...where.floors);
  const low = Math.min(...where.floors);
  const notes: EdgeNote[] = [];
  for (const trunk of all) {
    const trace: RiserTrace = { kind: "closet", id: trunk.closetId };
    if (trunk.hi - trunk.lo > 0.02) out.push(line(u.x(trunk.x), u.x(trunk.lo), u.x(trunk.x), u.x(trunk.hi), u.pt(U.lineW), trace));
    for (const row of trunk.rows) out.push(...branchItems(input, page, trunk, row));
    out.push(...feedItems(input, page, trunk, where, all));
    for (const end of new Set(trunk.ends)) {
      const top = end === TOP_EDGE_U;
      const closet = input.model.closets.find((info) => info.closet.id === trunk.closetId)?.closet;
      const away = closet && !sameBuilding(closet.building, page.building);
      const from = top && !away && trunk.away && !input.model.groups.some((group) => group.closetId === trunk.closetId && sameBuilding(group.building, page.building) && group.floor > high) ? trunk.away : undefined;
      const floor = top ? floorAbove(high) : floorBelow(low);
      const at = away ? pageOfFloor(input.pages, closet.building, closet.buildingFloor) : from ? pageOfFloor(input.pages, from.building, from.floor) : pageOfFloor(input.pages, page.building, floor);
      const see = at >= 0 ? input.numbers[at]! : "";
      const head = away ? `To ${withBuilding(closet.name, closet.building ?? "")}` : from ? `To ${buildingName(from.building)}` : `To ${floorNameIn(input.model.floorNames, page.building, floor)}`;
      notes.push({ x: trunk.x, top, lines: see ? [head, `(See ${see}`, "for Continuation)"] : [head] });
    }
  }
  const back = drawBackbones(input, page, where, all);
  out.push(...back.items);
  out.push(...edgeNotes(u, [...notes, ...back.notes], where));
  return out;
}

/** The top of a closet's box (u) that the words over a trunk's top end would run through, or null. */
function boxUnder(where: Placed, x: number, lines: readonly string[]): number | null {
  const half = Math.max(...lines.map((one) => widthU(one))) / 2 + 1;
  const hit = [...where.boxes.values()].filter((box) => box.y < TOP_EDGE_U - 1.7 && box.x < x + half && box.x + box.w > x - half).map((box) => box.y);
  return hit.length ? Math.min(...hit) : null;
}

/** One note per run of nearby lines at an edge: the same words say it once. */
function edgeNotes(u: Units, notes: readonly EdgeNote[], where: Placed): RiserItem[] {
  const out: RiserItem[] = [];
  const kept: { x: number; top: boolean; notes: (readonly string[])[] }[] = [];
  for (const note of [...notes].sort((a, b) => a.x - b.x)) {
    const near = kept.find((one) => one.top === note.top && Math.abs(one.x - note.x) < 60);
    if (!near) kept.push({ x: note.x, top: note.top, notes: [note.lines] });
    else if (!near.notes.some((one) => one.join("|") === note.lines.join("|"))) near.notes.push(note.lines);
  }
  for (const note of kept) {
    // Two different notes on one line each, so both fit above the slash and none runs into it (audit 2, 2026-10-02).
    const lines = note.notes.length === 1 ? note.notes[0]! : [...new Set(note.notes.map(oneLine))];
    const under = note.top ? boxUnder(where, note.x, lines) : null;
    // A tall closet's box can reach up beside the line: the note goes on one line above it, not through it (OWNCS C01).
    if (under !== null) out.push(...continuation(u, note.x, true, TOP_EDGE_U, [...new Set(note.notes.map(oneLine))], under - 3));
    else out.push(...continuation(u, note.x, note.top, note.top ? TOP_EDGE_U : bottomEdgeU(where), lines));
  }
  return out;
}

/** "To 5th Floor", "(See C03", "for Continuation)" as "To 5th Floor (See C03)". */
export function oneLine(lines: readonly string[]): string {
  const see = lines.find((one) => one.startsWith("(See "));
  const head = lines.filter((one) => !one.startsWith("(See ") && one !== "for Continuation)").join(" ");
  return see ? `${head} ${see.endsWith(")") ? see : `${see})`}` : head;
}
