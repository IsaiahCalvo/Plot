import type { CableType } from "../cable-types.ts";
import type { BandColumn, GroupRow } from "./riser-bands.ts";
import { drawClosetBox, type BoxAnchors } from "./riser-box.ts";
import { drawLinks } from "./riser-draw-links.ts";
import { U, type Units } from "./riser-geom.ts";
import { line, text, type RiserItem } from "./riser-items.ts";
import type { RiserClosetInfo, RiserGroup, RiserModel } from "./riser-model.ts";
import { patched } from "./riser-model.ts";
import { BELOW_NOTE_U, FOOT_U, type RiserPage } from "./riser-pages.ts";
import { floorName } from "./riser-words.ts";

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
};

export type BuildingPage = Extract<RiserPage, { kind: "building" }>;
export type PlacedBox = { readonly col: number; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly anchors: BoxAnchors };
export type PlacedRow = { readonly group: RiserGroup; readonly col: number; readonly side: "left" | "right"; readonly y: number };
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
export function floorText(u: Units, x: number, baseline: number, floor: number): RiserItem {
  const name = floorName(floor);
  const digits = String(floor).length;
  return text(u.x(x), u.x(baseline), name, { size: u.pt(U.textPt), italic: true, anchor: "end", sup: [digits, digits + 2] });
}

/** Branch y for each row, bottom up: the last row 15.8 u over the floor line, the rest spread over the band. */
function rowYs(rows: readonly GroupRow[], top: number, bottom: number): number[] {
  if (rows.length === 0) return [];
  const used = rows.reduce((sum, row) => sum + row.h, 0);
  const extra = Math.max(0, Math.min((bottom - top - U.rowHead - U.rowFoot - used) / rows.length, U.rowMaxPitch - 20));
  const ys: number[] = [];
  let y = bottom - U.rowFoot;
  for (let at = rows.length - 1; at >= 0; at -= 1) {
    ys[at] = y;
    y -= (rows[at - 1]?.h ?? 0) + extra;
  }
  return ys;
}

function labelItems(input: DrawInput, row: GroupRow, side: "left" | "right", x: number, y: number): RiserItem[] {
  const { u } = input;
  const off = input.offsets[row.group.key] ?? { dxIn: 0, dyIn: 0 };
  const trace = { kind: "group", key: row.group.key } as const;
  return row.lines.map((value, index) =>
    text(u.x(x) + off.dxIn, u.x(y + 1.1 + index * U.linePitch) + off.dyIn, value, { size: u.pt(U.textPt), anchor: side === "left" ? "end" : "start", trace, label: row.group.key }),
  );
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
  const over = ys[ys.length - 1]! - (bottom - U.rowFoot);
  if (over <= 0) return ys;
  return ys[0]! - over >= top + U.rowHead ? ys.map((one) => one - over) : null;
}

function columnItems(input: DrawInput, page: BuildingPage, col: BandColumn, index: number, top: number, bottom: number, placed: Placed, tall: boolean): RiserItem[] {
  const out: RiserItem[] = [];
  const geom = page.columns[index]!;
  let feed: number | null = null;
  let rightFeed: number | null = null;
  if (col.box) {
    // On the Sheet's first band the closet drops into any spare room, up to a row, clear of the top edge.
    const spare = Math.max(0, bottom - top - U.closetTop - col.box.h - 27);
    const y = tall ? bottom - U.closetFoot - col.box.h : top + U.closetTop + (top < 1 ? Math.min(U.rowHead, spare) : 0);
    const drawn = drawClosetBox(input.u, col.box, geom.boxX, y, geom.f, patchCode(input, col.box.info));
    out.push(...drawn.items);
    placed.boxes.set(col.box.info.closet.id, { col: index, x: geom.boxX, y, w: col.box.w, h: col.box.h, anchors: drawn.anchors });
    feed = drawn.anchors.left.y;
    rightFeed = col.box.info.headEnd.some((head) => !head.system) ? drawn.anchors.right.y : null;
  }
  for (const side of ["left", "right"] as const) {
    const rows = col[side];
    // A closet's own rows start level with its feed on that side: cameras with the patch panel, doors with the ACP.
    const start = side === "left" ? feed : rightFeed;
    const own = start !== null && rows.every((row) => row.group.closetId === col.box?.info.closet.id);
    const ys = (own ? feedYs(rows, start!, top, bottom) : null) ?? rowYs(rows, top, bottom);
    rows.forEach((row, at) => {
      const y = ys[at]!;
      out.push(...labelItems(input, row, side, side === "left" ? geom.labelRight : geom.labelLeft, y));
      placed.rows.push({ group: row.group, col: index, side, y });
    });
  }
  return out;
}

/**
 * The field cable the patch cords match: the closet's first left-side data
 * code, "A1". Strobe, speaker and clock runs never go through the patch
 * panel (ruling 2026-10-02), so a closet with none of its own data says only
 * "Patch Cords".
 */
function patchCode(input: DrawInput, info: RiserClosetInfo): string {
  const codes = info.bundles.left.map((item) => input.cableTypes.find((type) => type.id === item.cableTypeId)?.code ?? "");
  return codes.find(patched) ?? "";
}

export function drawBuildingPage(input: DrawInput): RiserItem[] {
  const page = input.pages[input.pageIndex];
  if (!page || page.kind !== "building") return [];
  const { u } = input;
  const W = u.w / u.k;
  const H = u.h / u.k;
  const out: RiserItem[] = [];
  const placed: Placed = { boxes: new Map(), rows: [], floors: page.bands.map((band) => band.floor), bands: new Map(), W, H };
  const used = page.bands.reduce((sum, band) => sum + band.h, 0);
  // Bands that do not fill the Sheet sit a little below its middle, the room above and below left blank (550 Madison's way).
  let top = Math.max(0, (H - FOOT_U - (page.index > 0 ? BELOW_NOTE_U : 0) - used) * 0.55);
  for (const band of page.bands) {
    const bottom = top + band.h;
    placed.bands.set(band.floor, { top, bottom });
    // Galaxy's way when every column holds its own closet: each closet's floor gets its own line and name.
    const split = band.cols.length > 1 && band.cols.every((col) => col.box && input.model.groups.every((group) => group.closetId !== col.box!.info.closet.id || group.floor === band.floor));
    const spans = split
      ? page.columns.map((geom, index) => [index === 0 ? 0 : page.columns[index - 1]!.end, geom.end] as const)
      : [[0, W] as const];
    for (const [from, to] of spans) {
      out.push(line(u.x(from + U.floorInset), u.x(bottom), u.x(to - U.floorInset), u.x(bottom), u.pt(U.boxW)));
      out.push(floorText(u, to - U.floorInset - 2, bottom - U.floorText, band.floor));
    }
    const up = lift(band.cols, band.h);
    band.cols.forEach((col, index) => out.push(...columnItems(input, page, col, index, top, bottom - up, placed, up > 0)));
    top = bottom;
  }
  out.push(...drawLinks(input, page, placed));
  return out;
}
