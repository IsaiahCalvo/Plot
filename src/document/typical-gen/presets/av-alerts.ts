import type { PartSpec, TypicalSpec } from "../types.ts";
import { AV_LEGEND, RJ45, backBox, cat6 } from "./av-parts.ts";
import { HEAD_RACK, uti1With } from "./av-head-parts.ts";

/**
 * Alerting devices: V4 siren (Edwards Adaptatone 5530M-24N5 on its own
 * 120 VAC, started by the head-end UTI1's AUX dry contact on its 24 V input
 * board, wired as Edwards' Figure 6, method 2), V5 strobe (Algo 8128, PoE)
 * and V6 horn and strobe (Algo 8186 over an Algo 8128). Mounting follows
 * Schneider's SEC-M01 M3 rule for local alarm devices; strobe lenses stay
 * inside NFPA 72's 80–96 in.
 */

/** NFPA 72 18.5.5: the whole wall strobe lens 80–96 in AFF. Each strobe gives its own lens height (spanIn). */
export const NFPA_STROBE = { minIn: 80, maxIn: 96, rule: "NFPA 72 wall strobe lens height" };

const PAGING = { ceilingIn: 108, plenumIn: 24 } as const;

/**
 * Edwards 5530M-24N5 Adaptatone (installation sheet P/N 3100006): 120 VAC,
 * 0.10 A standby and 0.36 A tone on; 8 7/8 x 13 x 8 1/4 in; the 24 V input
 * board's screws IN4, N, +VS, GND. A dry relay contact between IN4 and +VS
 * with N jumpered to GND starts the selected tone (Figure 6, method 2). The
 * signal box is screwed flat to the wall with the horn on top, and wires come
 * in by raceway through the 1/2" knockouts in its bottom (Figure 1, Wiring
 * step 1); the incoming 120 VAC is butt-spliced to the two black leads and
 * earth ground to the green/yellow lead in the box, tie-wrapped apart from
 * the signal leads (Wiring step 2, Figure 4).
 */
const SIREN: PartSpec = {
  id: "SIR",
  kind: "siren",
  label: "Siren",
  // The box is the whole siren; its IN4, N, +VS, GND screws are the 24 V input board's (named under them),
  // its BLACK, BLACK, GRN/YEL leads the main unit's power leads (Edwards Wiring step 2c, Figure 4).
  nameLines: ["Siren (Edwards 5530M-24N5)"],
  keyText: "Edwards Signaling, Adaptatone Multi-Tone Signal, 5530M-24N5",
  productId: "Edwards 5530M-24N5",
  size: { w: 8.875, h: 13, d: 8.25 },
  // SEC-M01 M3: 18" below finished ceiling (9'-0" here), so 7'-6" to center.
  mount: { heightIn: 90, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  terminals: [
    // +VS and GND: the input board's own supply, which the trigger contact closes onto IN4 (Edwards Figure 4).
    { name: "IN4", strip: "24 V INPUT BOARD", role: "signal" }, { name: "N", role: "signal" }, { name: "+VS", role: "source+" }, { name: "GND", role: "source-" },
    { name: "L1", text: "", lead: "BLACK", blockStart: true, role: "mains" }, { name: "L2", text: "", lead: "BLACK", role: "mains" }, { name: "EG", text: "", lead: "GRN/YEL", role: "ground" },
  ],
  showAllTerminals: true,
  within: "SBX",
};

/** The siren's own signal box (Edwards Figure 1): its cables end in it, so it is the dashed box in the wiring. */
const SIGNAL_BOX: PartSpec = {
  id: "SBX", kind: "mountKit", art: "signalBox", label: "Signal Box", productId: "Edwards 5530M-24N5 signal box", keyed: false,
  size: { w: 5.5, h: 7, d: 3.5 }, mount: { heightIn: 87, ref: "floor" }, slot: "wall", face: "both", terminals: [],
};

/** The head-end's UTI1 as V4 needs it: its AUX CONTACT strip. */
const UTI1_V4: PartSpec = { ...uti1With(["NC", "AUXCOM", "NO", "GS"]), keyed: false, role: "remote", nameLines: ["Universal Telephone Interface", "(Bogen UTI1, Type V10)"] };

export const SIREN_V4: TypicalSpec = {
  code: "V4",
  title: "Paging Type V4 Detail",
  font: "arial",
  context: {
    kind: "av",
    ...PAGING,
    views: [{ mount: "wall", caption: "Concrete Surface Wall Mounted - Interior", widthIn: 48, wall: "hatched" }],
  },
  // The UTI1 is the head-end's (Type V10): drawn in the wiring, not keyed here.
  parts: [SIREN, SIGNAL_BOX, UTI1_V4, HEAD_RACK],
  cables: [
    { id: "U3", code: "U3", label: "SIR-yy-zz", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
    { id: "PWR", code: "", home: "To 120 VAC Circuit (By Electrical Contractor)", conductors: [{ color: "Black", to: [] }, { color: "White", to: [] }, { color: "Green", to: [] }] },
  ],
  avLines: [
    { cable: "U3", from: { part: "UTI1", lands: ["AUXCOM", "NO"] }, drops: [{ part: "SIR", lands: ["IN4", "+VS"] }] },
    { cable: "PWR", drops: [{ part: "SIR", lands: ["L1", "L2", "EG"] }] },
  ],
  jumpers: [{ a: { part: "SIR", terminal: "N" }, b: { part: "SIR", terminal: "GND" } }],
  // The siren cable starts in the head-end rack: labelled by rack and port, as Schneider labels panel cables.
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Port Number"],
  operation: {
    heading: "Siren Operation",
    paragraphs: ["Activation: Siren will sound while the alert contact closes the UTI1 tone trigger. Voice pages do not sound the siren."],
  },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Sirens shall be mounted 18\" below finished ceiling, or 7'-0\" AFF to center of device, unless otherwise noted.",
      "2. UTI1: set the tone trigger to Tone Follow Contact (feature code 21). Enable the AUX contact for the tone trigger event only (override, page and night ring disabled), Event-Driven, No Delay.",
      "3. Siren power: 120 VAC, 0.36 A with the tone on, by Electrical Contractor, in its own raceway. Butt-splice the circuit to the two black leads and earth ground to the green/yellow lead; tie-wrap them apart from the signal leads. The AUX contact switches only the siren's 24 V input board.",
      "4. Jumper N to GND on the siren's input board. One siren per UTI1 AUX contact.",
    ],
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
  // Algo's 8128 sheet: 4.8 x 4.8 x 3 in, the lens filling the face, so the lens is 4.8 in high.
  codeBand: { ...NFPA_STROBE, spanIn: 4.8 },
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
    heading: "Notes:",
    paragraphs: ["1. Strobe lens shall be wholly between 80\" and 96\" AFF.", "2. Strobe shall be mounted {STB} AFF to center of device, unless otherwise noted."],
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
    heading: "Notes:",
    paragraphs: ["1. Strobe lens shall be wholly between 80\" and 96\" AFF.", "2. Horn shall be mounted {HRN} and strobe {STB} AFF to center of device, unless otherwise noted."],
  },
};
