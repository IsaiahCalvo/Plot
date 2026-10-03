import type { TypicalSpec } from "../types.ts";
import { DOOR_A1, DOOR_A1_OSDP, junctionBox } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { ELECTRIC_STRIKE, MORTISE_LOCK_REX } from "./hardware-locks.ts";
import { controllerTerminations, REX_HOME, sensorPowerNote, SHIELD_NOTE, VERKADA_DOOR_CONTACT, VERKADA_READER, verkadaDs160, VK_L1, VK_L3, vkLock, vkRex } from "./door-verkada-parts.ts";

/**
 * EDC's Verkada door typicals: a Verkada AD34 reader on a Verkada AC12, AC42
 * or AC62 controller, every lock powered wet by the controller's door relay.
 * Sources and decisions: docs/ui/build-v3/typical-gen/verkada-doors.md.
 *
 * A6: electric strike, door contact, REX motion sensor.
 * A7: electrified mortise lock with built-in REX (no separate REX device).
 * A8: electric strike and door contact, no REX at all.
 * B5 (door-verkada-maglock.ts): maglock, REX motion sensor and push button, wired the safe way (B4).
 */

const LABEL_LEGEND = DOOR_A1.labelLegend;

/** The fail-secure strike, wet on NO and COM. */
const STRIKE = { ...ELECTRIC_STRIKE, keyText: "Electric Strike, fail-secure" };

const A6_CABLES = [
  VK_L1,
  VK_L3,
  vkLock("ES", "+", "-", false),
  // DS160 relay 1 (NO and C) to REX1 and its GND; Red/Black power the sensor from the controller's 12 V output (AUX on the AC42 and AC62, 12V Out on the AC12).
  vkRex([
    { color: "White", to: [{ part: "REX", terminal: "Relay 1 NO" }] },
    { color: "Green", to: [{ part: "REX", terminal: "Relay 1 C" }] },
    { color: "Red", to: [{ part: "REX", terminal: "Power +" }] },
    { color: "Black", to: [{ part: "REX", terminal: "Power -" }] },
  ]),
];

export const DOOR_VERKADA_STRIKE: TypicalSpec = {
  code: "A6",
  title: "Door Type A6 Layout and Wiring",
  context: DOOR_CTX,
  parts: [
    VERKADA_DOOR_CONTACT,
    VERKADA_READER,
    {
      ...verkadaDs160("REX"),
      // REX signal only, as G1 (Bosch DS160 guide F01U252567-01 §4.1-4.5): relay 1 tells REX1, the strike is not broken.
      dipSwitch: [1, 3, 7],
      dipNote: "DIP 1, 3, 7 ON: LED on, fail safe, 0.5 sec, high sensitivity",
    },
    STRIKE,
    junctionBox(),
  ],
  cables: A6_CABLES,
  deviceOrder: ["CR", "REX", "ES", "DC"],
  labelLegend: LABEL_LEGEND,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader energizes the controller's door relay and releases the electric strike.",
      "Egress: Free egress at all times by mechanical hardware. REX motion sensor provides request-to-exit signal to the controller's REX1 input.",
      "Fire Alarm Condition: Fail-secure strike stays locked from the entry side; people can always leave from the inside.",
      controllerTerminations(A6_CABLES),
      sensorPowerNote("With no power, the sensor reads as motion all the time, so REX1 stays on and the REX stops working."),
      SHIELD_NOTE,
    ],
  },
};

/** A7's cables: A1's, with the Verkada reader and every landing named at the controller. */
const [, a1L3, a1L4, a1L2] = DOOR_A1.cables;
const A7_CABLES = [
  VK_L1,
  { ...a1L3!, homeTerminals: VK_L3.homeTerminals },
  { ...a1L4!, home: VK_L1.home, homeTerminals: { Red: "NO", Black: "COM" } },
  // The lock's own REX switch on Green/White; Red/Black cut and capped in the box (Isaiah's four-conductor rule).
  { ...a1L2!, homeTerminals: { White: REX_HOME.White, Green: REX_HOME.Green } },
];

/**
 * A7: A1-OSDP (EDC's copy of SE-011 A1) with the Verkada reader. The
 * electrified mortise lock carries the REX switch, so there is no REX device:
 * L2 is Green/White to the lock's REX switch through the hinge, Red/Black spare.
 */
export const DOOR_VERKADA_MORTISE: TypicalSpec = {
  ...DOOR_A1_OSDP,
  code: "A7",
  title: "Door Type A7 Layout and Wiring",
  parts: DOOR_A1_OSDP.parts.map((p) => {
    if (p.id === "CR") return { ...VERKADA_READER, elevation: p.elevation };
    if (p.id === "LK") return { ...MORTISE_LOCK_REX, keyText: "Electrified Mortise Lock with REX Switch, fail-secure" };
    return p;
  }),
  cables: A7_CABLES,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader energizes the controller's door relay and releases the electric lock.",
      "Egress: Free egress at all times. Request-to-exit switch in electric lock provides request-to-exit signal to the controller's REX1 input.",
      "Fire Alarm Condition: Fail-secure lock stays locked from the entry side; people can always leave from the inside. For a fail-safe lock, land L4 Red on NC, and wire the fire alarm relay (by others) to the controller's FAI (AC42, AC62) or in series with L4 Red (AC12).",
      controllerTerminations(A7_CABLES),
      SHIELD_NOTE,
    ],
  },
};

const A8_CABLES = [VK_L1, VK_L3, vkLock("ES", "+", "-", false)];

/**
 * A8: the strike door with no REX at all (passive, mechanical free egress),
 * the K-12 add-on door EDC's jobs describe ("no REX"). No L2.
 */
export const DOOR_VERKADA_NO_REX: TypicalSpec = {
  code: "A8",
  title: "Door Type A8 Layout and Wiring",
  context: DOOR_CTX,
  parts: [VERKADA_DOOR_CONTACT, VERKADA_READER, STRIKE, junctionBox()],
  cables: A8_CABLES,
  deviceOrder: ["CR", "ES", "DC"],
  labelLegend: LABEL_LEGEND,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader energizes the controller's door relay and releases the electric strike.",
      "Egress: Free egress at all times by mechanical hardware. No request-to-exit device.",
      "Fire Alarm Condition: Fail-secure strike stays locked from the entry side; people can always leave from the inside.",
      controllerTerminations(A8_CABLES),
      SHIELD_NOTE,
      "No REX: Turn off door-forced-open alerts for this door in Command. Without a REX, every free exit opens the door contact with no REX first, and Verkada logs it as forced open.",
    ],
  },
};
