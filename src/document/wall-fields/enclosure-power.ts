import type { Device } from "../device.ts";
import { GEAR, type Equipment } from "./catalog.ts";
import { cameraPoeClass } from "./poe-injectors.ts";
import type { WallFieldHost } from "./closets.ts";
import { SHELF_UPS_AMPS } from "./rack-fill.ts";
import { CAMERA_SHELF_UPS_PART } from "./shelf-ups.ts";

/**
 * How an outdoor enclosure's switches, supplies and UPS are sized (KAL-612 fixes 45, blind test 3 job 01, Carteret
 * Chrome Park). EDC's IDF there is a NEMA rated power enclosure at the main electrical panel (INT p.3): a NetWaySP8X
 * and three NetWay5BT boards, fed by three Altronix POE360 supplies, and two LENSUPS1500a (Verkada Calculator 3.7,
 * Bill of Materials). Plot drew one switch for 42 drops and left the supply as a typed part.
 */

/**
 * Ports one hardened switch gives, by its part number. Altronix NetWaySP8 (8 ports: Englewood Parks 13, Hopatcong
 * Shelter 63, Senior 64 and Modick 66 buy NETWAYSP8WP) and the four-port NetWay5BT, NetWay4E and NetWaySP4BT boards
 * (Paramus 44, Wyckoff 51, Eastern Christian 52; Carteret's three NetWay5BTQ); NVT Phybridge NV-CLR-024 is 24; else a
 * port count the part names ("24P", "24-port"). Undefined when the part says nothing Plot can read.
 */
export function hardenedSwitchPorts(part: string, label = ""): number | undefined {
  const p = part.trim().toUpperCase();
  if (!p) return HARDENED_DEFAULT_PORTS;
  if (/^(?:ALT-)?NETWAYSP8/.test(p)) return 8;
  if (/^(?:ALT-)?NETWAY(?:5BT|4E|SP4BT|4BT)/.test(p)) return 4;
  const cleer = /^NV-CLR-0*(\d{1,2})\b/.exec(p);
  if (cleer) return Number(cleer[1]);
  const catalog = Object.values(GEAR).find((eq) => eq.kind === "networkSwitch" && eq.partNumber.toUpperCase() === p);
  const words = `${catalog?.label ?? label} ${p}`;
  const named = /\b(\d{1,2})\s*-?\s*(?:P\b|PORT)/i.exec(words);
  return named ? Number(named[1]) : undefined;
}

/** An untyped hardened switch: the NetWaySP8's eight ports, the hardened switch EDC buys most (see above). */
export const HARDENED_DEFAULT_PORTS = 8;

/**
 * Watts a switch port gives a Device, by the class its maker names (IEEE 802.3 PSE budgets): 802.3af 15.4 W, 802.3at
 * 30 W, 802.3bt Type 3 (Class 5 and 6) 60 W, Type 4 90 W. A Device Plot can't read takes 30 W, the Class 4 port EDC's
 * switches give.
 */
export function portWatts(host: WallFieldHost, device: Device): number {
  const power = cameraPoeClass(host, device);
  if (/802\.3bt[^,(]*(?:type 4|class [78])/i.test(power)) return 90;
  if (/^\s*802\.3bt/i.test(power)) return 60;
  if (/^\s*802\.3af/i.test(power)) return 15.4;
  return 30;
}

/**
 * Altronix POE360: 56 VDC, 360 W out, up to 3 A in at 100 to 265 VAC (DS_POE360, altronix.com, read 2026-11-24).
 * EDC's Carteret calculator buys it as ALT-POE360, "54VDC/360W Power Supply/Charger Board", three for 11 CH63-E,
 * 4 CB62-TE and 2 CP63 (900 W of port budget).
 */
export const POE360: Equipment = {
  id: "POE360", kind: "dcSupply", label: "Power Supply", maker: "Altronix", description: "54VDC/360W Power Supply/Charger Board", partNumber: "ALT-POE360",
  size: { h: 0, w: 0, d: 0 }, amps: 3,
};
const POE360_W = 360;

/** EDC's 1500 VA UPS in the enclosure, as the Carteret calculator buys it (two LENSUPS1500a). */
export function enclosureUps(): Equipment {
  const { amps: _amps, ...ups } = GEAR.UPSE!;
  return { ...ups, label: "UPS", description: "1500 VA UPS, in the Enclosure", partNumber: CAMERA_SHELF_UPS_PART, size: { h: 0, w: 0, d: 0 } };
}

/** Supplies for a port budget: one POE360 a 360 W, at least one. */
export function suppliesFor(watts: number): number {
  return Math.max(1, Math.ceil(watts / POE360_W - 1e-9));
}

/**
 * UPS units for an enclosure: none for four drops or fewer (fixes 38's camera head end: a UPS past four drops), else one
 * 1500 VA UPS a 10 A of supply input (SHELF_UPS_AMPS, 1500 VA at 80 % and 120 V). Carteret: three POE360 at 3 A and the
 * NetWaySP8X's own supply come past 10 A, so EDC buys two.
 */
export function upsFor(drops: number, amps: number): number {
  if (drops <= 4 || amps <= 0) return 0;
  return Math.ceil(amps / SHELF_UPS_AMPS - 1e-9);
}
