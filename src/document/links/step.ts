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
  const patch = syncPatch(synced, before);
  return {
    ...(sameList(patch.cableRuns, host.cableRuns ?? []) ? {} : { cableRuns: patch.cableRuns }),
    ...(sameList(patch.equipment, host.equipment ?? []) ? {} : { equipment: patch.equipment }),
    ...(patch.devices === host.devices ? {} : { devices: patch.devices }),
  };
}

function sameList<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}
