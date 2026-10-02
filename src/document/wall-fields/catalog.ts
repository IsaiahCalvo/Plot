/**
 * The closet gear Plot picks from (decision 7: NetBox-style facts plus EDC's
 * usual parts). Sizes are the makers' published H x W x D in inches; amps
 * are at 120 VAC from the makers' maximum input or power (watts / 120).
 * Sources are in docs/ui/build-v4/wall-fields/REPORT.md and
 * docs/reference/products/panel-layouts.md. Rack items reuse the U1 rack's
 * parts (presets/net-rack.ts) so the vendor art draws in their bars.
 */

import { boardEquipment, supplyEquipment } from "../gear-model/access.ts";
import { ALTRONIX_LOCK, VERKADA_AC12, VERKADA_AC42, VERKADA_AC62 } from "../panel-layout/catalog.ts";
export { PORTS_PER_PANEL, PORTS_PER_SWITCH } from "../gear-model/rules.ts";

export type GearKind =
  | "controller" | "lockPower" | "unified" | "alarmPanel"
  | "rack" | "patchPanel" | "networkSwitch" | "cableManager" | "fiberEnclosure" | "pdu" | "ups" | "nvr" | "reserved";

export type Equipment = {
  readonly id: string;
  readonly kind: GearKind;
  /** Short words in the box or bar. */
  readonly label: string;
  readonly maker: string;
  readonly description: string;
  readonly partNumber: string;
  /** Inches: height, width, depth. */
  readonly size: { readonly h: number; readonly w: number; readonly d: number };
  /** Max amps at 120 VAC. Absent: draws no building power (PoE) or not published. */
  readonly amps?: number;
  /** Words in the amps column when there is no number. */
  readonly power?: string;
  /** Rack units for rack gear. */
  readonly units?: number;
  /** Doors a controller or enclosure runs; outputs a lock supply has. */
  readonly doors?: number;
  /** Vendor look for the rack bar (net-rack.ts). */
  readonly art?: string;
  /** Network drops it needs itself. */
  readonly drops?: number;
};

const U = 1.75;
const rackItem = (id: string, kind: GearKind, label: string, maker: string, description: string, partNumber: string, units: number, more: Partial<Equipment> = {}): Equipment => ({
  id, kind, label, maker, description, partNumber, units, size: { h: units * U, w: 19, d: 12 }, ...more,
});

export const GEAR: Readonly<Record<string, Equipment>> = {
  // Access gear is Section H's own products (panel-layout/catalog.ts): one record, two views.
  AC12: boardEquipment(VERKADA_AC12),
  AC42: boardEquipment(VERKADA_AC42),
  AC62: boardEquipment(VERKADA_AC62),
  AL600: { ...supplyEquipment(ALTRONIX_LOCK), id: "AL600" },
  BP52: { id: "BP52", kind: "alarmPanel", label: "BP52", maker: "Verkada", description: "Alarm Panel with Enclosure", partNumber: "BP52", size: { h: 21.9, w: 12.7, d: 4.6 }, amps: 1.46, drops: 1 },
  RACK12: { id: "RACK12", kind: "rack", label: "Wall Rack, 12U", maker: "Chatsworth", description: "Standard Swing Gate Wall Rack, 12U", partNumber: "11790-712", size: { h: 29.1, w: 21.7, d: 12.2 }, units: 12 },
  RACK20: { id: "RACK20", kind: "rack", label: "Wall Rack, 20U", maker: "Chatsworth", description: "Standard Swing Gate Wall Rack, 20U", partNumber: "11791-712", size: { h: 43.1, w: 21.7, d: 12.2 }, units: 20 },
  RACK40: { id: "RACK40", kind: "rack", label: "Wall Rack, 40U", maker: "Chatsworth", description: "Standard Swing Gate Wall Rack, 40U", partNumber: "11792-712", size: { h: 78.1, w: 21.7, d: 12.2 }, units: 40 },
  RACK45: { id: "RACK45", kind: "rack", label: "Two-Post Rack", maker: "Panduit", description: "Two-Post Rack 45RU, 19\" EIA", partNumber: "R2P", size: { h: 84, w: 20.3, d: 3 }, units: 45 },
  PP6: rackItem("PP6", "patchPanel", "Patch Panel, 24P, CAT6", "Panduit", "Mini-Com Patch Panel 24-Port with CAT6 Jacks", "CPP24FMWBLY + CJ688TGBL", 1, { art: "vendor:panduit/CPP24FMWBLY:front" }),
  PP6A: rackItem("PP6A", "patchPanel", "Patch Panel, 24P, CAT6A", "Panduit", "Mini-Com Patch Panel 24-Port with CAT6A Jacks", "CPP24FMWBLY + CJ6X88TGBL", 1, { art: "vendor:panduit/CPP24FMWBLY:front" }),
  SW48: rackItem("SW48", "networkSwitch", "PoE Switch, 48P", "HPE Aruba", "CX 6100 48G Class4 PoE 4SFP+ 370W Switch", "JL675A", 1, { amps: 3.5, art: "vendor:hpe-aruba/JL675A:front" }),
  HCM: rackItem("HCM", "cableManager", "Cable Manager", "Panduit", "2RU Horizontal Cable Manager", "NM2", 2, { art: "vendor:panduit/NM2:front" }),
  FE: rackItem("FE", "fiberEnclosure", "Fiber Enclosure", "Leviton", "Opt-X UHDX 1RU Fiber Enclosure", "5R1UD-S12", 1, { art: "vendor:leviton/5R1UD-S12:front" }),
  PDU: rackItem("PDU", "pdu", "PDU", "APC", "Basic Rack PDU 1U, 120V 15A, (10) 5-15R", "AP9562", 1),
  UPS: rackItem("UPS", "ups", "UPS", "APC", "Smart-UPS X 2000VA Rack/Tower LCD 120V", "SMX2000LVUS", 2, { amps: 16 }),
  NVR: rackItem("NVR", "nvr", "NVR", "", "Network Video Recorder for the non-Verkada cameras (model per the camera schedule)", "", 2, { drops: 1, power: "Per model" }),
  PAGING: rackItem("PAGING", "reserved", "Reserved for Paging Head End", "", "Space for the paging head end, see Type V10", "", 2, { power: "See V10" }),
};

/** Wall racks by size, then the floor rack. */
export const RACKS = [GEAR.RACK12!, GEAR.RACK20!, GEAR.RACK40!, GEAR.RACK45!];
