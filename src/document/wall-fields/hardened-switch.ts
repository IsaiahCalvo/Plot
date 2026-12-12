import type { Device } from "../device.ts";
import { GEAR, type Equipment } from "./catalog.ts";
import { cameraPoeClass } from "./poe-injectors.ts";
import type { WallFieldHost } from "./closets.ts";

/**
 * The hardened switch an outdoor enclosure takes until he names one (blind test 5 job 01, Red Bank Marine Park, gaps 5
 * and 7: the BOM printed "Hardened PoE Switch ... TBD", and the PoE+ switch it stood for could not power a CH63-E).
 * A camera that needs 802.3bt (its maker's power class: CH63-E, CH52-E, CP63-E) takes Altronix's NetWay5BTQ board,
 * four 90 W 802.3bt ports, as EDC's Carteret calculator buys three for its CH63-E poles; anything else takes the
 * NetWaySP8WP, eight PoE+ ports, EDC's usual outdoor switch (catalog.ts).
 */
export function needsBt(host: WallFieldHost, device: Device): boolean {
  return /^\s*802\.3bt/i.test(cameraPoeClass(host, device));
}

/** Plot's hardened switch for these cameras: the 802.3bt board when any needs it, else the PoE+ switch. */
export function defaultHardenedSwitch(host: WallFieldHost, devices: readonly Device[]): Equipment {
  return devices.some((device) => needsBt(host, device)) ? GEAR.NETWAY5BTQ! : GEAR.NETWAYSP8WP!;
}
