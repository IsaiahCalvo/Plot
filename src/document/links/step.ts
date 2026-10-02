import type { Device } from "../device.ts";
import { syncPatch } from "./patch.ts";
import { syncDeviceRuns, type SlotHost } from "./slots.ts";
import type { LinkLists } from "./types.ts";

/**
 * Keeps the links in step after an edit or on open: a Device's runs follow its
 * cable list, patch text he typed lands on the runs, and every Device's patch
 * text is written back from them. `before` is the Devices before the edit;
 * null on opening a PLT that has no runs saved, so its patch text is the truth.
 * Returns only what changed.
 */
export function linksStep<H extends SlotHost>(host: H, before: readonly Device[] | null): Partial<LinkLists> & { devices?: readonly Device[] } {
  const cableRuns = syncDeviceRuns(host);
  const synced = cableRuns === host.cableRuns ? host : { ...host, cableRuns };
  const patch = syncPatch(withDeviceNames(synced), before);
  return {
    ...(sameList(patch.cableRuns, host.cableRuns ?? []) ? {} : { cableRuns: patch.cableRuns }),
    ...(sameList(patch.equipment, host.equipment ?? []) ? {} : { equipment: patch.equipment }),
    ...(patch.devices === host.devices ? {} : { devices: patch.devices }),
  };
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
