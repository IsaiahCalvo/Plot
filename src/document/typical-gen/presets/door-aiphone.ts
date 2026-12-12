import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { ELECTRIC_STRIKE } from "./hardware-locks.ts";

/**
 * Aiphone IX Series doors with no access control panel (Covenant House, hub job 70). Facts and sources are in
 * docs/reference/products/aiphone.md. The station's contact output switches a lock power supply's trigger input.
 * The supply's output powers a fail-secure strike, and staff release the door from the desk master station.
 * Plot does not draw the supply on a door detail (Isaiah, 2026-10-02).
 */

/**
 * IX-DV video door station: two Form C contact outputs printed COM1 NO1 NC1 and COM2 NO2 NC2, each 24 VAC/VDC at 1 A
 * (IX-DV Technical Spec). PoE 802.3af Class 0, 5.28 W (IX-DV Data Sheet). Size 4-1/2 W × 8-1/16 H × 2-1/16 D in.
 * Inputs S1 to S6 are left off the box because this door wires none of them.
 */
export const AIPHONE_IX_DV: PartSpec = {
  id: "IC",
  kind: "intercom",
  label: "Video Door Station",
  keyText: "IX Series Video Door Station, Aiphone IX-DV, surface mount",
  productId: "Aiphone IX-DV",
  size: { w: 4.5, h: 8.06, d: 2.06 },
  poe: { class: 0, watts: 5.28 },
  // Aiphone gives a 6'-3/4" maximum; EDC keeps the call button within ADA reach, its top at 48 in.
  mount: { heightIn: 44, ref: "floor" },
  slot: "wallLatch",
  face: "entry",
  operable: true,
  priority: 10,
  dimension: true,
  terminalBlocks: true,
  terminals: [
    { name: "PoE", text: "LAN", jack: "rj45", role: "data" },
    { name: "COM1", text: "COM1", role: "relayC", contact: "Output 1" },
    { name: "NO1", text: "NO1", role: "relayNO", contact: "Output 1" },
    { name: "NC1", text: "NC1", role: "relayNC", contact: "Output 1" },
    { name: "COM2", text: "COM2", role: "relayC", contact: "Output 2" },
    { name: "NO2", text: "NO2", role: "relayNO", contact: "Output 2" },
    { name: "NC2", text: "NC2", role: "relayNC", contact: "Output 2" },
  ],
};

/**
 * IX-SS-2G audio door station, flush in a 2-gang box. It has one contact output, but the data sheet does not print
 * its terminal names, so the box reads NO, COM and NC. PoE 802.3af Class 0, 3.36 W. Size 4-3/4 × 4-3/4 in.; the
 * depth is not published, so it is drawn at 1.5 in.
 */
export const AIPHONE_IX_SS_2G: PartSpec = {
  ...AIPHONE_IX_DV,
  label: "Audio Door Station",
  keyText: "IX Series Audio Door Station, Aiphone IX-SS-2G, flush in a 2-gang box",
  productId: "Aiphone IX-SS-2G",
  size: { w: 4.75, h: 4.75, d: 1.5 },
  poe: { class: 0, watts: 3.36 },
  mount: { heightIn: 45.6, ref: "floor" },
  terminals: [
    { name: "PoE", text: "LAN", jack: "rj45", role: "data" },
    { name: "COM1", text: "COM", role: "relayC", contact: "Output 1" },
    { name: "NO1", text: "NO", role: "relayNO", contact: "Output 1" },
    { name: "NC1", text: "NC", role: "relayNC", contact: "Output 1" },
  ],
};

const POE: CableSpec = { id: "A1", code: "A1", label: "IC-xx-yy", home: "To PoE Switch", plugTo: "IC", conductors: [] };

/** E1: output 1 NO and COM to the lock power supply's trigger input. The relay is dry, 24 V at 1 A. */
const TRIGGER: CableSpec = {
  id: "E1", code: "E1", label: "IC-D-xx-yy", home: "To Lock Power Supply", homeTerminals: { Red: "IN", Black: "GND" },
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "NO1" }] },
    { color: "Black", to: [{ part: "IC", terminal: "COM1" }] },
  ],
};

/** L4: the strike on the supply's output, fail secure on NO and COM. */
const STRIKE: CableSpec = {
  id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply", homeRoles: SUPPLY_PAIR, homeTerminals: { Red: "NO", Black: "COM" },
  conductors: [
    { color: "Red", to: [{ part: "ES", terminal: "+" }] },
    { color: "Black", to: [{ part: "ES", terminal: "-" }] },
  ],
};

const RY_IP44 = "Safer: release the door from an Aiphone RY-IP44 relay adapter in the closet (the secure side), so the door station's own wires cannot open the door.";

function stationDoor(code: string, station: PartSpec, model: string): TypicalSpec {
  return {
    code,
    title: `Door Type ${code} Layout and Wiring`,
    context: DOOR_CTX,
    parts: [station, { ...ELECTRIC_STRIKE, keyText: "Electric Strike, fail-secure" }, junctionBox()],
    cables: [TRIGGER, POE, STRIKE],
    deviceOrder: ["IC", "ES"],
    labelLegend: DOOR_A1.labelLegend,
    notes: {
      heading: "Door Operation",
      paragraphs: [
        "Ingress: A visitor calls from the door station. Staff answer at the desk master station and press its door release. The station's output 1 then switches the lock power supply, which releases the electric strike.",
        "Egress: Free egress at all times by mechanical hardware.",
        "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
        "No access control panel runs this door. Program the station's output 1 for door release (Aiphone IX Support Tool).",
        "E1: Red NO1, Black COM1, to the lock power supply's trigger input IN and GND. The station's relay is dry, 24 V at 1 A.",
        "L4: Red NO, Black COM on the lock power supply's output (fail secure), to the strike.",
        `Door Station: Aiphone ${model} on PoE (A1, 802.3af).`,
        RY_IP44,
      ],
    },
    circuitExceptions: [
      { key: "exposed:IC", why: "This is how Aiphone and the bid wire it: the door station's own output releases the door. The RY-IP44 on the secure side would close the gap (see the note)." },
    ],
  };
}

/** A23: an IX-DV video door station releasing a strike through a lock power supply, with no access panel. */
export const DOOR_AIPHONE_IX_DV = stationDoor("A23", AIPHONE_IX_DV, "IX-DV");
/** A24: the same door with the IX-SS-2G audio door station. */
export const DOOR_AIPHONE_IX_SS = stationDoor("A24", AIPHONE_IX_SS_2G, "IX-SS-2G");

/** A25: a strike released from the front desk (a desk release button, or the IX master station) through a lock power supply, with no panel. */
export const DOOR_DESK_RELEASE: TypicalSpec = {
  code: "A25",
  title: "Door Type A25 Layout and Wiring",
  context: DOOR_CTX,
  parts: [{ ...ELECTRIC_STRIKE, keyText: "Electric Strike, fail-secure, 12/24 VDC from the lock power supply" }, junctionBox()],
  cables: [STRIKE],
  deviceOrder: ["ES"],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Staff at the front desk press the door's release button. The button switches the lock power supply, which releases the strike.",
      "Egress: Free egress at all times by mechanical hardware.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
      "No access control panel runs this door. The desk release button (for example SDC DTMO-2) wires to the lock power supply's trigger input.",
      "L4: Red NO, Black COM on the lock power supply's output (fail secure), to the strike.",
    ],
  },
};

/**
 * Aiphone IXG multi-tenant series (OneKey Highland, hub job 133 gap 2). Facts: IXG-DM7-HID(A) Technical
 * Specifications (aiphone.com) and the IXG Series Installation Manual, page 24.
 *
 * IXG-DM7-HIDA entrance station with its built-in HID reader: PoE 802.3af Class 0, 11.6 W at most. Relay output 1
 * prints NO1 COM1 NC1, Form C, 24 VAC/VDC at 3 A; relay output 2 NO2 COM2 NC2 at 0.5 A. 7-3/16 W x 13-11/16 H x 2 D
 * in. Surface mount on its SBX-IXGDM7 surface box. Inputs 1 to 4 and the reader's D0/D1 output are left off the box
 * because this door wires none of them.
 */
export const AIPHONE_IXG_DM7_HIDA: PartSpec = {
  ...AIPHONE_IX_DV,
  label: "Entrance Station",
  keyText: "IXG Series Video Entrance Station with HID Reader, Aiphone IXG-DM7-HIDA, on its SBX-IXGDM7 surface box",
  productId: "Aiphone IXG-DM7-HIDA",
  size: { w: 7.19, h: 13.69, d: 2 },
  poe: { class: 0, watts: 11.6 },
  mount: { heightIn: 44, ref: "floor" },
};

/** A27: the IXG-DM7-HIDA entrance station releasing a strike through a lock power supply, no access panel. */
export const DOOR_AIPHONE_IXG_DM7: TypicalSpec = (() => {
  const base = stationDoor("A27", AIPHONE_IXG_DM7_HIDA, "IXG-DM7-HIDA");
  const paragraphs = base.notes!.paragraphs.map((p) =>
    p.startsWith("Ingress:") ? "Ingress: A visitor calls a tenant from the entrance station's directory, or shows a card to its HID reader. The tenant station's door release, or a valid card, switches the station's relay output 1, and the lock power supply releases the electric strike."
      : p.startsWith("E1:") ? "E1: Red NO1, Black COM1, to the lock power supply's trigger input IN and GND. Output 1 is dry, 24 V at 3 A."
        : p.startsWith("No access control panel") ? "No access control panel runs this door. Program relay output 1 for door release and enroll the cards (IXG Support Tool)."
          : p.startsWith("Door Station:") ? "Entrance Station: Aiphone IXG-DM7-HIDA on PoE (A1, 802.3af Class 0, 11.6 W), surface mounted on its SBX-IXGDM7 box."
            : p);
  const box: PartSpec = {
    id: "SBX", kind: "mountKit", label: "Surface Box", keyText: "Surface Mount Box for IXG-DM7, Aiphone SBX-IXGDM7", productId: "Aiphone SBX-IXGDM7",
    keyed: true, role: "remote", size: { w: 7.6, h: 14.1, d: 1.6 }, mount: AIPHONE_IXG_DM7_HIDA.mount, slot: "wallLatch", face: "entry", terminals: [],
  };
  const parts = base.parts.flatMap((part) => (part.id === "IC" ? [part, box] : [part]));
  return { ...base, parts, notes: { ...base.notes!, paragraphs } };
})();

/**
 * IXGW-TGW mobile app and cellular gateway: PoE 802.3af Class 0, 5.8 W at most, 8-1/4 W x 4-1/4 H x 2-3/8 D in,
 * DIN rail, one LAN port and a nano SIM (IXGW-TGW Spec Sheet). It sends door calls to tenants' phones.
 */
export const AIPHONE_IXGW_TGW: PartSpec = {
  id: "GW", kind: "other", label: "Mobile App Gateway",
  keyText: "IXG Series Mobile App and Cellular Gateway, Aiphone IXGW-TGW, DIN rail", productId: "Aiphone IXGW-TGW",
  size: { w: 8.25, h: 4.25, d: 2.375 }, poe: { class: 0, watts: 5.8 }, mount: { heightIn: 60, ref: "floor" }, slot: "wall", face: "both",
  terminals: [{ name: "LAN", jack: "rj45", role: "data" }],
};
