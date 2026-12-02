import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_AIPHONE_IX_DV_MERCURY } from "./door-aiphone-mercury.ts";
import { dataOutlet } from "./net-outlet.ts";

/**
 * Intercom stations and door stations from blind test set 8 (KAL-612 fixes 129).
 *
 * K3, Aiphone IX-MV7-HB-L master station. Harrison Rec Center (set 8 job 03): the security spec's item 3 buys "Master
 * Station - IX-MV7-HB-L", "Door Station - IX-DVF" and "Relay Module - IXW-MA" (spec p.27); the engineer's SE704 puts a
 * wall intercom at 4'-6" and a video intercom at 4'-8". The station had no Typical, so the BOM read "Desk stations, no
 * Typical yet" and no intercom detail printed (gaps.md gap 5). Aiphone IX-MV7-HB-L Specification (aiphone.com, read
 * 2026-12-01): 7 in touchscreen with a T-coil handset, PoE 802.3af Class 0, 4.32 W, 8-1/16 H x 11 W x 2-3/16 D in, wall
 * or desk (multi-angle desk stand included), two contact outputs and four inputs (their terminal names not published).
 *
 * K4, Grandstream GSC3570 indoor station. Washington Irving (set 8 job 02): the spec ties the district's existing
 * Grandstream video intercom into the access system for door release (spec p.2, item 5); the engineer's legend has
 * "Video Intercom Station IC" and "Intercom Master Station IC MS" (TY001). Grandstream GSC3570 Quick Installation Guide
 * and Partner Marketing Kit (read 2026-12-01): 7 in touch LCD, PoE 802.3af Class 3, under 10 W, or 12 VDC 1 A;
 * 224.5 x 149.5 x 36.5 mm; wall bracket in the box, desk stand optional; J1 alarm block COM1, NO1, NC1 (125 VAC 0.5 A,
 * 30 VDC 2 A) and AIN1 to AIN3.
 */

/** IX-MV7-HB-L: the key row reads maker Aiphone, part IX-MV7-HB-L (networkTypical splits it at the commas). */
export const AIPHONE_IX_MV7_HB_L: PartSpec = {
  id: "DEV", kind: "other", label: "Master Station", keyText: "Aiphone, IX Series Video Master Station, 7 in Touchscreen, T-Coil Handset, Desk Stand, IX-MV7-HB-L", productId: "Aiphone IX-MV7-HB-L",
  byOthers: false, keyed: true, size: { w: 11, h: 8.06, d: 2.19 }, poe: { class: 0, watts: 4.32 },
  role: "remote", mount: { heightIn: 30, ref: "floor" }, slot: "wall", face: "both", terminals: [{ name: "RJ45", text: "LAN (PoE)", jack: "rj45", role: "data" }],
};

/** K3: the master station on its desk stand, on a patch cord from a one-jack wall outlet beside the desk (as K2). */
export const INTERCOM_AIPHONE_MASTER: TypicalSpec = (() => {
  const base = dataOutlet("K3", 1, "A1", "wall");
  return {
    ...base,
    title: "Intercom Type K3 Installation and Wiring Detail",
    parts: [AIPHONE_IX_MV7_HB_L, ...base.parts.filter((p) => p.id !== "DEV")],
    cables: base.cables.map((cable) => (cable.label === "DO-yy-zz" ? { ...cable, label: "IC-yy-zz" } : cable)),
    notes: {
      heading: base.notes!.heading,
      paragraphs: [
        "1. Set the master station on its desk stand at the desk staff answer from. The outlet's patch cord feeds it. To hang it on the wall instead, keep its top within 48\" AFF.",
        ...base.notes!.paragraphs.slice(1),
        "4. The station runs on PoE (802.3af Class 0, 4.32 W). Add it and the door stations it answers in the Aiphone IX Support Tool. Its door release button opens a door only through the door station's contact or a relay adapter wired to the access control panel.",
      ],
    },
  };
})();

/** GSC3570: wall bracket in the box, so it hangs on the wall over a one-jack outlet. */
export const GRANDSTREAM_GSC3570: PartSpec = {
  id: "DEV", kind: "other", label: "Indoor Station", keyText: "Grandstream, Intercom Indoor Station, 7 in Touchscreen, Wall Bracket, GSC3570", productId: "Grandstream GSC3570",
  byOthers: false, keyed: true, size: { w: 8.84, h: 5.89, d: 1.44 }, poe: { class: 3, watts: 10 },
  role: "remote", mount: { heightIn: 48, ref: "floor" }, slot: "wall", face: "both", terminals: [{ name: "RJ45", text: "LAN (PoE)", jack: "rj45", role: "data" }],
};

/** K4: the indoor station on its wall bracket, the outlet behind it at its height (as K1). */
export const INTERCOM_GRANDSTREAM_STATION: TypicalSpec = (() => {
  const base = dataOutlet("K4", 1, "A1", "wall");
  const raised = (part: PartSpec): PartSpec => ({ ...part, mount: GRANDSTREAM_GSC3570.mount });
  return {
    ...base,
    title: "Intercom Type K4 Installation and Wiring Detail",
    parts: [GRANDSTREAM_GSC3570, ...base.parts.filter((p) => p.id !== "DEV").map(raised)],
    cables: base.cables.map((cable) => (cable.label === "DO-yy-zz" ? { ...cable, label: "IC-yy-zz" } : cable)),
    notes: {
      heading: base.notes!.heading,
      paragraphs: [
        "1. Hang the indoor station on its wall bracket over the outlet, its center 48\" AFF unless the architect's elevations say otherwise.",
        ...base.notes!.paragraphs.slice(1),
        "4. The station runs on PoE (802.3af Class 3, under 10 W). Pair it with the door stations it answers on each station's web page or in Grandstream's GDS Manager.",
      ],
    },
  };
})();

/**
 * Grandstream GDS3710 video door station. GDS371x User Manual (documentation.grandstream.com, read 2026-12-01):
 * PoE 802.3af Class 3 or 12 VDC 1 A; 173 H x 80 W x 36 D mm; 125 kHz EM4100 reader built in; J3 block GND,
 * ALARM1_IN+/-, ALARM2_IN+/-, NO1 COM1 (alarm output 1), NO2 COM2 NC2 (electric lock relay output), each relay
 * 125 VAC 0.5 A or 30 VDC 2 A. The station's own reader stays unused: the door's reader is the access system's.
 */
export const GRANDSTREAM_GDS3710: PartSpec = {
  id: "IC",
  kind: "intercom",
  label: "Video Door Station",
  keyText: "IP Video Door Station, Grandstream GDS3710, surface mount",
  productId: "Grandstream GDS3710",
  size: { w: 3.15, h: 6.81, d: 1.42 },
  poe: { class: 3, watts: 12.95 },
  // The top of the station 48 in above the floor, inside ADA reach, as Plot's other door stations.
  mount: { heightIn: 44.6, ref: "floor" },
  slot: "wallLatch",
  face: "entry",
  operable: true,
  priority: 10,
  dimension: true,
  terminalBlocks: true,
  terminals: [
    { name: "PoE", text: "LAN (PoE)", jack: "rj45", role: "data" },
    { name: "NO2", role: "relayNO", contact: "Lock Relay" },
    { name: "COM2", role: "relayC", contact: "Lock Relay" },
    { name: "NC2", role: "relayNC", contact: "Lock Relay" },
  ],
};

/** E1: the lock relay's NO2 and COM2 to a supervised panel input, end-of-line resistors at the station (as A41, A49). */
const GDS_RELEASE: CableSpec = {
  id: "E1", code: "E1", label: "IC-D-xx-yy", home: "To Access Control Panel (Input)",
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "NO2" }], resistor: { ohms: 1000, mode: "series" } },
    { color: "Black", to: [{ part: "IC", terminal: "COM2" }], resistor: { ohms: 1000, mode: "parallel", across: "NO2" } },
  ],
};

const A41 = DOOR_AIPHONE_IX_DV_MERCURY;

/** A53: A41's card reader door with the Grandstream GDS3710 in place of the Aiphone IX-DV. */
export const DOOR_GRANDSTREAM_GDS3710: TypicalSpec = {
  ...A41,
  code: "A53",
  title: "Door Type A53 Layout and Wiring",
  parts: A41.parts.map((p) => (p.id === "IC" ? GRANDSTREAM_GDS3710 : p)),
  cables: A41.cables.map((c) => (c.id === "E1" ? GDS_RELEASE : c)),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Tap a valid card on the reader. Or a visitor calls from the door station, staff answer at the indoor station and press its door release: the station's lock relay closes a supervised input on the panel, and the panel switches the lock power supply, which releases the strike. An unanswered call leaves the door locked.",
      "Egress: Free egress at all times by mechanical hardware. The REX motion sensor shunts the door contact.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
      "Set the station's lock relay (NO2, COM2, NC2) to switch on the indoor station's door release (the station's web page or GDS Manager), and set the panel input to unlock this door in the access control software.",
      "E1: Red NO2, Black COM2, to a supervised input on the panel, with its end-of-line resistors at the station. The relay is dry, 30 VDC at 2 A, and never carries lock power.",
      "Door Station: Grandstream GDS3710 on PoE (A1, 802.3af Class 3), 3-1/8 x 6-13/16 x 1-7/16 in. Keep the top of the station 48 in above the floor.",
    ],
  },
  circuitExceptions: [
    { key: "exposed:IC", why: "The station's lock relay only asks the panel to open the door. The panel, on the secure side, still switches the lock, and the input is supervised, so a cut or shorted pair reports a fault." },
  ],
};
