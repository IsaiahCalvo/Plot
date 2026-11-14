import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { NQ_RACK, E7010, nqAmp } from "./av-nyquist-parts.ts";

/**
 * V17, EDC's default paging head end (2026-10-02): a Bogen Nyquist C4000 in a
 * 10U wall cabinet, on the school's existing 70 V speaker wire. Parts as on
 * EDC's quotes (docs/reference/paging-design.md 0 and 4a): NQ-SYSCTRL, the
 * C4000 bundle by zone count, NQ-E7010, NQ-P0100, NQ-A4060-G2 amps, a DDU250
 * desk mic, a Grandstream HT813 phone tie-in, a TL-SG1016PE switch and a UPS.
 */

const shelf = (p: Omit<PartSpec, "mount" | "slot" | "face" | "within" | "kind" | "terminals"> & { terminals?: PartSpec["terminals"]; kind?: PartSpec["kind"] }, heightIn: number): PartSpec => ({
  kind: "other", mount: { heightIn, ref: "floor" }, slot: "backboard", face: "both", within: "RACK", terminals: [], ...p,
});
const ETH = { name: "ETH", text: "RJ45", jack: "rj45" as const, role: "data" as const };

const SW: PartSpec = shelf({
  id: "SW", kind: "networkSwitch", label: "PoE Switch", nameLines: ["16-Port Switch, 8 PoE+", "(TP-Link TL-SG1016PE)"], keyText: "TP-Link, 16-Port Switch, 8 PoE+ Ports, TL-SG1016PE", productId: "TP-Link TL-SG1016PE",
  size: { w: 19, h: 1.75, d: 8 }, terminals: [1, 2, 3, 4, 5, 6].map((n) => ({ name: `P${n}`, text: `Port ${n}`, jack: "rj45" as const, role: "data" as const })),
}, 60);
const CTRL = shelf({ id: "CTRL", label: "System Controller", nameLines: ["Nyquist System Controller", "(Bogen NQ-SYSCTRL, C4000)"], keyText: "Bogen, Nyquist System Controller with C4000 Bundle, NQ-SYSCTRL", productId: "Bogen NQ-SYSCTRL", size: { w: 8.5, h: 1.75, d: 8 }, terminals: [ETH] }, 56);
const PRE = shelf({ id: "PRE", label: "Matrix Mixer Preamp", nameLines: ["Matrix Mixer Preamp", "(Bogen NQ-P0100)"], keyText: "Bogen, Nyquist 4-Channel Matrix Mixer Preamp, NQ-P0100", productId: "Bogen NQ-P0100", size: { w: 8.5, h: 1.75, d: 8 }, terminals: [ETH] }, 52);
const ATA = shelf({ id: "ATA", label: "Phone Tie-In ATA", nameLines: ["ATA, FXS + FXO", "(Grandstream HT813)"], keyText: "Grandstream, ATA, 1 FXS + 1 FXO, HT813", productId: "Grandstream HT813", size: { w: 5, h: 1.25, d: 4 }, terminals: [ETH, { name: "FXO", text: "FXO", jack: "rj11", role: "data" }] }, 48);
const MIC: PartSpec = {
  id: "MIC", kind: "other", label: "Desk Paging Microphone", nameLines: ["Desk Paging Microphone", "(Bogen DDU250, at the Office)"], keyText: "Bogen, Desk Paging Microphone, DDU250", productId: "Bogen DDU250",
  size: { w: 5, h: 2, d: 6 }, mount: { heightIn: 30, ref: "floor" }, slot: "backboard", face: "both", role: "remote", keyed: true,
  terminals: [{ name: "OUT", text: "XLR", jack: "xlr", role: "audioOut" }],
};
const IO: PartSpec = { ...E7010, terminals: [...E7010.terminals, { ...ETH, blockStart: true }], mount: { heightIn: 44, ref: "floor" } };
const AMP: PartSpec = { ...nqAmp(false), mount: { heightIn: 38, ref: "floor" } };
// EDC's own 1500 VA UPS, as its calculators buy it beside a Nyquist head end (Lavallette, hub job 131 gap 4: the row read TBD TBD).
const UPS = shelf({ id: "UPS", kind: "ups", label: "UPS", keyText: "EDC, 1500 VA UPS on a Wall Shelf, LENSUPS1500", productId: "EDC LENSUPS1500", size: { w: 17, h: 3.5, d: 15 }, byOthers: false }, 18);

const patch = (id: string, port: string, to: string): { cable: CableSpec; line: { cable: string; from: { part: string; lands: string[] }; drops: { part: string; lands: string[] }[] } } => ({
  cable: { id, code: "", tickText: "CAT6 Patch Cord", from: "SW", plugTo: to, inRack: true, conductors: [] },
  line: { cable: id, from: { part: "SW", lands: [port] }, drops: [{ part: to, lands: ["ETH"] }] },
});
const PATCHES = [patch("PC1", "P1", "CTRL"), patch("PC2", "P2", "PRE"), patch("PC3", "P3", "IO"), patch("PC4", "P4", "AMP"), patch("PC5", "P5", "ATA")];
const zone = (n: 1 | 2): CableSpec => ({ id: `Z${n}`, code: "U1", label: `ZN-yy-0${n}`, home: `To Zone ${n} Speakers`, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] });

/**
 * The 10U cabinet top to bottom, one rack space (1.75 in) per row: the switch,
 * the controller and preamp on a 1U shelf, the I/O controller and the ATA on a
 * 1U shelf, a 1U vent, the 2U amplifier, then room for a second amplifier.
 */
const RACK_LAYOUT = [
  [{ part: "SW", words: "TL-SG1016PE", w: 19, h: 1.75 }],
  [{ part: "CTRL", words: "NQ-SYSCTRL", w: 8.5, h: 1.75 }, { part: "PRE", words: "NQ-P0100", w: 8.5, h: 1.75 }],
  [{ part: "IO", words: "NQ-E7010", w: 8.5, h: 1.75 }, { part: "ATA", words: "HT813", w: 5, h: 1.25 }],
  [{ words: "1U Vent Panel", w: 19, h: 1.75 }],
  [{ part: "AMP", words: "NQ-A4060-G2", w: 19, h: 3.5 }],
  [{ words: "Space for a Second Amplifier", w: 19, h: 3.5 }],
];

export const NQ_HEAD_V17: TypicalSpec = {
  code: "V17",
  title: "Paging Type V17 Detail",
  leadPart: "CTRL",
  subtitle: "Nyquist Paging Head End",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "cabinet", caption: "Paging Wall Cabinet (10U) - Front Elevation, Door Removed", widthIn: 60, parts: ["RACK"], layout: RACK_LAYOUT }] },
  deviceOrder: ["SW", "CTRL", "PRE", "IO", "AMP", "ATA"],
  parts: [NQ_RACK, SW, CTRL, PRE, ATA, IO, AMP, UPS],
  cables: [
    ...PATCHES.map((p) => p.cable),
    { id: "UP", code: "A1", label: "PA-yy-zz", home: "To School Network Switch (By Others)", plugTo: "SW", conductors: [] },
    zone(1), zone(2),
    { id: "LN", code: "U3", label: "PA-yy-zz", home: "From LENS Relay", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
    { id: "TEL", code: "", tickText: "RJ11 Line Cord", home: "From Phone System Paging Port or Trunk (By Others)", plugTo: "ATA", conductors: [] },
  ],
  avLines: [
    ...PATCHES.map((p) => p.line),
    { cable: "UP", drops: [{ part: "SW", lands: ["P6"] }] },
    { cable: "Z1", from: { part: "AMP", lands: ["CH1+", "CH1-"] }, drops: [] },
    { cable: "Z2", from: { part: "AMP", lands: ["CH2+", "CH2-"] }, drops: [] },
    { cable: "LN", drops: [{ part: "IO", lands: ["IN1", "ING"] }] },
    { cable: "TEL", drops: [{ part: "ATA", lands: ["FXO"] }] },
  ],
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Port or Zone Number"],
  operation: { heading: "Paging Head End", paragraphs: ["Nyquist runs pages, bells, call-ins and emergency messages. The phone system pages through the ATA as an all-call; the admin phone and the desk mic page by zone. Each amplifier channel drives one existing 70 V zone."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. C4000 bundle by zone count: B1 up to 3 zones, B2 up to 9, B3 up to 24.",
      "2. One bridged amplifier channel per 70 V zone; add NQ-A4060-G2 (2 x 120 W) or NQ-A4120-G2 (2 x 240 W) amplifiers by zone watts, each at 80% or less.",
      "3. Phone page code: all-call by default. Zone paging needs a Nyquist phone or a dialed zone code.",
      "4. LENS lands on NQ-E7010 input 1 as an emergency all-call routine.",
      "5. Bells: Nyquist runs the bell schedule; clocks and paging share the school's NTP server.",
      "6. The Bogen DDU250 desk mic at the office plugs into the NQ-P0100's MIC IN 1 on its own cable.",
      "7. Plug every line cord into the UPS. Keep 70 V lines out of any cable or sheath with phone or data pairs.",
    ],
  },
};
