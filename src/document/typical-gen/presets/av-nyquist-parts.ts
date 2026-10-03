import type { PartSpec, Terminal } from "../types.ts";
import { HEAD_RACK } from "./av-head-parts.ts";

/**
 * Nyquist and legacy paging parts for V11–V17 (docs/reference/paging-design.md
 * and paging-demo-wall.md). Terminal words as the makers print them:
 * - NQ-A4060-G2: two bridged 70 V outputs, CH 1 and CH 2 (+, −), RJ45, line cord.
 * - NQ-E7030: 24 station plugs, each S S A G; RJ45; IEC inlet.
 * - NQ-E7010: two 5-pin plugs, 1 2 3 4 G (contact inputs; open-collector outputs).
 * - Algo 8301: LINE OUT, RELAY OUT; Algo 8373: LINE OUT, AMP IN, CH 1 to CH 3, RELAY OUT.
 * - PCM2000: PCMTIM OVER RIDE and PAGE PORT jacks; PCMCPU EM/SC and GND.
 */

const inRack = (p: Omit<PartSpec, "mount" | "slot" | "face" | "within">, heightIn: number): PartSpec => ({
  mount: { heightIn, ref: "floor" }, slot: "backboard", face: "both", within: "RACK", ...p,
});

/** The existing paging head end on its backboard: the dashed box round the legacy parts in the wiring. */
export const PAGING_BOARD: PartSpec = {
  id: "HE", kind: "mountKit", role: "enclosure", label: "Paging Head End", productId: "Existing paging backboard", byOthers: true,
  keyed: false, size: { w: 48, h: 36, d: 1 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

export const NQ_RACK: PartSpec = { ...HEAD_RACK, keyed: true, label: "Wall Cabinet", keyText: "Middle Atlantic, 10U Wall Cabinet, MA-EWR-10-17SD", productId: "Middle Atlantic MA-EWR-10-17SD", byOthers: false, mount: { heightIn: 54, ref: "floor" } };

const RJ45: Terminal = { name: "ETH", text: "RJ45", jack: "rj45", role: "data" };
const CORD: Terminal = { name: "AC", text: "Line Cord", jack: "cord", role: "mains" };

export function nqAmp(remote: boolean): PartSpec {
  return inRack({
    id: "AMP", kind: "amplifier", label: "Nyquist Amplifier", nameLines: ["Nyquist Amplifier, 2 x 120 W at 70 V", "(Bogen NQ-A4060-G2, Bridged)"],
    keyText: "Bogen, Nyquist Amplifier, 2 x 120 W at 70 V, NQ-A4060-G2", productId: "Bogen NQ-A4060-G2",
    size: { w: 19, h: 3.5, d: 14 }, terminals: [
      { name: "CH1+", text: "CH 1 +", strip: "70 V OUT", role: "signal" }, { name: "CH1-", text: "CH 1 −", role: "signal" },
      { name: "CH2+", text: "CH 2 +", role: "signal" }, { name: "CH2-", text: "CH 2 −", role: "signal" },
      { ...RJ45, blockStart: true }, CORD,
    ],
    ...(remote ? { role: "remote" as const, keyed: false } : {}),
  }, 46);
}

export const E7030: PartSpec = inRack({
  id: "BRG", kind: "pagingInterface", label: "Analog Station Bridge", nameLines: ["Analog Station Bridge, Port n", "(Bogen NQ-E7030)"],
  keyText: "Bogen, Nyquist Analog Station Bridge, 24 Stations, NQ-E7030", productId: "Bogen NQ-E7030", role: "remote", keyed: false,
  size: { w: 19, h: 1.75, d: 10 }, terminals: [
    { name: "S1", text: "S", strip: "STATION n", role: "signal" }, { name: "S2", text: "S", role: "signal" },
    { name: "A", text: "A", role: "signal" }, { name: "G", text: "G", role: "signal" },
  ],
}, 50);

export const E7010: PartSpec = inRack({
  id: "IO", kind: "pagingInterface", label: "Nyquist I/O Controller", nameLines: ["Nyquist I/O Controller", "(Bogen NQ-E7010)"],
  keyText: "Bogen, Nyquist I/O Controller, NQ-E7010", productId: "Bogen NQ-E7010",
  size: { w: 8.5, h: 1.75, d: 6 }, terminals: [{ name: "IN1", text: "1", strip: "INPUTS", role: "signal" }, { name: "ING", text: "G", role: "signal" }],
}, 42);

/**
 * The NQ-E7010 with its RJ45 named: it runs on PoE from the paging switch
 * (V17 patches it on port 3), which is its voltage on a detail that draws
 * only its contact inputs (V15). The jack is not wired there, so not drawn.
 */
export const E7010_POE: PartSpec = { ...E7010, terminals: [...E7010.terminals, { name: "ETH", text: "RJ45 (PoE)", jack: "rj45", role: "data", blockStart: true }] };

export const PCMTIM: PartSpec = {
  id: "TIM", kind: "pagingInterface", label: "Telephone Interface Module", nameLines: ["Telephone Interface Module", "(Bogen PCM2000 PCMTIM)"],
  keyText: "Bogen, PCM2000 Telephone Interface Module, PCMTIM", productId: "Bogen PCMTIM", role: "remote", keyed: false,
  size: { w: 1.5, h: 9, d: 6 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  // Contact pins before audio pins, so the 8301's two pairs nest and never cross in the wiring.
  terminals: [
    { name: "PP2", text: "2", strip: "PAGE PORT", role: "signal" }, { name: "PP5", text: "5", role: "signal" },
    { name: "PP3", text: "3 (T)", role: "audioIn" }, { name: "PP4", text: "4 (R)", role: "audioIn" },
    { name: "OR T", text: "T", strip: "OVER RIDE", role: "audioIn", blockStart: true }, { name: "OR R", text: "R", role: "audioIn" },
  ],
};

export const PCMCPU: PartSpec = {
  id: "CPU", kind: "pagingInterface", label: "Central Processing Unit", nameLines: ["Central Processing Unit", "(Bogen PCM2000 PCMCPU)"],
  keyText: "Bogen, PCM2000 Central Processing Unit, PCMCPU", productId: "Bogen PCMCPU", role: "remote", keyed: false,
  size: { w: 1.5, h: 9, d: 6 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [{ name: "EMSC", text: "EM/SC", role: "signal" }, { name: "GND", text: "GND", role: "signal" }],
};

export const ALGO8301: PartSpec = {
  id: "ALG", kind: "pagingInterface", label: "IP Paging Adapter", nameLines: ["IP Paging Adapter", "(Algo 8301)"],
  keyText: "Algo, IP Paging Adapter and Scheduler, 8301", productId: "Algo 8301", poe: { class: 0, watts: 15.4 },
  size: { w: 5.5, h: 1.25, d: 4.5 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { ...RJ45, text: "RJ45 (PoE)" },
    { name: "LO+", text: "LINE OUT +", role: "audioOut", blockStart: true }, { name: "LO-", text: "LINE OUT −", role: "audioOut" },
    { name: "RNO", text: "RELAY OUT", role: "relayNO", contact: "Relay", blockStart: true }, { name: "RC", text: "RELAY OUT", role: "relayC", contact: "Relay" },
  ],
};

export const ALGO8373: PartSpec = {
  id: "ALG", kind: "pagingInterface", label: "IP Zone Paging Adapter", nameLines: ["IP Zone Paging Adapter", "(Algo 8373)"],
  keyText: "Algo, IP Zone Paging Adapter, 3 Zones, 8373", productId: "Algo 8373", poe: { class: 0, watts: 15.4 },
  size: { w: 6, h: 1.25, d: 4.5 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  // RJ45 and the zone outputs left, the amplifier loop right: the wiring's lines nest and never cross.
  terminals: [
    { ...RJ45, text: "RJ45 (PoE)" },
    ...[1, 2, 3].flatMap((n): Terminal[] => [{ name: `CH${n}+`, text: `CH ${n} +`, role: "signal", blockStart: true }, { name: `CH${n}-`, text: `CH ${n} −`, role: "signal" }]),
    { name: "LO+", text: "LINE OUT +", role: "audioOut", blockStart: true }, { name: "LO-", text: "LINE OUT −", role: "audioOut" },
    { name: "AI+", text: "AMP IN +", role: "signal", blockStart: true }, { name: "AI-", text: "AMP IN −", role: "signal" },
  ],
};

/** A legacy Bogen TPU amplifier on the backboard: TEL in, 70 V out (as V10's TPU60B, 100 W here). */
export const TPU: PartSpec = {
  id: "TPU", kind: "amplifier", label: "Paging Amplifier", nameLines: ["Paging Amplifier (Existing)", "(Bogen TPU-100B)"],
  keyText: "Bogen, 100 W Telephone Paging Amplifier (Existing), TPU-100B", productId: "Bogen TPU-100B", byOthers: true, keyed: false, role: "remote",
  size: { w: 14.19, h: 8.375, d: 3.625 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "70V", text: "70 V", role: "signal" }, { name: "COM", role: "signal" },
    { name: "TEL T", text: "T", strip: "TEL BAL", role: "audioIn", blockStart: true }, { name: "TEL R", text: "R", role: "audioIn" },
  ],
};
