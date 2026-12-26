import type { Device } from "./device.ts";
import { endEquipmentId, equipmentOf, runsOf, type LinkLists } from "./links/types.ts";
import { panelJob, type PanelHost } from "./panel-layout/index.ts";

/** `moved` counts the ones Plot lands on another panel once these are gone. */
export type LandedOn = { readonly names: readonly string[]; readonly moved: number };

/**
 * The other Devices whose cables land on these Devices: a panel's doors, a
 * switch Device's cameras, by name in tag order. Deleting them opens those
 * cables, or moves the doors to another panel, so the delete box says so (bughunt 14).
 */
export function devicesLandedOn(doc: LinkLists & { readonly devices: readonly Device[] }, deviceIds: readonly string[]): LandedOn {
  const gone = new Set(deviceIds);
  const out = new Set<string>();
  const gear = new Set(equipmentOf(doc).filter((item) => item.deviceId && gone.has(item.deviceId)).map((item) => item.id));
  const names = new Map(doc.devices.map((device) => [device.id, device.name]));
  for (const run of runsOf(doc)) {
    if (run.cord || !gear.has(endEquipmentId(run.b) ?? "")) continue;
    if (run.a.kind === "device" && !gone.has(run.a.deviceId)) out.add(names.get(run.a.deviceId) ?? "");
  }
  const host = doc as unknown as PanelHost;
  const doors = new Map<string, string>();
  for (const build of panelJob(host).builds.filter((item) => gone.has(item.panel.device.id))) {
    for (const { door } of [...build.landings, ...build.wireless]) doors.set(door.id, door.lead.name);
  }
  for (const name of doors.values()) out.add(name);
  // Worked out on the job as it will be: a panel that keeps to its own closet does not take another closet's doors (KAL-1008).
  const after = doors.size ? panelJob({ ...host, devices: host.devices.filter((device) => !gone.has(device.id)) }).builds : [];
  const landed = new Set(after.flatMap((build) => [...build.landings.filter((item) => item.board), ...build.wireless].map((item) => item.door.id)));
  const moved = new Set([...doors].filter(([id]) => landed.has(id)).map(([, name]) => name)).size;
  return { names: [...out].filter(Boolean).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), moved };
}

/** "CR-1-01, CR-1-02 and 2 more land on it. Their cables wait to land again." Empty when none do. */
export function landedOnWords(landed: LandedOn, many: boolean): string {
  const { names } = landed;
  if (names.length === 0) return "";
  const shown = names.length <= 3 ? names.join(", ").replace(/, ([^,]+)$/, " and $1") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  const one = names.length === 1;
  const left = names.length - landed.moved;
  const then =
    left <= 0 ? `Plot moves ${one ? "it" : "them"} to another panel.`
    : landed.moved > 0 ? `Plot moves ${landed.moved} to another panel. The other ${left === 1 ? "cable waits" : `${left} cables wait`} to land again.`
    : `${one ? "Its cable waits" : "Their cables wait"} to land again.`;
  return `${shown} land${one ? "s" : ""} on ${many ? "them" : "it"}. ${then}`;
}
