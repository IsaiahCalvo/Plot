import { isBuildingFloor } from "./floor-label.ts";
import { buildingKey, deviceTagBuilding, formatDeviceName, nextSequence, requireSeries, type Device, type Stencil } from "./device.ts";
import { enlargedCrop } from "./enlarged-plans.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Several floors on one plan Sheet (KAL-717, blind test 02). EDC's Bellmawr set keeps one Sheet per source page:
 * Burke's page 1 holds the basement, the first and the second floor plans side by side, and Park's page 4 the
 * first and second floors, each school under one camera count box. Plot made one Sheet per floor.
 *
 * A floor area is a box on the plan, in Viewport inches like a Device's spot, with its own floor (and Building,
 * when the page shows two). A Device in it takes that floor and Building: its tag, its cable tag, its closet and
 * the schedules all read the Device's own floor, so they follow. A Device outside every area takes the Sheet's.
 * A Sheet with no areas works exactly as before. `viewId` ties the area to an added view: it covers what the
 * view shows, and follows it when the view moves.
 */
export type FloorArea = {
  readonly id: string;
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
  readonly buildingFloor: number;
  /** The Building this part of the page shows, when it is not the Sheet's. Absent: the Sheet's. */
  readonly building?: string;
  /** What the area shows, as the architect titled it ("Basement Floor Plan"). Only listed, never printed. */
  readonly name?: string;
  /** The added view (enlarged-plans.ts id) whose shown part this area is. */
  readonly viewId?: string;
};

type Box = { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number };

export function floorAreasOf(sheet: Pick<Sheet, "floorAreas"> | undefined): readonly FloorArea[] {
  return sheet?.floorAreas ?? [];
}

/** The part of the plan an area covers: its own box, or what its view shows now. A view taken off covers nothing. */
export function areaBox(sheet: Sheet, area: FloorArea): Box {
  if (!area.viewId) return area;
  const plan = (sheet.enlargedPlans ?? []).find((item) => item.id === area.viewId);
  return plan ? enlargedCrop(sheet, plan) : { xIn: area.xIn, yIn: area.yIn, widthIn: 0, heightIn: 0 };
}

const inside = (box: Box, p: { readonly xIn: number; readonly yIn: number }): boolean =>
  p.xIn >= box.xIn && p.xIn <= box.xIn + box.widthIn && p.yIn >= box.yIn && p.yIn <= box.yIn + box.heightIn;

/** The area a point on the plan sits in: the smallest that holds it, so a small plan drawn inside a larger box wins. */
export function floorAreaAt(sheet: Sheet, p: { readonly xIn: number; readonly yIn: number }): FloorArea | undefined {
  let best: FloorArea | undefined;
  let size = Number.POSITIVE_INFINITY;
  for (const area of floorAreasOf(sheet)) {
    const box = areaBox(sheet, area);
    if (box.widthIn <= 0 || !inside(box, p) || box.widthIn * box.heightIn >= size) continue;
    best = area;
    size = box.widthIn * box.heightIn;
  }
  return best;
}

/** The floor and Building at a point on the plan: its area's, else the Sheet's (no Building: the Sheet's own). */
export function floorAt(sheet: Sheet, p: { readonly xIn: number; readonly yIn: number }): { readonly buildingFloor: number; readonly building?: string } {
  const area = floorAreaAt(sheet, p);
  if (!area) return { buildingFloor: sheet.buildingFloor };
  return { buildingFloor: area.buildingFloor, ...(area.building?.trim() ? { building: area.building.trim() } : {}) };
}

/** Whether a Sheet holds floor areas: then each Device's own floor is the truth, not the Sheet's. */
export function hasFloorAreas(sheet: Pick<Sheet, "floorAreas"> | undefined): boolean {
  return floorAreasOf(sheet).length > 0;
}

/** Saved areas, read back; a damaged one is left out rather than losing the job. Absent when none. */
export function floorAreasField(value: unknown): { floorAreas?: readonly FloorArea[] } {
  if (!Array.isArray(value)) return {};
  const out: FloorArea[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const nums = [item.xIn, item.yIn, item.widthIn, item.heightIn];
    if (typeof item.id !== "string" || !item.id || !nums.every((n) => typeof n === "number" && Number.isFinite(n)) || !isBuildingFloor(item.buildingFloor)) continue;
    if ((item.widthIn as number) <= 0 || (item.heightIn as number) <= 0) continue;
    const text = (key: string): { [k: string]: string } => (typeof item[key] === "string" && (item[key] as string).trim() ? { [key]: (item[key] as string).trim() } : {});
    out.push({ id: item.id, xIn: item.xIn as number, yIn: item.yIn as number, widthIn: item.widthIn as number, heightIn: item.heightIn as number, buildingFloor: item.buildingFloor, ...text("building"), ...text("name"), ...text("viewId") });
  }
  return out.length > 0 ? { floorAreas: out } : {};
}

type AreaDoc = { readonly stencil: Stencil; readonly devices: readonly Device[]; readonly sections: readonly { readonly sheets: readonly Sheet[] }[] };

/**
 * After each step: every Device on a Sheet that holds floor areas (or held them before the step) takes the floor
 * and Building of the spot it sits on. A Device whose tag Plot made gets a new tag there, as `sheet floor` gives
 * one; a tag typed by hand (INT-14) stays. Run inside the step's tag scope, so the next number counts right.
 */
export function settleFloorAreas<T extends AreaDoc>(before: AreaDoc, after: T): T {
  if (after === before) return after;
  const now = new Map<string, Sheet>();
  for (const section of after.sections) for (const sheet of section.sheets) if (hasFloorAreas(sheet)) now.set(sheet.id, sheet);
  const was = new Map<string, Sheet>();
  for (const section of before.sections) for (const sheet of section.sheets) if (hasFloorAreas(sheet)) was.set(sheet.id, sheet);
  if (now.size === 0 && was.size === 0) return after;
  const sheetOf = (id: string): Sheet | undefined => now.get(id) ?? (was.has(id) ? after.sections.flatMap((s) => s.sheets).find((sheet) => sheet.id === id) : undefined);
  const wrong: { device: Device; floor: number; building?: string }[] = [];
  for (const device of after.devices) {
    if (device.placement.kind !== "placed") continue;
    const sheet = sheetOf(device.placement.sheetId);
    if (!sheet) continue;
    const want = floorAt(sheet, device.placement);
    if (want.buildingFloor === device.buildingFloor && buildingKey(want.building) === buildingKey(device.building)) continue;
    wrong.push({ device, floor: want.buildingFloor, ...(want.building ? { building: want.building } : {}) });
  }
  if (wrong.length === 0) return after;
  let devices = [...after.devices];
  wrong.sort((a, b) => a.device.seriesId.localeCompare(b.device.seriesId) || a.device.sequence - b.device.sequence);
  for (const { device, floor, building } of wrong) {
    const { building: _old, ...rest } = device;
    const placed: Device = { ...rest, ...(building ? { building } : {}) };
    const series = after.stencil.series.find((item) => item.id === device.seriesId);
    const made = series && device.name === formatDeviceName(series, device.buildingFloor, device.sequence);
    let next: Device = { ...placed, buildingFloor: floor };
    // Tags count per floor and per Building (device.ts), so either change gives a Plot-made tag a new number.
    if (made && (floor !== device.buildingFloor || deviceTagBuilding(placed) !== deviceTagBuilding(device))) {
      const others = devices.filter((item) => item.id !== device.id);
      const sequence = nextSequence(others, device.seriesId, floor, requireSeries(after.stencil, device.seriesId), undefined, deviceTagBuilding(placed));
      next = { ...next, sequence, name: formatDeviceName(series, floor, sequence) };
    }
    devices = devices.map((item) => (item.id === device.id ? next : item));
  }
  return { ...after, devices };
}

/**
 * The Sheet as seen from a spot on it: on a Sheet of several floors, its floor and Building are the spot's, so a
 * cable from the basement plan to the basement IDF does not ride the riser (route-estimate.ts). Else the Sheet itself.
 */
export function sheetAtSpot(sheet: Sheet, p: { readonly xIn: number; readonly yIn: number }): Sheet {
  if (!hasFloorAreas(sheet)) return sheet;
  const here = floorAt(sheet, p);
  return { ...sheet, buildingFloor: here.buildingFloor, ...(here.building ? { building: here.building } : {}) };
}
