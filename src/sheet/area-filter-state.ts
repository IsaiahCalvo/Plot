import type { Device } from "../document/device.ts";
import { areaFiltersKind, devicesInArea, rowsInArea, type AreaRowsView, type PlanArea } from "../document/plan-area.ts";

/**
 * The schedule's area filter (plan-area.ts) as the desk holds it: one area at a time, for the open job,
 * a view setting that is never saved into the PLT, as the grid's header filters are not. No DOM here,
 * so the grid's pure half (schedule-grid-map.ts) can read it too.
 */

type Held = { readonly jobId: string; readonly area: PlanArea };

let held: Held | null = null;
let insideCache: { devices: readonly Device[]; area: PlanArea; ids: Set<string> } | null = null;
const listeners = new Set<() => void>();

/** The area for this job, or null. An area set on another job is not this one's. */
export function areaFilterOf(document: { readonly project: { readonly id: string } }): PlanArea | null {
  return held && held.jobId === document.project.id ? held.area : null;
}

/** Set the area (null clears it) and tell the grid. */
export function setAreaFilter(document: { readonly project: { readonly id: string } }, area: PlanArea | null): void {
  held = area ? { jobId: document.project.id, area } : null;
  insideCache = null;
  for (const listener of listeners) listener();
}

export function onAreaFilterChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The Devices inside the area, kept while the job's Devices are the same list. Null with no area. */
export function devicesInAreaFilter(document: { readonly project: { readonly id: string }; readonly devices: readonly Device[] }): Set<string> | null {
  const area = areaFilterOf(document);
  if (!area) return null;
  if (!insideCache || insideCache.devices !== document.devices || insideCache.area !== area) {
    insideCache = { devices: document.devices, area, ids: devicesInArea(document.devices, area) };
  }
  return insideCache.ids;
}

/**
 * The grid rows the area hides, by row id, for a table it filters. The BOM is counted for the area
 * itself (area-bom.ts), so none of its rows is hidden. Null when the area filters nothing here.
 */
export function rowsOutsideArea(document: Parameters<typeof devicesInAreaFilter>[0], kind: string, view: AreaRowsView): Set<string> | null {
  const inside = devicesInAreaFilter(document);
  if (!inside || !areaFiltersKind(kind) || kind === "bom") return null;
  const kept = rowsInArea(view, inside);
  return new Set(view.ids.filter((id) => !kept.has(id)));
}
