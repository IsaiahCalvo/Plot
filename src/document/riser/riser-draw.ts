import type { CableType } from "../cable-types.ts";
import { countDrop, SUB_INDENT, widthU, type BandColumn, type GroupRow } from "./riser-bands.ts";
import { drawClosetBox, type BoxAnchors } from "./riser-box.ts";
import { drawLinks, TOP_EDGE_U } from "./riser-draw-links.ts";
import { sameBuilding } from "../closets.ts";
import { BACKBONE_LANE_GAP, U, type Units } from "./riser-geom.ts";
import { line, roundedPath, text, type RiserItem, type RiserSegment } from "./riser-items.ts";
import type { RiserClosetInfo, RiserGroup, RiserModel } from "./riser-model.ts";
import { patched } from "./riser-model.ts";
import { buildingName, ROW_LANE_U, ROW_TRUNK_U, type RiserPage } from "./riser-pages.ts";
import { floorNameIn, supOf, type FloorNames } from "./riser-words.ts";

/** One building riser Sheet as items: floor bands, closet boxes, group labels, then the cables that tie them. */

export type LabelOffset = { readonly dxIn: number; readonly dyIn: number };

export type DrawInput = {
  readonly model: RiserModel;
  readonly pages: readonly RiserPage[];
  readonly pageIndex: number;
  /** Drawing number per page, for "See C02". */
  readonly numbers: readonly string[];
  readonly cableTypes: readonly CableType[];
  readonly u: Units;
  /** Where he dragged each group's label, by group key. */
  readonly offsets: Readonly<Record<string, LabelOffset>>;
  /** Where he dragged each closet's box, with its runs, by closet id. */
  readonly closetOffsets?: Readonly<Record<string, LabelOffset>>;
  /** Backbones drawn between rows of closets by the page (drawBuildingPage): their stubs run on, with no break mark. */
  readonly rowJoined?: ReadonlySet<string>;
  /** Floors of this row of closets that go on in a row under it: no floor line or name of their own here. */
  readonly bareFloors?: ReadonlySet<number>;
};

export type BuildingPage = Extract<RiserPage, { kind: "building" }>;
export type PlacedBox = { /** How far he dragged it sideways (u). */ readonly dx?: number; /** He dragged it off Plot's place. */ readonly moved?: boolean; readonly col: number; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly anchors: BoxAnchors };
export type PlacedRow = { /** How far it rode sideways with its dragged closet (u). */ readonly dx?: number; readonly group: RiserGroup; readonly col: number; readonly side: "left" | "right"; readonly y: number; /** The last line of its words (u). */ readonly wordsBottom?: number; /** A field panel's door branches (riser-bands.ts). */ readonly subs?: GroupRow["subs"] };
export type Placed = {
  readonly boxes: Map<string, PlacedBox>;
  readonly rows: PlacedRow[];
  readonly floors: readonly number[];
  /** Each floor's band, top and bottom (u). */
  readonly bands: Map<number, { readonly top: number; readonly bottom: number }>;
  /** The Sheet's width and height in u. */
  readonly W: number;
  readonly H: number;
};

/** "4th Floor" with its "th" raised, flush right over the floor line. */
export function floorText(u: Units, x: number, baseline: number, floor: number, names?: FloorNames, building = ""): RiserItem {
  const name = floorNameIn(names, building, floor);
  return text(u.x(x), u.x(baseline), name, { size: u.pt(U.textPt), italic: true, anchor: "end", sup: supOf(name), floor: `${building}|${floor}` });
}

/** Branch y for each row, bottom up: the last row 15.8 u over the floor line, the rest spread over the band. */
function rowYs(rows: readonly GroupRow[], top: number, bottom: number): number[] {
  if (rows.length === 0) return [];
  const used = rows.reduce((sum, row) => sum + row.h, 0);
  const extra = Math.max(0, Math.min((bottom - top - U.rowHead - U.rowFoot - used) / rows.length, U.rowMaxPitch - 20));
  const ys: number[] = [];
  let y = bottom - U.rowFoot - sink(rows[rows.length - 1]!);
  for (let at = rows.length - 1; at >= 0; at -= 1) {
    ys[at] = y;
    y -= (rows[at - 1]?.h ?? 0) + extra;
  }
  return ys;
}

/** How far a row's words hang under its branch: the lines after the first. */
const hang = (row: GroupRow): number => row.h - U.linePitch - U.rowGap;
/** Words this long hang past the last row's usual place (a line or two fit over the floor line). */
const HANG_FREE = 2 * U.linePitch;
/** Clear room a long label leaves over the floor line: the floor's name and a backbone crossing fit under it. */
export const LONG_LABEL_FOOT = 18;
/**
 * How far the last row rises so its words end over the floor line. A zone loop's words in a narrow column
 * run a dozen lines ("To Zone 13 Outdoor South, AMP-1-04 Ch 2 (1 Speaker, 7.5 W): SPK-1-261"): Watchung's
 * second loop at IDF 14 and the MDF ran down through the backbone and the floor line (Nov 9 audit).
 */
function sink(row: GroupRow): number {
  return hang(row) > HANG_FREE ? hang(row) + LONG_LABEL_FOOT - U.rowFoot : 0;
}

function labelItems(input: DrawInput, row: GroupRow, side: "left" | "right", x: number, y: number): RiserItem[] {
  const { u } = input;
  const off = input.offsets[row.group.key] ?? { dxIn: 0, dyIn: 0 };
  const trace = { kind: "group", key: row.group.key } as const;
  const anchor = side === "left" ? "end" : "start";
  const own = row.lines.map((value, index) =>
    text(u.x(x) + off.dxIn, u.x(y + 1.1 + index * U.linePitch) + off.dyIn, value, { size: u.pt(U.textPt), anchor, trace, label: row.group.key }),
  );
  // A field panel's doors: each branch's words under its own line, stood in from the panel's (branchItems draws the lines).
  const sx = x + (side === "left" ? -SUB_INDENT : SUB_INDENT);
  const subs = (row.subs ?? []).flatMap((sub) => sub.lines.map((value, index) =>
    text(u.x(sx) + off.dxIn, u.x(y + sub.off + 1.1 + index * U.linePitch) + off.dyIn, value, { size: u.pt(U.textPt), anchor, trace }),
  ));
  return [...own, ...subs];
}

/**
 * How far a tall band's content rises off the floor line: none on C01's
 * 126 u bands, about half the spare room on 550 Madison's half-Sheet bands,
 * where the closets sit mid-band.
 */
function lift(cols: readonly BandColumn[], h: number): number {
  const content = Math.max(
    ...cols.map((col) => Math.max(
      col.left.reduce((sum, row) => sum + row.h + (U.rowMaxPitch - 20), 0),
      col.right.reduce((sum, row) => sum + row.h + (U.rowMaxPitch - 20), 0),
      col.box ? col.box.h + 40 : 0,
    )),
  );
  return Math.max(0, (h - U.rowHead - U.rowFoot - content) / 2);
}

/**
 * A closet's own floor's rows start level with its feed and step down, as
 * C01's MDF runs its first camera group straight into the patch panel.
 * Rows that would not fit fall back to the band's spread.
 */
function feedYs(rows: readonly GroupRow[], feed: number, top: number, bottom: number): number[] | null {
  if (rows.length === 0) return [];
  const ys: number[] = [];
  let y = feed;
  for (const row of rows) {
    ys.push(y);
    y += row.h + 6;
  }
  const over = ys[ys.length - 1]! + sink(rows[rows.length - 1]!) - (bottom - U.rowFoot);
  if (over <= 0) return ys;
  return ys[0]! - over >= top + U.rowHead ? ys.map((one) => one - over) : null;
}

/** Room under a closet's box for its name and two lines of backbone words. */
const CLOSET_WORDS_U = 27;

function columnItems(input: DrawInput, page: BuildingPage, col: BandColumn, index: number, top: number, bottom: number, placed: Placed, tall: boolean): RiserItem[] {
  const out: RiserItem[] = [];
  const geom = page.columns[index]!;
  let feed: number | null = null;
  let rightFeed: number | null = null;
  // A closet he dragged draws that far off Plot's place, and its own floor's runs ride with it (Visio moves a
  // shape with its text). The rows are laid out as if it stood at home, so nothing else on the Sheet shifts.
  const off = col.box ? input.closetOffsets?.[col.box.info.closet.id] : undefined;
  const dx = (off?.dxIn ?? 0) / input.u.k;
  const dy = (off?.dyIn ?? 0) / input.u.k;
  if (col.box) {
    // On the Sheet's first band the closet drops into any spare room, up to a row, clear of the top edge.
    const spare = Math.max(0, bottom - top - U.closetTop - col.box.h - 27);
    // A lifted closet keeps the 27 u under it that a band's height counts for its name and backbone words (three lines);
    // 14.4 u let a second line of words run through the floor line (Watchung's IDF rows, Nov 9 look pass).
    const y = tall ? bottom - CLOSET_WORDS_U - col.box.h : top + U.closetTop + (top < 1 ? Math.min(Math.max(U.rowHead, countDrop(col.box.info, geom)), spare) : 0);
    const drawn = drawClosetBox(input.u, col.box, geom.boxX + dx, y + dy, geom.f, patchCode(input, col.box.info));
    out.push(...drawn.items);
    placed.boxes.set(col.box.info.closet.id, { col: index, x: geom.boxX + dx, y: y + dy, w: col.box.w, h: col.box.h, anchors: drawn.anchors, ...(dx ? { dx } : {}), ...(dx || dy ? { moved: true } : {}) });
    feed = drawn.anchors.left.y - dy;
    rightFeed = col.box.info.headEnd.some((head) => !head.system) ? drawn.anchors.right.y - dy : null;
  }
  for (const side of ["left", "right"] as const) {
    const rows = col[side];
    // A closet's own rows start level with its feed on that side: cameras with the patch panel, doors with the ACP.
    const start = side === "left" ? feed : rightFeed;
    const own = start !== null && rows.every((row) => row.group.closetId === col.box?.info.closet.id);
    const ys = (own ? feedYs(rows, start!, top, bottom) : null) ?? rowYs(rows, top, bottom);
    rows.forEach((row, at) => {
      const rides = row.group.closetId === col.box?.info.closet.id;
      const y = ys[at]! + (rides ? dy : 0);
      const over = rides ? dx : 0;
      out.push(...labelItems(input, row, side, (side === "left" ? geom.labelRight : geom.labelLeft) + over, y));
      placed.rows.push({ group: row.group, col: index, side, y, wordsBottom: y + 1.1 + hang(row), ...(over ? { dx: over } : {}), ...(row.subs ? { subs: row.subs } : {}) });
    });
  }
  return out;
}

/**
 * The field cable the patch cords match: the closet's most used left-side
 * data code, "A1". Strobe, speaker and clock runs never go through the patch
 * panel (ruling 2026-10-02), so a closet with none of its own data says only
 * "Patch Cords".
 */
function patchCode(input: DrawInput, info: RiserClosetInfo): string {
  const counts = new Map<string, number>();
  let reused = false;
  for (const item of info.bundles.left) {
    const type = input.cableTypes.find((one) => one.id === item.cableTypeId);
    const code = type?.code ?? "";
    if (!patched(code)) continue;
    // A reused run's code names the cable in the wall, not the new cord at the panel (Clifton: "A2 Patch Cords").
    if ((type as { existing?: boolean } | undefined)?.existing) reused = true;
    else counts.set(code, (counts.get(code) ?? 0) + item.count);
  }
  // Every data run here is reused: the new cords are plain CAT6, the job's A1.
  if (counts.size === 0 && reused) return input.cableTypes.find((type) => type.code === "A1" && !(type as { existing?: boolean }).existing)?.code ?? "";
  // The code most of the closet's data runs use: three A7 pole cameras beside 21 A1 runs patch on A1 (UI audit 19).
  return [...counts].reduce<[string, number]>((best, one) => (one[1] > best[1] ? one : best), ["", 0])[0];
}

export function drawBuildingPage(input: DrawInput): RiserItem[] {
  const page = input.pages[input.pageIndex];
  if (!page || page.kind !== "building") return [];
  if (!page.strips) {
    const items = drawStrip(input, page).items;
    // Measured as drawn before he moved any label, so dragging a label never slides the whole riser.
    const moved = Object.keys(input.offsets).length > 0 || Object.keys(input.closetOffsets ?? {}).length > 0;
    return withCellular(input, page, centeredInBand(items, moved ? drawStrip({ ...input, offsets: {}, closetOffsets: {} }, page).items : items, page.bands.length, page.columns.length, input.u));
  }
  const { u, model } = input;
  if (page.shared) {
    // Each building is a riser of its own in its cell, under its name.
    return page.strips.flatMap((strip) => {
      const cell = strip.cell!;
      const own = { ...u, w: cell.width * u.k, h: cell.height * u.k };
      const items = drawStrip({ ...input, u: own }, { ...page, building: cell.building, bands: strip.bands, columns: strip.columns, columnOf: strip.columnOf }).items;
      const name = text(u.x(cell.left + U.floorInset), u.x(strip.top - 6), buildingName(cell.building), { size: u.pt(U.textPt * 1.4), bold: true });
      return [name, ...items.map((item) => movedRight(movedDown(item, u.x(strip.top)), u.x(cell.left)))];
    });
  }
  const strips = page.strips;
  const stripOf = (closetId: string): number => strips.findIndex((strip) => strip.columnOf.has(closetId));
  // Backbones between closets in different rows: drawn here, down the Sheet's right edge.
  const between = model.backbones.filter((backbone) => {
    const [a, b] = [stripOf(backbone.fromClosetId), stripOf(backbone.toClosetId)];
    return a >= 0 && b >= 0 && a !== b;
  });
  const rowJoined = new Set(between.map((backbone) => backbone.id));
  // Each row of closets draws as a riser of its own, moved down to its place on the Sheet.
  // One floor in several rows is still one floor (SE-011: one floor, one band): only its last row draws the
  // floor line and name, so two rows of 1st-floor closets do not read as two floors.
  const bare = (index: number): Set<number> => new Set(strips[index]!.bands.map((band) => band.floor).filter((floor) => strips.slice(index + 1).some((later) => later.bands.some((band) => band.floor === floor))));
  const drawn = strips.map((strip, index) => drawStrip({ ...input, rowJoined, bareFloors: bare(index) }, { ...page, bands: strip.bands, columns: strip.columns, columnOf: strip.columnOf }));
  const out = strips.flatMap((strip, index) => drawn[index]!.items.map((item) => movedDown(item, u.x(strip.top))));
  // The trunk stands just right of everything the rows draw, not out at the Sheet's edge: two short rows made
  // an empty loop across half the Sheet (South Amboy C02).
  const floorMark = floorMarkOf(u);
  const reach = Math.max(0, ...out.filter((item) => !floorMark(item)).map((item) => rightOf(item, u))) / u.k;
  const trunkX = Math.min(u.w / u.k - ROW_TRUNK_U / 2, reach + ROW_TRUNK_U / 2);
  const joins: RiserItem[] = [];
  for (const backbone of between) {
    // From each closet's stub down its lane to the clear room over its floor line, out to the trunk, and along it.
    const ends = [backbone.fromClosetId, backbone.toClosetId].map((id) => {
      const at = stripOf(id);
      const strip = strips[at]!;
      const box = drawn[at]!.placed.boxes.get(id);
      const floor = model.closets.find((info) => info.closet.id === id)?.closet.buildingFloor;
      const band = floor === undefined ? undefined : drawn[at]!.placed.bands.get(floor);
      if (!box || !band) return null;
      const geom = strip.columns[box.col]!;
      const all = [...drawn[at]!.placed.bands.values()];
      return {
        at,
        x: box.x + geom.boxW + BACKBONE_LANE_GAP,
        y: strip.top + box.y + box.h - 8,
        foot: strip.top + band.bottom - ROW_LANE_U + 2,
        // Its floor is the row's highest, or lowest: nothing of its own row stands over, or under, it.
        first: all.every((other) => other.top >= band.top),
        last: all.every((other) => other.bottom <= band.bottom),
      };
    });
    const [a, b] = ends;
    if (!a || !b) continue;
    // Rows next to each other join straight: the lower closet's lane runs up to the clear room over the upper
    // row's floor line and along it. Out to the trunk and back drew a loop round the upper row's field runs
    // (South Amboy C02, fifth look pass). Rows farther apart still take the trunk, clear of the row between.
    const [up, down] = a.at < b.at ? [a, b] : [b, a];
    const direct = down.at - up.at === 1 && up.last && down.first;
    const points: [number, number][] = direct
      ? [[up.x, up.y], [up.x, up.foot], ...(Math.abs(up.x - down.x) > 0.01 ? [[down.x, up.foot] as [number, number]] : []), [down.x, down.y]]
      : [[a.x, a.y], [a.x, a.foot], [trunkX, a.foot], [trunkX, b.foot], [b.x, b.foot], [b.x, b.y]];
    const run = roundedPath(points.map(([x, y]) => [u.x(x), u.x(y)] as const), u.x(U.bend), u.pt(U.lineW), { kind: "backbone", id: backbone.id });
    // A straight join runs up past the lower closet's own runs out to its Devices: it hops each one it crosses,
    // so the two lines never read as joined (Sample School C01: the backbone crossed the card readers' run).
    joins.push(direct ? hopped(run, out.filter((item) => !floorMark(item)), u.x(HOP_U)) : run);
  }
  return withCellular(input, page, [...out, ...joins]);
}

/** Cell-linked groups' rows, one under the next (u). */
const CELL_ROW_U = 18;
/** Clear room kept between the cell cloud's block and the rest of the riser (u). */
const CELL_GAP_U = 24;
/** The cell runs' dashes (u): finer than a wireless link's, as the System Diagram's cell links are. */
const CELL_DASH: readonly [number, number] = [1.2, 1.2];

/**
 * Devices that reach the cloud by cell and land in no closet, drawn beside a cell cloud over the riser (or under it
 * when the room over it is taken): "To Cameras (Typ. of 3):" "C-1-01, C-1-02, C-1-07" on a dashed run from a cloud
 * that says "Cellular Network" (West Milford park, job 57: three pole cameras on GC31-E gateways drew on no riser).
 */
function withCellular(input: DrawInput, page: BuildingPage, drawn: RiserItem[]): RiserItem[] {
  const groups = (input.model.cellular ?? []).filter((group) => sameBuilding(group.building, page.building));
  if (groups.length === 0) return drawn;
  // A building split over pages draws them once, on its first.
  if (input.pages.findIndex((one) => one.kind === "building" && sameBuilding(one.building, page.building)) !== input.pageIndex) return drawn;
  const { u } = input;
  const floorMark = floorMarkOf(u);
  const body = drawn.filter((item) => !floorMark(item));
  const floors = drawn.filter((item) => item.kind === "line" && floorMark(item)).map((item) => (item.kind === "line" ? item.y1 / u.k : 0));
  const left = body.length ? Math.min(...body.map((item) => leftOf(item, u))) / u.k : U.floorInset + 20;
  const spans = body.map(spanY);
  const top = spans.length ? Math.min(...spans.map(([a]) => a)) / u.k : TOP_EDGE_U + 40;
  const bottom = spans.length ? Math.max(...spans.map(([, b]) => b)) / u.k : top;
  const cloudW = Math.max(widthU("Cellular", true), widthU("Network", true)) + 16;
  const cloudH = 2 * U.linePitch + 12;
  // A gateway group that carries cameras is two lines longer per rider set.
  const rowsOf = (group: (typeof groups)[number]): number => CELL_ROW_U + (group.riders?.length ?? 0) * 2 * U.linePitch;
  const rowH = groups.map(rowsOf);
  const h = Math.max(cloudH, rowH.reduce((sum, one) => sum + one, 0));
  const highest = TOP_EDGE_U + 30;
  const floorUnder = floors.filter((y) => y > bottom).sort((a, b) => a - b)[0] ?? u.h / u.k;
  const y0 = top - CELL_GAP_U - h >= highest ? top - CELL_GAP_U - h : bottom + CELL_GAP_U + h <= floorUnder - 8 ? bottom + CELL_GAP_U : highest;
  const cy = y0 + h / 2;
  const cx = left + cloudW / 2;
  const out: RiserItem[] = [cloud(u, cx, cy, cloudW / 2, cloudH / 2)];
  out.push(text(u.x(cx), u.x(cy - 1), "Cellular", { size: u.pt(U.textPt), bold: true, anchor: "middle" }));
  out.push(text(u.x(cx), u.x(cy - 1 + U.linePitch), "Network", { size: u.pt(U.textPt), bold: true, anchor: "middle" }));
  const from = left + cloudW;
  const bend = from + 6;
  const xs = from + 18;
  const total = rowH.reduce((sum, one) => sum + one, 0);
  groups.forEach((group, index) => {
    const above = rowH.slice(0, index).reduce((sum, one) => sum + one, 0);
    // The run lands on the group's first line; its riders list under it.
    const y = cy - total / 2 + above + CELL_ROW_U / 2;
    const points: [number, number][] = Math.abs(y - cy) < 0.5 ? [[from, cy], [xs, y]] : [[from, cy], [bend, cy], [bend, y], [xs, y]];
    const run = roundedPath(points.map(([x, py]) => [u.x(x), u.x(py)] as const), u.x(3), u.pt(U.lineW));
    out.push({ ...run, dash: [u.x(CELL_DASH[0]), u.x(CELL_DASH[1])] } as RiserItem);
    out.push(line(u.x(xs - 1.15), u.x(y + 2.25), u.x(xs + 1.15), u.x(y - 2.25), u.pt(U.lineW)));
    out.push(text(u.x(xs + 4.2), u.x(y + 1.1), group.head, { size: u.pt(U.textPt) }));
    out.push(text(u.x(xs + 4.2), u.x(y + 1.1 + U.linePitch), group.tags, { size: u.pt(U.textPt) }));
    (group.riders ?? []).forEach((rider, k) => {
      const ry = y + 1.1 + (2 + 2 * k) * U.linePitch;
      out.push(text(u.x(xs + 4.2), u.x(ry), rider.head, { size: u.pt(U.textPt) }));
      out.push(text(u.x(xs + 4.2), u.x(ry + U.linePitch), rider.tags, { size: u.pt(U.textPt) }));
    });
  });
  return [...drawn, ...out];
}

/** A cloud: bumps round an ellipse, as the System Diagram draws the cell network. */
function cloud(u: Units, cx: number, cy: number, rx: number, ry: number): RiserItem {
  const n = 9;
  const at = (k: number, r = 1): [number, number] => [cx + rx * r * Math.cos((2 * Math.PI * k) / n), cy + ry * r * Math.sin((2 * Math.PI * k) / n)];
  const [x0, y0] = at(0);
  const segments: RiserSegment[] = [];
  for (let k = 0; k < n; k += 1) {
    const [x1, y1] = at(k + 0.25, 1.32);
    const [x2, y2] = at(k + 0.75, 1.32);
    const [x, y] = at(k + 1);
    segments.push({ kind: "C", x1: u.x(x1), y1: u.x(y1), x2: u.x(x2), y2: u.x(y2), x: u.x(x), y: u.x(y) });
  }
  return { kind: "path", x: u.x(x0), y: u.x(y0), segments, widthPt: u.pt(U.lineW) };
}

/** A floor's line across the Sheet, or its name at the line's right end. */
function floorMarkOf(u: Units): (item: RiserItem) => boolean {
  return (item) => (item.kind === "line" && !item.trace && Math.abs(item.x2 - item.x1) > u.w * 0.8) || (item.kind === "text" && item.italic === true && item.anchor === "end" && !item.trace);
}

/**
 * A riser of one row on one floor stands in the middle of the room over its floor line. Its closet and runs sat
 * at the top with the rest of the Sheet blank under them (River Edge, Saint James, look pass 5). Schneider's own
 * small risers (Galaxy fit-out packages) sit low at C01's sizes and leave the top half blank; this draws twice
 * their size and balances the blank above and below.
 */
function centeredInBand(items: RiserItem[], plain: readonly RiserItem[], bands: number, columns: number, u: Units): RiserItem[] {
  if (bands !== 1 && columns !== 1) return items;
  const floorMark = floorMarkOf(u);
  const floor = plain.find((item) => item.kind === "line" && floorMark(item));
  const drawn = plain.filter((item) => !floorMark(item));
  if (!floor || floor.kind !== "line" || drawn.length === 0) return items;
  const spans = drawn.map(spanY);
  const top = Math.min(...spans.map(([a]) => a));
  const bottom = Math.max(...spans.map(([, b]) => b));
  const dy = bands === 1 ? Math.max(0, (floor.y1 - (bottom - top)) / 2 - top) : 0;
  // One closet with runs on one side only stood left or right of the middle: it centres across the Sheet too.
  const left = Math.min(...drawn.map((item) => leftOf(item, u)));
  const right = Math.max(...drawn.map((item) => rightOf(item, u)));
  const dx = columns === 1 ? (u.w - (right - left)) / 2 - left : 0;
  const fits = left + dx >= 0 && right + dx <= u.w;
  return items.map((item) => (floorMark(item) ? item : movedRight(movedDown(item, dy), fits ? dx : 0)));
}

/** An item's left edge, Sheet inches. */
function leftOf(item: RiserItem, u: Units): number {
  if (item.kind === "line") return Math.min(item.x1, item.x2);
  if (item.kind === "tick") return item.cx - item.rx;
  if (item.kind === "path") return Math.min(item.x, ...item.segments.map((seg) => seg.x));
  if (item.kind === "box") return item.x;
  const w = widthU(item.text, item.bold === true) * (item.sizePt / u.pt(U.textPt)) * u.k;
  return item.x - (item.anchor === "end" ? w : item.anchor === "middle" ? w / 2 : 0);
}

/** An item's top and bottom, Sheet inches. */
function spanY(item: RiserItem): [number, number] {
  if (item.kind === "line") return [Math.min(item.y1, item.y2), Math.max(item.y1, item.y2)];
  if (item.kind === "tick") return [item.cy - item.ry, item.cy + item.ry];
  if (item.kind === "path") {
    const ys = [item.y, ...item.segments.map((seg) => seg.y)];
    return [Math.min(...ys), Math.max(...ys)];
  }
  if (item.kind === "box") return [item.y, item.y + item.h];
  return [item.y - item.sizePt / 72, item.y + item.sizePt / 72 / 4];
}

/** A hop's radius where a backbone crosses another run (u). */
const HOP_U = 3.4;

/** The flat stretches a run draws: [left, right, y], Sheet inches. */
function flats(item: RiserItem): [number, number, number][] {
  if (item.kind === "line") return Math.abs(item.y1 - item.y2) < 1e-6 ? [[Math.min(item.x1, item.x2), Math.max(item.x1, item.x2), item.y1]] : [];
  if (item.kind !== "path") return [];
  const found: [number, number, number][] = [];
  let at = { x: item.x, y: item.y };
  for (const seg of item.segments) {
    if (seg.kind === "L" && Math.abs(seg.y - at.y) < 1e-6) found.push([Math.min(at.x, seg.x), Math.max(at.x, seg.x), seg.y]);
    at = { x: seg.x, y: seg.y };
  }
  return found;
}

/** The path with a half-round hop over each flat run its upright stretches cross. */
export function hopped(run: RiserItem, others: readonly RiserItem[], r: number): RiserItem {
  if (run.kind !== "path") return run;
  const lines = others.flatMap(flats);
  const segments: RiserSegment[] = [];
  let at = { x: run.x, y: run.y };
  for (const seg of run.segments) {
    if (seg.kind === "L" && Math.abs(seg.x - at.x) < 1e-6 && Math.abs(seg.y - at.y) > 4 * r) {
      const x = seg.x;
      const dir = Math.sign(seg.y - at.y);
      const lo = Math.min(at.y, seg.y) + 2 * r;
      const hi = Math.max(at.y, seg.y) - 2 * r;
      const ys = [...new Set(lines.filter(([left, right, y]) => left < x - r && right > x + r && y > lo && y < hi).map(([, , y]) => Math.round(y * 1e4) / 1e4))].sort((a, b) => (a - b) * dir);
      let last = Number.NaN;
      for (const y of ys) {
        // Two runs closer than a hop share one.
        if (Math.abs(y - last) < 2.5 * r) continue;
        last = y;
        segments.push({ kind: "L", x, y: y - dir * r });
        segments.push({ kind: "C", x1: x + 1.33 * r, y1: y - dir * r, x2: x + 1.33 * r, y2: y + dir * r, x, y: y + dir * r });
      }
    }
    segments.push(seg);
    at = { x: seg.x, y: seg.y };
  }
  return { ...run, segments };
}

/** An item's right edge, Sheet inches. */
function rightOf(item: RiserItem, u: Units): number {
  if (item.kind === "line") return Math.max(item.x1, item.x2);
  if (item.kind === "tick") return item.cx + item.rx;
  if (item.kind === "path") return Math.max(item.x, ...item.segments.map((seg) => seg.x));
  if (item.kind === "box") return item.x + item.w;
  const w = widthU(item.text, item.bold === true) * (item.sizePt / u.pt(U.textPt)) * u.k;
  return item.x + (item.anchor === "end" ? 0 : item.anchor === "middle" ? w / 2 : w);
}

function movedRight(item: RiserItem, dx: number): RiserItem {
  if (dx === 0) return item;
  if (item.kind === "line") return { ...item, x1: item.x1 + dx, x2: item.x2 + dx };
  if (item.kind === "tick") return { ...item, cx: item.cx + dx };
  if (item.kind === "path") return { ...item, x: item.x + dx, segments: item.segments.map((seg) => (seg.kind === "L" ? { ...seg, x: seg.x + dx } : { ...seg, x1: seg.x1 + dx, x2: seg.x2 + dx, x: seg.x + dx })) };
  return { ...item, x: item.x + dx };
}

function movedDown(item: RiserItem, dy: number): RiserItem {
  if (dy === 0) return item;
  if (item.kind === "line") return { ...item, y1: item.y1 + dy, y2: item.y2 + dy };
  if (item.kind === "tick") return { ...item, cy: item.cy + dy };
  if (item.kind === "path") return { ...item, y: item.y + dy, segments: item.segments.map((seg) => (seg.kind === "L" ? { ...seg, y: seg.y + dy } : { ...seg, y1: seg.y1 + dy, y2: seg.y2 + dy, y: seg.y + dy })) };
  return { ...item, y: item.y + dy };
}

function drawStrip(input: DrawInput, page: BuildingPage): { items: RiserItem[]; placed: Placed } {
  const { u } = input;
  const W = u.w / u.k;
  const H = u.h / u.k;
  const out: RiserItem[] = [];
  const placed: Placed = { boxes: new Map(), rows: [], floors: page.bands.map((band) => band.floor), bands: new Map(), W, H };
  // Floors stack from the top of the drawing area, highest first, as SE-011 C01 does; a Sheet of few floors leaves its foot blank (UI audit 2).
  let top = 0;
  for (const band of page.bands) {
    const bottom = top + band.h;
    placed.bands.set(band.floor, { top, bottom });
    // One floor line the full width and one name, however many closets share the floor (guide riser.md, item 2).
    // It is a hairline at Schneider's 0.24 pt; the 0.72 pt weight is the closets' dashed boxes only. #709 drew it at
    // the closet weight, three times too heavy (#843).
    const bare = input.bareFloors?.has(band.floor) ?? false;
    if (!bare) out.push(line(u.x(U.floorInset), u.x(bottom), u.x(W - U.floorInset), u.x(bottom), u.pt(U.boxW)));
    if (!bare) out.push(floorText(u, W - U.floorInset - 2, bottom - U.floorText, band.floor, input.model.floorNames, band.building));
    const foot = band.foot ?? 0;
    const up = lift(band.cols, band.h - foot);
    // Closets lifted off the floor line stand on their names' line, so a closet with more in it stood taller
    // and no two frames, panels or switches were level (Calvary C01, look 11). Each takes the tallest one's frame.
    const tallest = Math.max(0, ...band.cols.map((col) => col.box?.h ?? 0));
    const cols = up > 0 ? band.cols.map((col) => (col.box && col.box.h < tallest ? { ...col, box: { ...col.box, h: tallest } } : col)) : band.cols;
    cols.forEach((col, index) => out.push(...columnItems(input, page, col, index, top, bottom - foot - up, placed, up > 0)));
    top = bottom;
  }
  out.push(...drawLinks(input, page, placed));
  return { items: out, placed };
}
