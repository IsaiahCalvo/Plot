import type { PartSpec, TypicalSpec } from "../types.ts";
import { AV_LEGEND, RJ45, backBox, cat6 } from "./av-parts.ts";
import { CALL_SWITCH } from "./av-ip.ts";

/**
 * In the library since the owner's OK of 2026-12-02 (av-index.ts).
 *
 * Nyquist on an old school's speaker boxes (blind test set 9 job 02, Baxter ES: the engineer keeps the classrooms'
 * existing speaker back boxes and puts an IP speaker and its call switch on them; some call switches stand alone, and
 * the gym and corridors want a vandal-resistant one). Plot had only the Nyquist wall speaker (V8, V33) and ceiling
 * speaker (V7, V34), each in a new box. Makers' facts:
 * - Bogen NQ-GA10P (spec sheet 750-00020): turns "any low-impedance analog speaker" into a Nyquist IP endpoint;
 *   "Low-impedance (8 ohm) speaker output", 10 W RMS, 802.3af PoE (or a PS4815W 48 VDC supply), "In-wall,
 *   in-ceiling, shelf, or device mountable", UL 2043 plenum-rated, slotted mounting flanges. Its CAN block prints
 *   "5V CH CL G" and takes the NQ-E7020 digital call switch; it also takes an analog call switch (Bogen CA15C or
 *   equivalent). One SPDT relay, 2 A. Bogen prints no size: Plot draws it about 6 x 6 x 2 in, and never dimensions it.
 * - Bogen S86: an 8 in cone with no transformer (the transformer and grille are "sold separately"), on the module's
 *   8 ohm output.
 * - Bogen NQ-E7020 (750-00027): CAN Bus 2.0, decora plate, 1.54 x 4.2 x 1.15 in, single gang box; Bogen sells no
 *   vandal-resistant plate for it.
 * - AtlasIED VPB-1A (atlasied.com/vpb-1a): "Vandal Proof Plate Mounted Call Switch", 11-gauge stainless steel plate,
 *   heavy-duty momentary push-button, single pole, single throw, normally open (a dry contact), 4-1/2 x 2-2/3 x
 *   1-3/8 in, 5 in leads. It lands on the speaker module's analog call switch input on an 18/2 (U3).
 */

const GA10P: PartSpec = {
  id: "IPM", kind: "amplifier", label: "IP Speaker Module", nameLines: ["IP Speaker Module", "(Bogen NQ-GA10P, PoE)"],
  keyText: "Bogen Nyquist, 10 W PoE IP Speaker Module, NQ-GA10P", productId: "Bogen NQ-GA10P",
  // On the back of the kept box, above the ceiling ("device mountable", slotted flanges).
  size: { w: 6, h: 2, d: 6 }, mount: { heightIn: -10, ref: "ceiling" }, slot: "ceiling", face: "both",
  poe: { class: 0, watts: 15.4 },
  // RJ45, the CAN block as the spec sheet prints it ("5V CH CL G"), the 8 ohm speaker output, then the analog call switch input.
  terminals: [RJ45, { name: "5V", role: "source+" }, { name: "CH", role: "signal" }, { name: "CL", role: "signal" }, { name: "G", role: "source-" }, { name: "SPK+", role: "signal" }, { name: "SPK-", role: "signal" }, { name: "CALL", role: "signal" }, { name: "CALL G", role: "signal" }],
  within: "SBOX",
};

const S86: PartSpec = {
  id: "SPK", kind: "speaker", label: "8 in Speaker, 8 Ω", nameLines: ["8 in Speaker, 8 Ω", "(Bogen S86, No Transformer)"],
  keyText: "Bogen, 8 in Cone Speaker, No Transformer, Grille to Fit the Existing Back Box, S86", productId: "Bogen S86",
  size: { w: 12.5, h: 3.25, d: 12.5 }, mount: { heightIn: 0, ref: "ceiling" }, slot: "ceiling", face: "both",
  terminals: [{ name: "+", role: "signal" }, { name: "-", role: "signal" }],
  within: "SBOX",
};

// Drawn as the speaker's back can in the ceiling section, as the room's old speaker hung in it.
const EXISTING_BOX: PartSpec = { ...backBox("SBOX", "Existing Back Box", 0, { w: 10, h: 4, d: 10 }), art: "backCan", mount: { heightIn: -2, ref: "ceiling" }, slot: "ceiling", existing: true };
const CBOX = backBox("CBOX", "Single Gang Box", 44, { w: 2, h: 3, d: 2.5 });

const CAN_LEG = {
  id: "U2", code: "U2", label: "CS-xx-yy",
  conductors: [{ color: "Blue", to: [] }, { color: "White/Blue", to: [] }, { color: "Orange", to: [] }, { color: "White/Orange", to: [] }],
};

export const IP_RETROFIT_V38: TypicalSpec = {
  code: "V38",
  title: "Paging Type V38 Detail",
  subtitle: "IP Speaker Module on Existing Back Box",
  font: "arial",
  context: {
    kind: "av", ceilingIn: 108, plenumIn: 24,
    views: [
      { mount: "hardLid", caption: "Ceiling Speaker - Existing Back Box", parts: ["SPK", "IPM", "SBOX"] },
      { mount: "wall", caption: "Call Switch - Interior Wall", widthIn: 48, parts: ["CS", "CBOX"] },
    ],
    cableCallout: ["CAT6 Cable", "thru J-hooks or 3/4\" conduit"],
  } as TypicalSpec["context"],
  parts: [S86, GA10P, EXISTING_BOX, CALL_SWITCH, CBOX],
  cables: [
    cat6("A1", "To PoE Switch (By Others)", "SPK-xx-yy", "IPM"),
    { id: "SPKR", code: "", inBox: true, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
    CAN_LEG,
  ],
  avLines: [
    { cable: "A1", drops: [{ part: "IPM", lands: ["ETHERNET"] }] },
    { cable: "SPKR", from: { part: "IPM", lands: ["SPK+", "SPK-"] }, drops: [{ part: "SPK", lands: ["+", "-"] }] },
    { cable: "U2", from: { part: "IPM", lands: ["CH", "CL", "5V", "G"] }, drops: [{ part: "CS", lands: ["CH", "CL", "5V", "GND"] }] },
  ],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Reuse the existing speaker back box. Take out the old speaker and transformer; mount the module on its flanges on the back of the box and the new 8 in speaker and grille on the box.",
      "2. Speaker on the module's 8 Ω output: no 70 V line, no tap. Set the speaker's zone in the Nyquist server.",
      "3. Call switch cable U2 from the module's CAN block to the switch: CH to CH and CL to CL on one twisted pair; 5V and G to 5V and GND on another. Termination switch ON at the last call switch.",
      "4. Call switch shall be mounted {CS} AFF to center of device, beside the classroom door, unless otherwise noted.",
    ],
  },
};

/** V39: the Nyquist call switch alone, on the CAN bus of a speaker drawn on its own Typical (V8, V34 or V38). */
export const CALL_SWITCH_V39: TypicalSpec = {
  code: "V39",
  title: "Paging Type V39 Detail",
  subtitle: "Call Switch Alone (Nyquist)",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "wall", caption: "Call Switch - Interior Wall", widthIn: 48 }], cableCallout: ["Call Switch Cable (U2)", "in the wall to the speaker"] },
  parts: [CALL_SWITCH, CBOX],
  cables: [{ ...CAN_LEG, home: "To Room Speaker CAN Block (5 VDC)" }],
  avLines: [{ cable: "U2", drops: [{ part: "CS", lands: ["CH", "CL", "5V", "GND"] }] }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Call switch cable U2 to the CAN block of the room's IP speaker: CH and CL on one twisted pair; 5V and GND on another. 24 AWG solid copper.",
      "2. Termination switch ON at the last call switch on the bus, OFF at the others. Set the switch in the Nyquist server.",
      "3. Call switch shall be mounted {CS} AFF to center of device, beside the door, unless otherwise noted.",
    ],
  },
};

const VANDAL_SWITCH: PartSpec = {
  id: "CS", kind: "callSwitch", label: "Vandal-Resistant Call Switch", nameLines: ["Vandal-Resistant Call Switch", "(AtlasIED VPB-1A)"],
  keyText: "AtlasIED, Vandal Proof Plate Mounted Call Switch, Stainless Steel, Momentary N.O., Rated 3 A at 120 VAC, VPB-1A", productId: "AtlasIED VPB-1A",
  size: { w: 2.67, h: 4.5, d: 1.375 }, mount: { heightIn: 44, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  // Momentary, single pole, single throw, normally open, on 5 in leads (AtlasIED VPB-1A page).
  terminals: [{ name: "N.O.", role: "signal" }, { name: "C", role: "signal" }],
  within: "CBOX",
};

/** V40: a vandal-resistant call switch for a gym, corridor or locker room, a dry contact on the speaker module's call switch input. */
export const VANDAL_CALL_SWITCH_V40: TypicalSpec = {
  code: "V40",
  title: "Paging Type V40 Detail",
  subtitle: "Vandal-Resistant Call Switch",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "wall", caption: "Vandal-Resistant Call Switch - Wall", widthIn: 48 }], cableCallout: ["Call Switch Cable (U3)", "in the wall to the speaker"] },
  parts: [VANDAL_SWITCH, CBOX],
  cables: [{ id: "U3", code: "U3", label: "CS-xx-yy", home: "To IP Speaker Module, Call Switch Input", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] }],
  avLines: [{ cable: "U3", drops: [{ part: "CS", lands: ["N.O.", "C"] }] }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. 18/2 (U3) from the switch to the analog call switch input of the room's IP speaker module, NQ-GA10P. Dry contact: no power on the line.",
      "2. 11-gauge stainless steel plate with tamper-proof screws. Use it where a decora call switch would be broken: gym, locker room, corridor.",
      "3. Call switch shall be mounted {CS} AFF to center of device, unless otherwise noted.",
    ],
  },
};
