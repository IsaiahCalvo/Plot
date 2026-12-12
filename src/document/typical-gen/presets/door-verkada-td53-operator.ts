import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { doorOperator } from "./hardware-more.ts";
import { DOOR_VERKADA_TD53_MAGLOCK } from "./door-verkada-td53-maglock.ts";

/**
 * A35: A17's TD53 maglock door with the existing automatic swing door operator opening the door on a grant (Daybright,
 * hub job 143 gap 1: both comments ask that the existing operator open the door, and A17 had no operator wiring).
 *
 * Sources, each read:
 * - Verkada, "Configure a door with a motor for accessibility" (help.verkada.com, read 2026-11-16): with a dry lock
 *   on an access power controller, the operator is fired from the APC's NO and C, with the APC set to "trigger both
 *   outputs from one input"; a motor that wants a closed contact gets a dry contact, never voltage.
 * - Verkada, "Configure a TD53/TD63 as a 1-Door AC": the intercom's second output is only a chime or call-in-progress
 *   signal, so it cannot follow the unlock; the lock supply's second output does.
 * - Verkada, "Enable and configure REX inputs": "REX Unlocks Door" is one switch for the door, so the motion sensor
 *   must not fire the operator. Exit stays A17's: the motion sensor drops the magnet as you walk up, and the
 *   operator's own push plate (by the operator installer) opens the door.
 * - LCN Senior Swing IQ control box instructions 016506: activate inputs are "dry NO contacts (close contacts to open
 *   door)"; Lock Delay 0.5 to 2.0 s holds the motor until the lock lets go.
 */

const A17 = DOOR_VERKADA_TD53_MAGLOCK;

/** The existing operator in its header, by the operator installer: one dry NO activate input. */
export const OPERATOR: PartSpec = {
  ...doorOperator("OP", "swing"),
  keyText: "Automatic Door Operator, existing, dry NO activate input, e.g. LCN Senior Swing",
  productId: "Automatic door operator, existing (by others)",
  terminals: [
    { name: "Open", text: "Activate", role: "signal" },
    { name: "Open Com", text: "Common", role: "signal" },
  ],
};

/** E1 from the lock power supply's second output, set dry and triggered with the maglock's, to the activate input. */
const OPERATOR_E1: CableSpec = {
  id: "E4",
  code: "E1",
  label: "OP-D-xx-yy",
  home: "To Lock Power Supply",
  homeTerminals: { Red: "NO", Black: "C" },
  conductors: [
    { color: "Red", to: [{ part: "OP", terminal: "Open" }] },
    { color: "Black", to: [{ part: "OP", terminal: "Open Com" }] },
  ],
};

const [ingress, egress, fire, ...rest] = A17.notes!.paragraphs;

export const DOOR_VERKADA_TD53_OPERATOR: TypicalSpec = {
  ...A17,
  code: "A35",
  title: "Door Type A35 Layout and Wiring",
  parts: [...A17.parts, OPERATOR],
  cables: [...A17.cables, OPERATOR_E1],
  deviceOrder: [...(A17.deviceOrder ?? []), "OP"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      `${ingress} The same trigger fires the supply's second output, which opens the door operator.`,
      `${egress} Press the operator's own push plate (by others) to open the door with the operator.`,
      `${fire} The operator stays on its own fire alarm wiring (by others).`,
      ...rest,
      "Door Operator: Set the lock power supply's second output to dry and trigger it from the same input as the maglock's output. Run E1 (OP-D) from its NO and C to the operator's activate input and common. If the supply can't, use a double-pole relay, as Verkada's door motor guide shows.",
      "Set the operator's lock delay (0.5 to 2 seconds) so the magnet lets go before the door moves. Never put voltage on the activate input.",
    ],
  },
};
