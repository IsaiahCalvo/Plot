import type { PartSpec, Terminal, TypicalSpec } from "../types.ts";
import { AV_LEGEND, RJ45, backBox, cat6 } from "./av-parts.ts";

/**
 * Axis network audio (blind test set 11 job 02, Worcester's four schools: bid pages 60 to 66 and Addendum 3). Every
 * device is PoE on its own CAT 6 home run; no amplifier, no 70 V line. Figures from Axis's datasheets (axis.com, 2026):
 * - AXIS C1710 Network Display Speaker (02959-001): "Power over Ethernet (PoE) 802.3at Class 4 / 802.3bt Class 6",
 *   110/103 dB SPL (PoE6/PoE4), 8.8 in LCD, 405 x 283 x 107 mm, IP40 (indoor), wall mount included, a "4-pin 2.5 mm
 *   terminal block for 2x supervised configurable I/Os", "Optional accessories: AXIS C8310 Volume Controller".
 * - AXIS C8310 Volume Controller (02741-001): "Power is supplied from the device that the AXIS C8310 is connected to
 *   (12 V DC, max 0.6 W)", a "4-pin 2.5 mm terminal block (connected to a network audio device)", 114 x 93 x 15 mm,
 *   "Recessed-mounted in single gangbox". Axis's help page: it lands on the host's I/O, "pins 1-4 (GND, 12V, I/O, and
 *   I/O)", and those I/Os then serve nothing else.
 * - AXIS C1720 Network Display Speaker, the mini display (02960-001): 802.3at Class 4 / 802.3bt Class 6, 160 x 462 x
 *   156 mm, IP40, dual-sided for corridors; "AXIS TC1604 Wall Mount" or "AXIS TC1605 Ceiling Mount", sold apart.
 * - AXIS D4200-VE Network Strobe Speaker (02930-001): "PoE IEEE 802.3at Type 2 Class 4, typical 3.55 W, max 25.5 W",
 *   IP66, NEMA 4X, IK09, -40 to 55 C; a bracket with holes for single-gang, double-gang, 4 in square and 4 in octagon
 *   boxes; optional AXIS TD4802-E weathershield (03007-001), which the bid puts on every outdoor unit.
 * Worcester wires each C8310 "from an output on the display speaker to an input on the volume controller", mounted
 * "at light switch height directly below the display speaker" (Addendum 3 Q21): no home run of its own.
 */

/** Axis's 4-pin I/O block as the C1710, C1720 and D4200-VE print it: pin 1 DC ground, pin 2 12 V DC out, pins 3 and 4 I/O. */
const AXIS_IO: Terminal[] = [
  { name: "GND", text: "1 GND", role: "source-", blockStart: true, strip: "I/O" },
  { name: "12V", text: "2 12V", role: "source+" },
  { name: "IO1", text: "3 I/O 1", role: "signal" },
  { name: "IO2", text: "4 I/O 2", role: "signal" },
];

const C1710: PartSpec = {
  id: "SPK", kind: "speaker", label: "Network Display Speaker", nameLines: ["Network Display Speaker", "(AXIS C1710)"],
  keyText: "Axis, Network Display Speaker, 8.8 in Display, PoE Class 4, C1710 (02959-001)", productId: "Axis C1710",
  size: { w: 11.1, h: 15.9, d: 4.2 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  poe: { class: 4, watts: 25.5 },
  terminals: [RJ45, ...AXIS_IO],
  within: "BOX",
};

const C8310: PartSpec = {
  id: "VC", kind: "attenuator", label: "Volume Controller", nameLines: ["Volume Controller", "(AXIS C8310)"],
  keyText: "Axis, Network Audio Volume Controller, Powered from its Speaker, C8310 (02741-001)", productId: "Axis C8310",
  size: { w: 3.7, h: 4.5, d: 0.6 }, mount: { heightIn: 48, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  // Axis help: "pins 1-4 (GND, 12V, I/O, and I/O)". It draws its 0.6 W from the speaker's 12 V pin.
  terminals: [{ name: "GND", text: "GND", role: "power-" }, { name: "12V", text: "12V", role: "power+" }, { name: "IO1", text: "I/O", role: "signal" }, { name: "IO2", text: "I/O", role: "signal" }],
  within: "VBOX",
  drawMa: 50,
};

/**
 * The volume controller's run from its speaker: four conductors of one CAT 6, pin for pin (Addendum 3 Q21). Its own
 * code, U8 (cable-types.ts): as U2 it printed and was bought as "Call Switch CAN Bus" (round 2 bug B1).
 */
const VC_RUN = {
  id: "U8", code: "U8", label: "VC-xx-yy", tickText: "CAT6",
  conductors: [
    { color: "Blue", to: [] },
    { color: "White/Blue", to: [] },
    { color: "Orange", to: [] },
    { color: "White/Orange", to: [] },
  ],
};

export const AXIS_DISPLAY_V42: TypicalSpec = {
  code: "V42",
  title: "Paging Type V42 Detail",
  subtitle: "Network Display Speaker with Volume Controller (Axis)",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "wall", caption: "Wall Mounted - Interior", widthIn: 48 }], cableCallout: ["CAT6 Cable", "thru J-hooks or 3/4\" conduit"] },
  parts: [C1710, C8310, backBox("BOX", "Wall Outlet Box", 96), backBox("VBOX", "Single Gang Box", 48, { w: 2, h: 3, d: 2.5 })],
  cables: [cat6("A1", "To PoE+ Switch (By Others)", "SPK-xx-yy", "SPK"), VC_RUN],
  avLines: [
    { cable: "A1", drops: [{ part: "SPK", lands: ["ETHERNET"] }], outlet: true },
    { cable: "U8", from: { part: "SPK", lands: ["GND", "12V", "IO1", "IO2"] }, drops: [{ part: "VC", lands: ["GND", "12V", "IO1", "IO2"] }] },
  ],
  labelLegend: AV_LEGEND,
  operation: { heading: "Display Speaker", paragraphs: ["The speaker plays pages, bells and music, and its display shows the time and text messages. The volume controller under it sets this room's level."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One CAT6 home run to an IEEE 802.3at (PoE+) port. Budget 25.5 W at the switch; a PoE Class 6 port gives full volume and brightness.",
      "2. The volume controller takes no home run: run 4 conductors of one CAT6 from the speaker's I/O block, pin for pin (1 GND, 2 12V, 3 I/O, 4 I/O). The speaker powers it.",
      "3. Speaker shall be mounted {SPK} AFF to center on its wall mount, and the volume controller {VC} AFF directly below it, unless otherwise noted.",
      "4. Set the speaker's I/O for the volume controller in the speaker's settings; those I/Os then serve nothing else.",
    ],
  },
};

const C1720: PartSpec = {
  id: "SPK", kind: "speaker", label: "Network Mini Display Speaker", nameLines: ["Network Mini Display Speaker", "(AXIS C1720)"],
  keyText: "Axis, Network Mini Display Speaker, Dual-Sided, PoE Class 4, C1720 (02960-001)", productId: "Axis C1720",
  size: { w: 18.2, h: 6.1, d: 6.3 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  poe: { class: 4, watts: 25.5 },
  terminals: [RJ45],
  within: "BOX",
};
const TC1604: PartSpec = {
  id: "MNT", kind: "mountKit", label: "Wall Mount", keyText: "Axis, Wall Mount for C1720, TC1604 (03185-001)", productId: "Axis TC1604",
  size: { w: 6.3, h: 6.1, d: 4 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", terminals: [], within: "BOX",
};

export const AXIS_MINI_DISPLAY_V43: TypicalSpec = {
  code: "V43",
  title: "Paging Type V43 Detail",
  subtitle: "Network Mini Display Speaker (Axis)",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "wall", caption: "Wall Mounted - Interior Corridor", widthIn: 48, parts: ["SPK", "BOX"] }], cableCallout: ["CAT6 Cable", "thru J-hooks or 3/4\" conduit"] },
  parts: [C1720, TC1604, backBox("BOX", "Wall Outlet Box", 96)],
  cables: [cat6("A1", "To PoE+ Switch (By Others)", "SPK-xx-yy", "SPK")],
  avLines: [{ cable: "A1", drops: [{ part: "SPK", lands: ["ETHERNET"] }], outlet: true }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One CAT6 home run to an IEEE 802.3at (PoE+) port. Budget 25.5 W at the switch.",
      "2. The display reads from both sides: hang it across the corridor. In a hall with a hard ceiling, swap the TC1604 wall mount for the AXIS TC1605 ceiling mount (03186-001).",
      "3. Speaker shall be mounted {SPK} AFF to center, unless otherwise noted.",
    ],
  },
};

const D4200: PartSpec = {
  id: "SPK", kind: "speaker", label: "Network Strobe Speaker", nameLines: ["Network Strobe Speaker", "(AXIS D4200-VE)"],
  keyText: "Axis, Network Strobe Speaker, IP66, PoE Class 4, D4200-VE (02930-001)", productId: "Axis D4200-VE",
  size: { w: 7.2, h: 7.2, d: 5.7 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  poe: { class: 4, watts: 25.5 },
  terminals: [RJ45],
  within: "BOX",
};

export const AXIS_STROBE_SPEAKER_V44: TypicalSpec = {
  code: "V44",
  title: "Paging Type V44 Detail",
  subtitle: "Network Strobe Speaker (Axis)",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "outdoor", caption: "Wall Mounted - Interior or Exterior", widthIn: 48, parts: ["SPK", "BOX"] }], cableCallout: ["CAT6 Cable", "thru J-hooks or 3/4\" conduit"] },
  parts: [D4200, backBox("BOX", "4\" Square Box", 96, { w: 4, h: 4, d: 2.125 }, "weatherBox")],
  cables: [cat6("A1", "To PoE+ Switch (By Others)", "SPK-xx-yy", "SPK")],
  avLines: [{ cable: "A1", drops: [{ part: "SPK", lands: ["ETHERNET"] }], outlet: true }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One CAT6 home run to an IEEE 802.3at (PoE+) port. Budget 25.5 W at the switch.",
      "2. Mount the bracket on a single gang, double gang, 4\" square or 4\" octagon box. Outside, add the AXIS TD4802-E weathershield (03007-001), sleeve and seal the wall, and use an IP66 box.",
      "3. Strobe speaker shall be mounted {SPK} AFF to center, unless otherwise noted. It is not a fire alarm notification appliance.",
    ],
  },
};


/**
 * AXIS C6110 Network Paging Console (02709-001) with the AXIS TC6901 Gooseneck Microphone (02789-001): Worcester puts 2 in
 * each school's offices (blind test set 11 job 02, parts list bid page 64; "Connection requires a new CAT6 network run",
 * "The AXIS TC6901 Gooseneck Microphone will be installed on this unit per Axis documentation", bid page 67). Axis's
 * C6110 datasheet (2026): "Power over Ethernet (PoE) IEEE 802.3af/802.3at Type 1 Class 3 (max 12.95 W)", RJ45, "XLR input
 * for AXIS TC6901 Gooseneck Microphone", a "6-pin 2.5 mm terminal block for 2x configurable I/Os", 67 x 295 x 132 mm,
 * "Desk or wall mount". Round 2 gap G1: the consoles sat on Bogen's V41 detail. Drawn as V41 is: on the desk, the jack
 * in a box under it.
 */
const C6110: PartSpec = {
  id: "CON", kind: "other", label: "Network Paging Console", nameLines: ["Network Paging Console", "(AXIS C6110, PoE)"],
  keyText: "Axis, Network Paging Console, Desk or Wall Mount, PoE Class 3, C6110 (02709-001)", productId: "Axis C6110",
  // 295 x 67 x 132 mm. Drawn 4 in deep, as V41's station is: it stands on the desk, so the wall protrusion check (which
  // reads it as a wall part) holds; it is never dimensioned.
  size: { w: 11.6, h: 2.6, d: 4 }, mount: { heightIn: 30, ref: "floor" }, slot: "wall", face: "both",
  poe: { class: 3, watts: 12.95 },
  terminals: [RJ45],
  within: "BOX",
};
const TC6901: PartSpec = {
  id: "MIC", kind: "microphone", label: "Gooseneck Microphone", keyText: "Axis, Gooseneck Microphone for C6110, XLR, TC6901 (02789-001)", productId: "Axis TC6901",
  size: { w: 1, h: 2.6, d: 1 }, mount: { heightIn: 30, ref: "floor" }, slot: "wall", face: "both", terminals: [], within: "BOX",
};

export const AXIS_CONSOLE_V49: TypicalSpec = {
  code: "V49",
  title: "Paging Type V49 Detail",
  subtitle: "Network Paging Console with Gooseneck Microphone (Axis)",
  font: "arial",
  context: {
    kind: "av", ceilingIn: 108, plenumIn: 24,
    views: [{ mount: "wall", on: "deskMic", caption: "On the Desk or Counter - Section", widthIn: 36, parts: ["CON", "BOX"] }],
    cableCallout: ["CAT6 Cable", "thru J-hooks or 3/4\" conduit"],
  },
  parts: [C6110, TC6901, backBox("BOX", "Single Gang Box", 18, { w: 2.25, h: 4, d: 2.125 })],
  cables: [cat6("A1", "To PoE Switch (By Others)", "PC-xx-yy", "CON")],
  avLines: [{ cable: "A1", drops: [{ part: "CON", lands: ["ETHERNET"] }], outlet: true }],
  labelLegend: AV_LEGEND,
  operation: { heading: "Paging Console", paragraphs: ["Pick a zone or All Call on the console, press the talk button and speak into the gooseneck."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One CAT6 home run to an IEEE 802.3af or 802.3at port. Budget 12.95 W (PoE Class 3) at the switch.",
      "2. Plug the TC6901 gooseneck into the console's XLR input. Set the console on the desk, or hang it on the wall.",
      "3. Data outlet box shall be mounted {BOX} AFF to center, under the desk, unless otherwise noted.",
    ],
  },
};

/** In the library since fix 175 (owner OK 2026-12-02): job 02 parts list (bid pages 60 to 66) and Addendum 3; the console since fix 180. */
export const AXIS_AUDIO_TYPICALS: readonly TypicalSpec[] = [AXIS_DISPLAY_V42, AXIS_MINI_DISPLAY_V43, AXIS_STROBE_SPEAKER_V44, AXIS_CONSOLE_V49];
