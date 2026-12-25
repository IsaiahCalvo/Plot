import type { Sheet } from "../sheet.ts";
import type { SystemHost } from "./host.ts";
import { hornInPerFt, hornSpots, PAGE_DB, type HornSpot } from "./horn-coverage.ts";

export type AreaCoverage = {
  readonly areaSqFt: number;
  /** Share of the floor within a horn's reach, 0 to 100. */
  readonly coveredPercent: number;
  /** The farthest any spot on the floor is from a horn, and where (Viewport inches). */
  readonly farthestFt: number;
  readonly farthestAt: { readonly xIn: number; readonly yIn: number } | null;
  readonly horns: readonly HornSpot[];
  /** Horns a square grid takes to cover the area's bounding box at the horns' reach. */
  readonly gridNeeded: { readonly rows: number; readonly columns: number; readonly spacingFt: number } | null;
  /** The same grid with the horns on their top tap, when they hang below it (EDC's 30 W at Simon & Schuster). */
  readonly gridAtTopTap: { readonly watts: number; readonly reachFt: number; readonly rows: number; readonly columns: number; readonly spacingFt: number } | null;
};

function inside(x: number, y: number, ring: readonly { xIn: number; yIn: number }[]): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i]!, b = ring[j]!;
    if ((a.yIn > y) !== (b.yIn > y) && x < ((b.xIn - a.xIn) * (y - a.yIn)) / (b.yIn - a.yIn) + a.xIn) hit = !hit;
  }
  return hit;
}

/**
 * How much of an open area the horns reach (hornReachFt, 95 dB from the maker's table), on a 5 ft grid. A square grid
 * covers every spot when its horns stand √2 × reach apart: EDC's Warehouse 2 at Simon & Schuster is about 130 by 80 ft
 * with 30 W horns (80 ft reach). Null when the plan has no scale.
 */
export function areaCoverage(host: SystemHost, sheet: Sheet, ring: readonly { xIn: number; yIn: number }[]): AreaCoverage | null {
  const inPerFt = hornInPerFt(sheet);
  if (!inPerFt || ring.length < 3) return null;
  const horns = hornSpots(host, sheet).filter((spot) => {
    const p = spot.device.placement;
    return p.kind === "placed" && inside(p.xIn, p.yIn, ring);
  });
  const xs = ring.map((p) => p.xIn), ys = ring.map((p) => p.yIn);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const step = 5 * inPerFt;
  let cells = 0, covered = 0, farthest = 0;
  let farthestAt: { xIn: number; yIn: number } | null = null;
  for (let y = y0 + step / 2; y < y1; y += step) {
    for (let x = x0 + step / 2; x < x1; x += step) {
      if (!inside(x, y, ring)) continue;
      cells += 1;
      let near = Infinity;
      let reached = false;
      for (const horn of horns) {
        const p = horn.device.placement as { xIn: number; yIn: number };
        const feet = Math.hypot(p.xIn - x, p.yIn - y) / inPerFt;
        near = Math.min(near, feet);
        if (feet <= horn.reachFt) reached = true;
      }
      if (reached) covered += 1;
      if (near > farthest) {
        farthest = near;
        farthestAt = { xIn: Math.round(x * 100) / 100, yIn: Math.round(y * 100) / 100 };
      }
    }
  }
  const reach = horns.length ? Math.min(...horns.map((h) => h.reachFt)) : 0;
  const spacingFt = Math.floor(reach * Math.SQRT2);
  const [wFt, dFt] = [(x1 - x0) / inPerFt, (y1 - y0) / inPerFt];
  const grid = (spacing: number) => ({ rows: Math.max(1, Math.ceil(dFt / spacing)), columns: Math.max(1, Math.ceil(wFt / spacing)), spacingFt: spacing });
  const topW = horns.length ? Math.min(...horns.map((h) => h.topW)) : 0;
  const topReach = horns.length ? Math.min(...horns.map((h) => h.topReachFt)) : 0;
  const low = horns.some((h) => h.watts < h.topW) && topReach > reach;
  return {
    areaSqFt: Math.round(cells * 25),
    coveredPercent: cells ? Math.round((covered / cells) * 100) : 0,
    farthestFt: Number.isFinite(farthest) ? Math.round(farthest) : 0,
    farthestAt: horns.length ? farthestAt : null,
    horns,
    gridNeeded: spacingFt > 0 ? grid(spacingFt) : null,
    gridAtTopTap: spacingFt > 0 && low ? { watts: topW, reachFt: topReach, ...grid(Math.floor(topReach * Math.SQRT2)) } : null,
  };
}

export { PAGE_DB };
