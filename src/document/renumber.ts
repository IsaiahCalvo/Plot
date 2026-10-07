import { isBuildingFloor } from "./floor-label.ts";
import { devicesOfSeriesOnFloor, formatDeviceName, nextSequence, requireSeries, type Device, type Stencil } from "./device.ts";

/**
 * Visio's Number Shapes, for Plot's tags: pick Devices, choose an order, and
 * each Series on each floor takes its numbers again in that order. The
 * numbers the pick already holds are handed back out, so nothing outside the
 * pick changes; a pick that holds a whole Series on a floor closes its gaps
 * and starts at 01.
 */

export type RenumberOrder = "rows" | "columns" | "click";

export type RenumberAction = { readonly type: "renumberDevices"; readonly deviceIds: readonly string[] };

type Spot = { readonly id: string; readonly xIn: number; readonly yIn: number };

/**
 * Reading order. Rows: top to bottom, and left to right along each row.
 * Columns: left to right, and top to bottom down each column. Two Devices
 * whose centers sit within `bandIn` of each other share a row (or column).
 */
export function orderByPosition(spots: readonly Spot[], order: "rows" | "columns", bandIn: number): string[] {
  const across = (spot: Spot): number => (order === "rows" ? spot.xIn : spot.yIn);
  const down = (spot: Spot): number => (order === "rows" ? spot.yIn : spot.xIn);
  const sorted = [...spots].sort((a, b) => down(a) - down(b) || across(a) - across(b));
  const bands: Spot[][] = [];
  let start = Number.NEGATIVE_INFINITY;
  for (const spot of sorted) {
    if (bands.length === 0 || down(spot) - start > bandIn) {
      bands.push([]);
      start = down(spot);
    }
    bands[bands.length - 1]!.push(spot);
  }
  return bands.flatMap((band) => band.sort((a, b) => across(a) - across(b) || down(a) - down(b)).map((spot) => spot.id));
}

/** What each Device will be called, for the preview and for the edit. */
/** Each plan Sheet's building floor, by Sheet id: a Device moved to another floor's Sheet takes that floor. */
export type SheetFloors = ReadonlyMap<string, number>;

export function sheetFloorsOf(sections: readonly { readonly sheets: readonly { readonly id: string; readonly kind: string; readonly buildingFloor: number }[] }[]): SheetFloors {
  return new Map(sections.flatMap((section) => section.sheets.filter((sheet) => sheet.kind === "plan").map((sheet) => [sheet.id, sheet.buildingFloor] as const)));
}

/**
 * The floor a picked Device numbers on: its Sheet's floor when it sits on a plan Sheet of another floor (Move
 * to Sheet keeps the tag, bughunt 9), else its own.
 */
function floorOf(device: Device, sheetFloors: SheetFloors | undefined): number {
  const floor = device.placement.kind === "placed" ? sheetFloors?.get(device.placement.sheetId) : undefined;
  return floor !== undefined && isBuildingFloor(floor) ? floor : device.buildingFloor;
}

export function renumberPlan(input: {
  stencil: Stencil;
  devices: readonly Device[];
  deviceIds: readonly string[];
  sheetFloors?: SheetFloors;
}): Map<string, { sequence: number; name: string; buildingFloor: number }> {
  const byId = new Map(input.devices.map((device) => [device.id, device]));
  const groups = new Map<string, Device[]>();
  for (const id of new Set(input.deviceIds)) {
    const device = byId.get(id);
    if (!device) throw new Error("That Device is not in this Project");
    const key = `${device.seriesId}\u0000${floorOf(device, input.sheetFloors)}`;
    groups.set(key, [...(groups.get(key) ?? []), device]);
  }
  const plan = new Map<string, { sequence: number; name: string; buildingFloor: number }>();
  for (const group of groups.values()) {
    const first = group[0]!;
    const floor = floorOf(first, input.sheetFloors);
    const series = requireSeries(input.stencil, first.seriesId);
    const all = devicesOfSeriesOnFloor(input.devices, first.seriesId, floor);
    // A Device coming from another floor holds no number on this one: it takes the next free one.
    const movers = group.filter((device) => device.buildingFloor !== floor);
    const stays = group.filter((device) => device.buildingFloor === floor);
    let pool: number[];
    if (all.length === stays.length) pool = group.map((_, index) => index + 1);
    else {
      const next = nextSequence(input.devices, first.seriesId, floor, series);
      pool = [...stays.map((device) => device.sequence), ...movers.map((_, index) => next + index)].sort((a, b) => a - b);
    }
    group.forEach((device, index) => {
      const sequence = pool[index]!;
      plan.set(device.id, { sequence, name: formatDeviceName(series, floor, sequence), buildingFloor: floor });
    });
  }
  return plan;
}

export function renumberDevicesOn(input: {
  stencil: Stencil;
  devices: readonly Device[];
  deviceIds: readonly string[];
  sheetFloors?: SheetFloors;
}): Device[] {
  if (input.deviceIds.length === 0) throw new Error("Pick the Devices to renumber");
  const plan = renumberPlan(input);
  const next = input.devices.map((device) => {
    const hit = plan.get(device.id);
    return hit ? { ...device, sequence: hit.sequence, name: hit.name, buildingFloor: hit.buildingFloor } : device;
  });
  const names = new Map<string, string>();
  for (const device of next) {
    const other = names.get(device.name);
    if (other !== undefined) throw new Error(`${device.name} would be used twice. Rename it in the Schedule first`);
    names.set(device.name, device.id);
  }
  return next;
}
