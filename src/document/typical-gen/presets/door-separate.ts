import type { CableSpec, DoorContext, TypicalSpec } from "../types.ts";
import { CARD_READER, DOOR_A1, junctionBox } from "./door-a1.ts";
import { doorContact, rexMotion, rexPushButton } from "./hardware-devices.ts";
import { ELECTRIC_STRIKE, maglock } from "./hardware-locks.ts";

/**
 * Doors with separate hardware: the lock does not carry the REX or the door
 * switch, so a motion sensor, a push button or the lock's own sensor does.
 */

const L1 = DOOR_A1.cables[0]!;
export const DOOR_CTX = DOOR_A1.context as DoorContext;

/** L2 to the REX motion sensor, as SE-011 SEC-L07 G1 lands it: Black and Red power, Green common, White NO of relay 1. */
const L2_MOTION: CableSpec = {
  id: "L2", code: "L2", label: "REX-D-xx-yy", home: "To Access Control Panel",
  conductors: [
    { color: "Black", to: [{ part: "REX", terminal: "Power -" }] },
    { color: "Red", to: [{ part: "REX", terminal: "Power +" }] },
    { color: "Green", to: [{ part: "REX", terminal: "Relay 1 C" }] },
    { color: "White", to: [{ part: "REX", terminal: "Relay 1 NO" }] },
  ],
};

/**
 * Door Type B4 after SE-011 SEC-L03: card reader, electromagnetic lock with a
 * built-in door position switch, REX motion sensor, pneumatic push button,
 * junction box. Lock power runs from the lock power supply through the motion
 * sensor's relay 2 and the push button's NC contact in series, so either one
 * drops the lock without the access panel (IBC 1010.2.11 sensor release;
 * Securitron's EEB instructions wire their button the same way). The motion
 * sensor's relay 1 gives the panel its REX signal. Schneider also ties the
 * button's NO pair into the REX cable; on paper that tie must cross the lock
 * loop, so Plot leaves the NO pair as spare leads.
 */
export const DOOR_MAGLOCK: TypicalSpec = {
  code: "B4",
  title: "Door Type B4 Layout and Wiring",
  context: { ...DOOR_CTX, opening: "gate" },
  parts: [
    { ...CARD_READER },
    rexMotion("REX"),
    rexPushButton("PB"),
    maglock({ id: "ML", dps: true }),
    junctionBox(),
  ],
  cables: [
    L1,
    L2_MOTION,
    {
      id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply",
      conductors: [
        { color: "Red", to: [{ part: "REX", terminal: "Relay 2 NC" }] },
        { color: "Black", to: [{ part: "ML", terminal: "Lock -" }] },
      ],
    },
    {
      id: "L3", code: "L3", label: "DC-D-xx-yy", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: [{ part: "ML", terminal: "DPS NO" }] },
        { color: "Black", to: [{ part: "ML", terminal: "DPS C" }] },
      ],
    },
  ],
  jumpers: [
    { a: { part: "REX", terminal: "Relay 2 C" }, b: { part: "PB", terminal: "NC 1" } },
    { a: { part: "PB", terminal: "NC 2" }, b: { part: "ML", terminal: "Lock +" } },
  ],
  deviceOrder: ["CR", "REX", "PB", "ML"],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read releases the electromagnetic lock and allows ingress.",
      "Egress: Request-to-exit motion sensor and request-to-exit push button release the electromagnetic lock directly and allow egress. The motion sensor provides the request-to-exit signal to the security system.",
      "Fire Alarm Condition: In the event of fire alarm, fail-safe lock allows free ingress and egress.",
    ],
  },
};

/**
 * Door Type G1 after SE-011 SEC-L07: storefront glass door, card reader, door
 * contact, electric strike, REX motion sensor, junction box. Schneider leaves
 * the strike's power to others; Plot draws L4 from the lock power supply.
 */
export const DOOR_STRIKE_MOTION: TypicalSpec = {
  code: "G1",
  title: "Door Type G1 Layout and Wiring",
  context: { ...DOOR_CTX, glass: true },
  parts: [doorContact("DC"), { ...CARD_READER }, { ...ELECTRIC_STRIKE, label: "Electric Strike", keyText: "Electric Strike" }, rexMotion("REX"), junctionBox()],
  cables: [
    L1,
    L2_MOTION,
    {
      id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply",
      conductors: [
        { color: "Red", to: [{ part: "ES", terminal: "+" }] },
        { color: "Black", to: [{ part: "ES", terminal: "-" }] },
      ],
    },
    DOOR_A1.cables[1]!,
  ],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read releases the electric strike and allows ingress.",
      "Egress: Free egress at all times. Request-to-exit motion sensor provides request-to-exit signal to security system.",
      "Fire Alarm Condition: In the event of fire alarm, fail-safe strike allows free ingress and egress. Fail-secure strike allows free egress and no ingress.",
    ],
  },
};
