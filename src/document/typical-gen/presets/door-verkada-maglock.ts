import type { CableSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1, junctionBox } from "./door-a1.ts";
import { DOOR_CTX, DOOR_MAGLOCK } from "./door-separate.ts";
import { maglock } from "./hardware-locks.ts";
import { rexMotion, rexPushButton } from "./hardware-devices.ts";
import { controllerTerminations, VERKADA_DOOR_CONTACT, VERKADA_READER, VK_L1, VK_L3, vkLock, vkRex } from "./door-verkada-parts.ts";

/**
 * B5: a Verkada maglock door, wired the safe way, as B4 is. The maglock is
 * fail safe, powered wet from the controller's door relay (LOCK (+) to NC,
 * LOCK (-) to COM: AC12 install guide page 19). In the junction box the lock's
 * + runs through the motion sensor's relay 2 (NC) and the push button's NC
 * pole, so either one drops the lock with no help from the controller:
 * Verkada's "wire the REX directly to the maglock" (AC12 guide page 23,
 * AC42 page 17). Relay 1 and the button's NO pole both tell REX1 (the DPDT rule).
 */

const lands = (part: string, ...terms: string[]) => terms.map((terminal) => ({ part, terminal }));
const b4 = (id: string) => DOOR_MAGLOCK.cables.find((c) => c.id === id)!;

const B5_CABLES: CableSpec[] = [
  VK_L1,
  vkRex(
    [
      { color: "Black", to: lands("REX", "Power -") },
      { color: "Red", to: lands("REX", "Power +") },
      { color: "Green", to: lands("REX", "Relay 1 C") },
      { color: "White", to: lands("REX", "Relay 1 NO") },
    ],
    // B4's way: Red/Black (sensor power) run through the box unspliced, left of the Green/White REX pair the button joins.
    { columnOver: lands("REX", "Relay 1 C", "Relay 1 NO"), topTickSide: "right", boxConductors: ["Black", "Red", "Green", "White"], boxCenter: ["Green", "White"] },
  ),
  b4("E1"),
  b4("D1"),
  vkLock("ML", "Lock +", "Lock -", true),
  VK_L3,
];

export const DOOR_VERKADA_MAGLOCK: TypicalSpec = {
  code: "B5",
  title: "Door Type B5 Layout and Wiring",
  context: DOOR_CTX,
  parts: [
    // The maglock sits on the head at the latch corner, so the contact moves toward the hinge.
    { ...VERKADA_DOOR_CONTACT, elevation: { fromCenterIn: -16 } },
    VERKADA_READER,
    { ...maglock({ id: "ML" }), keyText: "Electromagnetic Lock, fail-safe", elevation: { fromCenterIn: 9 } },
    {
      ...rexMotion("REX"),
      keyText: "Request-to-exit Motion Sensor",
      // As B4: relay 2 breaks maglock power with a 4 s hold that restarts while someone is in view.
      dipSwitch: [1, 2, 3, 5, 6, 7],
      dipNote: "DIP 1, 2, 3, 5, 6, 7 ON: LED on, timer restarts, fail safe, 4 sec, high sensitivity",
      // Over the door a little to the hinge side, between the contact and the maglock's bubble.
      elevation: { fromCenterIn: -4 },
    },
    rexPushButton("PB"),
    junctionBox(),
  ],
  cables: B5_CABLES,
  // The maglock and the contact share the frame head side by side (9 in to the latch side, 16 in to the hinge side), so they only need
  // to clear each other's height by half an inch.
  clearanceIn: 0.5,
  // B4's splices: L4 Red stops at relay 2 NC, relay 2 C goes on to the button's NC pole, and its far end resumes L4 Red to
  // the lock. The button's NO pole joins the REX pair (Green/White), never the sensor's power (Red/Black).
  boxSplices: DOOR_MAGLOCK.boxSplices,
  deviceOrder: ["CR", "REX", "PB", "ML", "DC"],
  layout: { columnGap: 10 },
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader opens the controller's door relay and releases the electromagnetic lock.",
      "Egress: Request-to-exit motion sensor and/or request-to-exit push button break power to the electromagnetic lock directly, provide request-to-exit signal to the controller's REX1 input and allow egress.",
      "Fire Alarm Condition: In the event of fire alarm, fail-safe lock allows free ingress and egress.",
      controllerTerminations(B5_CABLES),
    ],
  },
};
