import type { Device } from "./device.ts";
import { endEquipmentId, equipmentOf, runsOf, type LinkLists } from "./links/types.ts";
import { panelJob, type PanelHost } from "./panel-layout/index.ts";

export type LandedOn = { readonly names: readonly string[]; readonly otherPanel: boolean };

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
  const builds = panelJob(doc as unknown as PanelHost).builds;
  for (const build of builds.filter((item) => gone.has(item.panel.device.id))) {
    for (const landing of build.landings) out.add(landing.door.lead.name);
    for (const lock of build.wireless) out.add(lock.door.lead.name);
  }
  const otherPanel = builds.some((item) => !gone.has(item.panel.device.id));
  return { names: [...out].filter(Boolean).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })), otherPanel };
}

/** "CR-1-01, CR-1-02 and 2 more land on it. Their cables wait to land again." Empty when none do. */
export function landedOnWords(landed: LandedOn, many: boolean): string {
  const { names } = landed;
  if (names.length === 0) return "";
  const shown = names.length <= 3 ? names.join(", ").replace(/, ([^,]+)$/, " and $1") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  const one = names.length === 1;
  const then = landed.otherPanel ? `Plot moves ${one ? "it" : "them"} to another panel.` : `${one ? "Its cable waits" : "Their cables wait"} to land again.`;
  return `${shown} land${one ? "s" : ""} on ${many ? "them" : "it"}. ${then}`;
}
