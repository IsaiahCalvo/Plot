import { findCableType } from "./cable-types.ts";
import { deviceBuilding, deviceHome, deviceSystem, isHeadEnd } from "./closet-homes.ts";
import { closetPlanOf, sameBuilding, type Closet } from "./closets.ts";
import { specItems } from "./riser/riser-words.ts";
import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { readerDoorOf } from "./door-parts.ts";
import { isSitePlanSheet } from "./plan-furniture.ts";
import { landingCloset, panelBound, type RiserHost } from "./riser/riser-model.ts";

/**
 * Indoor cable between buildings (bughunt 21, Left 6; ruling 2026-10-13). A cable that leaves one
 * building for another runs outdoors (underground or overhead), so a Cable Type rated only for
 * indoors ("Plenum, Indoor", "Riser, Indoor") is the wrong cable there. Two ways it happens:
 * - a door homed to one building's closet lands on a panel in another, so its lock and reader
 *   cables ride the backbone between them (the guard shack's gate reader on the MDF's panel);
 * - a Device on one building's plan runs to a closet in another.
 * A Device on a site plan is outdoors already; only its backbone ride is checked.
 */
export type IndoorOutside = {
  readonly deviceId: string;
  readonly tag: string;
  /** The indoor codes, "L, D1". */
  readonly codes: readonly string[];
  readonly from: Closet | null;
  readonly to: Closet;
  /** The building the Device is in, when it runs straight to another building's closet. */
  readonly building?: string;
};

/** True when a Cable Type is rated for indoors only. */
export function indoorOnly(installation: string): boolean {
  return /indoor/i.test(installation) && !/outdoor|burial|exterior/i.test(installation);
}

function sheetOf(host: RiserHost, device: Device) {
  if (device.placement.kind !== "placed") return undefined;
  const id = device.placement.sheetId;
  return host.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === id);
}

const closetsIn = (host: RiserHost): readonly Closet[] => closetPlanOf(host).closets;

function indoorCodes(host: RiserHost, items: readonly { cableTypeId: string }[]): string[] {
  const codes = items.flatMap((item) => {
    const type = findCableType(host.cableTypes, item.cableTypeId);
    return type && indoorOnly(type.installation) ? [type.code] : [];
  });
  return [...new Set(codes)];
}

/** Every Device whose cable crosses between buildings on an indoor-only Cable Type. */
export function indoorOutside(host: RiserHost): IndoorOutside[] {
  const out: IndoorOutside[] = [];
  for (const device of host.devices) {
    if (!isWork(device) || isHeadEnd(host, device) || device.cable?.kind === "none" || readerDoorOf(host, device)) continue;
    const home = deviceHome(host, device);
    if (!home) continue;
    const sheet = sheetOf(host, device);
    const building = deviceBuilding(host, device);
    // A plan that names no building any closet is in hangs in its closet's building (riser-model.ts), so it crosses nothing.
    const known = closetsIn(host).some((closet) => sameBuilding(closet.building, building));
    if (sheet && known && !isSitePlanSheet(sheet) && !sameBuilding(building, home.closet.building)) {
      const codes = indoorCodes(host, specItems(device.cable));
      if (codes.length) out.push({ deviceId: device.id, tag: device.name, codes, from: null, to: home.closet, building });
      continue;
    }
    if (deviceSystem(host, device) !== "access") continue;
    const landing = landingCloset(host, device);
    if (!landing || landing.id === home.closet.id || sameBuilding(landing.building, home.closet.building)) continue;
    const codes = indoorCodes(host, panelBound(host, device));
    if (codes.length) out.push({ deviceId: device.id, tag: device.name, codes, from: home.closet, to: landing });
  }
  return out;
}

// A closet named for its building ("Guard Booth" in Guard Booth) says it once (bughunt 29).
const place = (closet: Closet): string => (closet.building?.trim() && !sameBuilding(closet.building, closet.name) ? `${closet.name} in ${closet.building.trim()}` : closet.name);

/** "Indoor cable outdoors: CR-1-08's L is rated Riser, Indoor, and it rides the backbone from ..." */
export function indoorOutsideText(item: IndoorOutside): string {
  const codes = item.codes.length === 1 ? item.codes[0]! : `${item.codes.slice(0, -1).join(", ")} and ${item.codes.at(-1)}`;
  const one = item.codes.length === 1;
  const head = `Indoor cable outdoors: ${item.tag}'s ${codes} ${one ? "is" : "are"} rated for indoors only`;
  if (!item.from) return `${head}, and ${one ? "it runs" : "they run"} from ${item.building?.trim() || "its building"} to ${place(item.to)}. Give ${item.tag} a cable rated for outdoors, or send it to a closet in its own building.`;
  return `${head}, and ${one ? "it rides" : "they ride"} the backbone from ${place(item.from)} to ${place(item.to)}. Use a cable rated for outdoors, or land ${item.tag} on a panel in ${item.from.name}.`;
}
