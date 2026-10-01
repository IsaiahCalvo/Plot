import type { PartSpec, TypicalSpec } from "../types.ts";
import { AMP_HOME, AV_LEGEND, BACK_CAN, NEXT, backBox, cat6, ceilingSpeaker, speakerLine, tapLands } from "./av-parts.ts";
import { AMP, HEAD_RACK, MVP, UTI1, UTI1_SIREN_JUMPER } from "./av-head-parts.ts";

/**
 * V9 volume control on a 70 V line (Bogen AT35A, wired as Bogen's Speaker
 * Line Attenuator drawing: the 70V RED lead on the line, COM BLACK on the
 * common, GREEN out to the speakers' taps, spliced in the box) and V10 the
 * paging head-end in its rack: MVP130BG SIP interface into the UTI1's
 * TRUNK/PAGE PORT by a modular cord, the UTI1's PAGE ONLY T and R into the
 * TPU60B's TEL screws (Bogen's UTI312 to TPU drawing), the TPU's 70 V out to
 * the zone, and the UTI1's AUX contact and 24 VDC out to the sirens (V4).
 */

const ATTEN: PartSpec = {
  id: "AT",
  kind: "attenuator",
  label: "Volume Control",
  keyText: "Bogen, 35 W Speaker Line Attenuator, AT35A",
  productId: "Bogen AT35A",
  size: { w: 4.56, h: 4.5, d: 2 },
  // Elyon's Rock Center volume controls: 48" AFF to center (RCH A2, A3, A6, A9).
  mount: { heightIn: 48, ref: "floor" },
  slot: "wall",
  face: "both",
  operable: true,
  dimension: true,
  // Flying leads, words as Bogen's attenuator drawing prints them.
  terminals: [{ name: "70V", text: "70V", lead: "RED" }, { name: "COM", text: "COM", lead: "BLACK" }, { name: "OUT", text: "", lead: "GREEN" }],
  within: "BOX",
};

const SPK1 = { ...ceilingSpeaker("SPK1", "70V 1W"), label: "Ceiling Speaker (Type V1)", keyed: false, role: "remote" as const };
const SPK2 = ceilingSpeaker("SPK2", "70V 1W", true);

export const ATTENUATOR_V9: TypicalSpec = {
  code: "V9",
  title: "Paging Type V9 Detail",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "wall", caption: "Recessed Wall Mounted - Interior", widthIn: 48 }], cableCallout: ["16/2 Speaker Cables (2)", "thru J-hooks or 3/4\" conduit"] },
  parts: [ATTEN, backBox("BOX", "Double Gang Box", 48, { w: 4, h: 4, d: 2.5 }), SPK1, SPK2, { ...BACK_CAN, keyed: false, role: "remote" }],
  cables: [speakerLine("U1", AMP_HOME, "VC-xx-yy"), speakerLine("U1A", undefined, "SPK-xx-yy")],
  avLines: [
    { cable: "U1", drops: [{ part: "AT", lands: ["70V", "COM"] }] },
    { cable: "U1A", from: { part: "AT", lands: ["OUT", "COM"] }, drops: [SPK1, SPK2].map((p) => ({ part: p.id, lands: tapLands(p) })), end: NEXT },
  ],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Total taps of the speakers after the volume control shall not exceed 35 W.",
      "2. Splice the leads in the box. The speakers after the volume control stay in parallel.",
    ],
  },
};

const RECEPTACLE: PartSpec = {
  id: "REC", kind: "other", label: "Duplex Receptacle", keyText: "Duplex Receptacle, 120 VAC, 20 A", productId: "Duplex receptacle",
  byOthers: true, size: { w: 2.75, h: 4.5, d: 0.5 }, mount: { heightIn: 18, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

/** The rack, keyed here: 12U wall-mount, centre 48" AFF. */
const RACK: PartSpec = { ...HEAD_RACK, keyed: true, keyText: "19\" Wall-Mount Equipment Rack, 12U", mount: { heightIn: 48, ref: "floor" } };
const SHELF: PartSpec = {
  id: "SHELF", kind: "mountKit", art: "shelf", label: "Rack Shelf", keyText: "Rack Shelf, 2U", productId: "Rack shelf (by others)", byOthers: true,
  size: { w: 19, h: 0.25, d: 12 }, mount: { heightIn: 54, ref: "floor" }, slot: "backboard", face: "both", terminals: [], within: "RACK",
};
const KIT: PartSpec = {
  id: "RPK", kind: "mountKit", art: "rackKit", label: "Rack Mount Kit", keyText: "Bogen, Rack Mount Kit for TPU60B, RPK82", productId: "Bogen RPK82",
  size: { w: 19, h: 8.75, d: 4 }, mount: { heightIn: 46, ref: "floor" }, slot: "backboard", face: "both", terminals: [], within: "RACK",
};

export const HEAD_END_V10: TypicalSpec = {
  code: "V10",
  title: "Paging Type V10 Detail",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "rack", caption: "Equipment Rack Elevation" }] },
  deviceOrder: ["MVP", "UTI1", "AMP"],
  parts: [AMP, MVP, { ...UTI1, terminals: UTI1.terminals.filter((t) => !["GS", "PM T", "PM R", "PO+", "PO-"].includes(t.name)), showAllTerminals: true }, RACK, KIT, SHELF, RECEPTACLE],
  cables: [
    { ...cat6("A1", "To LAN (SIP Phone System)", "PG-yy-zz", "MVP") },
    { id: "PWR", code: "", home: "To 24 VDC Plug-In Supply (Supplied)", plugTo: "MVP", conductors: [] },
    { id: "CORD", code: "", tickText: "Modular Cord", plugTo: "UTI1", conductors: [] },
    { id: "U4", code: "U4", conductors: [{ color: "Blue", to: [] }, { color: "Green", to: [] }] },
    { id: "U3", code: "U3", label: "SIR-yy-zz", home: "To Sirens (Type V4)", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
    { ...speakerLine("U1", "To Zone Speakers", "ZN-yy-zz") },
    { id: "GND", code: "", home: "To Equipment Ground", conductors: [{ color: "Green", to: [] }] },
    { id: "AC", code: "", home: "To 120 VAC Receptacle (By Others)", conductors: [] },
  ],
  avLines: [
    { cable: "PWR", drops: [{ part: "MVP", lands: ["POWER"] }] },
    { cable: "A1", drops: [{ part: "MVP", lands: ["ETHERNET"] }], outlet: true },
    { cable: "CORD", from: { part: "MVP", lands: ["FXS/FXO"] }, drops: [{ part: "UTI1", lands: ["TRUNK"] }] },
    { cable: "U3", from: { part: "UTI1", lands: ["NO", "PM-"] }, drops: [] },
    { cable: "U4", from: { part: "UTI1", lands: ["PO T", "PO R"] }, drops: [{ part: "AMP", lands: ["TEL T", "TEL R"] }] },
    { cable: "U1", from: { part: "AMP", lands: ["70V", "COM"] }, drops: [] },
    { cable: "GND", from: { part: "AMP", lands: ["GND"] }, drops: [] },
    { cable: "AC", from: { part: "AMP", lands: ["AC"] }, drops: [] },
  ],
  jumpers: [UTI1_SIREN_JUMPER],
  // Head-end cables are labelled by rack and port, as Schneider labels panel cables (SEC-M01: yy-access control board, zz-port number).
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Port Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set the MVP130BG port to FXS and the UTI1 to page port mode.",
      "2. Total taps on the zone shall not exceed 48 W (80% of 60 W). Do not ground speaker lines.",
      "3. Program the UTI1 AUX contact to close on pages. Sirens on the UTI1 24 VDC: 1 A total.",
    ],
  },
};
