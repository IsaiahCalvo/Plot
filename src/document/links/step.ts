import type { Device } from "../device.ts";
import { syncPatch } from "./patch.ts";
import { syncDeviceRuns, type SlotHost } from "./slots.ts";
import type { LinkLists, RunEnd } from "./types.ts";

/**
 * Keeps the links in step after an edit or on open: a Device's runs follow its
 * cable list, patch text he typed lands on the runs, and every Device's patch
 * text is written back from them. `before` is the Devices before the edit;
 * null on opening a PLT that has no runs saved, so its patch text is the truth.
 * Returns only what changed.
 */
export function linksStep<H extends SlotHost>(host: H, before: readonly Device[] | null): Partial<LinkLists> & { devices?: readonly Device[] } {
  const kept = withoutGoneDevices(host);
  const cableRuns = syncDeviceRuns(kept);
  const synced = cableRuns === kept.cableRuns ? kept : { ...kept, cableRuns };
  const patch = syncPatch(withDeviceNames(synced), before);
  return {
    ...(sameList(patch.cableRuns, host.cableRuns ?? []) ? {} : { cableRuns: patch.cableRuns }),
    ...(sameList(patch.equipment, host.equipment ?? []) ? {} : { equipment: patch.equipment }),
    ...(patch.devices === host.devices ? {} : { devices: patch.devices }),
  };
}

/**
 * A panel row that is a placed Device goes with it: deleting a placed ACP drops
 * its panel row, and the cables landed on it come loose (River Edge gap 22).
 */
function withoutGoneDevices<H extends SlotHost>(host: H): H {
  const list = host.equipment;
  if (!list?.some((item) => item.deviceId)) return host;
  const ids = new Set(host.devices.map((device) => device.id));
  // Only a panel row: a closet's switch outlives its Switch Device, handed back or to another (bughunt 6).
  const gone = new Set(list.filter((item) => item.kind === "panel" && item.deviceId && !ids.has(item.deviceId)).map((item) => item.id));
  if (gone.size === 0) return host;
  const loose = (end: RunEnd): RunEnd => ((end.kind === "port" || end.kind === "equipment") && gone.has(end.equipmentId) ? { kind: "open" } : end);
  const cableRuns = host.cableRuns?.map((run) => {
    const a = loose(run.a);
    const b = loose(run.b);
    return a === run.a && b === run.b ? run : { ...run, a, b };
  });
  return { ...host, equipment: list.filter((item) => !gone.has(item.id)), ...(cableRuns ? { cableRuns } : {}) };
}

/** Equipment that is a placed Device takes the Device's tag as its name, so a retag carries through. */
function withDeviceNames<H extends SlotHost>(host: H): H {
  const list = host.equipment;
  if (!list?.some((item) => item.deviceId)) return host;
  const names = new Map(host.devices.map((device) => [device.id, device.name]));
  let changed = false;
  const equipment = list.map((item) => {
    const name = item.deviceId ? names.get(item.deviceId) : undefined;
    if (name === undefined || name === item.name) return item;
    changed = true;
    return { ...item, name };
  });
  return changed ? { ...host, equipment } : host;
}

function sameList<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}
