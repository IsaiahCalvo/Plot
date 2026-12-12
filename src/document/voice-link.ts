import type { Device } from "./device.ts";
import { OPEN_END, type CableRun, type Equipment } from "./links/types.ts";

/**
 * An analog phone link: a cable that lands on the closet's 66 block or voice panel, not a switch port (Mt Vernon
 * gap 7: three phone links, to the FACP and the elevator controller, took switch ports and counted as data).
 * Read from the Device's own words; a VoIP or SIP phone is a network Device and still takes a port.
 */
const VOICE = /\b66[- ]?block\b|\bRJ-?11\b|\banalog (?:phone|telephone|line|voice)\b|\bPOTS\b|\bvoice (?:link|line|jack|outlet)\b/i;
const NETWORK = /\b(?:VoIP|SIP|IP phone|PoE)\b/i;

export function isVoiceLink(device: Pick<Device, "description" | "name">): boolean {
  const words = `${device.description ?? ""}`;
  return VOICE.test(words) && !NETWORK.test(words);
}

type RunHost = { readonly devices: readonly Pick<Device, "id" | "description" | "name">[]; readonly cableRuns?: readonly CableRun[]; readonly equipment?: readonly Equipment[] };

/**
 * A job saved before phone links were known (Mt Vernon's three, Nov 13) has them on switch ports: opening it takes
 * them off, so the switch frees the ports and nobody unlands them by hand. Null when nothing changes.
 */
export function voiceLinksOffSwitches(host: RunHost): readonly CableRun[] | null {
  const runs = host.cableRuns ?? [];
  const voice = new Set(host.devices.filter(isVoiceLink).map((device) => device.id));
  if (voice.size === 0) return null;
  const switches = new Set((host.equipment ?? []).filter((item) => item.kind === "switch").map((item) => item.id));
  let changed = false;
  const next = runs.map((run) => {
    if (run.cord || run.a.kind !== "device" || !voice.has(run.a.deviceId) || run.b.kind !== "port" || !switches.has(run.b.equipmentId)) return run;
    changed = true;
    return { ...run, b: OPEN_END };
  });
  return changed ? next : null;
}
