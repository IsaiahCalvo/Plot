/**
 * The parts a panel layout is built from: enclosures, access boards, power
 * supplies, lock outputs and batteries, at real size (inches, height x width)
 * with the ratings the power budget and the circuit checker need. Sources are
 * in docs/reference/products/panel-layouts.md and verkada-access.md. A number
 * marked `check` is from memory of the maker's sheet, not a file in the repo:
 * the report lists them for Isaiah to confirm.
 */

export type PanelFamily = "verkada" | "mercury" | "ipro" | "lens";

export const FAMILY_WORDS: Record<PanelFamily, string> = {
  verkada: "Verkada",
  mercury: "Mercury with Altronix power",
  ipro: "i-PRO MonitorCast",
  lens: "LENS",
};

export interface Product {
  readonly maker: string;
  readonly description: string;
  readonly model: string;
  /** Real size, inches. */
  readonly h: number;
  readonly w: number;
  /** Depth, inches, for the wall field and the enclosure schedule. */
  readonly d?: number;
  /** Most amps it takes at 120 VAC, from the maker's input rating. Absent: not on building power, or not published. */
  readonly inputAmps?: number;
  /** Words for the power column when there is no number ("PoE"). */
  readonly inputWords?: string;
  /** True when a size or rating is not from a published sheet in the repo. */
  readonly check?: boolean;
}

/** Each door port's terminals, as the board prints them. */
export interface Board extends Product {
  /** Doors one board serves. */
  readonly doors: number;
  /** "Door", "Reader". */
  readonly portWord: string;
  /** Terminals on every door port. */
  readonly port: readonly string[];
  /** Terminals the board has once, shared by every door (Verkada's 12V AUX). */
  readonly shared: readonly string[];
  /** Reader port: mA at 12 VDC, per reader. */
  readonly readerMa: number;
  /** The shared AUX output, mA at 12 VDC, for all doors together. */
  readonly auxMa?: number;
  /** Wet lock relay: mA at 12 VDC per door. Absent: the relay is dry, locks need a lock power supply. */
  readonly wetLockMa?: number;
  /** What the board itself draws, mA at 12 VDC (not readers or locks). */
  readonly selfMa?: number;
  /** Power the box takes in, watts, when the board has its own supply (Verkada). */
  readonly builtInWatts?: number;
  /** Board sits in its own sealed box; nothing else goes inside. */
  readonly sealed?: boolean;
}

export interface Supply extends Product {
  /** Output, amps at 12 VDC. */
  readonly amps: number;
  /** Fused or managed outputs a lock or a board can land on. */
  readonly outputs: number;
  /** Most one output gives, amps. */
  readonly outputAmps: number;
  /** "Output". */
  readonly outputWord: string;
}

export interface Enclosure extends Product {
  /** The part number ordered, when it is not the model (LifeSafety Power's built-up numbers). */
  readonly partNumber?: string;
  /** Board slots on the main backplate; more boards go on the door backplate. */
  readonly slots: number;
  /** Door backplate slots (LifeSafety Power E8M2). 0: no door backplate. */
  readonly doorSlots: number;
}

/** Verkada door port words, as the AC12, AC42 and AC62 guides print them (door-verkada-parts.ts). */
const VERKADA_PORT = ["A", "B", "+", "-", "D0", "D1", "LED", "BZR", "NC", "COM", "NO", "REX1", "GND (REX1)", "REX2", "GND (REX2)", "DPI", "GND (DPI)"];
// Integration: the base branch's EDC library re-audit (645e5b3) renamed the REX supply terminals to
// name the AC12's 12V Out header too; both spellings land on the shared 12 V output.
const VERKADA_SHARED = ["12V+ (AUX)", "12V- (AUX)", "12V+ (AUX; AC12: 12V Out +)", "12V- (AUX; AC12: 12V Out -)", "AUX IN1", "AUX IN2", "FAI"];

export const VERKADA_AC12: Board = {
  maker: "Verkada", description: "1-Door Access Controller", model: "AC12", h: 6.9, w: 6.9, d: 2.2, inputWords: "PoE",
  doors: 1, portWord: "Door", port: VERKADA_PORT, shared: VERKADA_SHARED, readerMa: 250, auxMa: 100, sealed: true,
};
export const VERKADA_AC42: Board = {
  maker: "Verkada", description: "4-Door Access Controller", model: "AC42", h: 16.4, w: 12.6, d: 4.6, inputAmps: 1.5,
  doors: 4, portWord: "Door", port: VERKADA_PORT, shared: VERKADA_SHARED, readerMa: 250, auxMa: 250, wetLockMa: 700, builtInWatts: 60, sealed: true,
};
export const VERKADA_AC62: Board = {
  maker: "Verkada", description: "16-Door Access Controller", model: "AC62", h: 30, w: 20, d: 7, inputAmps: 2.92,
  doors: 16, portWord: "Door", port: VERKADA_PORT, shared: VERKADA_SHARED, readerMa: 250, auxMa: 1000, wetLockMa: 1000, builtInWatts: 350, sealed: true,
};

/** Mercury reader port and the inputs and relay each door takes (MR52 Series 3 manual; check). */
const MERCURY_PORT = ["VO", "GND", "D0/TR+", "D1/TR-", "LED", "BZR", "IN DC", "IN DC RTN", "IN REX", "IN REX RTN", "K NO", "K C", "K NC"];

export const MERCURY_LP1502: Board = {
  maker: "Mercury", description: "Intelligent Controller, 2 Readers", model: "LP1502", h: 8, w: 6,
  doors: 2, portWord: "Reader", port: MERCURY_PORT, shared: [], readerMa: 150, selfMa: 300, check: true,
};
export const MERCURY_MR52: Board = {
  maker: "Mercury", description: "Dual Reader Interface Module", model: "MR52", h: 8, w: 6,
  doors: 2, portWord: "Reader", port: MERCURY_PORT, shared: [], readerMa: 150, selfMa: 250, check: true,
};
/** i-PRO sells the same Mercury boards under MonitorCast part numbers. */
export const IPRO_LP1502: Board = { ...MERCURY_LP1502, maker: "i-PRO", model: "MC-LP1502" };
export const IPRO_MR52: Board = { ...MERCURY_MR52, maker: "i-PRO", model: "MC-MR52" };

/** ACM Series install guide Rev. 050819 p. 2 and datasheet p. 1-2 (docs/reference/products/altronix.md). */
export const ALTRONIX_LOCK: Supply = {
  maker: "Altronix", description: "Lock Power Supply, 8 Fused Relay Outputs, Fire Alarm Disconnect", model: "AL600ULACM", h: 15.5, w: 12.23, d: 4.5,
  amps: 6, outputs: 8, outputAmps: 3.5, outputWord: "Output", inputAmps: 3.5,
};
export const ALTRONIX_BOARD: Supply = {
  maker: "Altronix", description: "Board Power Supply, 8 PTC Outputs", model: "AL400ULPD8", h: 13.5, w: 13, amps: 4, outputs: 8, outputAmps: 2, outputWord: "Output", check: true,
};
export const LSP_FPO250: Supply = {
  maker: "LifeSafety Power", description: "Lock Power Supply, 250 W, with M8 Managed Outputs", model: "FPO250-M8", h: 10, w: 7,
  amps: 20, outputs: 16, outputAmps: 3, outputWord: "Output",
};
export const LSP_FPO150: Supply = {
  maker: "LifeSafety Power", description: "Board Power Supply, 150 W, with D8P Outputs", model: "FPO150-D8P", h: 10, w: 7,
  amps: 12, outputs: 8, outputAmps: 2.5, outputWord: "Output", check: true,
};

export const ALTRONIX_TROVE: Enclosure = {
  maker: "Altronix", description: "Enclosure with Mercury Backplate", model: "Trove2M2", h: 36.25, w: 27.25, slots: 6, doorSlots: 0, check: true,
};
export const LSP_E8M: Enclosure = {
  maker: "LifeSafety Power", description: "Unified Enclosure with Mercury Backplate", model: "E8M2", h: 36, w: 30, slots: 6, doorSlots: 6,
};
export const LENS_CABINET: Enclosure = {
  maker: "EDC", description: "LENS Cabinet (to be confirmed)", model: "LENS", h: 30, w: 24, slots: 4, doorSlots: 0, check: true,
};

export interface Battery extends Product {
  readonly volts: number;
  readonly ah: number;
}

export const BATTERY_4AH: Battery = { maker: "Verkada", description: "Backup Battery, 12 V 4.5 Ah", model: "ACC-BAT-4AH", h: 3.5, w: 3.9, volts: 12, ah: 4.5 };
export const BATTERY_18AH: Battery = { maker: "Verkada", description: "Backup Battery, 24 V 18 Ah", model: "ACC-BAT-18AH", h: 6.7, w: 7.3, volts: 24, ah: 18 };
export const BATTERY_7AH: Battery = { maker: "", description: "Battery, 12 V 7 Ah, sealed lead acid", model: "", h: 2.6, w: 6, volts: 12, ah: 7 };

/** LENS parts: names only until EDC sends a build photo or BOM (panel-layouts.md, question 3). */
export const LENS_PARTS: readonly Product[] = [
  { maker: "EDC", description: "LENS Controller", model: "", h: 8, w: 6, check: true },
  { maker: "", description: "DC Power Supply with Battery Charger", model: "", h: 8, w: 7, check: true },
  { maker: "", description: "Strobe Relay Board", model: "", h: 5, w: 6, check: true },
  { maker: "", description: "Paging Audio Interface", model: "", h: 4, w: 6, check: true },
  { maker: "", description: "UHF Radio Transmitter (LENS III)", model: "", h: 4, w: 6, check: true },
];
