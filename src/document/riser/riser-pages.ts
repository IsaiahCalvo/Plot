import { RISER_SYSTEM_LABELS, RISER_SYSTEMS } from "../closets.ts";
import { buildBands, type Band, type Geometry } from "./riser-bands.ts";
import type { RiserModel } from "./riser-model.ts";

/**
 * Riser Sheets, Schneider's order: each building's floors cut into Sheets
 * bottom up (the first Sheet holds the lowest floors), a cut made where the
 * next band would not fit. A campus gets one more Sheet first: the fiber
 * between its buildings.
 */

export type RiserPage =
  | { readonly kind: "campus"; readonly title: string }
  | { readonly kind: "building"; readonly building: string; readonly bands: readonly Band[]; readonly index: number; readonly count: number; readonly title: string };

export const HEADER_IN = 1.35;
export const FOOT_IN = 0.45;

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

export function riserPages(model: RiserModel, g: Geometry, h: number): RiserPage[] {
  const base = riserKindTitle(model);
  const campus = model.buildings.length > 1;
  const pages: RiserPage[] = campus ? [{ kind: "campus", title: "Campus Backbone Riser" }] : [];
  for (const building of model.buildings) {
    const packed = packBottomUp(buildBands(model, building.name, g), h - HEADER_IN - FOOT_IN);
    packed.forEach((bands, index) => {
      const where = campus ? `, ${buildingName(building.name)}` : "";
      const of = packed.length > 1 ? ` ${index + 1} of ${packed.length}` : "";
      pages.push({ kind: "building", building: building.name, bands, index, count: packed.length, title: `${base}${where}${of}` });
    });
  }
  return pages;
}
