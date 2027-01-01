import type { CableSpec, TypicalSpec } from "../types.ts";
import { DOOR_RIM_STRIKE } from "./door-rim-exit.ts";
import { OPERATOR } from "./door-verkada-td53-operator.ts";

/**
 * A37: library A33 (dry-relay panel door, rim exit device, HES 9500) with the existing handicap door operator opened on a
 * grant (OCVTS Jackson, hub job 168 gap 3: EDC's note asks for operator integration on doors 4 and 5; Woodland Park,
 * hub job 118 gap 2, and Norwood, hub job 113 gap 7, ran the panel's grant into the operator's access control input).
 *
 * Wired as A35 is, from the same sources: the operator's activate input takes a dry NO contact only (LCN Senior Swing
 * IQ instructions 016506), and the lock power supply's second output, set dry and triggered with the strike's, gives
 * that contact (Verkada, "Configure a door with a motor for accessibility"). The operator's lock delay holds the motor
 * until the strike lets go. Exit stays A33's: the bar opens the door by hand, and the operator's own push plate opens it
 * with the operator.
 */

const A33 = DOOR_RIM_STRIKE;

const OPERATOR_E1: CableSpec = {
  id: "E1",
  code: "E1",
  label: "OP-D-xx-yy",
  home: "To Lock Power Supply",
  homeTerminals: { Red: "NO", Black: "C" },
  conductors: [
    { color: "Red", to: [{ part: "OP", terminal: "Open" }] },
    { color: "Black", to: [{ part: "OP", terminal: "Open Com" }] },
  ],
};

const [ingress, egress, fire, ...rest] = A33.notes!.paragraphs;

export const DOOR_RIM_OPERATOR: TypicalSpec = {
  ...A33,
  code: "A37",
  title: "Door Type A37 Layout and Wiring",
  parts: [...A33.parts, OPERATOR],
  cables: [...A33.cables, OPERATOR_E1],
  deviceOrder: [...(A33.deviceOrder ?? []), "OP"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      `${ingress} The same trigger fires the supply's second output, which opens the door operator.`,
      `${egress} Press the operator's own push plate (by others) to open the door with the operator.`,
      `${fire} The operator stays on its own fire alarm wiring (by others).`,
      ...rest,
      "Door Operator: Set the lock power supply's second output to dry and trigger it from the same panel relay as the strike's output. Run E1 (OP-D) from its NO and C to the operator's activate input and common.",
      "Set the operator's lock delay (0.5 to 2 seconds) so the strike lets go before the door moves. Never put voltage on the activate input.",
    ],
  },
};
