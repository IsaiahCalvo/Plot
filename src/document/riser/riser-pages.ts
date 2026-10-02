import { RISER_SYSTEM_LABELS, RISER_SYSTEMS } from "../closets.ts";
import { buildingLayout, type Band, type ColumnGeom } from "./riser-bands.ts";
import type { Units } from "./riser-geom.ts";
import type { RiserModel } from "./riser-model.ts";

/**
 * Riser Sheets, Schneider's order: each building's floors cut into Sheets
 * bottom up (the first Sheet holds the lowest floors), a cut made where the
 * next band would not fit. The bands on a Sheet then share its height, as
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

/** "Security System Riser", or "Video Riser" when the filter leaves one system. */
export function riserKindTitle(model: Pick<RiserModel, "hidden">): string {
  const shown = RISER_SYSTEMS.filter((system) => !model.hidden.includes(system));
  return shown.length === 1 ? `${RISER_SYSTEM_LABELS[shown[0]!]} Riser` : "Security System Riser";
}

function packBottomUp(bands: readonly Band[], budget: number): Band[][] {
  const pages: Band[][] = [];
  let page: Band[] = [];
  let used = 0;
  for (const band of [...bands].reverse()) {
    if (page.length > 0 && used + band.h > budget) {
      pages.push(page.reverse());
      page = [];
      used = 0;
    }
    page.push(band);
    used += band.h;
  }
  if (page.length > 0) pages.push(page.reverse());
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
  const pages: RiserPage[] = campus ? [{ kind: "campus", title: "Campus Backbone Riser" }] : [];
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

