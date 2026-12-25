import { deviceField, type Device } from "../device.ts";
import { seriesPrefix, typicalCodeOf, type SystemHost } from "./host.ts";
import { SYSTEM_PRODUCTS, type SystemProduct } from "./products.ts";

/**
 * What a Device is in a clock system (docs/reference/clock-design.md 4a).
 * Tags: CW wireless analog, CP IP (PoE) analog, CL wired (2-wire) analog,
 * DW wireless digital; "-2" two-sided on a pole or double mount; a G after
 * the letters means a wire guard (CWG); MC master clock, RPT repeater, CB
 * 2-wire converter box. Read from the Block, then the tag prefix, then the
 * clock Typical. BT is a Bluetooth clock, WF a Wi-Fi clock and CBH the clock Bluetooth bridge (Primex, Types Z11 to
 * Z13, clock-primex.ts): they take no master clock and no 900 MHz radio.
 */
export type ClockRole = "cw" | "cwg" | "cw2" | "cp" | "cp2" | "cl" | "dw" | "mc" | "rpt" | "cb" | "bt" | "wf" | "cbh";

const BY_BLOCK: Readonly<Record<string, ClockRole>> = {
  "block-cw": "cw", "block-cwg": "cwg", "block-cw2": "cw2", "block-cp": "cp", "block-cp2": "cp2", "block-cl": "cl",
  "block-dw": "dw", "block-mc": "mc", "block-rpt": "rpt", "block-cb": "cb",
};

const BY_PREFIX: Readonly<Record<string, ClockRole>> = {
  CW: "cw", CWG: "cwg", "CW-2": "cw2", CWD: "cw2", CP: "cp", "CP-2": "cp2", CPD: "cp2", CL: "cl", DW: "dw", MC: "mc", RPT: "rpt", CB: "cb", CBH: "cbh",
};

const BY_CODE: Readonly<Record<string, ClockRole>> = { Z1: "mc", Z2: "cw", Z3: "cwg", Z4: "cw2", Z5: "cp", Z6: "rpt", Z7: "cl", Z9: "dw", Z10: "rpt", Z11: "bt", Z12: "cbh", Z13: "wf", Z14: "bt", Z15: "wf" };

/** The Primex Typicals say what the Device is even on a CW Block: a CW on Z11 is a Bluetooth clock, not a 900 MHz one. */
const CODE_FIRST: Readonly<Record<string, ClockRole>> = { Z11: "bt", Z12: "cbh", Z13: "wf", Z14: "bt", Z15: "wf" };

/** The clock Typicals drawn behind a wire guard: Sapling's Z3 and Primex's Z14 (Bluetooth) and Z15 (Wi-Fi). */
export const GUARDED_CODES: ReadonlySet<string> = new Set(["Z3", "Z14", "Z15"]);

/** True when a clock hangs behind a wire guard: a CWG, or a clock on a guarded Typical. */
export function hasWireGuard(host: Pick<SystemHost, "stencil" | "typicals">, device: Device, role: ClockRole | null): boolean {
  return role === "cwg" || GUARDED_CODES.has(typicalCodeOf(host, device));
}

/** A wireless analog clock whose Model says Bluetooth or Wi-Fi (Primex's two lines on one OneVue server). */
export function wirelessKindOfModel(model: string): "bt" | "wf" | null {
  if (/\bbluetooth\b|\bBLE\b|142-DC/i.test(model)) return "bt";
  if (/\bwi-?fi\b|\bwireless lan\b/i.test(model)) return "wf";
  return null;
}

export function clockRole(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): ClockRole | null {
  const first = CODE_FIRST[typicalCodeOf(host, device)];
  if (first) return first;
  const role = BY_BLOCK[device.blockId] ?? BY_PREFIX[seriesPrefix(host, device).toUpperCase()] ?? BY_CODE[typicalCodeOf(host, device)] ?? null;
  return role === "cw" ? wirelessKindOfModel(deviceField(device, "model")) ?? role : role;
}

export const isWireless = (r: ClockRole | null) => r === "cw" || r === "cwg" || r === "cw2" || r === "dw";
export const isIpClock = (r: ClockRole | null) => r === "cp" || r === "cp2";
/** A Primex Bluetooth or Wi-Fi clock: battery, no cable, no master clock. */
export const isNetworkSynced = (r: ClockRole | null) => r === "bt" || r === "wf";
export const isClockFace = (r: ClockRole | null) => isWireless(r) || isIpClock(r) || r === "cl" || isNetworkSynced(r);
export const faces = (r: ClockRole | null) => (r === "cw2" || r === "cp2" ? 2 : 1);

export type ClockDevice = { readonly device: Device; readonly role: ClockRole };

export function clockDevices(host: Pick<SystemHost, "stencil" | "typicals" | "devices">): ClockDevice[] {
  const out: ClockDevice[] = [];
  for (const device of host.devices) {
    const role = clockRole(host, device);
    if (role) out.push({ device, role });
  }
  return out;
}

/** The part a clock Device is: its Model when it names one Plot knows, else the default for its role. */
export function clockProduct(device: Device, role: ClockRole): SystemProduct | undefined {
  const model = deviceField(device, "model");
  const known = [...SYSTEM_PRODUCTS.values()].find((p) => p.system === "clock" && model && model.toUpperCase().includes(p.model.toUpperCase()));
  if (known) return known;
  // A repeater on the LAN (Type Z10, or a Model that says so) is Sapling's network repeater, not the radio one.
  if (role === "rpt" && /\bnetwork\b/i.test(model)) return SYSTEM_PRODUCTS.get("nrpt");
  const id: Record<ClockRole, string> = { cw: "sal16", cwg: "sal16", cw2: "sal12", cp: "sap12", cp2: "sap12", cl: "sam12", dw: "sbl3100", mc: "sma3000", rpt: "rpt", cb: "scb", bt: "pbt12", wf: "pwf12", cbh: "pbrg" };
  return SYSTEM_PRODUCTS.get(id[role]);
}

export const CLOCK_ROLE_WORDS: Readonly<Record<ClockRole, string>> = {
  cw: "Wireless Clock, Analog",
  cwg: "Wireless Clock, Analog, Wire Guard",
  cw2: "Wireless Clock, Two-Sided",
  cp: "IP Clock, Analog (PoE)",
  cp2: "IP Clock, Two-Sided (PoE)",
  cl: "Wired Clock, 2-Wire",
  dw: "Wireless Clock, Digital (120 VAC)",
  mc: "Master Clock",
  rpt: "Wireless Repeater",
  cb: "2-Wire Converter Box",
  bt: "Bluetooth Clock, Analog",
  wf: "Wi-Fi Clock, Analog",
  cbh: "Clock Bluetooth Bridge (PoE)",
};
