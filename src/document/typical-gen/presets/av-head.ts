import type { PartSpec, TypicalSpec } from "../types.ts";
import { AMP_HOME, AV_LEGEND, NEXT, backBox, ceilingSpeaker, speakerLine, tapLands } from "./av-parts.ts";

/**
 * S9 volume attenuator on a 70 V line (Bogen AT35A, wired as Bogen's Speaker
 * Line Attenuator drawing: Red in, Black common, Green out to the speakers)
 * and S10 the paging head-end (Bogen MVP130BG SIP paging interface into a
 * TPU60B telephone paging amplifier, as Bogen's MVP130BG drawing wires it).
 */

const ATTEN: PartSpec = {
  id: "AT",
  kind: "attenuator",
  label: "Volume Control",
  keyText: "Bogen, 35 W Speaker Line Attenuator, AT35A (2-gang)",
  productId: "Bogen AT35A",
  size: { w: 4.56, h: 4.5, d: 2 },
  mount: { heightIn: 44, ref: "floor" },
  slot: "wall",
  face: "both",
  operable: true,
  dimension: true,
  terminals: [{ name: "70V In", lead: "Red" }, { name: "COM", lead: "Black" }, { name: "Out", lead: "Green" }],
};

const SPK1 = { ...ceilingSpeaker("SPK1", 1), label: "Ceiling Speaker", keyText: "Ceiling speakers on the attenuated line, Type S1", role: "remote" as const };
const SPK2 = ceilingSpeaker("SPK2", 1, true);

export const ATTENUATOR_S9: TypicalSpec = {
  code: "S9",
  title: "Speaker Type S9 Volume Control Detail",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "wall", caption: "Wall Mounted", widthIn: 48 }], cableCallout: ["16/2 Speaker Cables", "in wall to ceiling"] },
  parts: [ATTEN, backBox("BOX", "Double-Gang Box", 44, { w: 4, h: 4, d: 2.5 }), SPK1, SPK2],
  cables: [
    speakerLine("P1", AMP_HOME, "VC-xx-yy", [{ part: "AT", terminal: "70V In" }], [{ part: "AT", terminal: "COM" }]),
    speakerLine("P1A", undefined, undefined, [{ part: "AT", terminal: "Out" }, ...[SPK1, SPK2].map((p) => ({ part: p.id, terminal: tapLands(p)[0]! }))], [{ part: "AT", terminal: "COM" }, ...[SPK1, SPK2].map((p) => ({ part: p.id, terminal: "COM" }))]),
  ],
  avLines: [
    { cable: "P1", drops: [{ part: "AT", lands: ["70V In", "COM"] }] },
    { cable: "P1A", from: { part: "AT", lands: ["Out", "COM"] }, drops: [SPK1, SPK2].map((p) => ({ part: p.id, lands: tapLands(p) })), end: NEXT },
  ],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "Line in: Red lead to the zone's 70 V, Black lead to COM. Line out: Green lead to the speakers' taps; their COM stays on the zone COM. The speakers after it stay in parallel.",
      "Load on the attenuator 35 W max: add the speakers' taps. Ten 3 dB steps (6 dB at the two lowest) and off (Bogen).",
      "Operable part: 44 in AFF to centre, inside the 15–48 in reach range (ADA 308). Where pages must play at full level, use Bogen's attenuator with override (relay from the paging interface).",
    ],
  },
};

const BACKBOARD: PartSpec = {
  id: "BB", kind: "mountKit", art: "backboard", label: "Plywood Backboard", keyText: "3/4 in Fire-Rated Plywood Backboard, 4 ft x 8 ft",
  productId: "Plywood backboard", byOthers: true, size: { w: 48, h: 96, d: 0.75 }, mount: { heightIn: 54, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

const MVP: PartSpec = {
  id: "MVP", kind: "pagingInterface", label: "SIP Paging Interface", keyText: "Bogen, SIP Paging Interface (VoIP gateway), MVP130BG",
  productId: "Bogen MVP130BG", size: { w: 6, h: 1.5, d: 4 }, mount: { heightIn: 48, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [{ name: "Power", text: "24 VDC" }, { name: "T", text: "FXS/FXO T" }, { name: "R", text: "FXS/FXO R" }],
  internals: [{ kind: "jack", terminals: [] }],
};

const AMP: PartSpec = {
  id: "AMP", kind: "amplifier", label: "Paging Amplifier", keyText: "Bogen, 60 W Telephone Paging Amplifier, TPU60B",
  productId: "Bogen TPU60B", size: { w: 14.19, h: 8.375, d: 3.625 }, mount: { heightIn: 66, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [{ name: "TEL T", text: "TEL" }, { name: "TEL R", text: "TEL" }, { name: "70V", text: "70 V" }, { name: "COM" }, { name: "AC", text: "120 VAC Cord" }],
};

const OUTLET: PartSpec = {
  id: "REC", kind: "other", label: "Duplex Receptacle", keyText: "Duplex Receptacle, 120 VAC, 20 A", productId: "Duplex receptacle",
  byOthers: true, size: { w: 2.75, h: 4.5, d: 0.5 }, mount: { heightIn: 30, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

export const HEAD_END_S10: TypicalSpec = {
  code: "S10",
  title: "Paging Type S10 Head-End Detail",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "backboard", caption: "Telecom Room Backboard", widthIn: 64 }] },
  parts: [AMP, MVP, BACKBOARD, OUTLET],
  cables: [
    { id: "A1", code: "A1", label: "PG-xx-yy", home: "To LAN (SIP Phone System)", plugTo: "MVP", conductors: [] },
    { id: "DC", code: "DC", home: "To 24 VDC Plug-In Supply (Supplied)", conductors: [{ color: "Cord", to: [{ part: "MVP", terminal: "Power" }] }] },
    { id: "P4", code: "P4", conductors: [{ color: "Green", to: [{ part: "MVP", terminal: "T" }, { part: "AMP", terminal: "TEL T" }] }, { color: "Red", to: [{ part: "MVP", terminal: "R" }, { part: "AMP", terminal: "TEL R" }] }] },
    speakerLine("P1", "To Zone Speakers, 70 V Line", "ZN-xx-yy", [{ part: "AMP", terminal: "70V" }], [{ part: "AMP", terminal: "COM" }]),
    { id: "AC", code: "AC", home: "To 120 VAC Receptacle (By Others)", conductors: [{ color: "Cord", to: [{ part: "AMP", terminal: "AC" }] }] },
  ],
  avLines: [
    { cable: "A1", drops: [{ part: "MVP", lands: [] }] },
    { cable: "DC", from: { part: "MVP", lands: ["Power"] }, drops: [] },
    { cable: "P4", from: { part: "MVP", lands: ["T", "R"] }, drops: [{ part: "AMP", lands: ["TEL T", "TEL R"] }] },
    { cable: "P1", from: { part: "AMP", lands: ["70V", "COM"] }, drops: [] },
    { cable: "AC", from: { part: "AMP", lands: ["AC"] }, drops: [] },
  ],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "The MVP130BG registers to the phone system as a SIP extension; its FXS/FXO port drives the TPU60B's TEL input over the line cord (Bogen, Typical Amplifier Wiring from MVP130BG).",
      "Power: the MVP130BG runs on its supplied 24 VDC plug-in supply (200 mA min); the TPU60B plugs into the receptacle by its cord.",
      "Zone load: add every speaker's tap on the 70 V output and keep it at or under 80% of 60 W (48 W). Do not ground speaker lines (Bogen).",
    ],
  },
};
