import { deviceField, type Device } from "../device.ts";
import { seriesPrefix, typicalCodeOf, type SystemHost } from "./host.ts";
import { SYSTEM_PRODUCTS, type SystemProduct } from "./products.ts";

/**
 * What a Device is in a clock system (docs/reference/clock-design.md 4a).
 * Tags: CW wireless analog, CP IP (PoE) analog, CL wired (2-wire) analog,
 * DW wireless digital; "-2" two-sided on a pole or double mount; a G after
 * the letters means a wire guard (CWG); MC master clock, RPT repeater, CB
 * 2-wire converter box. Read from the Block, then the tag prefix, then the
 * clock Typical.
 */
export type ClockRole = "cw" | "cwg" | "cw2" | "cp" | "cp2" | "cl" | "dw" | "mc" | "rpt" | "cb";

const BY_BLOCK: Readonly<Record<string, ClockRole>> = {
  "block-cw": "cw", "block-cwg": "cwg", "block-cw2": "cw2", "block-cp": "cp", "block-cp2": "cp2", "block-cl": "cl",
  "block-dw": "dw", "block-mc": "mc", "block-rpt": "rpt", "block-cb": "cb",
};

const BY_PREFIX: Readonly<Record<string, ClockRole>> = {
  CW: "cw", CWG: "cwg", "CW-2": "cw2", CWD: "cw2", CP: "cp", "CP-2": "cp2", CPD: "cp2", CL: "cl", DW: "dw", MC: "mc", RPT: "rpt", CB: "cb",
};

const BY_CODE: Readonly<Record<string, ClockRole>> = { Z1: "mc", Z2: "cw", Z3: "cwg", Z4: "cw2", Z5: "cp", Z6: "rpt", Z7: "cl", Z9: "dw", Z10: "rpt" };

export function clockRole(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): ClockRole | null {
  return BY_BLOCK[device.blockId] ?? BY_PREFIX[seriesPrefix(host, device).toUpperCase()] ?? BY_CODE[typicalCodeOf(host, device)] ?? null;
}

export const isWireless = (r: ClockRole | null) => r === "cw" || r === "cwg" || r === "cw2" || r === "dw";
export const isIpClock = (r: ClockRole | null) => r === "cp" || r === "cp2";
export const isClockFace = (r: ClockRole | null) => isWireless(r) || isIpClock(r) || r === "cl";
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
  const id: Record<ClockRole, string> = { cw: "sal16", cwg: "sal16", cw2: "sal12", cp: "sap12", cp2: "sap12", cl: "sam12", dw: "sbl3100", mc: "sma3000", rpt: "rpt", cb: "scb" };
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
};
