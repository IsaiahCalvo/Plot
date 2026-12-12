import type { PartSpec } from "../types.ts";
import { DOOR_A1 } from "./door-a1.ts";
import { DOOR_STRIKE } from "./door-strike.ts";

/**
 * Locking hardware as first-class parts, every terminal from the maker's
 * instructions (see docs/reference/typicals/component-primer.md for each
 * source). Combined hardware (a lock with its own REX switch or door switch)
 * and separate hardware are both parts; a typical picks one or the other.
 */

const pick = (parts: PartSpec[], id: string): PartSpec => parts.find((p) => p.id === id)!;

/** Electrified mortise lock with built-in REX (Schlage L9000 class), as SE-011 A1 draws it. */
export const MORTISE_LOCK_REX: PartSpec = pick(DOOR_A1.parts, "LK");

/** Electric strike (HES 9600 class): two pigtails, fail secure as shipped. */
export const ELECTRIC_STRIKE: PartSpec = pick(DOOR_STRIKE.parts, "ES");

export interface MaglockOptions {
  id?: string;
  /** Built-in door position switch (Securitron "D"): Yellow common, Blue closed when the door is closed, Brown closed when open. */
  dps?: boolean;
  /** BondSTAT magnetic bond sensor (Securitron "B"): White common, Green closed when the lock is secure, Orange when not. */
  bond?: boolean;
  leaf?: "active" | "inactive";
}

/**
 * Electromagnetic lock, Securitron M62 (1,200 lb): Red +12/24 VDC (auto
 * sensing), Black 0 V; 250 mA at 12 V, 150 mA at 24 V. Installation
 * instructions PN 500-10420 Rev. F, sections 5.3.2, 5.3.4, 5.3.5.
 * Mounted on the head stop at the latch corner, on the secure side.
 */
export function maglock(o: MaglockOptions = {}): PartSpec {
  const terminals: PartSpec["terminals"] = [
    { name: "Lock +", lead: "Red", role: "power+" },
    { name: "Lock -", lead: "Black", role: "power-" },
  ];
  const internals: NonNullable<PartSpec["internals"]> = [{ kind: "coil", terminals: ["Lock +", "Lock -"], caption: "Lock" }];
  if (o.dps) {
    // Common in the middle, as SE-011 draws a form C contact.
    terminals.push({ name: "DPS NO", lead: "Blue", role: "relayNO", contact: "DPS" }, { name: "DPS C", lead: "Yellow", role: "relayC", contact: "DPS" }, { name: "DPS NC", lead: "Brown", role: "relayNC", contact: "DPS" });
    internals.push({ kind: "contactNO", terminals: ["DPS NO", "DPS C"] }, { kind: "contactNC", terminals: ["DPS NC", "DPS C"], caption: "Door Contact" });
  }
  if (o.bond) {
    terminals.push({ name: "Bond NO", lead: "Green", role: "relayNO", contact: "Bond" }, { name: "Bond C", lead: "White", role: "relayC", contact: "Bond" }, { name: "Bond NC", lead: "Orange", role: "relayNC", contact: "Bond" });
    internals.push({ kind: "contactNO", terminals: ["Bond NO", "Bond C"] }, { kind: "contactNC", terminals: ["Bond NC", "Bond C"], caption: "Bond Sensor" });
  }
  const extras = [o.dps ? "Built-in Door Contact" : "", o.bond ? "Bond Sensor" : ""].filter(Boolean);
  return {
    id: o.id ?? "ML",
    kind: "maglock",
    label: extras.length ? `Magnetic Lock w/ ${extras.join(" and ")}` : "Magnetic Lock",
    nameLines: extras.length ? ["Magnetic Lock w/", ...extras] : undefined,
    keyText: o.dps ? "Electromagnetic Lock with Door Position Switch" : "Electromagnetic Lock",
    productId: `Securitron M62${o.bond ? "B" : ""}${o.dps ? "D" : ""} (by others)`,
    byOthers: true,
    size: { w: 10.5, h: 2.9, d: 1.6 },
    mount: { heightIn: -1.5, ref: "frameTop" },
    slot: "frameHead",
    face: "exit",
    leaf: o.leaf,
    boxNote: o.dps ? "When the door is open" : undefined,
    terminals,
    internals,
  };
}

export interface ExitDeviceOptions {
  id?: string;
  /** Quiet electric latch retraction (Von Duprin QEL): 24 VDC, 1.0 A inrush, 0.14 A holding, not polarized. */
  qel?: boolean;
  leaf?: "active" | "inactive";
}

/**
 * Exit device (crash bar), Von Duprin 98/99 class, with the RX request-to-exit
 * switch (form C, signals the bar is pushed). RX-LC low-current leads per the
 * Von Duprin Electrical Options Booklet page 12: Blue NO, Green C, Yellow NC.
 * With `qel` the bar's latch retracts electrically (booklet pages 2-4; the
 * PS914 with a 900-2RS board powers it). QEL lead colours are not printed in
 * the booklet; Red and Black stand in until the job names the device.
 */
export function exitDevice(o: ExitDeviceOptions = {}): PartSpec {
  const terminals: PartSpec["terminals"] = [];
  const internals: NonNullable<PartSpec["internals"]> = [];
  if (o.qel) {
    terminals.push({ name: "QEL 1", lead: "Red", role: "power~" }, { name: "QEL 2", lead: "Black", role: "power~" });
    internals.push({ kind: "coil", terminals: ["QEL 1", "QEL 2"], caption: "QEL" });
  }
  terminals.push({ name: "RX NO", lead: "Blue", role: "relayNO" }, { name: "RX C", lead: "Green", role: "relayC" }, { name: "RX NC", lead: "Yellow", role: "relayNC" });
  internals.push({ kind: "contactNO", terminals: ["RX NO", "RX C"] }, { kind: "contactNC", terminals: ["RX NC", "RX C"], caption: "RX Switch" });
  return {
    id: o.id ?? "EX",
    kind: "exitDevice",
    label: o.qel ? "Exit Device w/ Latch Retraction and REX" : "Exit Device w/ REX",
    nameLines: o.qel ? ["Exit Device w/", "QEL and REX Switch"] : ["Exit Device w/", "REX Switch"],
    keyText: o.qel ? "Exit Device with Electric Latch Retraction and REX Switch" : "Exit Device with REX Switch",
    productId: o.qel ? "Von Duprin QEL98/99 with RX-LC (by others)" : "Von Duprin 98/99 with RX-LC (by others)",
    byOthers: true,
    size: { w: 33, h: 3, d: 3 },
    // Push bar centre 40 in: inside the 34-48 in band IBC 1010.2.6 sets for panic hardware.
    mount: { heightIn: 40, ref: "floor" },
    slot: "latchEdge",
    face: "exit",
    leaf: o.leaf,
    // A QEL pulls 1.0 A while it retracts, 0.14 A to hold (booklet p.2): size the output and the run for the pull.
    ...(o.qel ? { drawMa: 1000 } : {}),
    terminals,
    internals,
  };
}

/**
 * Electric power transfer through the hinge edge. Eight wires: McKinney QC8
 * electrified hinge (SE-011 A1). Two or ten: Von Duprin EPT-2 / EPT-10, the
 * transfers the Von Duprin booklet calls for (EPT-2 for two device wires,
 * EPT-10 for three or more).
 */
export function powerTransfer(id: string, wires: 2 | 8 | 10 = 8, leaf?: "active" | "inactive"): PartSpec {
  const hinge = wires === 8;
  return {
    id,
    kind: "powerTransfer",
    label: hinge ? "Electrified Power Transfer Hinge" : "Electric Power Transfer",
    productId: hinge ? "McKinney QC8 electrified hinge (by others)" : `Von Duprin EPT-${wires} (by others)`,
    byOthers: true,
    role: "passThrough",
    size: { w: 1, h: hinge ? 4.5 : 10, d: 0.2 },
    mount: { heightIn: 40, ref: "floor" },
    slot: "hingeJamb",
    face: "exit",
    leaf,
    terminals: Array.from({ length: wires }, (_, i) => ({ name: String(i + 1) })),
  };
}
