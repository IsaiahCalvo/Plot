import { RISER_SYSTEM_LABELS, RISER_SYSTEMS } from "../closets.ts";
import { buildingLayout, type Band, type BuildingLayout, type ClosetPart, type ColumnGeom } from "./riser-bands.ts";
import type { Units } from "./riser-geom.ts";
import type { RiserModel } from "./riser-model.ts";

/**
 * Riser Sheets, Schneider's order: each building's floors cut into Sheets
 * bottom up (the first Sheet holds the lowest floors), split evenly when
 * they will not fit on one (riserFloorSplit). The bands on a Sheet then share its height, as
 * C01 gives each of its six floors the same 126 pt. A campus gets one more
 * Sheet first: the fiber between its buildings.
 */

export type RiserPage =
  | { readonly kind: "campus"; readonly title: string }
  | {
      readonly kind: "building";
      readonly building: string;
      /** Bands top to bottom, each with its height on this Sheet (u). */
      readonly bands: readonly Band[];
      readonly columns: readonly ColumnGeom[];
      readonly columnOf: ReadonlyMap<string, number>;
      readonly index: number;
      readonly count: number;
      readonly title: string;
      /** How much bigger than Schneider's sizes this building's riser is drawn (1 = his). */
      readonly zoom: number;
      /**
       * More closets on one floor than stand abreast: the rest go under the first, each row with its own floor
       * lines and columns, `top` u down the Sheet. `bands` then lists every row's floors.
       */
      readonly strips?: readonly RiserStrip[];
    };

export type RiserStrip = { readonly top: number; readonly bands: readonly Band[]; readonly columns: readonly ColumnGeom[]; readonly columnOf: ReadonlyMap<string, number> };

/** The u under the last floor line, as C01 leaves under its Sub Cellar. */
export const FOOT_U = 11;
export const BELOW_NOTE_U = 28;
/**
 * The most a small riser is drawn bigger than Schneider's sizes. SE-011's risers fill their Sheets because the
 * hotel has floors to fill them; a school of one or two floors drawn at his sizes left three quarters of the
 * Sheet blank (Nov 9 look pass, gap 7), so its riser grows, up to twice his sizes (his 5 pt words then print at 10 pt on 11x17), while its labels keep their lines.
 */
export const ZOOM_MAX = 2;
/**
 * Columns never shrink below half of C01's widths: under that a group's words wrap a word a line (Watchung's ten
 * closets on one floor left 17 u for "To Zone 3 Light Red, PA-1-01 Ch 1"). More closets abreast than fit go on to
 * the next Sheet, as Schneider runs a long riser over C01 to C05.
 */
export const COLUMN_F_MIN = 0.5;

export function buildingName(name: string): string {
  return name || "Main Building";
}

/** "Security Systems Riser" (SE-011 C01), or "Video Riser" when the filter leaves one system. */
export function riserKindTitle(model: Pick<RiserModel, "hidden"> & { readonly groups?: RiserModel["groups"] }): string {
  // A paging-only job's riser is the "Paging Riser" (Watchung 4, Hazlet 4); a security job keeps Schneider's title.
  const drawn = new Set((model.groups ?? []).map((group) => group.system));
  if (drawn.size === 1 && drawn.has("paging") && !model.hidden.includes("paging")) return `${RISER_SYSTEM_LABELS.paging} Riser`;
  const shown = RISER_SYSTEMS.filter((system) => !model.hidden.includes(system));
  return shown.length === 1 ? `${RISER_SYSTEM_LABELS[shown[0]!]} Riser` : "Security Systems Riser";
}

/**
 * Most floors on one riser Sheet (Isaiah, 2026-10-02): a building that fits
 * prints whole on one Sheet up to this many floors; Columbia fits eight.
 */
export const RISER_FLOORS_MAX = 8;

/** `n` floors cut into `sheets` groups as evenly as can be, bottom up: the lower Sheets take the extra floor. */
export function evenFloorSplit(n: number, sheets: number): number[] {
  const k = Math.max(1, Math.min(Math.floor(sheets), Math.max(n, 1)));
  const base = Math.floor(n / k);
  const extra = n - base * k;
  return Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0));
}

/**
 * Floors per riser Sheet, bottom up. All floors on one Sheet when there are
 * no more than `max` and their bands fit the height; past that, the fewest
 * Sheets that fit, split as evenly as can be (7 floors: one Sheet, else 4 and
 * 3, never 6 and 1). `heights` are the bands bottom up, in u.
 */
export function riserFloorSplit(heights: readonly number[], budget: number, max = RISER_FLOORS_MAX): number[] {
  const n = heights.length;
  if (n === 0) return [];
  const fits = (sizes: readonly number[]): boolean => {
    let at = 0;
    return sizes.every((size) => {
      const sum = heights.slice(at, at + size).reduce((s, h) => s + h, 0);
      at += size;
      return size === 1 || sum <= budget;
    });
  };
  for (let k = Math.ceil(n / Math.max(1, max)); k <= n; k += 1) {
    const sizes = evenFloorSplit(n, k);
    if (fits(sizes)) return sizes;
  }
  return evenFloorSplit(n, n);
}

function packBottomUp(bands: readonly Band[], budget: number): Band[][] {
  const bottomUp = [...bands].reverse();
  const pages: Band[][] = [];
  let at = 0;
  for (const size of riserFloorSplit(bottomUp.map((band) => band.h), budget)) {
    pages.push(bottomUp.slice(at, at + size).reverse());
    at += size;
  }
  return pages;
}

/** The Sheet's height shared out: an equal share each, more only for a band that needs it. */
export function shareHeight(bands: readonly Band[], budget: number): Band[] {
  let free = [...bands];
  let left = budget;
  for (;;) {
    const share = left / Math.max(free.length, 1);
    const big = free.filter((band) => band.h > share);
    if (big.length === 0 || big.length === free.length) break;
    left -= big.reduce((sum, band) => sum + band.h, 0);
    free = free.filter((band) => band.h <= share);
  }
  const share = left / Math.max(free.length, 1);
  // The floors fill the Sheet top to bottom, as every SE-011 riser Sheet's do.
  return bands.map((band) => (free.includes(band) ? { ...band, h: Math.max(band.h, share) } : band));
}

/** The building's closets cut into parts of `per` columns, left to right, as evenly as can be. */
function closetParts(layout: BuildingLayout, per: number): ClosetPart[] {
  const count = layout.columns.length;
  const sizes = evenFloorSplit(count, Math.ceil(count / per));
  let from = 0;
  return sizes.map((size, index) => {
    const ids = new Set([...layout.columnOf].filter(([, col]) => col >= from && col < from + size).map(([id]) => id));
    from += size;
    return { ids, first: index === 0 };
  });
}

/**
 * The parts of one building as rows down a Sheet, as many rows as fit, each with a share of the room left over.
 * Null when a part alone needs more than a Sheet: its floors then go Sheet by Sheet, as any tall building's do.
 */
function stripPages(plain: readonly BuildingLayout[], H: number): RiserStrip[][] | null {
  // Every floor of a row keeps a lane over its floor line for the backbones that run on to the other rows.
  const layouts = plain.map((layout) => ({ ...layout, bands: layout.bands.map((band) => ({ ...band, h: band.h + ROW_LANE_U, foot: ROW_LANE_U })) }));
  const need = (layout: BuildingLayout): number => layout.bands.reduce((sum, band) => sum + band.h, 0) + FOOT_U;
  if (layouts.some((layout) => need(layout) > H)) return null;
  const groups: BuildingLayout[][] = [];
  let used = Infinity;
  for (const layout of layouts) {
    if (used + need(layout) > H) {
      groups.push([]);
      used = 0;
    }
    groups[groups.length - 1]!.push(layout);
    used += need(layout);
  }
  return groups.map((group) => {
    const spare = (H - group.reduce((sum, layout) => sum + need(layout), 0)) / group.length;
    let top = 0;
    return group.map((layout) => {
      const bands = shareHeight(layout.bands, need(layout) - FOOT_U + spare);
      const strip: RiserStrip = { top, bands, columns: layout.columns, columnOf: layout.columnOf };
      top += bands.reduce((sum, band) => sum + band.h, 0) + FOOT_U;
      return strip;
    });
  });
}

/** Every column with door-side groups gives their words at least the room the camera side gets (UI audit 2). */
function rightRoom(layout: BuildingLayout): boolean {
  return layout.columns.every((geom, i) => !layout.bands.some((band) => (band.cols[i]?.right.length ?? 0) > 0) || geom.end - geom.labelLeft >= geom.labelRight - geom.x0);
}

/** Lines of group words a layout draws: more of them at a bigger zoom means labels wrapped. */
function wordLines(layout: BuildingLayout): number {
  return layout.bands.reduce((sum, band) => sum + band.cols.reduce((n, col) => n + [...col.left, ...col.right].reduce((k, row) => k + row.lines.length, 0), 0), 0);
}

/**
 * How a building's riser fills its Sheet: the biggest zoom at which it still prints on one Sheet, and the rows its
 * closets stand in. A single column grows until it is as wide as the Sheet. Closets abreast (Davion's three) left
 * the words at Schneider's 5 pt with half the Sheet's height spare: they go in rows too when that draws them bigger.
 */
function fillPlan(model: RiserModel, building: string, units: Units, plain: BuildingLayout): { zoom: number; parts: (ClosetPart | undefined)[] } {
  const W = units.w / units.k;
  const H = units.h / units.k;
  const widest = Math.max(1, ...plain.spans);
  const perAt = (width: number, f: number): number => Math.max(1, Math.floor(width / (f * widest)));
  const per = perAt(W, COLUMN_F_MIN);
  if (plain.f < COLUMN_F_MIN && plain.columns.length > per) return { zoom: 1, parts: closetParts(plain, per) };
  // The same room the Sheets are cut by (packBottomUp), so a zoom never turns one Sheet into two.
  const fits = (layout: BuildingLayout, zoom: number): boolean => layout.bands.reduce((sum, band) => sum + band.h, 0) <= H / zoom - FOOT_U - BELOW_NOTE_U;
  if (!fits(plain, 1)) return { zoom: 1, parts: [undefined] };
  const keep = Math.min(1, plain.f);
  for (let zoom = ZOOM_MAX; zoom > 1.001; zoom -= 0.05) {
    const z = Math.round(zoom * 100) / 100;
    const layout = buildingLayout(model, building, W / z);
    // Abreast and bigger: the columns as wide as they were, or tighter (never under half of C01's) while every
    // group's words still take the lines they took. Two closets with a few short labels grow to fill the Sheet;
    // Davion's door labels would wrap a word a line, so its closets go in rows below.
    const roomy = layout.f >= keep - 1e-6 || (layout.f >= COLUMN_F_MIN - 1e-6 && wordLines(layout) <= wordLines(plain) && layout.columns.every((col, i) => col.boxW * z >= plain.columns[i]!.boxW - 0.5) && rightRoom(layout));
    if (roomy && fits(layout, z)) return { zoom: z, parts: [undefined] };
    // Two closets abreast stay as SE-011 C01 draws its own two, at his sizes.
    if (plain.columns.length < 3) continue;
    // Rows, every one on this Sheet.
    const rowPer = perAt(W / z - ROW_TRUNK_U, Math.max(COLUMN_F_MIN, Math.min(keep, ROW_F)));
    if (rowPer >= plain.columns.length) continue;
    const parts = closetParts(plain, rowPer);
    const rows = stripPages(parts.map((part) => buildingLayout(model, building, W / z - ROW_TRUNK_U, part)), H / z);
    if (rows?.length === 1) return { zoom: z, parts };
  }
  return { zoom: 1, parts: [undefined] };
}

/** Room over each floor line of a row for the backbones between rows (u). */
export const ROW_LANE_U = 14;
/** Room at the Sheet's right edge for the trunk that ties the rows' backbones (u). */
export const ROW_TRUNK_U = 26;

/** Closets put in rows to draw them bigger keep columns at least this wide (of C01's). */
const ROW_F = 0.6;

export function riserPages(model: RiserModel, units: Units): RiserPage[] {
  const base = riserKindTitle(model);
  const campus = model.buildings.length > 1;
  // With no backbone between the buildings the campus page would be loose boxes: each building's own page says it all (S27).
  const pages: RiserPage[] = campus && model.backbones.length > 0 ? [{ kind: "campus", title: "Campus Backbone Riser" }] : [];
  for (const building of model.buildings) {
    const plain = buildingLayout(model, building.name, units.w / units.k);
    const { zoom, parts } = fillPlan(model, building.name, units, plain);
    const widthUnits = units.w / units.k / zoom;
    const budget = units.h / units.k / zoom - FOOT_U;
    const made: Omit<Extract<RiserPage, { kind: "building" }>, "index" | "count" | "title">[] = [];
    const rows = parts.length > 1 ? stripPages(parts.map((part) => buildingLayout(model, building.name, widthUnits - ROW_TRUNK_U, part)), units.h / units.k / zoom) : null;
    for (const strips of rows ?? []) {
      made.push({ kind: "building", building: building.name, bands: strips.flatMap((strip) => strip.bands), columns: strips[0]!.columns, columnOf: new Map(strips.flatMap((strip) => [...strip.columnOf])), zoom, strips });
    }
    for (const part of rows ? [] : parts) {
      const layout = part || zoom !== 1 ? buildingLayout(model, building.name, widthUnits, part) : plain;
      // A Sheet with floors below it keeps room under its last floor line for "To 3rd Floor (See C01 ...)".
      const packed = packBottomUp(layout.bands, budget - BELOW_NOTE_U);
      packed.forEach((bands, index) => made.push({ kind: "building", building: building.name, bands: shareHeight(bands, budget - (index > 0 ? BELOW_NOTE_U : 0)), columns: layout.columns, columnOf: layout.columnOf, zoom }));
    }
    made.forEach((page, index) => {
      const where = campus ? `, ${buildingName(building.name)}` : "";
      const of = made.length > 1 ? ` ${index + 1} of ${made.length}` : "";
      pages.push({ ...page, index, count: made.length, title: `${base}${where}${of}` });
    });
  }
  return pages;
}
