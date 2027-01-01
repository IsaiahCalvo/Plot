import type { CableSpec, PartSpec, Terminal, TypicalSpec } from "../types.ts";
import { HEAD_RACK } from "./av-head-parts.ts";
import { backBox } from "./av-parts.ts";

/**
 * Sound systems for a gym or hall (ClickUp job 39, City of Elizabeth gym,
 * 2026-11-13): V28 a loudspeaker hung from the steel, V29 a wall mic input
 * plate, V30 the sound rack that feeds them. Products as the job's drawing
 * names them; sizes, connectors and ratings from the makers' pages
 * (docs/reference/products/sound-systems.md). Low-impedance (8 Ω) speakers on
 * their own amplifier channel take U6 (12/2); mic lines take U7 (22/1P shielded).
 */

const HOME_AMP = "To Sound Rack, Amplifier Output (Type V30)";
const HOME_MIX = "To Sound Rack, Mixer Input (Type V30)";

/** JBL AC599: 15 in two-way, 90 x 90, 8 Ω, 350 W AES; 16.5 x 17.5 x 26.7 in, 43.4 lb; dual NL4MP plus a covered barrier strip; 14 M10 suspension points. */
const AC599: PartSpec = {
  id: "SPK",
  kind: "speaker",
  label: "Hung Loudspeaker",
  keyText: "JBL, 15 in Two-Way Loudspeaker, 90 x 90, 8 Ω, AC599",
  productId: "JBL AC599",
  size: { w: 17.5, h: 26.7, d: 16.5 },
  mount: { heightIn: 252, ref: "floor" },
  slot: "ceiling",
  face: "both",
  dimension: true,
  terminals: [{ name: "+", text: "+", strip: "INPUT", role: "audioIn" }, { name: "-", text: "−", role: "audioIn" }],
  within: "TCV",
};

/** The AC599's own covered barrier strip: where the line lands (the wiring's dashed box). Part of the speaker, not a separate item. */
const INPUT_COVER: PartSpec = {
  id: "TCV", kind: "mountKit", art: "terminalCover", label: "AC599 Input Cover", productId: "JBL AC599 input cover (part of the speaker)",
  byOthers: true, keyed: false, mountRole: "box", size: { w: 4, h: 3, d: 1 }, mount: { heightIn: 252, ref: "floor" }, slot: "ceiling", face: "both", terminals: [],
};

const RIGGING: PartSpec = {
  id: "RIG",
  kind: "mountKit",
  art: "rigging",
  label: "Suspension Hardware",
  keyText: "Suspension Hardware: M10 Forged Shoulder Eyebolts, Rated Cable, Beam Clamps and Safety Cable",
  productId: "Suspension hardware, M10, rated",
  size: { w: 1, h: 60, d: 1 },
  mount: { heightIn: 290, ref: "floor" },
  slot: "ceiling",
  face: "both",
  terminals: [],
};

export const HUNG_SPEAKER_V28: TypicalSpec = {
  code: "V28",
  title: "Paging Type V28 Detail",
  subtitle: "Hung Loudspeaker (JBL AC599)",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 300,
    plenumIn: 0,
    views: [{ mount: "hung", caption: "Hung from Structure - Gym or Hall", parts: ["SPK", "RIG"] }],
    cableCallout: ["12/2 Speaker Cable (U6)", "on J-hooks along the steel"],
  },
  parts: [AC599, RIGGING, INPUT_COVER],
  cables: [{ id: "U6", code: "U6", label: "SPK-xx-yy", home: HOME_AMP, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] }],
  avLines: [{ cable: "U6", drops: [{ part: "SPK", lands: ["+", "-"] }] }],
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Device Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One amplifier channel per speaker at 8 Ω. Do not loop a second speaker onto the line.",
      "2. Hang from the steel only, never from deck, duct or conduit. Rated hardware in the cabinet's M10 points, per JBL's rigging guide.",
      "3. A safety cable on its own beam clamp to a rigging point the suspension cables do not use.",
      "4. Aim the 90 x 90 horn at the floor's far side; the bottom of the cabinet clear of ball-play paths.",
      "5. Speaker shall be mounted {SPK} AFF to center of device, unless otherwise noted.",
    ],
  },
};

/** Wall mic input plate, two-gang: (2) XLR mic jacks, (1) RCA L/R set and (1) 3.5 mm stereo jack, wired to the mixer. Maker not named on the job's drawing. */
const PLATE: PartSpec = {
  id: "MP",
  kind: "other",
  label: "Wall Mic Input Plate",
  keyText: "Wall Mic Input Plate, (2) XLR Mic, (1) RCA L/R, (1) 3.5 mm Stereo, Two-Gang",
  productId: "Mic input plate, 2 XLR + RCA + 3.5 mm",
  size: { w: 4.56, h: 4.5, d: 1.5 },
  mount: { heightIn: 18, ref: "floor" },
  slot: "wall",
  face: "both",
  terminals: [
    { name: "M1+", text: "2", strip: "MIC 1", role: "audioOut" }, { name: "M1-", text: "3", role: "audioOut" }, { name: "M1G", text: "1", role: "ground" },
    { name: "M2+", text: "2", strip: "MIC 2", role: "audioOut" }, { name: "M2-", text: "3", role: "audioOut" }, { name: "M2G", text: "1", role: "ground" },
    { name: "L", text: "L", strip: "LINE", role: "audioOut" }, { name: "R", text: "R", role: "audioOut" }, { name: "LG", text: "G", role: "ground" },
  ],
  within: "BOX",
};

const mic = (id: string, label: string): CableSpec => ({ id, code: "U7", label, home: HOME_MIX, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }, { color: "Drain", to: [] }] });

export const MIC_PLATE_V29: TypicalSpec = {
  code: "V29",
  title: "Paging Type V29 Detail",
  subtitle: "Wall Mic Input Plate",
  font: "arial",
  context: { kind: "av", ceilingIn: 300, plenumIn: 0, views: [{ mount: "wall", caption: "Recessed Wall Mounted - Interior", widthIn: 48 }], cableCallout: ["Mic Cables, 22/1P Shielded (U7)", "thru J-hooks or 3/4\" conduit"] },
  parts: [PLATE, backBox("BOX", "Double Gang Box", 18, { w: 4, h: 4, d: 2.5 })],
  cables: [mic("MC1", "MIC-xx-y1"), mic("MC2", "MIC-xx-y2"), mic("LN", "MIC-xx-y3")],
  avLines: [
    { cable: "MC1", drops: [{ part: "MP", lands: ["M1+", "M1-", "M1G"] }] },
    { cable: "MC2", drops: [{ part: "MP", lands: ["M2+", "M2-", "M2G"] }] },
    { cable: "LN", drops: [{ part: "MP", lands: ["L", "R", "LG"] }] },
  ],
  labelLegend: ["Cable Label:", "xx-Floor Number", "y-Plate and Jack Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Each mic jack on its own shielded pair to its own mixer input: red on pin 2, black on pin 3, the shield on pin 1 at both ends (phantom power returns on pin 1).",
      "2. The RCA pair and the 3.5 mm jack share one shielded pair to the mixer's stereo line input: L on red, R on black, the common on the shield at both ends.",
      "3. Keep mic lines out of conduit with speaker or power wire.",
      "4. Plate shall be mounted {MP} AFF to center of device, unless otherwise noted.",
    ],
  },
};

const shelf = (p: Omit<PartSpec, "mount" | "slot" | "face" | "within" | "kind"> & { kind?: PartSpec["kind"] }, heightIn: number): PartSpec => ({
  kind: "other", mount: { heightIn, ref: "floor" }, slot: "backboard", face: "both", within: "RACK", ...p,
});
const XLR_OUT = (n: number): Terminal => ({ name: `OUT${n}`, text: `OUT ${n}`, jack: "xlr", role: "audioOut" });
const ETH: Terminal = { name: "ETH", text: "RJ45", jack: "rj45", role: "data" };
const CORD: Terminal = { name: "AC", text: "Line Cord", jack: "cord", role: "mains" };

const RACK: PartSpec = { ...HEAD_RACK, keyed: true, label: "Wall Rack", keyText: "Middle Atlantic, 16U Wall Rack, EWR-16", productId: "Middle Atlantic EWR-16", byOthers: false, size: { w: 20, h: 32, d: 17.5 }, mount: { heightIn: 54, ref: "floor" } };
/** Shure SLXD4D: dual receiver, 1.65 x 15.5 x 5.98 in, two XLR (and 1/4 in) outputs, BNC antenna inputs, 15 VDC supply, Ethernet. */
const rx = (id: string, n: string, h: number) => shelf({
  id, kind: "other", label: "Wireless Mic Receiver", nameLines: [`Dual Wireless Receiver, Mics ${n}`, "(Shure SLXD4D)"], keyText: "Shure, Dual-Channel Digital Wireless Receiver, SLXD4D", productId: "Shure SLXD4D",
  size: { w: 15.5, h: 1.65, d: 5.98 }, terminals: [XLR_OUT(1), XLR_OUT(2), { name: "ANT", text: "BNC A/B", role: "signal" }, ETH, { name: "AC", text: "15 VDC Supply", jack: "cord", role: "mains" }],
}, h);
const RX1 = rx("RX1", "1-2", 70);
const RX2 = { ...rx("RX2", "3-4", 68), keyAs: "RX1" };
/** Shure UA820: wideband remote antenna on the BNC lines (the rack's top). */
const ANT: PartSpec = {
  id: "ANT", kind: "other", label: "Wireless Antennas", nameLines: ["Remote Antennas (2)", "(Shure UA820)"], keyText: "Shure, Wideband Remote Antenna, UA820 (2)", productId: "Shure UA820",
  size: { w: 7, h: 8, d: 2 }, mount: { heightIn: 84, ref: "floor" }, slot: "backboard", face: "both", within: "RACK", terminals: [{ name: "BNC", text: "BNC", role: "signal" }],
};
/** Shure UA221: passive UHF antenna splitter, one per antenna, so both receivers hear antennas A and B. */
const SPL: PartSpec = shelf({
  id: "SPL", label: "Antenna Splitters", nameLines: ["Passive Antenna Splitters (2)", "(Shure UA221)"], keyText: "Shure, Passive UHF Antenna Splitter, UA221 (2)", productId: "Shure UA221",
  size: { w: 3, h: 1.5, d: 4 }, terminals: [{ name: "IN", text: "IN", role: "signal" }, { name: "OUT1", text: "OUT 1", role: "signal" }, { name: "OUT2", text: "OUT 2", role: "signal" }],
}, 72);
/** Alesis MultiMix 12R: 3U, 5.25 x 19 x 6.25 in; eight XLR/TRS combo mic inputs, two stereo line inputs, stereo TRS main out. */
const MIX = shelf({
  id: "MIX", label: "Mixer", nameLines: ["12-Input Mixer", "(Alesis MultiMix 12R)"], keyText: "Alesis, 12-Input Rack Mixer, MultiMix 12R", productId: "Alesis MultiMix 12R",
  size: { w: 19, h: 5.25, d: 6.25 },
  terminals: [
    ...[1, 2, 3, 4, 5, 6].map((n): Terminal => ({ name: `CH${n}`, text: `CH ${n}`, jack: "xlr", role: "audioIn" })),
    { name: "ST+", text: "L", strip: "STEREO IN 9/10", role: "audioIn" }, { name: "ST-", text: "R", role: "audioIn" },
    { name: "ML", text: "L", strip: "MAIN OUT", role: "audioOut", blockStart: true }, { name: "MR", text: "R", role: "audioOut" }, CORD,
  ],
}, 62);
/** QSC Core 8 Flex: 1U, eight Flex analog channels (each set as input or output), GPIO, Q-LAN. */
const DSP = shelf({
  id: "DSP", label: "Audio Processor", nameLines: ["Audio Processor", "(QSC Core 8 Flex)"], keyText: "QSC, Audio Processor, Core 8 Flex", productId: "QSC Core 8 Flex",
  size: { w: 19, h: 1.75, d: 10 },
  terminals: [
    { name: "F1", text: "1", strip: "FLEX IN", role: "audioIn" }, { name: "F2", text: "2", role: "audioIn" },
    { name: "F5", text: "5", strip: "FLEX OUT", role: "audioOut", blockStart: true }, { name: "F6", text: "6", role: "audioOut" }, { name: "F7", text: "7", role: "audioOut" }, { name: "F8", text: "8", role: "audioOut" },
    { ...ETH, name: "LAN", text: "LAN A", blockStart: true }, CORD,
  ],
}, 56);
/** QSC CX-Q 2K4: 2U, 3.5 x 19 x 16 in; four Phoenix inputs, four channels (A to D) out, 3000 W total; Q-LAN. */
const AMP = shelf({
  id: "AMP", kind: "amplifier", label: "Amplifier", nameLines: ["4-Channel Amplifier, 3000 W Total", "(QSC CX-Q 2K4)"], keyText: "QSC, 4-Channel Network Amplifier, CX-Q 2K4", productId: "QSC CX-Q 2K4",
  size: { w: 19, h: 3.5, d: 16 },
  terminals: [
    ...(["A", "B", "C", "D"] as const).map((c, i): Terminal => ({ name: `IN${c}`, text: c, ...(i ? {} : { strip: "INPUTS" }), role: "audioIn" })),
    ...(["A", "B", "C", "D"] as const).flatMap((c, i): Terminal[] => [
      { name: `${c}+`, text: `${c} +`, ...(i ? {} : { strip: "OUTPUTS", blockStart: true }), role: "audioOut" },
      { name: `${c}-`, text: `${c} −`, role: "audioOut" },
    ]),
    { ...ETH, name: "LAN", text: "Q-LAN", blockStart: true }, CORD,
  ],
}, 50);
const PDU = shelf({ id: "PDU", kind: "powerSupply", label: "Rack Power Distribution", keyText: "Middle Atlantic, Rack Power Distribution, 1U", productId: "Middle Atlantic rack power, 1U", size: { w: 19, h: 1.75, d: 8 }, terminals: [] }, 40);
const DRAWER = shelf({ id: "DRW", label: "Rack Drawer", keyText: "Middle Atlantic, 3U Rack Drawer, UD-3", productId: "Middle Atlantic UD-3", size: { w: 19, h: 5.25, d: 15 }, terminals: [] }, 44);
const BLANK = shelf({ id: "EB", label: "Blank Panels", keyText: "Middle Atlantic, 1U Blank Panel, EB-1", productId: "Middle Atlantic EB1", size: { w: 19, h: 1.75, d: 1 }, terminals: [] }, 60);

const cord = (id: string, tick: string, from: string, fl: string[], to: string, tl: string[], plug = false): { cable: CableSpec; line: NonNullable<TypicalSpec["avLines"]>[number] } => ({
  cable: { id, code: "", tickText: tick, from, ...(plug ? { plugTo: `${to}:${tl[0]}` } : {}), inRack: true, conductors: [] },
  line: { cable: id, from: { part: from, lands: fl }, drops: [{ part: to, lands: tl }] },
});
const CORDS = [
  cord("XC1", "XLR Cord", "RX1", ["OUT1"], "MIX", ["CH1"], true),
  cord("XC2", "XLR Cord", "RX1", ["OUT2"], "MIX", ["CH2"], true),
  cord("XC3", "XLR Cord", "RX2", ["OUT1"], "MIX", ["CH3"], true),
  cord("XC4", "XLR Cord", "RX2", ["OUT2"], "MIX", ["CH4"], true),
  cord("MO", "TRS Cords (2)", "MIX", ["ML", "MR"], "DSP", ["F1", "F2"]),
  cord("AO", "Phoenix Audio Cords (4)", "DSP", ["F5", "F6", "F7", "F8"], "AMP", ["INA", "INB", "INC", "IND"]),
  // Both receivers hear the same two antennas, through a pair of UA221 passive splitters (note 2).
  cord("BNC", "BNC Antenna Cables (2)", "ANT", ["BNC"], "SPL", ["IN"]),
  cord("BNC1", "BNC Cables (2)", "SPL", ["OUT1"], "RX1", ["ANT"]),
  cord("BNC2", "BNC Cables (2)", "SPL", ["OUT2"], "RX2", ["ANT"]),
];
const spk = (c: "A" | "B" | "C" | "D"): CableSpec => ({ id: `S${c}`, code: "U6", label: `SPK-yy-0${"ABCD".indexOf(c) + 1}`, home: `To Hung Speaker, Channel ${c} (Type V28)`, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] });
/** A mic line ends in an XLR plug at the mixer; the stereo line lands on the mixer's line pair. */
const micIn = (id: string, home: string, plugTo?: string): CableSpec => ({ id, code: "U7", label: "MIC-xx-yy", home, ...(plugTo ? { plugTo, conductors: [] } : { conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] }) });

/** The 16U rack from the top, one row per board, inches. */
const RACK_LAYOUT = [
  [{ part: "RX1", words: "SLXD4D (Mics 1-2)", w: 15.5, h: 1.75 }],
  [{ part: "RX2", words: "SLXD4D (Mics 3-4)", w: 15.5, h: 1.75 }],
  [{ part: "EB", words: "EB-1 Blank", w: 19, h: 1.75 }],
  [{ part: "MIX", words: "MultiMix 12R", w: 19, h: 5.25 }],
  [{ words: "EB-1 Blank", w: 19, h: 1.75 }],
  [{ part: "DSP", words: "Core 8 Flex", w: 19, h: 1.75 }],
  [{ words: "EB-1 Blank", w: 19, h: 1.75 }],
  [{ part: "AMP", words: "CX-Q 2K4", w: 19, h: 3.5 }],
  [{ words: "EB-1 Blank", w: 19, h: 1.75 }],
  [{ part: "DRW", words: "UD-3 Drawer", w: 19, h: 5.25 }],
  [{ part: "PDU", words: "Power Distribution", w: 19, h: 1.75 }],
];

export const SOUND_RACK_V30: TypicalSpec = {
  code: "V30",
  title: "Paging Type V30 Detail",
  leadPart: "MIX",
  subtitle: "Gym Sound Rack",
  font: "arial",
  context: { kind: "av", ceilingIn: 300, plenumIn: 0, views: [{ mount: "cabinet", caption: "Sound Rack (16U) - Front Elevation, Door Removed", widthIn: 60, parts: ["RACK", "ANT"], layout: RACK_LAYOUT }] },
  deviceOrder: ["ANT", "SPL", "RX1", "RX2", "MIX", "DSP", "AMP"],
  parts: [RACK, ANT, SPL, RX1, RX2, MIX, DSP, AMP, PDU, DRAWER, BLANK],
  cables: [
    ...CORDS.map((c) => c.cable),
    spk("A"), spk("B"), spk("C"), spk("D"),
    { ...micIn("M5", "From Wall Mic Plate, Mic 1 (Type V29)", "MIX:CH5"), label: "MIC-xx-y1" },
    { ...micIn("M6", "From Wall Mic Plate, Mic 2 (Type V29)", "MIX:CH6"), label: "MIC-xx-y2" },
    { ...micIn("ML", "From Wall Mic Plate, Line (Type V29)"), label: "MIC-xx-y3" },
    { id: "NET", code: "A1", label: "SND-yy-zz", home: "To Network Switch (By Others)", plugTo: "DSP", conductors: [] },
    { id: "NET2", code: "A1", label: "SND-yy-zz", home: "To Network Switch (By Others)", plugTo: "AMP", conductors: [] },
  ],
  avLines: [
    ...CORDS.map((c) => c.line),
    ...(["A", "B", "C", "D"] as const).map((c) => ({ cable: `S${c}`, from: { part: "AMP", lands: [`${c}+`, `${c}-`] }, drops: [] })),
    { cable: "M5", drops: [{ part: "MIX", lands: ["CH5"] }] },
    { cable: "M6", drops: [{ part: "MIX", lands: ["CH6"] }] },
    { cable: "ML", drops: [{ part: "MIX", lands: ["ST+", "ST-"] }] },
    { cable: "NET", drops: [{ part: "DSP", lands: ["LAN"] }] },
    { cable: "NET2", drops: [{ part: "AMP", lands: ["LAN"] }] },
  ],
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Channel or Port Number"],
  operation: { heading: "Gym Sound", paragraphs: ["Four wireless mics and the wall mic plates mix on the MultiMix 12R. The Core 8 Flex sets each speaker's level, EQ and delay and drives one amplifier channel per hung speaker."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One CX-Q 2K4 channel per hung speaker at 8 Ω. Limit each channel in the Core to the AC599's 350 W AES rating.",
      "2. Mount the two UA820 antennas on a wall shelf beside the rack, clear of metal, with line of sight to the floor. Split each antenna to both SLXD4D receivers with a Shure UA221 passive splitter (two in all).",
      "3. Wall mic plates land on mixer inputs 5 and 6 and stereo input 9/10. Mic shields on XLR pin 1 at both ends.",
      "4. Core 8 Flex channels 1-2 set as inputs, 5-8 as outputs. Q-LAN on the owner's network for control.",
      "5. Fill unused spaces with EB-1 blanks. Plug every line cord into the rack power distribution.",
    ],
  },
};
