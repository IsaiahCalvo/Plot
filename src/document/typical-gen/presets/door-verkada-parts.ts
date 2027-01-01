import type { CableSpec, Conductor, PartSpec } from "../types.ts";
import { SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_STRIKE } from "./door-strike.ts";
import { rexMotion } from "./hardware-devices.ts";

/**
 * Parts and cables for EDC's Verkada door typicals (A6, A7, A8, B5). Every
 * Verkada word is as Verkada prints it; sources and page numbers are in
 * docs/ui/build-v3/typical-gen/verkada-doors.md. The controller is a Verkada
 * AC12, AC42 or AC62: its door port has the lock relay (NC, COM, NO), the
 * inputs (REX1, REX2, DPI, each with its own GND return) and the RS-485
 * reader block (+, -, A, B). The lock relay is wet (the controller powers
 * the lock), so the lock goes "To Access Control Panel" (Isaiah, 2026-10-01).
 */

export const PANEL = "To Access Control Panel";

/**
 * Verkada AD34 reader: flying leads, words and colours from the AD34
 * datasheet's wiring table (page 2): Red +12V, Black GND, White RS485-A,
 * Green RS485-B. Its Silver drain lead bonds to the cable shield and is not
 * a circuit conductor, so it is left off the drawing.
 */
export const VERKADA_READER: PartSpec = {
  id: "CR",
  kind: "cardReader",
  label: "Card Reader",
  keyText: "Card Reader, Verkada AD34",
  productId: "Verkada AD34",
  size: { w: 1.6, h: 5.2, d: 0.7 },
  mount: { heightIn: 42, ref: "floor" },
  slot: "wallLatch",
  face: "entry",
  operable: true,
  priority: 10,
  dimension: true,
  // AD34 datasheet p.2: "12V, 250mA max", the whole of a reader port (AC12 guide p.4).
  drawMa: 250,
  // Each lead's Verkada name under its circle, as Galaxy prints its reader's leads.
  pinRow: true,
  terminals: [
    { name: "RS485-A", lead: "White", role: "signal" },
    { name: "RS485-B", lead: "Green", role: "signal" },
    { name: "+12V", lead: "Red", role: "power+" },
    { name: "GND", lead: "Black", role: "power-" },
  ],
};

/**
 * Door contact for the DPI input. Verkada expects the DPI normally closed
 * (closed while the door is shut): AC12 install guide page 21, AC42 page 16.
 * A5's two-lead closed-loop contact, drawn with the door closed.
 */
export const VERKADA_DOOR_CONTACT: PartSpec = {
  ...DOOR_STRIKE.parts.find((p) => p.id === "DC")!,
  productId: "Recessed door contact, closed loop (placeholder)",
};

/**
 * Bosch DS160 as Bosch prints its relay strip: NO C NC, NO C NC (guide
 * F01U252567-01, Fig. 8). SE-011's art has NC C NO; the Schneider copies (B4,
 * G1) keep his, the EDC typicals follow the product.
 */
export function verkadaDs160(id = "REX"): PartSpec {
  const base = rexMotion(id);
  const order = ["NO", "C", "NC"];
  const relay = (n: number) => order.map((k, i) => ({ ...base.terminals.find((t) => t.name === `Relay ${n} ${k}`)!, blockStart: n === 1 && i === 0 }));
  return {
    ...base,
    keyText: "Request-to-exit Motion Sensor",
    // Bosch guide p.8: 65 mA at 12 VDC in fail safe mode with alarm and sounder on, the most it draws.
    drawMa: 65,
    terminals: [...base.terminals.filter((t) => !t.name.startsWith("Relay")), ...relay(1), ...relay(2)],
  };
}

/** Reader port: 12 VDC at 250 mA (AC12 guide p.4; AC42 guide p.7, "< 250mA per reader"). */
const READER_PORT = { port: "reader port", mA: 250, volts: "12" };

/** Reader cable L1 (RS-485, four conductors) to the door's RS-485 block: + - A B (AC12 guide pages 7 and 20). */
export const VK_L1: CableSpec = {
  id: "L1", code: "L1", label: "CR-D-xx-yy", home: PANEL, homeRoles: SUPPLY_PAIR,
  homeTerminals: { White: "A", Green: "B", Red: "+", Black: "-" },
  homeRatings: { Red: READER_PORT },
  conductors: [
    { color: "White", to: [{ part: "CR", terminal: "RS485-A" }] },
    { color: "Green", to: [{ part: "CR", terminal: "RS485-B" }] },
    { color: "Red", to: [{ part: "CR", terminal: "+12V" }] },
    { color: "Black", to: [{ part: "CR", terminal: "GND" }] },
  ],
};

/** Door contact cable L3 (two conductors) to DPI and the GND beside it. */
export const VK_L3: CableSpec = {
  id: "L3", code: "L3", label: "DC-D-xx-yy", home: PANEL,
  homeTerminals: { Red: "DPI", Black: "GND (DPI)" },
  conductors: [
    { color: "Red", to: [{ part: "DC", terminal: "C" }] },
    { color: "Black", to: [{ part: "DC", terminal: "NC" }] },
  ],
};

/**
 * Lock cable L4 (two conductors) to the door relay, wet. Fail secure: LOCK (+)
 * to NO, LOCK (-) to COM. Fail safe: LOCK (+) to NC, LOCK (-) to COM
 * (AC12 install guide page 19; AC42 page 14).
 */
export function vkLock(part: string, plus: string, minus: string, failSafe: boolean, extra: Partial<CableSpec> = {}): CableSpec {
  return {
    id: "L4", code: "L4", label: "LU-D-xx-yy", home: PANEL, homeRoles: SUPPLY_PAIR,
    homeTerminals: { Red: failSafe ? "NC" : "NO", Black: "COM" },
    ...extra,
    conductors: [
      { color: "Red", to: [{ part, terminal: plus }] },
      { color: "Black", to: [{ part, terminal: minus }] },
    ],
  };
}

/**
 * REX home ends: the REX pair on REX1 and its GND; Red/Black from the
 * controller's 12 V output, never the reader's own port, which the AD34 can
 * use up alone (Verkada, "Wire a Door to a Verkada Access Controller",
 * Powered REX). The words are Verkada's printed ones, and they differ:
 * - AC42: "12V+" and "12V-" in the AUX block (guide p.18), 250 mA (p.7).
 * - AC62: "12V+" and "12V-" in the AUX1 block (guide p.20), 1 A (p.8).
 * - AC12: no 12 V in its AUX block (NC COM NO REX2 AUX). Its output is the
 *   "12V" header's "Out + -" at the top of the board (guide p.7), 100 mA
 *   (p.4), and it is off on plain 802.3af PoE (p.5, "DC Power Out: No").
 * The DS160 draws 65 mA at most.
 */
export const REX_HOME = {
  White: "REX1", Green: "GND (REX1)",
  Red: "12V+ (AUX; AC12: 12V Out +)", Black: "12V- (AUX; AC12: 12V Out -)",
} as const;

/** The AC12's 12V Out, the smallest of the three controllers' 12 V outputs (guide p.4). */
const AUX_OUT = { port: "12V output (AUX on the AC42 and AC62, 12V Out on the AC12)", mA: 100, volts: "12" };

/**
 * Where the motion sensor's Red and Black land on each controller, and when
 * the AC12's output is live (AC12 guide p.5: PoE+, PoE++ or DC, not 802.3af).
 * `withoutPower` says what the door does with a dead sensor: the DS160 in
 * fail safe (DIP 3 ON) reads as motion with no power (Bosch Fig. 8).
 */
export function sensorPowerNote(withoutPower: string): string {
  return `Motion Sensor Power: On an AC42 or AC62, land L2 Red on 12V+ and Black on 12V− in the AUX block (AC42 guide p.18, AC62 guide p.20). On an AC12, land them on Out + and − of the 12V header at the top of the board (AC12 guide p.7). The AC12's 12V Out is off on plain 802.3af PoE (guide p.5). Power the AC12 from a PoE+ (802.3at) or PoE++ switch port, or from a 12 VDC supply. ${withoutPower}`;
}

/** REX cable L2, four conductors (Isaiah's rule): Green/White the REX pair, Red/Black power or spare. */
export function vkRex(conductors: Conductor[], extra: Partial<CableSpec> = {}): CableSpec {
  return { id: "L2", code: "L2", label: "REX-D-xx-yy", home: PANEL, homeRoles: SUPPLY_PAIR, homeTerminals: { ...REX_HOME }, homeRatings: { Red: AUX_OUT }, ...extra, conductors };
}

/** The reader cable's shield (AC12 guide p.25: "You must use shield wiring ... particularly for the card reader"; AC42 guide p.15). */
export const SHIELD_NOTE =
  "Reader Cable Shield: Use shielded cable for L1. Join the reader's Silver drain lead to the shield, and land the shield on the controller's drain screw only (AC12 guide p.25, AC42 guide p.15).";

/**
 * How a fire alarm drops a wet fail-safe lock at the Verkada controller: the
 * AC42's and AC62's fire alarm interface cuts power to every wet relay (AC42
 * guide p.19, AC62 guide p.21); the AC12 has no fire alarm input (guide p.4).
 */
export const VK_FIRE_RELEASE =
  "AC42 or AC62: wire the fire alarm control panel's relay (by others) to the controller's FAI, which cuts power to every wet lock (AC42 guide p.19, AC62 guide p.21). AC12, which has no fire alarm input: wire the fire alarm relay's NC contact (by others) in series with L4 Red at the controller.";

/**
 * One line naming every home-run landing at the Verkada controller, built
 * from the cables' `homeTerminals`: "L1 White A, Green B, Red +, Black −."
 */
export function controllerTerminations(cables: readonly CableSpec[]): string {
  const runs = cables
    .filter((c) => c.homeTerminals)
    .map((c) => {
      const lands = c.conductors.filter((k) => !k.spare && c.homeTerminals![k.color]).map((k) => `${k.color} ${c.homeTerminals![k.color]!.replace(/-(?=$| \(|\))/g, "−")}`);
      const spares = c.conductors.filter((k) => k.spare).map((k) => k.color);
      return `${c.code} ${lands.join(", ")}${spares.length ? `; ${spares.join(" and ")} spare` : ""}`;
    });
  return `Verkada Controller Terminations (AC12, AC42 or AC62): ${runs.join(". ")}.`;
}
