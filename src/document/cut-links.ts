import type { Device } from "./device.ts";
import { endEquipmentId, equipmentOf, runsOf, type CableRun, type Equipment, type LinkLists, type RunEnd } from "./links/types.ts";

/**
 * What hangs on a Device that is cut: its cables with the ports they land on, and equipment that is the Device itself
 * (a head end's own switch). A delete drops both, so a cut camera pasted on another Page came back on a new port.
 */
export type HeldLinks = { readonly equipment: readonly Equipment[]; readonly cableRuns: readonly CableRun[] };

export function heldLinks(doc: LinkLists, devices: readonly Device[]): HeldLinks {
  const ids = new Set(devices.map((device) => device.id));
  const equipment = equipmentOf(doc).filter((item) => item.deviceId && ids.has(item.deviceId));
  const tied = new Set(equipment.map((item) => item.id));
  const held = (end: RunEnd) => (end.kind === "device" ? ids.has(end.deviceId) : tied.has(endEquipmentId(end) ?? ""));
  return { equipment, cableRuns: runsOf(doc).filter((run) => held(run.a) || held(run.b)) };
}

/**
 * The job with a cut's links back in it. An end whose Device or equipment is gone waits to land. A port another cable
 * took since is used twice, and the job check names it.
 */
export function withLinksBack<D extends LinkLists & { readonly devices: readonly Device[] }>(doc: D, held: HeldLinks, back: readonly string[]): D {
  const ids = new Set([...doc.devices.map((device) => device.id), ...back]);
  const now = new Map(equipmentOf(doc).map((item) => [item.id, item]));
  for (const item of held.equipment) {
    const own = now.get(item.id);
    if (item.deviceId && ids.has(item.deviceId) && (!own?.deviceId || !ids.has(own.deviceId))) now.set(item.id, item);
  }
  const end = (was: RunEnd): RunEnd => {
    const there = was.kind === "open" || (was.kind === "device" ? ids.has(was.deviceId) : now.has(was.equipmentId));
    return there ? was : { kind: "open" };
  };
  const comes = held.cableRuns.map((run) => ({ ...run, a: end(run.a), b: end(run.b) })).filter((run) => run.a.kind !== "open" || run.b.kind !== "open");
  const coming = new Set(comes.map((run) => run.id));
  return { ...doc, equipment: [...now.values()], cableRuns: [...runsOf(doc).filter((run) => !coming.has(run.id)), ...comes] };
}
