import type { Device } from "../device.ts";
import { compareTypicals, typicalCode, type Typical } from "../typicals.ts";
import { cableRunsOf } from "./cable.ts";
import { blockOf, categoryNameOf, typicalOf, type SetGroup, type SetRow, type SetScheduleHost, type SetTable } from "./table.ts";

/**
 * Device count and bill of materials. Three groups, read straight off the
 * model: how many of each Device (by Block and Typical, with the floors they
 * sit on), every keyed part those Typicals call for times the Devices that
 * use them, and every cable run by code. Furniture is not a Device the
 * installer buys from us, so it is left out.
 */

const COLUMNS = [
  { key: "item", header: "Item", weight: 1.1 },
  { key: "description", header: "Description", weight: 3 },
  { key: "maker", header: "Manufacturer", weight: 1.3 },
  { key: "part", header: "Part Number", weight: 1.5 },
  { key: "qty", header: "Qty", weight: 0.6 },
  { key: "where", header: "Where", weight: 2.2 },
] as const;

function counted(host: SetScheduleHost): Device[] {
  return host.devices.filter((device) => blockOf(host, device)?.categoryId !== "furniture");
}

function floorsText(devices: readonly Device[]): string {
  const floors = new Map<number, number>();
  for (const device of devices) floors.set(device.buildingFloor, (floors.get(device.buildingFloor) ?? 0) + 1);
  const parts = [...floors.entries()].sort((a, b) => a[0] - b[0]).map(([floor, count]) => `Floor ${floor}: ${count}`);
  const unplaced = devices.filter((device) => device.placement.kind === "unplaced").length;
  return [...parts, ...(unplaced > 0 ? [`${unplaced} not on a plan`] : [])].join(", ");
}

function deviceGroup(host: SetScheduleHost, devices: readonly Device[]): SetGroup {
  const buckets = new Map<string, { block: string; category: string; typical: Typical | null; devices: Device[] }>();
  for (const device of devices) {
    const typical = typicalOf(host, device);
    const block = blockOf(host, device)?.name ?? "";
    const key = `${block}\u0000${typical?.id ?? ""}`;
    const bucket = buckets.get(key) ?? { block, category: categoryNameOf(host, device), typical, devices: [] };
    bucket.devices.push(device);
    buckets.set(key, bucket);
  }
  const rows = [...buckets.values()]
    .sort((a, b) => a.category.localeCompare(b.category) || a.block.localeCompare(b.block) || (a.typical && b.typical ? compareTypicals(a.typical, b.typical) : a.typical ? -1 : b.typical ? 1 : 0))
    .map((bucket): SetRow => {
      const typical = bucket.typical;
      const first = typical?.parts.find((part) => part.key === 1);
      const what = typical ? `${typicalCode(typical)} ${typical.subtitle || typical.title}`.trim() : `${bucket.category}, no Typical yet`;
      return {
        deviceIds: bucket.devices.map((device) => device.id),
        cells: [bucket.block, what, first?.maker ?? "", first?.partNumber ?? "", String(bucket.devices.length), floorsText(bucket.devices)],
      };
    });
  return { heading: "Devices", rows };
}

function partGroup(host: SetScheduleHost, devices: readonly Device[]): SetGroup {
  const uses = new Map<string, { typical: Typical; devices: Device[] }>();
  for (const device of devices) {
    const typical = typicalOf(host, device);
    if (!typical) continue;
    const use = uses.get(typical.id) ?? { typical, devices: [] };
    use.devices.push(device);
    uses.set(typical.id, use);
  }
  const parts = new Map<string, { maker: string; part: string; description: string; qty: number; codes: Set<string>; ids: Set<string>; byOthers: boolean }>();
  for (const { typical, devices: users } of uses.values()) {
    for (const part of typical.parts) {
      const key = part.partNumber ? `${part.maker}\u0000${part.partNumber}`.toLowerCase() : `\u0000${part.description}`.toLowerCase();
      const entry = parts.get(key) ?? { maker: part.maker, part: part.partNumber, description: part.description, qty: 0, codes: new Set<string>(), ids: new Set<string>(), byOthers: part.byOthers };
      entry.qty += users.length;
      entry.codes.add(typicalCode(typical));
      users.forEach((device) => entry.ids.add(device.id));
      parts.set(key, entry);
    }
  }
  const rows = [...parts.values()]
    .sort((a, b) => Number(a.byOthers) - Number(b.byOthers) || a.maker.localeCompare(b.maker) || a.part.localeCompare(b.part) || a.description.localeCompare(b.description))
    .map((entry): SetRow => ({
      deviceIds: [...entry.ids],
      cells: ["", entry.byOthers ? `${entry.description} (by others)` : entry.description, entry.maker, entry.part, String(entry.qty), `Typical ${[...entry.codes].sort().join(", ")}`],
    }));
  return { heading: "Parts", rows };
}

function cableGroup(host: SetScheduleHost, devices: readonly Device[]): SetGroup {
  const ids = new Set(devices.map((device) => device.id));
  const codes = new Map<string, { runs: number; ids: Set<string>; feet: number; measured: number }>();
  for (const run of cableRunsOf(host)) {
    if (!ids.has(run.deviceId) || !run.code) continue;
    const entry = codes.get(run.code) ?? { runs: 0, ids: new Set<string>(), feet: 0, measured: 0 };
    entry.runs += 1;
    if (run.feet !== null) {
      entry.feet += run.feet;
      entry.measured += 1;
    }
    entry.ids.add(run.deviceId);
    codes.set(run.code, entry);
  }
  const rows = [...codes.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
    .map(([code, entry]): SetRow => {
      const type = host.cableTypes.find((item) => item.code.toUpperCase() === code.toUpperCase());
      const what = type ? `${type.application}, ${type.description}` : "Not in this job's Cable Types";
      return { deviceIds: [...entry.ids], cells: [code, what, type?.maker ?? "", type?.partNumber ?? "", String(entry.runs), runsText(entry)] };
    });
  return { heading: "Cables", rows };
}

/** "12 runs, 840 ft": the feet off the drawn routes, and how many runs they measure when not all. */
function runsText(entry: { runs: number; feet: number; measured: number }): string {
  const runs = `${entry.runs} run${entry.runs === 1 ? "" : "s"}`;
  if (entry.measured === 0) return runs;
  const feet = `${entry.feet.toLocaleString("en-US")} ft`;
  return entry.measured === entry.runs ? `${runs}, ${feet}` : `${runs}, ${feet} on the ${entry.measured} measured`;
}

export function bomDevices(host: SetScheduleHost): Device[] {
  return counted(host);
}

export function bomSchedule(host: SetScheduleHost): SetTable {
  const devices = counted(host);
  const groups = [deviceGroup(host, devices), partGroup(host, devices), cableGroup(host, devices)].filter((group) => group.rows.length > 0);
  return {
    title: "Device Count and Bill of Materials",
    columns: COLUMNS,
    groups,
    ...(devices.length > 0 ? { total: ["Total", "Devices", "", "", String(devices.length), ""] } : {}),
  };
}
