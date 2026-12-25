import type { CableSpec, TypicalSpec } from "../types.ts";
import { DOOR_OVERHEAD } from "./door-galaxy-d2.ts";
import { controllerTerminations, PANEL, SHIELD_NOTE, VERKADA_READER, VK_L1, vkRex } from "./door-verkada-parts.ts";

/**
 * D1: EDC's Verkada roll-up door (bughunt 16, Left 2). Galaxy's D2 opening
 * (SEC-L05 page 129: reader outside, push button by others inside, the
 * overhead contact in the floor on armored cable from a box low on the jamb,
 * the roll-up operator's Open Input), with Verkada's reader and every home
 * run on a Verkada controller's door port:
 *
 * - L1: the Verkada AD34 on the RS-485 block, as A6 (AD34 datasheet p.2).
 * - L3: the overhead contact on DPI and its GND. Verkada wants DPI closed
 *   while the door is shut (AC12 guide p.21, AC42 p.16), so C and NC.
 * - L2: the push button (by others) on REX1 and its GND. It takes no power,
 *   so Red and Black are spare (Isaiah's four-conductor rule).
 * - D1: the operator's Open Input on the door relay's NO and COM, the relay
 *   set to Dry. Verkada's "Wire a Door to a Verkada Access Controller":
 *   "Dry: The access controller does not provide power to the locking
 *   hardware", and gates are wired in dry. A wet relay would put 12 V on the
 *   operator's input.
 *
 * No part number is new: the AD34 is Verkada's, the contact and the operator
 * are D2's placeholders, the push button and operator are by others.
 */

const D2 = DOOR_OVERHEAD;
const d2Cable = (id: string): CableSpec => D2.cables.find((c) => c.id === id)!;

const CONTACT_L3: CableSpec = {
  ...d2Cable("L3"),
  label: "DC-D-xx-yy",
  home: PANEL,
  homeTerminals: { Red: "DPI", Black: "GND (DPI)" },
  // Verkada supervises in Command, not with Galaxy's resistor assembly.
  assembly: undefined,
  conductors: [
    { color: "Red", to: [{ part: "DC", terminal: "C" }] },
    { color: "Black", to: [{ part: "DC", terminal: "NC" }] },
  ],
};

const BUTTON_L2: CableSpec = vkRex(
  [
    { color: "White", to: [{ part: "PB", terminal: "NO" }] },
    { color: "Green", to: [{ part: "PB", terminal: "C" }] },
    { color: "Red", to: [], spare: true },
    { color: "Black", to: [], spare: true },
  ],
  { homeTerminals: { White: "REX1", Green: "GND (REX1)" }, homeRatings: undefined, spareLabel: "Spare" },
);

const OPERATOR_D1: CableSpec = {
  ...d2Cable("D1"),
  label: "OUT-D-xx-yy",
  home: PANEL,
  homeTerminals: { Red: "NO", Black: "COM" },
};

const CABLES: CableSpec[] = [{ ...VK_L1, columnShift: d2Cable("L1").columnShift }, CONTACT_L3, BUTTON_L2, OPERATOR_D1];

export const DOOR_VERKADA_ROLLUP: TypicalSpec = {
  ...D2,
  code: "D1",
  title: "Door Type D1 Layout and Wiring",
  titleFont: undefined,
  titleAt: undefined,
  // The push button's "(by others)" comes from its key, so its name drops Galaxy's own "(by other)".
  parts: D2.parts.map((p) => (p.id === "CR" ? { ...VERKADA_READER, elevation: p.elevation } : p.id === "PB" ? { ...p, nameLines: ["Push", "Button"] } : p)),
  cables: CABLES,
  // A generated EDC typical: no page to copy, so no measured layout (Galaxy's put its notes over the cables).
  layout: { noWiringBox: true },
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader closes the controller's door relay, which signals the roll-up door operator to open.",
      "Egress: The push button (by others) inside signals REX1, and the gate's own controls open it.",
      "Fire Alarm Condition: N/A.",
      controllerTerminations(CABLES),
      "Door Relay: Set this door's relay to Dry in Verkada Command, so the controller puts no power on the operator's Open Input.",
      SHIELD_NOTE,
    ],
  },
};
