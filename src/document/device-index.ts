import type { Device } from "./device.ts";

/**
 * A job's Devices by id and by name, made once per list. A schedule asks "which Device has this id" or "which is
 * named AMP-1-01" once for every cable it lists, and each ask walked the whole list: on a job of 537 Devices that
 * was a quarter of the 200 ms a page settle took after every edit (Watchung, 2026-11-10).
 *
 * Nothing in a job is changed in place, so a list's answers hold for as long as the list does. A schedule worked
 * out under a watch (set-schedules/device-reads.ts) hands in its own watched list, so the index is made inside
 * that watch and the watch notes every id and name it read.
 */
const ids = new WeakMap<readonly Device[], Map<string, Device>>();

type Names = {
  /** The first Device of each name, as written. */
  readonly exact: Map<string, Device>;
  /** Every Device of each name, trimmed and in lower case, in list order. */
  readonly loose: Map<string, Device[]>;
};
const names = new WeakMap<readonly Device[], Names>();

/** Apart from the ids, so a schedule that asks only by id reads no name and keeps when a Device is renamed. */
function namesOf(devices: readonly Device[]): Names {
  let known = names.get(devices);
  if (!known) {
    known = { exact: new Map(), loose: new Map() };
    for (const device of devices) {
      const name = device.name;
      if (!known.exact.has(name)) known.exact.set(name, device);
      const key = name.trim().toLowerCase();
      const list = known.loose.get(key);
      if (list) list.push(device);
      else known.loose.set(key, [device]);
    }
    names.set(devices, known);
  }
  return known;
}

/** The Device with this id, as `devices.find` gives it. */
export function deviceById(devices: readonly Device[], id: string): Device | undefined {
  let known = ids.get(devices);
  if (!known) {
    known = new Map();
    for (const device of devices) if (!known.has(device.id)) known.set(device.id, device);
    ids.set(devices, known);
  }
  return known.get(id);
}

/** The first Device with exactly this name. */
export function deviceNamed(devices: readonly Device[], name: string): Device | undefined {
  return namesOf(devices).exact.get(name);
}

/** Every Device whose name, trimmed and in lower case, is `loose`, in list order. */
export function devicesNamedLoosely(devices: readonly Device[], loose: string): readonly Device[] {
  return namesOf(devices).loose.get(loose) ?? [];
}

const bySheet = new WeakMap<readonly Device[], Map<string, Device[]>>();
const NONE: readonly Device[] = [];

/** The Devices placed on a Sheet, in list order. A big set asks once for every Sheet, and each ask walked every Device. */
export function devicesPlacedOn(devices: readonly Device[], sheetId: string): readonly Device[] {
  let known = bySheet.get(devices);
  if (!known) {
    known = new Map();
    for (const device of devices) {
      const placement = device.placement;
      if (placement.kind !== "placed") continue;
      const list = known.get(placement.sheetId);
      if (list) list.push(device);
      else known.set(placement.sheetId, [device]);
    }
    bySheet.set(devices, known);
  }
  return known.get(sheetId) ?? NONE;
}
