import type { PlotAction } from "./model.ts";
import { floorAreaAt, floorAreasOf, type FloorArea } from "./floor-areas.ts";
import { FLOOR_HINT, floorAbove, floorText, parseFloor } from "./floor-label.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Floor areas from the desk (KAL-719): draw one, change its floor, Building, name, spot and size, take it off.
 * Each change is one `setSheetBuildingFloor` step with the Sheet's whole list of areas, as `sheet area` writes it
 * (commands-floor-area.ts), so one press is one undo step and the Devices in the area follow after it.
 */

export type AreaBox = { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number };

/** The least an area may be across, in Viewport inches: a smaller box is a slip of the mouse, not a floor plan. */
export const FLOOR_AREA_MIN_IN = 0.25;

export type AreaPatch = Partial<Pick<FloorArea, "buildingFloor" | "xIn" | "yIn" | "widthIn" | "heightIn">> & {
  /** "" takes it off. */
  readonly building?: string;
  /** "" takes it off. */
  readonly name?: string;
};

/** The step that puts this list of areas on the Sheet (the same step `sheet area` writes). */
export function areasAction(sheet: Sheet, areas: readonly FloorArea[]): PlotAction {
  return { type: "setSheetBuildingFloor", sheetId: sheet.id, buildingFloor: sheet.buildingFloor, floorAreas: areas };
}

/**
 * The floor a new area starts on: the Sheet's, unless an area already shows it; then the next one up that no area
 * shows. A page with the basement, first and second floors gets 1, then 2, then 3, and he fixes the odd one.
 */
export function newAreaFloor(sheet: Sheet): number {
  const used = new Set(floorAreasOf(sheet).map((area) => area.buildingFloor));
  let floor = sheet.buildingFloor;
  for (let i = 0; i < 200 && used.has(floor); i += 1) {
    const up = floorAbove(floor);
    if (up === floor) break;
    floor = up;
  }
  return floor;
}

/** A box from two corners, in either order. */
export function boxFromCorners(a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }): AreaBox {
  return { xIn: Math.min(a.xIn, b.xIn), yIn: Math.min(a.yIn, b.yIn), widthIn: Math.abs(b.xIn - a.xIn), heightIn: Math.abs(b.yIn - a.yIn) };
}

const tidy = (n: number): number => Math.round(n * 1000) / 1000;

/** A new area over the box, on newAreaFloor, or null when the box is too small to mean one. */
export function addAreaAction(sheet: Sheet, box: AreaBox, id: string): PlotAction | null {
  if (sheet.kind !== "plan" || !(box.widthIn >= FLOOR_AREA_MIN_IN && box.heightIn >= FLOOR_AREA_MIN_IN)) return null;
  const area: FloorArea = { id, xIn: tidy(box.xIn), yIn: tidy(box.yIn), widthIn: tidy(box.widthIn), heightIn: tidy(box.heightIn), buildingFloor: newAreaFloor(sheet) };
  return areasAction(sheet, [...floorAreasOf(sheet), area]);
}

/** The area with this change, or null when it is gone, the change is no change, or the box would be too small. */
export function editAreaAction(sheet: Sheet, id: string, patch: AreaPatch): PlotAction | null {
  const areas = floorAreasOf(sheet);
  const was = areas.find((area) => area.id === id);
  if (!was) return null;
  const { building, name, ...rest } = patch;
  const geometry = was.viewId ? {} : Object.fromEntries(Object.entries(rest).filter(([key]) => key !== "buildingFloor").map(([key, value]) => [key, tidy(value as number)]));
  const next: Record<string, unknown> = { ...was, ...geometry, ...(rest.buildingFloor !== undefined ? { buildingFloor: rest.buildingFloor } : {}) };
  for (const [key, value] of [["building", building], ["name", name]] as const) {
    if (value === undefined) continue;
    const text = value.trim().replace(/\s+/g, " ");
    if (text) next[key] = text;
    else delete next[key];
  }
  const area = next as FloorArea;
  if (!(area.widthIn >= FLOOR_AREA_MIN_IN && area.heightIn >= FLOOR_AREA_MIN_IN)) return null;
  if (JSON.stringify(area) === JSON.stringify(was)) return null;
  return areasAction(sheet, areas.map((item) => (item.id === id ? area : item)));
}

/** The Sheet's areas with this one taken off, or null when it is not there. */
export function removeAreaAction(sheet: Sheet, id: string): PlotAction | null {
  const areas = floorAreasOf(sheet);
  return areas.some((area) => area.id === id) ? areasAction(sheet, areas.filter((area) => area.id !== id)) : null;
}

/** What the desk calls an area: "Floor 2", "Level P1, Burke", or the name he gave it with its floor. */
export function areaLabel(area: FloorArea): string {
  const floor = floorText(area.buildingFloor);
  const where = area.building ? `${floor}, ${area.building}` : floor;
  return area.name ? `${area.name} (${where})` : where;
}

/** How many placed Devices sit in this area now (the smallest area that holds a Device has it). */
export function devicesInArea(devices: readonly { readonly placement: { readonly kind: string; readonly sheetId?: string; readonly xIn?: number; readonly yIn?: number } }[], sheet: Sheet, area: FloorArea): number {
  let count = 0;
  for (const device of devices) {
    const at = device.placement;
    if (at.kind !== "placed" || at.sheetId !== sheet.id) continue;
    if (floorAreaAt(sheet, { xIn: at.xIn ?? 0, yIn: at.yIn ?? 0 })?.id === area.id) count += 1;
  }
  return count;
}

/**
 * A field of an area in the right rail, typed: "area-floor" (2, P1, Roof), "area-building" or "area-name" ("" takes
 * it off). The step and the words the status says, a refusal to show under the field, or null for no change.
 */
export function areaFieldAction(sheet: Sheet, areaId: string, edit: string, value: string): { action: PlotAction; done: string } | string | null {
  const area = floorAreasOf(sheet).find((item) => item.id === areaId);
  if (!area) return "This floor area is gone. Draw it again.";
  const text = value.trim().replace(/\s+/g, " ");
  if (edit === "area-floor") {
    const floor = parseFloor(text);
    if (floor === null) return FLOOR_HINT;
    const action = editAreaAction(sheet, areaId, { buildingFloor: floor });
    return action ? { action, done: `The area is on ${floorText(floor)}. Its Devices follow` } : null;
  }
  if (edit === "area-building" || edit === "area-name") {
    if (text.length > 80) return "Keep it to 80 letters.";
    const key = edit === "area-building" ? "building" : "name";
    const action = editAreaAction(sheet, areaId, { [key]: text });
    if (!action) return null;
    if (key === "name") return { action, done: text ? `Area named ${text}` : "Area name taken off" };
    return { action, done: text ? `The area is in ${text}. Its Devices follow` : "The area is in the Page's building" };
  }
  return null;
}
