import { devicesOfSeriesOnFloor, formatDeviceName, requireSeries, type Device, type Stencil } from "./device.ts";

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
 * whose centres sit within `bandIn` of each other share a row (or column).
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
export function renumberPlan(input: {
  stencil: Stencil;
  devices: readonly Device[];
  deviceIds: readonly string[];
}): Map<string, { sequence: number; name: string }> {
  const byId = new Map(input.devices.map((device) => [device.id, device]));
  const groups = new Map<string, Device[]>();
  for (const id of new Set(input.deviceIds)) {
    const device = byId.get(id);
    if (!device) throw new Error("That Device is not in this Project");
    const key = `${device.seriesId}\u0000${device.buildingFloor}`;
    groups.set(key, [...(groups.get(key) ?? []), device]);
  }
  const plan = new Map<string, { sequence: number; name: string }>();
  for (const group of groups.values()) {
    const first = group[0]!;
    const series = requireSeries(input.stencil, first.seriesId);
    const all = devicesOfSeriesOnFloor(input.devices, first.seriesId, first.buildingFloor);
    const pool = all.length === group.length
      ? group.map((_, index) => index + 1)
      : group.map((device) => device.sequence).sort((a, b) => a - b);
    group.forEach((device, index) => {
      const sequence = pool[index]!;
      plan.set(device.id, { sequence, name: formatDeviceName(series, device.buildingFloor, sequence) });
    });
  }
  return plan;
}

export function renumberDevicesOn(input: {
  stencil: Stencil;
  devices: readonly Device[];
  deviceIds: readonly string[];
}): Device[] {
  if (input.deviceIds.length === 0) throw new Error("Pick the Devices to renumber");
  const plan = renumberPlan(input);
  const next = input.devices.map((device) => {
    const hit = plan.get(device.id);
    return hit ? { ...device, sequence: hit.sequence, name: hit.name } : device;
  });
  const names = new Map<string, string>();
  for (const device of next) {
    const other = names.get(device.name);
    if (other !== undefined) throw new Error(`${device.name} would be used twice. Rename it in the Schedule first`);
    names.set(device.name, device.id);
  }
  return next;
}
