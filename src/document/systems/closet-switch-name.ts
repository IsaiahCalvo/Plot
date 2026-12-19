import type { Device } from "../device.ts";
import { closetSwitchByOthers } from "../closet-network.ts";
import { closetSwitch, newSwitchName, type LandHost } from "../land-all.ts";
import { homeClosetOf } from "../links/index.ts";
import type { SystemHost } from "./host.ts";

/**
 * The closet switch a head end's CAT6 lands on, named as G02, the Patching Schedule and Land all name it
 * (CLI-E2E-2, ruling 2026-10-03): the switch its cable lands on, else its closet's switch, else the one
 * Land all would make there ("SW-MDF"). `what` goes after the name ("SW-MDF, network switch"), then
 * "(by others)" when the closet's one setting says so. Null with no closet.
 */
export function closetSwitchWords(host: SystemHost, devices: readonly Device[], what = ""): string | null {
  const doc = host as unknown as LandHost;
  for (const device of devices) {
    const closet = doc.closets ? homeClosetOf(doc, device)?.closet ?? null : null;
    const name = device.patch.switch.trim() || (closet ? closetSwitch(doc, closet)?.name ?? newSwitchName(closet, doc.closets ?? []) : "");
    if (!name) continue;
    return `${name}${what}${closet && closetSwitchByOthers(doc, closet.id) && !/by others/i.test(name) ? " (by others)" : ""}`;
  }
  return null;
}
