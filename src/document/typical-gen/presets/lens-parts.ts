import type { PartSpec, Terminal } from "../types.ts";

/**
 * LENS head-end parts (family X). Terminal words as the makers print them:
 * - AtlasIED IP-1522LR (14-pos plug, docs/reference/lens-demo-wall.md 2.5):
 *   Vin+, Vin−, Vout, Gnd, In1+, In1−, In2+, In2−, 1C, 1NC, 1NO, 2C, 2NC,
 *   2NO. Inputs are optically isolated (4 to 26 VDC), relays form C 3 A @ 24 VDC.
 * - CZH-LABS D-1384 fuse block: V1 to V6, each + and −, 3 A fuses.
 * - Altronix AL400ULXB2: DC + / −, RL2 (AC fail) and RL3 (battery fail) NC C NO, BAT + / −.
 * - Viking K-202-DVA J1: IN1, GND, IN2, GND, RES, EARTH; J2 TELCO (RJ11); J3 12 VDC barrel.
 * - Altronix ACM8: Control + / −, Output n + / − (fail-secure: on when triggered).
 * - Viking DNA-510: 2–3 Audio Out 2, 6–7 Trigger In, 8 N.O., 9 COM, 10 N.C.
 * - American Time EverAlert Integrator: Input 1 two-pin plug.
 */

/** The LENS IP cabinet: the dashed box round the head-end parts in the wiring. */
export const LENS_CAB: PartSpec = {
  id: "CAB", kind: "mountKit", role: "enclosure", label: "LENS IP Head End Cabinet", productId: "Eastern DataComm LENS IP cabinet",
  keyed: false, size: { w: 24, h: 30, d: 8 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

export const LENS2_CAB: PartSpec = { ...LENS_CAB, label: "LENS-2 Controller Cabinet", productId: "Eastern DataComm LENS-2 cabinet" };

/** The cabinet keyed, for the head-end details whose view is the cabinet itself. */
export const LENS_CAB_KEYED: PartSpec = { ...LENS_CAB, keyed: true, keyText: "Eastern DataComm, LENS IP Head End Cabinet (Altronix-Built), LENS IP" };
export const LENS2_CAB_KEYED: PartSpec = { ...LENS2_CAB, keyed: true, keyText: "Eastern DataComm, LENS-2 Controller Cabinet (Altronix-Built), LENS-2" };

type Pick = readonly string[];
const only = (all: Terminal[], names?: Pick): Terminal[] => (names ? all.filter((t) => names.includes(t.name)) : all);

/** IP-1522LR, tagged as EDC tags it on the DIN rail ("Reset and Strobes"). Pass the terminals the typical uses. */
export function io1522(id: string, tag: string, names?: Pick): PartSpec {
  const relay = (n: 1 | 2): Terminal[] => [
    { name: `${n}C`, text: `${n}C`, role: "relayC", contact: `Relay ${n}` },
    { name: `${n}NC`, text: `${n}NC`, role: "relayNC", contact: `Relay ${n}` },
    { name: `${n}NO`, text: `${n}NO`, role: "relayNO", contact: `Relay ${n}` },
  ];
  const all: Terminal[] = [
    { name: "Vin+", role: "power+" }, { name: "Vin-", text: "Vin−", role: "power-" },
    { name: "Vout", role: "source+" }, { name: "Gnd", role: "source-" },
    { name: "In1+", role: "signal", blockStart: true }, { name: "In1-", text: "In1−", role: "signal" },
    { name: "In2+", role: "signal" }, { name: "In2-", text: "In2−", role: "signal" },
    ...relay(1).map((t, i) => (i === 0 ? { ...t, blockStart: true } : t)), ...relay(2),
    { name: "ETH", text: "RJ45 (PoE)", jack: "rj45", role: "data", blockStart: true },
  ];
  return {
    id, kind: "other", label: `I/O Module "${tag}"`, nameLines: ["IP Logic/Relay Module", `(AtlasIED IP-1522LR, "${tag}")`],
    keyText: "AtlasIED, IP Logic/Relay Module, IP-1522LR", productId: "AtlasIED IP-1522LR",
    size: { w: 3.5, h: 4.4, d: 2.4 }, mount: { heightIn: 52, ref: "floor" }, slot: "backboard", face: "both", role: "remote", keyed: false,
    terminals: only(all, names), within: "CAB",
  };
}

/** D-1384 fuse block outputs, each + and − (3 A fuse). */
export function fuseBlock(outputs: readonly number[]): PartSpec {
  return {
    id: "FB", kind: "powerSupply", label: "Fuse Block", nameLines: ["Fuse Block", "(CZH-LABS D-1384, 3 A Fuses)"],
    keyText: "CZH-LABS, 6-Output Fuse Block, D-1384", productId: "CZH-LABS D-1384",
    size: { w: 4.5, h: 3, d: 2.5 }, mount: { heightIn: 72, ref: "floor" }, slot: "backboard", face: "both", role: "remote", keyed: false,
    terminals: outputs.flatMap((n, i): Terminal[] => [{ name: `V${n}+`, role: "source+", ...(i ? { blockStart: true } : {}) }, { name: `V${n}-`, text: `V${n}−`, role: "source-" }]),
    within: "CAB",
  };
}

export const AL400: PartSpec = {
  id: "PSU", kind: "powerSupply", label: "Power Supply/Charger", nameLines: ["Power Supply/Charger", "(Altronix AL400ULXB2, 12 VDC)"],
  keyText: "Altronix, Power Supply/Charger, 12 VDC 4 A, AL400ULXB2", productId: "Altronix AL400ULXB2",
  size: { w: 9, h: 4.5, d: 2 }, mount: { heightIn: 72, ref: "floor" }, slot: "backboard", face: "both", role: "remote", keyed: false,
  terminals: [
    { name: "RL2 NC", text: "NC", strip: "RL2 AC FAIL", role: "relayNC", contact: "AC Fail" }, { name: "RL2 C", text: "C", role: "relayC", contact: "AC Fail" }, { name: "RL2 NO", text: "NO", role: "relayNO", contact: "AC Fail" },
    { name: "RL3 NC", text: "NC", strip: "RL3 BAT FAIL", role: "relayNC", contact: "Battery Fail" }, { name: "RL3 C", text: "C", role: "relayC", contact: "Battery Fail" }, { name: "RL3 NO", text: "NO", role: "relayNO", contact: "Battery Fail" },
  ],
  within: "CAB",
};

export function dialer(names?: Pick): PartSpec {
  const all: Terminal[] = [
    { name: "IN1", strip: "J1", role: "signal" }, { name: "GND", role: "signal" }, { name: "IN2", role: "signal" }, { name: "GND2", text: "GND", role: "signal" },
    { name: "RES", role: "signal" }, { name: "EARTH", role: "ground" },
    { name: "TELCO", text: "J2 TELCO", jack: "rj11", role: "data", blockStart: true },
    { name: "DC", text: "J3 12 VDC", jack: "barrel", role: "power~" },
  ];
  return {
    id: "DLR", kind: "other", label: "Voice Dialer", nameLines: ["Two Input Voice Dialer", "(Viking K-202-DVA)"],
    keyText: "Viking, Two Input Voice Dialer, K-202-DVA", productId: "Viking K-202-DVA",
    size: { w: 6, h: 4.5, d: 1.5 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", role: "remote", keyed: false,
    terminals: only(all, names), within: "CAB",
  };
}

export const ATS_INTEGRATOR: PartSpec = {
  id: "ATSI", kind: "other", label: "EverAlert Integrator", nameLines: ["EverAlert Integrator", "(American Time)"],
  keyText: "American Time, EverAlert Integrator, LENSEAIV3", productId: "American Time EverAlert Integrator",
  size: { w: 5, h: 1.5, d: 4 }, mount: { heightIn: 54, ref: "floor" }, slot: "backboard", face: "both", keyed: true, dimension: false,
  terminals: [
    { name: "IN1 A", text: "INPUT 1", role: "signal" }, { name: "IN1 B", text: "INPUT 1", role: "signal" },
    { name: "ETH", text: "ETHERNET", jack: "rj45", role: "data", blockStart: true }, { name: "DC", text: "9 VDC", jack: "barrel", role: "power~" },
  ],
};

/** Altronix ACM8 in the LENS expansion box: Control input and the outputs a typical uses. */
export function acm8(outputs: readonly number[]): PartSpec {
  return {
    id: "ACM", kind: "powerSupply", label: "Access Power Controller", nameLines: ["Access Power Controller", "(Altronix ACM8, LENS Expansion)"],
    keyText: "Altronix, 8-Output Access Power Controller (LENS Expansion), ACM8", productId: "Altronix ACM8",
    size: { w: 7, h: 3.5, d: 1.5 }, mount: { heightIn: 48, ref: "floor" }, slot: "backboard", face: "both", role: "remote", keyed: false,
    terminals: [
      { name: "CTRL+", text: "CONTROL +", role: "signal" }, { name: "CTRL-", text: "CONTROL −", role: "signal" },
      ...outputs.flatMap((n): Terminal[] => [{ name: `OUT${n}+`, text: `OUT ${n} +`, role: "source+", blockStart: true }, { name: `OUT${n}-`, text: `OUT ${n} −`, role: "source-" }]),
    ],
    within: "EXPC",
  };
}

export const EXP_CAB: PartSpec = { ...LENS_CAB, id: "EXPC", label: "LENS Expansion (BC400)", productId: "Eastern DataComm LENSEXP-2", size: { w: 15.5, h: 12, d: 4.5 } };
