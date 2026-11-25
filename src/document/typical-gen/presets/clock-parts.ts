import type { PartSpec, Terminal } from "../types.ts";

/**
 * Sapling clock parts (docs/reference/clock-design.md 2): sizes from
 * Sapling's sheets, heights from Plot's defaults (3): classroom clocks 8'-0"
 * to center, gym clocks 10'-0" with a SAG-1200 guard, a two-sided pole
 * clock's lowest edge 7'-0" (ADA 307.2 needs 6'-8"), the master's top 6'-0".
 */

const RJ45: Terminal = { name: "ETH", text: "RJ45", jack: "rj45", role: "data" };
const CORD: Terminal = { name: "AC", text: "120 VAC Cord", jack: "cord", role: "mains" };

export const MASTER: PartSpec = {
  id: "MC", kind: "other", label: "Master Clock", nameLines: ["Master Clock, 900 MHz", "(Sapling SMA-3S0-1004-1)"],
  keyText: "Sapling, Master Clock, Wall Mount, 900 MHz Transmitter, 4 Relays, SMA-3S0-1004-1", productId: "Sapling SMA-3S0-1004-1",
  size: { w: 17.5, h: 11, d: 1.75 }, mount: { heightIn: 66.5, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [
    RJ45, CORD,
    { name: "R1C", text: "ZONE 1 C", role: "relayC", contact: "Zone 1", blockStart: true }, { name: "R1NO", text: "ZONE 1 NO", role: "relayNO", contact: "Zone 1" },
    { name: "485A", text: "RS-485 A", role: "signal", blockStart: true }, { name: "485B", text: "RS-485 B", role: "signal" },
  ],
};

export const masterWith = (names: readonly string[]): PartSpec => ({ ...MASTER, terminals: MASTER.terminals.filter((t) => names.includes(t.name)) });

export function analogClock(id: string, inches: 12 | 16, heightIn: number, keyed = true): PartSpec {
  return {
    id, kind: "other", label: `Wireless Clock, ${inches} in`, nameLines: [`Wireless Clock, ${inches} in`, "(Sapling SAL, Battery)"],
    keyText: `Sapling, Wireless Analog Clock, ${inches} in, Battery, SAL-4BS-${inches}R-0`, productId: `Sapling SAL-4BS-${inches}R-0`,
    size: { w: inches, h: inches, d: 2 }, mount: { heightIn, ref: "floor" }, slot: "wall", face: "both", dimension: true,
    terminals: [], ...(keyed ? {} : { keyed: false }),
  };
}

export const GUARD: PartSpec = {
  id: "GRD", kind: "mountKit", art: "guard", within: "CLK", label: "Wire Guard", keyText: "Sapling, Wire Guard for Analog Clocks, SAG-1200", productId: "Sapling SAG-1200",
  size: { w: 22.4, h: 19.4, d: 4.8 }, mount: { heightIn: 120, ref: "floor" }, slot: "wall", face: "both", terminals: [],
};

/** Two 12 in clocks back to back in Sapling's double mount housing, on a wall arm: about 20 in tall. */
export const DOUBLE: PartSpec = {
  id: "DBL", kind: "other", label: "Two-Sided Clock", nameLines: ["Two-Sided Clock, 2 x 12 in", "(Sapling SAL + SAH-1BD-12R-0)"],
  keyText: "Sapling, Double Mount Housing with Two 12 in Wireless Clocks, Battery, SAH-1BD-12R-0", productId: "Sapling SAH-1BD-12R-0",
  size: { w: 14, h: 20, d: 7 }, mount: { heightIn: 94, ref: "floor" }, slot: "wall", face: "both", dimension: true, terminals: [],
};

export const IP_CLOCK: PartSpec = {
  id: "CLK", kind: "other", label: "IP Clock", nameLines: ["IP Clock, 12 in", "(Sapling SAP, PoE Class 1)"],
  keyText: "Sapling, IP Analog Clock, 12 in, PoE, SAP-4BS-12R-0", productId: "Sapling SAP-4BS-12R-0",
  size: { w: 12, h: 12, d: 2 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  poe: { class: 1, watts: 4 }, terminals: [{ ...RJ45, text: "RJ45 (PoE)" }], within: "BOX",
};

export const REPEATER: PartSpec = {
  id: "RPT", kind: "other", label: "Wireless Repeater", nameLines: ["Wireless Repeater, 900 MHz", "(Sapling SMA-1SR-0000-1)"],
  keyText: "Sapling, Wireless Repeater, SMA-1SR-0000-1", productId: "Sapling SMA-1SR-0000-1",
  size: { w: 11, h: 8, d: 1.7 }, mount: { heightIn: 100, ref: "floor" }, slot: "wall", face: "both", dimension: true, terminals: [CORD],
};

export const CONVERTER: PartSpec = {
  id: "CB", kind: "powerSupply", label: "Converter Box", nameLines: ["2-Wire Converter Box", "(Sapling SCB-100-000-1A)"],
  keyText: "Sapling, 2-Wire Converter Box, SCB-100-000-1A", productId: "Sapling SCB-100-000-1A",
  size: { w: 11, h: 3.5, d: 7 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "485A", text: "RS-485 A", role: "signal" }, { name: "485B", text: "RS-485 B", role: "signal" },
    { name: "R1+", text: "RUN 1 +", role: "source+", blockStart: true }, { name: "R1-", text: "RUN 1 −", role: "source-" },
    CORD,
  ],
};

export function wiredClock(id: string, remote = false): PartSpec {
  return {
    id, kind: "other", label: remote ? "Next Clock" : "Wired Clock, 12 in", nameLines: [remote ? "Next Clock" : "Wired Clock, 12 in", "(Sapling SAM, 2-Wire)"],
    keyText: "Sapling, Wired Analog Clock, 12 in, 2-Wire, SAM-4BS-12R", productId: "Sapling SAM 2-wire clock",
    size: { w: 12, h: 12, d: 2 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: !remote,
    ...(remote ? { keyed: false, role: "remote" as const } : {}),
    terminals: [{ name: "+", text: "+", role: "power+" }, { name: "-", text: "−", role: "power-" }],
    within: remote ? undefined : "BOX",
  };
}

/**
 * Sapling SBL 3100 wireless digital clock, 4 in red digits, 115 VAC: 14.13 x 7.56 x 4.38 in surface mount, 45 mA at
 * 115 VAC (Sapling SBL 3000 spec V4.9). It has no battery model, so it needs a 120 VAC feed (clock-design.md 2).
 */
export const DIGITAL_CLOCK: PartSpec = {
  id: "CLK", kind: "other", label: "Wireless Digital Clock", nameLines: ["Wireless Digital Clock, 4 in", "(Sapling SBL, 120 VAC)"],
  keyText: "Sapling, Wireless Digital Clock, 4 in Red, 4 Digits, 120 VAC, SBL-31S-404-1R", productId: "Sapling SBL-31S-404-1R",
  size: { w: 14.13, h: 7.56, d: 4.38 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true, terminals: [CORD],
};

/**
 * Sapling SMA 1000 Network Repeater: takes the time from the master over the LAN and sends it on 900 MHz in a building
 * the master's radio cannot reach (Sapling Network Repeater spec V3.1: 85-264 VAC, RJ45 LAN input, 11 x 8 x 1.7 in, 7 in
 * antenna; SMA 1000 Network Repeater manual V5.1: wall mount, indoors only). Sapling's sheet gives no plain ordering
 * code, so the key names the product, not a part number.
 */
export const NETWORK_REPEATER: PartSpec = {
  id: "RPT", kind: "other", label: "Network Repeater", nameLines: ["Network Repeater, 900 MHz", "(Sapling SMA 1000)"],
  keyText: "Sapling, SMA 1000 Network Repeater, Wall Mount, 900 MHz, LAN Input", productId: "Sapling SMA 1000 Network Repeater",
  size: { w: 11, h: 8, d: 1.7 }, mount: { heightIn: 100, ref: "floor" }, slot: "wall", face: "both", dimension: true, terminals: [RJ45, CORD],
};
