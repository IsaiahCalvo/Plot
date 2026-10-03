import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { ALGO8301, ALGO8373, PAGING_BOARD, PCMCPU, PCMTIM, TPU } from "./av-nyquist-parts.ts";

const onBoard = (p: PartSpec): PartSpec => ({ ...p, within: "HE" });
import { LENS2_CAB } from "./lens-parts.ts";

/**
 * Paging on an existing Bogen system (docs/reference/paging-demo-wall.md 4i,
 * 4j, 4m): V12 an Algo 8301 into a PCM2000, V13 an Algo 8373 switching one
 * TPU into three zones, V16 LENS-2's Viking DNA-510 into the PCM2000's
 * OVERRIDE (all-zone emergency page).
 */

const BOARD = (caption: string, parts: string[]) => ({ kind: "av" as const, ceilingIn: 108, plenumIn: 24, views: [{ mount: "backboard" as const, caption, widthIn: 60, parts }] });
const pair = (id: string, code: string, label: string, extra: Partial<CableSpec> = {}): CableSpec => ({ id, code, label, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }], ...extra });
const HEAD_LEGEND = ["Cable Label:", "yy-Rack Number", "zz-Port Number"];

export const ALGO_PCM_V12: TypicalSpec = {
  code: "V12",
  title: "Paging Type V12 Detail",
  font: "arial",
  context: BOARD("Paging Backboard - Elevation", ["ALG"]),
  deviceOrder: ["ALG", "TIM"],
  parts: [PAGING_BOARD, onBoard(ALGO8301), onBoard(PCMTIM)],
  cables: [
    { id: "A1", code: "A1", label: "PA-yy-zz", home: "To PoE Switch (By Others)", plugTo: "ALG", conductors: [] },
    pair("AUD", "U4", "PA-yy-zz"),
    pair("CC", "U3", "PA-yy-zz"),
  ],
  avLines: [
    { cable: "A1", drops: [{ part: "ALG", lands: ["ETH"] }] },
    { cable: "CC", from: { part: "ALG", lands: ["RNO", "RC"] }, drops: [{ part: "TIM", lands: ["PP2", "PP5"] }] },
    { cable: "AUD", from: { part: "ALG", lands: ["LO+", "LO-"] }, drops: [{ part: "TIM", lands: ["PP3", "PP4"] }] },
  ],
  labelLegend: HEAD_LEGEND,
  operation: { heading: "Page Operation", paragraphs: ["The 8301 answers a SIP page (or an InformaCast or LENS IP page) and plays it into the PCM2000's page port, closing its relay to seize the PCM (contact start)."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set the PCMTIM to CC (contact start) and P/P (page port). For VOX start, leave the relay pair off and set VX.",
      "2. LENS IP and other emergency pages: land LINE OUT on the OVER RIDE jack instead (all-zone override).",
      "3. The PCM wants a zone code after it seizes: set the 8301 to send page-all, or let the caller dial the zone.",
    ],
  },
};

export const ALGO_ZONES_V13: TypicalSpec = {
  code: "V13",
  title: "Paging Type V13 Detail",
  font: "arial",
  context: BOARD("Paging Backboard - Elevation", ["ALG"]),
  deviceOrder: ["ALG", "TPU"],
  parts: [PAGING_BOARD, onBoard(ALGO8373), onBoard(TPU)],
  cables: [
    { id: "A1", code: "A1", label: "PA-yy-zz", home: "To PoE Switch (By Others)", plugTo: "ALG", conductors: [] },
    pair("AUD", "U4", "PA-yy-zz"),
    { id: "AMP", code: "", tickText: "18/2 in Rack", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
    ...[1, 2, 3].map((n) => pair(`Z${n}`, "U1", `ZN-yy-0${n}`, { home: `To Zone ${n} Speakers` })),
  ],
  avLines: [
    { cable: "A1", drops: [{ part: "ALG", lands: ["ETH"] }] },
    { cable: "AUD", from: { part: "ALG", lands: ["LO+", "LO-"] }, drops: [{ part: "TPU", lands: ["TEL T", "TEL R"] }] },
    { cable: "AMP", from: { part: "TPU", lands: ["70V", "COM"] }, drops: [{ part: "ALG", lands: ["AI+", "AI-"] }] },
    ...[1, 2, 3].map((n) => ({ cable: `Z${n}`, from: { part: "ALG", lands: [`CH${n}+`, `CH${n}-`] }, drops: [] })),
  ],
  labelLegend: HEAD_LEGEND,
  operation: { heading: "Zone Paging", paragraphs: ["The 8373 takes the page, feeds the existing amplifier's TEL input and switches the amplifier's 70 V output to the zones the page calls for: one, two, three or all."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. The 8373 switches up to 500 W at 70 V in all. Keep the zones' taps within 80% of the amplifier too.",
      "2. One 18/2 (U1) per zone, 16/2 (U1H) where the wire loss chart asks for it.",
    ],
  },
};

const DNA: PartSpec = {
  id: "DNA", kind: "pagingInterface", label: "Announcer", nameLines: ["Mass Notification Announcer", "(Viking DNA-510, in LENS-2)"],
  keyText: "Viking, Mass Notification Announcer, DNA-510", productId: "Viking DNA-510", role: "remote", keyed: false,
  size: { w: 6, h: 4, d: 1.5 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", within: "CAB",
  terminals: [
    { name: "8", text: "8 N.O.", role: "relayNO", contact: "Page" }, { name: "9", text: "9 COM", role: "relayC", contact: "Page" },
    { name: "2", text: "2 AUD OUT −", role: "audioOut", blockStart: true }, { name: "3", text: "3 AUD OUT +", role: "audioOut" },
    // Its own 13.8 VAC adapter (paging-demo-wall.md 8): the voltage; not wired here, so not drawn.
    { name: "PWR", text: "13.8 VAC Adapter", jack: "cord", role: "mains", blockStart: true },
  ],
};

export const LENS2_PCM_V16: TypicalSpec = {
  code: "V16",
  title: "Paging Type V16 Detail",
  font: "arial",
  context: BOARD("Paging Backboard - Elevation", ["TIM"]),
  deviceOrder: ["DNA", "TIM", "CPU"],
  parts: [LENS2_CAB, { ...DNA, keyed: true }, PAGING_BOARD, onBoard(PCMTIM), onBoard(PCMCPU)],
  cables: [pair("AUD", "U4", "PA-yy-zz"), pair("EM", "U3", "PA-yy-zz")],
  avLines: [
    { cable: "AUD", from: { part: "DNA", lands: ["3", "2"] }, drops: [{ part: "TIM", lands: ["OR T", "OR R"] }] },
    { cable: "EM", from: { part: "DNA", lands: ["9", "8"] }, drops: [{ part: "CPU", lands: ["EMSC", "GND"] }] },
  ],
  labelLegend: HEAD_LEGEND,
  operation: { heading: "Lockdown Page", paragraphs: ["On a lockdown the LENS-2 board triggers the DNA-510. Its relay closes the PCMCPU's EM/SC input and its message plays into the PCMTIM's OVER RIDE: every zone at once, over any page."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Audio on 22/2 shielded (U4), 600 ohm line level; ground the shield at the PCM only.",
      "2. LENS always pages as an emergency all-call: OVER RIDE, never the normal page port.",
      "3. Put the DNA-510's 13.8 VAC adapter on the UPS.",
    ],
  },
};
