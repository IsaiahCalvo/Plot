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

/** Ports one hardened switch gives, and an untyped one's eight: outdoor-switches.ts, where Land all reads them too. */
export { hardenedSwitchPorts, HARDENED_DEFAULT_PORTS } from "../outdoor-switches.ts";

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

/**
 * EDC's 1500 VA UPS for the enclosure, as the Carteret calculator buys it (two LENSUPS1500a). It stands indoors and
 * feeds the box: a 1500 VA tower is 17.28 in deep and rated for indoors (enclosure-fit.ts), and it fits no NEMA box Plot
 * picks (Red Bank Marine Park, blind test 5 job 01, bug 1: it was drawn and bought "in the Enclosure", a WP3).
 */
// "the enclosure" in normal case: the app's own words follow docs/ui/writing-rules.md (KAL-612 fixes 158, owner OK 2026-12-02).
export const ENCLOSURE_UPS_WORDS = "1500 VA UPS, indoors, feeds the enclosure";
/** The UPS's default words, in either case: a job saved before fixes 158 may hold "feeds the Enclosure". */
export const isEnclosureUpsDefault = (description: string): boolean => description.trim().toLowerCase() === ENCLOSURE_UPS_WORDS.toLowerCase();

export function enclosureUps(): Equipment {
  const { amps: _amps, ...ups } = GEAR.UPSE!;
  return { ...ups, label: "UPS", description: ENCLOSURE_UPS_WORDS, partNumber: CAMERA_SHELF_UPS_PART, size: { h: 0, w: 0, d: 0 } };
}

/**
 * Cisco's DIN-rail AC supplies for its industrial switch. The IE 4000 runs on 9.6 to 60 VDC and takes no AC itself, so each
 * one needs a DC supply beside it: Cisco's IE 4000 data sheet (c78-733058, read 2026-11-26, catalog.ts IE4000) feeds it from
 * the PWR-IE240W-PCAC-L or PWR-IE480W-PCAC-L. Plot fed two IE 4000s in one enclosure from one Altronix POE360, sized by
 * camera watts, so the second switch had no supply (blind test set 6 job 01 round 6, bug 4: 15 supplies for 23 switches).
 */
const DIN_SUPPLY = (watts: 240 | 480): Equipment => ({
  id: `PWRIE${watts}`, kind: "dcSupply", label: "Power Supply", maker: "Cisco", description: `Industrial DIN Rail Power Supply, ${watts} W, AC In`,
  partNumber: `PWR-IE${watts}W-PCAC-L`, size: { h: 0, w: 0, d: 0 }, power: "Per maker",
});

/** What an IE 4000 draws itself, before its PoE ports: 40 W (the same data sheet). */
export const DIN_SWITCH_OWN_W = 40;

/** A switch that takes its own DIN-rail DC supply: the Cisco IE 4000. */
export function takesDinSupply(partNumber: string): boolean {
  return partNumber.trim().toUpperCase() === (GEAR.IE4000?.partNumber ?? "").toUpperCase();
}

/**
 * A switch that powers its own PoE ports from 120 VAC, so no Altronix POE360 feeds it: NVT Phybridge's CLEER switches
 * (NV-CLR-024-10G: built-in AC supply and PoE budget, NVT Phybridge CLEER24 data sheet). The POE360 is a 56 VDC supply for
 * Altronix's NetWay boards (DS_POE360; Carteret INT p.3 feeds three NetWay boards from three POE360).
 */
export function ownsPoeSupply(partNumber: string): boolean {
  return /^NV-CLR-/i.test(partNumber.trim());
}

/** The DIN-rail supply for one switch's load (its own draw and its cameras' port watts): 240 W, else 480 W. */
export function dinSupplyFor(watts: number): Equipment {
  return DIN_SUPPLY(watts <= 240 ? 240 : 480);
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
