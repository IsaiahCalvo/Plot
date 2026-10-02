import type { CableSpec, Conductor, PartSpec } from "../types.ts";
import { SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_STRIKE } from "./door-strike.ts";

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

/** Reader cable L1 (RS-485, four conductors) to the door's RS-485 block: + - A B (AC12 guide pages 7 and 20). */
export const VK_L1: CableSpec = {
  id: "L1", code: "L1", label: "CR-D-xx-yy", home: PANEL, homeRoles: SUPPLY_PAIR,
  homeTerminals: { White: "A", Green: "B", Red: "+", Black: "-" },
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

/** REX home ends: the REX pair on REX1 and its GND; Red/Black from the + and - of an unused reader port. */
export const REX_HOME = { White: "REX1", Green: "GND (REX1)", Red: "+", Black: "-" } as const;

/** REX cable L2, four conductors (Isaiah's rule): Green/White the REX pair, Red/Black power or spare. */
export function vkRex(conductors: Conductor[], extra: Partial<CableSpec> = {}): CableSpec {
  return { id: "L2", code: "L2", label: "REX-D-xx-yy", home: PANEL, homeRoles: SUPPLY_PAIR, homeTerminals: { ...REX_HOME }, ...extra, conductors };
}

/**
 * One line naming every home-run landing at the Verkada controller, built
 * from the cables' `homeTerminals`: "L1 White A, Green B, Red +, Black −."
 */
export function controllerTerminations(cables: readonly CableSpec[]): string {
  const runs = cables
    .filter((c) => c.homeTerminals)
    .map((c) => {
      const lands = c.conductors.filter((k) => !k.spare && c.homeTerminals![k.color]).map((k) => `${k.color} ${c.homeTerminals![k.color]!.replace(/^-$/, "−")}`);
      const spares = c.conductors.filter((k) => k.spare).map((k) => k.color);
      return `${c.code} ${lands.join(", ")}${spares.length ? `; ${spares.join(" and ")} spare` : ""}`;
    });
  return `Verkada Controller Terminations (AC12, AC42 or AC62 door port): ${runs.join(". ")}.`;
}
