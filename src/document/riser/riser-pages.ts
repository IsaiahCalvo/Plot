import { RISER_SYSTEM_LABELS, RISER_SYSTEMS } from "../closets.ts";
import { buildingLayout, type Band, type ColumnGeom } from "./riser-bands.ts";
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
    };

/** The u under the last floor line, as C01 leaves under its Sub Cellar. */
export const FOOT_U = 11;
export const BELOW_NOTE_U = 28;
/** No band runs taller than 550 Madison's tallest (252 u); a Sheet of few floors keeps the rest blank above. */
export const BAND_MAX_U = 252;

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
  return bands.map((band) => (free.includes(band) ? { ...band, h: Math.max(band.h, Math.min(share, BAND_MAX_U)) } : band));
}

export function riserPages(model: RiserModel, units: Units): RiserPage[] {
  const base = riserKindTitle(model);
  const campus = model.buildings.length > 1;
  // With no backbone between the buildings the campus page would be loose boxes: each building's own page says it all (S27).
  const pages: RiserPage[] = campus && model.backbones.length > 0 ? [{ kind: "campus", title: "Campus Backbone Riser" }] : [];
  const widthUnits = units.w / units.k;
  const budget = units.h / units.k - FOOT_U;
  for (const building of model.buildings) {
    const layout = buildingLayout(model, building.name, widthUnits);
    // A Sheet with floors below it keeps room under its last floor line for "To 3rd Floor (See C01 ...)".
    const packed = packBottomUp(layout.bands, budget - BELOW_NOTE_U);
    packed.forEach((bands, index) => {
      const where = campus ? `, ${buildingName(building.name)}` : "";
      const of = packed.length > 1 ? ` ${index + 1} of ${packed.length}` : "";
      pages.push({ kind: "building", building: building.name, bands: shareHeight(bands, budget - (index > 0 ? BELOW_NOTE_U : 0)), columns: layout.columns, columnOf: layout.columnOf, index, count: packed.length, title: `${base}${where}${of}` });
    });
  }
  return pages;
}

