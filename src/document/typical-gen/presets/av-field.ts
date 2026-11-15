import type { CableSpec, PartSpec, Terminal, TypicalSpec } from "../types.ts";
import { HEAD_RACK } from "./av-head-parts.ts";

/**
 * A field or stadium sound rack (Crosby HS football field, hub job 104 gap 4): wireless and desk mics into a Shure
 * SCM800, a Symetrix Prism 4x4 for EQ and limits, and a Crown CDi 4|600 driving 70 V speaker lines, one channel per
 * pole or press box zone. A Bluetooth wall plate (RDL DB-BT1A) at the announcer desk reaches the rack on a Format-A
 * run to an RDL TX-TPR2A. Sizes and ratings from the makers' pages (read 2026-11-15):
 * jblpro.com CDi 4|600, Shure SCM800 spec sheet, composer-docs.symetrix.co Prism 4x4 hardware, rdlnet.com TX-TPR2A.
 * What a page does not print (terminal words on the Crown and the SCM800, the ERK-1820's outside size) is a guess
 * and says so beside it.
 */

const shelf = (p: Omit<PartSpec, "mount" | "slot" | "face" | "within" | "kind"> & { kind?: PartSpec["kind"] }, heightIn: number): PartSpec => ({
  kind: "other", mount: { heightIn, ref: "floor" }, slot: "backboard", face: "both", within: "RACK", ...p,
});
const ETH: Terminal = { name: "ETH", text: "RJ45", jack: "rj45", role: "data" };
const CORD: Terminal = { name: "AC", text: "Line Cord", jack: "cord", role: "mains" };

/** Middle Atlantic ERK-1820: 18U, 20 in deep enclosed rack. Outside size not read from MA's sheet: 22 x 36 x 23 in stands in. */
const RACK: PartSpec = { ...HEAD_RACK, keyed: true, label: "Enclosed Rack", keyText: "Middle Atlantic, 18U Enclosed Rack, ERK-1820", productId: "Middle Atlantic ERK-1820", byOthers: false, size: { w: 22, h: 36, d: 23 }, mount: { heightIn: 18, ref: "floor" } };

/** Shure SLXD24D/SM58: the SLXD4D dual receiver (1.65 x 15.5 x 5.98 in, two XLR outs) and two SLXD2/SM58 handhelds; antennas on the receiver. */
export const FIELD_RX = shelf({
  id: "RX", label: "Wireless Mic Receiver", nameLines: ["Dual Wireless Receiver, Mics 1-2", "(Shure SLXD24D/SM58)"], keyText: "Shure, Dual Digital Wireless System with Two SM58 Handhelds, SLXD24D/SM58", productId: "Shure SLXD24D/SM58",
  size: { w: 15.5, h: 1.65, d: 5.98 }, terminals: [{ name: "OUT1", text: "OUT 1", jack: "xlr", role: "audioOut" }, { name: "OUT2", text: "OUT 2", jack: "xlr", role: "audioOut" }, ETH, { name: "AC", text: "15 VDC Supply", jack: "cord", role: "mains" }],
}, 62);

/**
 * Shure SCM800: 1U, 19 x 1.75 x 12.5 in, 120 VAC 200 mA; eight mic/line inputs and the main output on removable block
 * terminals (the RKC800 kit turns them to XLR), an aux input on two phono jacks. Words on the blocks are not printed in
 * the spec sheet: IN 1-8, AUX IN and MAIN OUT stand in.
 */
export const FIELD_MIX = shelf({
  id: "MIX", label: "Mic Mixer", nameLines: ["8-Channel Mic Mixer", "(Shure SCM800)"], keyText: "Shure, 8-Channel Mic Mixer, SCM800", productId: "Shure SCM800",
  size: { w: 19, h: 1.75, d: 12.5 },
  terminals: [
    ...[1, 2, 3, 4, 5].map((n): Terminal => ({ name: `IN${n}`, text: `${n}`, ...(n === 1 ? { strip: "INPUTS" } : {}), role: "audioIn" })),
    { name: "AUXL", text: "L", strip: "AUX IN", role: "audioIn", blockStart: true }, { name: "AUXR", text: "R", role: "audioIn" },
    { name: "MAIN+", text: "+", strip: "MAIN OUT", role: "audioOut", blockStart: true }, { name: "MAIN-", text: "−", role: "audioOut" }, CORD,
  ],
}, 58);

/**
 * Symetrix Prism 4x4 (80-0200, no Dante card): half rack, 8.2 x 1.72 x 9.38 in, powered by PoE+ (802.3at class 4,
 * 25.5 W) on its Ethernet port; four mic/line inputs and four line outputs on 3.81 mm terminal blocks.
 */
export const FIELD_DSP = shelf({
  id: "DSP", label: "Audio Processor", nameLines: ["Audio Processor", "(Symetrix Prism 4x4)"], keyText: "Symetrix, Prism 4x4 DSP, 80-0200", productId: "Symetrix Prism 4x4",
  size: { w: 8.2, h: 1.72, d: 9.38 }, poe: { class: 4, watts: 25.5 },
  terminals: [
    { name: "IN1", text: "1", strip: "INPUTS", role: "audioIn" },
    ...[1, 2, 3, 4].map((n): Terminal => ({ name: `OUT${n}`, text: `${n}`, ...(n === 1 ? { strip: "OUTPUTS", blockStart: true } : {}), role: "audioOut" })),
    { ...ETH, name: "LAN", text: "ETHERNET (PoE+)", blockStart: true },
  ],
}, 54);

/**
 * Crown CDi 4|600: 2U, 19 x 3.5 x 12.25 in, 16.3 lb; four channels, 600 W each at 8 Ω, 4 Ω, 70 V or 100 V; 15 A IEC
 * inlet. Connector types are not on the product page: the inputs and the speaker outputs are drawn as Phoenix blocks,
 * channels A to D as the job's notes name them.
 */
export const FIELD_AMP = shelf({
  id: "AMP", kind: "amplifier", label: "Amplifier", nameLines: ["4-Channel Amplifier, 600 W per Channel at 70 V", "(Crown CDi 4|600)"], keyText: "Crown, 4-Channel 600 W 70 V Amplifier, CDi 4|600", productId: "Crown CDi 4|600",
  size: { w: 19, h: 3.5, d: 12.25 },
  terminals: [
    ...(["A", "B", "C", "D"] as const).map((c, i): Terminal => ({ name: `IN${c}`, text: c, ...(i ? {} : { strip: "INPUTS" }), role: "audioIn" })),
    ...(["A", "B", "C", "D"] as const).flatMap((c, i): Terminal[] => [
      { name: `${c}+`, text: `${c} +`, ...(i ? {} : { strip: "OUTPUTS", blockStart: true }), role: "audioOut" },
      { name: `${c}-`, text: `${c} −`, role: "audioOut" },
    ]),
    { ...ETH, name: "LAN", text: "Network", blockStart: true }, { ...CORD, text: "IEC 15 A" },
  ],
}, 48);

/** RDL TX-TPR2A: Format-A receiver, 3.0 x 1.6 x 1.2 in, 24 VDC at 30 mA; RJ45 INPUT (pairs B and C), balanced outputs on a terminal block. */
export const FIELD_BTR = shelf({
  id: "BTR", label: "Format-A Receiver", nameLines: ["Format-A Stereo Receiver", "(RDL TX-TPR2A)"], keyText: "RDL, Format-A Stereo Line Receiver, TX-TPR2A", productId: "RDL TX-TPR2A",
  size: { w: 3, h: 1.6, d: 1.2 }, drawMa: 30,
  terminals: [
    { name: "INPUT", text: "INPUT", jack: "rj45", role: "audioIn" },
    { name: "OUTL", text: "L", strip: "BAL OUT", role: "audioOut", blockStart: true }, { name: "OUTR", text: "R", role: "audioOut" },
    { name: "24V", text: "24 VDC", jack: "barrel", role: "power+" },
  ],
}, 43);
/** RDL PS-24AS: 24 VDC plug-in supply; through the receiver it also powers the wall plate on the Format-A run. */
export const FIELD_PS24 = shelf({
  id: "PS24", kind: "powerSupply", label: "24 VDC Supply", nameLines: ["24 VDC Supply", "(RDL PS-24AS)"], keyText: "RDL, 24 VDC Power Supply, PS-24AS", productId: "RDL PS-24AS",
  size: { w: 2.5, h: 2, d: 3 }, terminals: [{ name: "OUT", text: "24 VDC", jack: "barrel", role: "source+" }, CORD],
}, 66);
const PDU = shelf({ id: "PDU", kind: "powerSupply", label: "Rack Power Distribution", keyText: "Middle Atlantic, Rack Power Distribution, 1U", productId: "Middle Atlantic rack power, 1U", size: { w: 19, h: 1.75, d: 8 }, terminals: [] }, 36);
const DRAWER = shelf({ id: "DRW", label: "Rack Drawer", keyText: "Middle Atlantic, 2U Rack Drawer, UD2", productId: "Middle Atlantic UD2", size: { w: 19, h: 3.5, d: 14 }, terminals: [] }, 31);
const BLANK = shelf({ id: "EB", label: "Blank Panels", keyText: "Middle Atlantic, 1U Blank Panel, EB-1", productId: "Middle Atlantic EB1", size: { w: 19, h: 1.75, d: 1 }, terminals: [] }, 70);

const cord = (id: string, tick: string, from: string, fl: string[], to: string, tl: string[], plug = false): { cable: CableSpec; line: NonNullable<TypicalSpec["avLines"]>[number] } => ({
  cable: { id, code: "", tickText: tick, from, ...(plug ? { plugTo: `${to}:${tl[0]}` } : {}), inRack: true, conductors: [] },
  line: { cable: id, from: { part: from, lands: fl }, drops: [{ part: to, lands: tl }] },
});
const CORDS = [
  cord("XC1", "XLR to Block Cord", "RX", ["OUT1"], "MIX", ["IN1"]),
  cord("XC2", "XLR to Block Cord", "RX", ["OUT2"], "MIX", ["IN2"]),
  cord("BT", "Audio Cords (2)", "BTR", ["OUTL", "OUTR"], "MIX", ["AUXL", "AUXR"]),
  { cable: { id: "PW", code: "", tickText: "24 VDC Cord", from: "PS24", plugTo: "BTR", plugJack: "24V", inRack: true, conductors: [] }, line: { cable: "PW", from: { part: "PS24", lands: ["OUT"] }, drops: [{ part: "BTR", lands: ["24V"] }] } },
  cord("MO", "Audio Cord", "MIX", ["MAIN+", "MAIN-"], "DSP", ["IN1"]),
  cord("AO", "Phoenix Audio Cords (4)", "DSP", ["OUT1", "OUT2", "OUT3", "OUT4"], "AMP", ["INA", "INB", "INC", "IND"]),
];
const ZONES = { A: "West Pole Speakers", B: "Press Box West Speaker", C: "Press Box East Speaker", D: "East Pole Speakers" } as const;
const spk = (c: keyof typeof ZONES): CableSpec => ({ id: `S${c}`, code: "U1H", label: `SPK-yy-0${"ABCD".indexOf(c) + 1}`, home: `To ${ZONES[c]}, 70 V (Channel ${c})`, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] });

/** The 18U rack from the top, one row per board, inches. */
const RACK_LAYOUT = [
  [{ part: "EB", words: "EB-1 Blank", w: 19, h: 1.75 }],
  [{ part: "RX", words: "SLXD4D (Mics 1-2)", w: 15.5, h: 1.75 }],
  [{ words: "EB-1 Blank", w: 19, h: 1.75 }],
  [{ part: "MIX", words: "SCM800", w: 19, h: 1.75 }],
  [{ words: "EB-1 Blank", w: 19, h: 1.75 }],
  [{ part: "DSP", words: "Prism 4x4", w: 8.2, h: 1.75 }, { part: "BTR", words: "TPR2A", w: 4, h: 1.75 }, { part: "PS24", words: "PS-24", w: 4, h: 1.75 }],
  [{ words: "EB-1 Blank", w: 19, h: 1.75 }],
  [{ part: "AMP", words: "CDi 4|600", w: 19, h: 3.5 }],
  [{ words: "EB-1 Blank", w: 19, h: 1.75 }],
  [{ part: "DRW", words: "UD2 Drawer", w: 19, h: 3.5 }],
  [{ part: "PDU", words: "Power Distribution", w: 19, h: 1.75 }],
];

export const FIELD_SOUND_RACK_V32: TypicalSpec = {
  code: "V32",
  title: "Paging Type V32 Detail",
  leadPart: "MIX",
  subtitle: "Field Sound Rack, 70 V",
  font: "arial",
  context: { kind: "av", ceilingIn: 300, plenumIn: 0, views: [{ mount: "cabinet", caption: "Sound Rack (18U) - Front Elevation, Door Removed", widthIn: 60, parts: ["RACK"], layout: RACK_LAYOUT }] },
  deviceOrder: ["RX", "MIX", "BTR", "PS24", "DSP", "AMP"],
  parts: [RACK, FIELD_RX, FIELD_MIX, FIELD_DSP, FIELD_AMP, FIELD_BTR, FIELD_PS24, PDU, DRAWER, BLANK],
  cables: [
    ...CORDS.map((c) => c.cable),
    spk("A"), spk("B"), spk("C"), spk("D"),
    { id: "DM", code: "U7", label: "MIC-xx-yy", home: "From Announcer Desk Mic (XLR Wall Plate)", plugTo: "MIX:IN5", conductors: [] },
    { id: "BTA", code: "A1", label: "BT-xx-yy", home: "From Bluetooth Wall Plate (RDL DB-BT1A), Format-A", plugTo: "BTR:INPUT", conductors: [] },
    { id: "NET", code: "A1", label: "SND-yy-zz", home: "To PoE+ Network Switch (By Others)", plugTo: "DSP:LAN", conductors: [] },
    { id: "NET2", code: "A1", label: "SND-yy-zz", home: "To Network Switch (By Others)", plugTo: "AMP:LAN", conductors: [] },
  ],
  avLines: [
    ...CORDS.map((c) => c.line),
    ...(["A", "B", "C", "D"] as const).map((c) => ({ cable: `S${c}`, from: { part: "AMP", lands: [`${c}+`, `${c}-`] }, drops: [] })),
    { cable: "DM", drops: [{ part: "MIX", lands: ["IN5"] }] },
    { cable: "BTA", drops: [{ part: "BTR", lands: ["INPUT"] }] },
    { cable: "NET", drops: [{ part: "DSP", lands: ["LAN"] }] },
    { cable: "NET2", drops: [{ part: "AMP", lands: ["LAN"] }] },
  ],
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Channel or Port Number"],
  operation: { heading: "Field Sound", paragraphs: ["Two wireless mics, the announcer's desk mic and a Bluetooth source mix on the SCM800. The Prism 4x4 sets each zone's level, EQ and limit and drives one Crown channel per speaker zone on a 70 V line."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Crown CDi 4|600 in 70 V mode, one channel per zone. Keep each channel's speaker taps at or under 600 W (500 W leaves headroom); speakers on one channel wire in parallel.",
      "2. SLXD24D antennas on the receiver front; choose the RF band before ordering.",
      "3. Desk mic on mixer input 5. Bluetooth wall plate at the announcer desk on a CATx Format-A run to the TX-TPR2A, its output on the mixer's aux input; the RDL PS-24AS powers the receiver and the plate.",
      "4. The Prism 4x4 takes its power from a PoE+ switch port (802.3at, 25.5 W).",
      "5. Exterior speaker lines 16/2 (U1H) rated for wet locations. Fill unused spaces with EB-1 blanks; plug every line cord into the rack power distribution.",
    ],
  },
};
