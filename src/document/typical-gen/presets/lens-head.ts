import type { PartSpec, TypicalSpec } from "../types.ts";
import { AL400, ATS_INTEGRATOR, LENS_CAB as LENS_CAB_BESIDE, LENS_CAB_KEYED as LENS_CAB, dialer, fuseBlock, io1522 } from "./lens-parts.ts";
import { LENS_LEGEND, ROOM, cable, inner, jump, landed } from "./lens-kit.ts";

/**
 * LENS IP head-end details (docs/reference/lens-design.md 7, T7 to T9): X7
 * the backup dialer, X8 the ATS signboard integrator, X9 the power supervision.
 * The "AC Power and Battery" I/O module reads the supply's two fail relays and
 * drives the ATS integrator (relay 1) and the dialer (relay 2).
 */

/**
 * The LENS IP cabinet's boards as EDC's demo wall has them (lens-demo-wall.md
 * 2): supply and fuse block on top, the Fusion server and the two I/O modules
 * on the DIN rail, the dialer, the 9 Ah battery at the bottom. Sizes from the
 * makers' sheets (Fusion server 4.6 x 4.4 in, Singlewire). Each detail draws
 * its own parts bold, the rest thin.
 */
const HEAD_LAYOUT = [
  [{ part: "PSU", words: "AL400ULXB2", w: 9, h: 4.5 }, { part: "FB", words: "D-1384", w: 4.5, h: 3 }],
  [{ words: "Fusion Server", w: 4.6, h: 4.4 }, { part: "IO1", words: "IP-1522LR #1", w: 3.5, h: 4.4 }, { words: "IP-1522LR #2", w: 3.5, h: 4.4 }],
  [{ part: "DLR", words: "K-202-DVA", w: 6, h: 4.5 }],
  [{ words: "12 V 9 Ah Battery", w: 6, h: 3.7 }],
];
const HEAD_VIEW = { mount: "cabinet" as const, caption: "LENS IP Head End - Front Elevation, Door Removed", widthIn: 60, layout: HEAD_LAYOUT };
const HEAD_LEGEND = ["Cable Label:", "yy-Cabinet Number", "zz-Device Number"];

export const LENS_X7: TypicalSpec = landed({
  code: "X7",
  title: "LENS Type X7 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [HEAD_VIEW] },
  deviceOrder: ["IO1", "DLR", "FB"],
  parts: [LENS_CAB, io1522("IO1", "AC Power and Battery", ["2C", "2NO"]), dialer(["IN1", "GND", "TELCO", "DC"]), fuseBlock([4])],
  cables: [
    { ...inner("TRG", ["Red", "Black"]), code: "E1", tickText: undefined },
    { id: "TEL", code: "", tickText: "RJ11 Line Cord", home: "From POTS Line or ATA FXS Port (By Others)", plugTo: "DLR", conductors: [] },
    { id: "DCP", code: "", tickText: "12 VDC Barrel Cord", from: "FB", plugTo: "DLR", inRack: true, conductors: [] },
  ],
  avLines: [
    { cable: "TRG", from: { part: "IO1", lands: ["2C", "2NO"] }, drops: [{ part: "DLR", lands: ["IN1", "GND"] }] },
    { cable: "TEL", drops: [{ part: "DLR", lands: ["TELCO"] }] },
    { cable: "DCP", from: { part: "FB", lands: ["V4+"] }, drops: [{ part: "DLR", lands: ["DC"] }] },
  ],
  labelLegend: HEAD_LEGEND,
  operation: { heading: "Backup Police Call", paragraphs: ["On a lockdown, InformaCast calls 911 and local dispatch. Relay 2 of the \"AC Power and Battery\" module also closes the dialer's IN1, and the dialer calls police on its own phone line in case the InformaCast call fails."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Every LENS job needs a path from each lockdown button to police (Alyssa's Law). This dialer is the second path.",
      "2. The dialer needs a live POTS line or an ATA FXS port. Program up to 7 numbers and a 1-minute message on IN1.",
      "3. Optional: a second relay to RES and GND stops the calls on Reset.",
    ],
  },
});

const ADAPTER: PartSpec = {
  id: "ADP", kind: "powerSupply", label: "Plug-In Adapter", nameLines: ["Plug-In Adapter, 9 VDC", "(Supplied with the Integrator)"], productId: "American Time 9 VDC adapter",
  keyed: false, size: { w: 2.5, h: 3, d: 2 }, mount: { heightIn: 18, ref: "floor" }, slot: "backboard", face: "both", role: "remote",
  terminals: [{ name: "OUT", text: "9 VDC Cord", jack: "cord", role: "source+" }, { name: "Plug", text: "120 VAC Plug", jack: "cord", role: "mains" }],
};

export const LENS_X8: TypicalSpec = landed({
  code: "X8",
  title: "LENS Type X8 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [{ ...HEAD_VIEW, parts: ["CAB", "ATSI"] }] },
  deviceOrder: ["IO1", "ATSI", "ADP"],
  // The ATS Device is the integrator, not the cabinet it sits beside (job 127 gap 5: the BOM row read "LENS IP").
  leadPart: "ATSI",
  // The cabinet is drawn for where the integrator hangs, not keyed: the LENS IP Device buys it, not each ATS.
  parts: [LENS_CAB_BESIDE, io1522("IO1", "AC Power and Battery", ["1C", "1NO"]), ATS_INTEGRATOR, ADAPTER],
  cables: [
    cable("ATS", "E2", ["Red", "Black"], { label: "ATS-yy-zz" }),
    { id: "NET", code: "A1", label: "ATS-yy-zz", home: "To Network Switch, Non-PoE Port (By Others)", plugTo: "ATSI", conductors: [] },
    { id: "DC", code: "", tickText: "9 VDC Cord", from: "ADP", plugTo: "ATSI", conductors: [] },
    { id: "AC", code: "", tickText: "Line Cord", home: "To 120 VAC Receptacle", conductors: [] },
  ],
  avLines: [
    { cable: "ATS", from: { part: "IO1", lands: ["1C", "1NO"] }, drops: [{ part: "ATSI", lands: ["IN1 A", "IN1 B"] }] },
    { cable: "NET", drops: [{ part: "ATSI", lands: ["ETH"] }] },
    { cable: "DC", from: { part: "ADP", lands: ["OUT"] }, drops: [{ part: "ATSI", lands: ["DC"] }] },
    { cable: "AC", drops: [{ part: "ADP", lands: ["Plug"] }] },
  ],
  labelLegend: HEAD_LEGEND,
  operation: { heading: "Signboard Operation", paragraphs: ["Relay 1 of the \"AC Power and Battery\" module closes Input 1 of the EverAlert Integrator, which shows the lockdown message on every ATS signboard over Wi-Fi."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Keep the 18/2 (E2) from the relay to Input 1 at 15 ft or less: mount the integrator beside the LENS cabinet (American Time).",
      "2. Never land a lockdown station's LED wires on the integrator.",
      "3. Each signboard needs Wi-Fi and a 120 VAC outlet behind it, by others.",
    ],
  },
});

export const LENS_X9: TypicalSpec = landed({
  code: "X9",
  title: "LENS Type X9 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [HEAD_VIEW] },
  deviceOrder: ["PSU", "IO1"],
  parts: [LENS_CAB, AL400, io1522("IO1", "AC Power and Battery", ["Vout", "Gnd", "In1+", "In1-", "In2+", "In2-"])],
  cables: [{ ...inner("SUP", ["Red", "White", "Green", "Black"]), code: "S2", tickText: undefined }],
  avLines: [{ cable: "SUP", from: { part: "PSU", lands: ["RL2 C", "RL2 NC", "RL3 NC", "RL3 C"] }, drops: [{ part: "IO1", lands: ["Vout", "In1+", "In2+", "Vout"] }] }],
  jumpers: [jump("IO1", "Gnd", "IO1", "In1-"), jump("IO1", "In1-", "IO1", "In2-")],
  labelLegend: HEAD_LEGEND,
  operation: { heading: "Power Supervision", paragraphs: ["The supply's AC fail (RL2) and battery fail (RL3) relays hold In1 and In2 closed while power is good. A fault opens the input, and InformaCast emails and texts the school and EDC."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Wire C and NC, so a fault or a cut wire opens the input (fail-safe).",
      "2. Wet both inputs from Vout; jumper Gnd to In1− and In2−.",
      "3. Battery: 12 V 9 Ah. LENS is not a listed ECS: plan 4 hours standby and 15 minutes of strobes, and say so on the sheet.",
      "4. The whole cabinet takes about 8 minutes 30 seconds to start after a power cycle; the Fusion server about 6.",
    ],
  },
});
