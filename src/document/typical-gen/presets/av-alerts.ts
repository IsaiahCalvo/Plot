import type { PartSpec, TypicalSpec } from "../types.ts";
import { AV_LEGEND, RJ45, backBox, cat6 } from "./av-parts.ts";
import { HEAD_RACK, UTI1, UTI1_SIREN_JUMPER } from "./av-head-parts.ts";

/**
 * Alerting devices: V4 siren (24 VDC from the UTI1 in the head-end, switched
 * by its AUX contact), V5 strobe (Algo 8128, PoE) and V6 horn and strobe
 * (Algo 8186 over an Algo 8128). Mounting follows Schneider's SEC-M01 M3
 * rule for local alarm devices; strobe lenses stay inside NFPA 72's 80–96 in.
 */

/** NFPA 72 18.5.5: the whole wall strobe lens 80–96 in AFF. */
export const NFPA_STROBE = { minIn: 80, maxIn: 96, rule: "NFPA 72 wall strobe lens height", spanIn: 4.8 };

const PAGING = { ceilingIn: 108, plenumIn: 24 } as const;

const SIREN: PartSpec = {
  id: "SIR",
  kind: "siren",
  label: "Siren, 24 VDC",
  productId: "24 VDC electronic siren (placeholder, by others)",
  byOthers: true,
  size: { w: 5, h: 5, d: 3.5 },
  // SEC-M01 M3: 18" below finished ceiling (9'-0" here), so 7'-6" to center.
  mount: { heightIn: 90, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  terminals: [{ name: "+" }, { name: "-", text: "−" }],
  within: "BOX",
};

/** The head-end's UTI1 as V4 needs it: the whole AUX CONTACT relay and the PAGE & MUSIC 24 VDC. */
const UTI1_V4: PartSpec = {
  ...UTI1,
  keyed: false,
  role: "remote",
  nameLines: ["Universal Telephone", "Interface (Type V10)"],
  boxNote: "AUX CONTACT; 24 VDC on PAGE & MUSIC + and −",
  terminals: UTI1.terminals.filter((t) => ["NC", "AUXCOM", "NO", "PM+", "PM-"].includes(t.name)),
  showAllTerminals: true,
};

export const SIREN_V4: TypicalSpec = {
  code: "V4",
  title: "Paging Type V4 Detail",
  font: "arial",
  context: {
    kind: "av",
    ...PAGING,
    views: [{ mount: "wall", caption: "Recessed Wall Mounted - Interior", widthIn: 48 }],
    cableCallout: ["18/2 Cable", "thru J-hooks or 3/4\" conduit"],
  },
  // The UTI1 is the head-end's (Type V10): drawn in the wiring, not keyed here.
  parts: [SIREN, backBox("BOX", "4\" Square Box", 90), UTI1_V4, HEAD_RACK],
  cables: [{ id: "U3", code: "U3", label: "SIR-yy-zz", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] }],
  avLines: [{ cable: "U3", from: { part: "UTI1", lands: ["NO", "PM-"] }, drops: [{ part: "SIR", lands: ["+", "-"] }] }],
  jumpers: [UTI1_SIREN_JUMPER],
  // The siren cable starts in the head-end rack: labelled by rack and port, as Schneider labels panel cables.
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Port Number"],
  operation: {
    heading: "Siren Operation",
    paragraphs: ["Activation: Siren will sound while a page is active (UTI1 AUX contact programmed for paging)."],
  },
  notes: {
    heading: "Note:",
    paragraphs: ["Sirens shall be mounted 18\" below finished ceiling, or 7'-0\" AFF to center of device, unless otherwise noted."],
  },
};

const STROBE: PartSpec = {
  id: "STB",
  kind: "strobe",
  label: "IP Strobe",
  keyText: "Algo, SIP Strobe Light, PoE, 8128",
  productId: "Algo 8128",
  size: { w: 4.8, h: 4.8, d: 3 },
  mount: { heightIn: 86, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  codeBand: NFPA_STROBE,
  terminals: [RJ45],
  within: "BOX",
};

export const STROBE_V5: TypicalSpec = {
  code: "V5",
  title: "Paging Type V5 Detail",
  font: "arial",
  context: { kind: "av", ...PAGING, views: [{ mount: "wall", caption: "Recessed Wall Mounted - Interior", widthIn: 48 }], cableCallout: ["CAT6 Cable", "thru J-hooks or 3/4\" conduit"] },
  parts: [STROBE, backBox("BOX", "Double Gang Box", 86, { w: 4, h: 4, d: 2.5 })],
  cables: [cat6("A1", "To PoE Switch (By Others)", "STB-xx-yy", "STB")],
  avLines: [{ cable: "A1", drops: [{ part: "STB", lands: ["ETHERNET"] }], outlet: true }],
  labelLegend: AV_LEGEND,
  operation: {
    heading: "Strobe Operation",
    paragraphs: ["Activation: Strobe will flash on the alert pages set in the paging system. Not a fire alarm notification appliance."],
  },
  notes: {
    heading: "Note:",
    paragraphs: ["Strobe lens shall be wholly between 80\" and 96\" AFF."],
  },
};

const HORN_8186: PartSpec = {
  id: "HRN",
  kind: "horn",
  label: "IP Horn Speaker",
  keyText: "Algo, SIP Horn Speaker, PoE, 8186",
  productId: "Algo 8186",
  size: { w: 11, h: 6.6, d: 10.5 },
  mount: { heightIn: 98, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  terminals: [RJ45],
  within: "HBOX",
};

export const SPEAKER_STROBE_V6: TypicalSpec = {
  code: "V6",
  title: "Paging Type V6 Detail",
  font: "arial",
  context: { kind: "av", ...PAGING, views: [{ mount: "wall", caption: "Recessed Wall Mounted - Interior", widthIn: 48 }], cableCallout: ["CAT6 Cables (2)", "thru J-hooks or 3/4\" conduit"] },
  parts: [
    HORN_8186,
    { ...STROBE, mount: { heightIn: 84, ref: "floor" }, within: "SBOX" },
    backBox("HBOX", "Double Gang Box", 98, { w: 4, h: 4, d: 2.5 }),
    backBox("SBOX", "Double Gang Box", 84, { w: 4, h: 4, d: 2.5 }),
  ],
  cables: [cat6("A1", "To PoE Switch (By Others)", "HRN-xx-yy", "HRN"), cat6("A2", "To PoE Switch (By Others)", "STB-xx-yy", "STB")],
  avLines: [
    { cable: "A1", drops: [{ part: "HRN", lands: ["ETHERNET"] }], outlet: true },
    { cable: "A2", drops: [{ part: "STB", lands: ["ETHERNET"] }], outlet: true },
  ],
  labelLegend: AV_LEGEND,
  operation: {
    heading: "Horn and Strobe Operation",
    paragraphs: ["Activation: Horn will sound pages and the strobe will flash on the alert pages set in the paging system."],
  },
  notes: {
    heading: "Note:",
    paragraphs: ["Strobe lens shall be wholly between 80\" and 96\" AFF."],
  },
};
