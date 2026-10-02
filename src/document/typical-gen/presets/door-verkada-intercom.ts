import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1, junctionBox } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { ELECTRIC_STRIKE } from "./hardware-locks.ts";
import { controllerTerminations, PANEL, sensorPowerNote, VERKADA_DOOR_CONTACT, verkadaDs160, VK_L1, VK_L3, vkLock, vkRex } from "./door-verkada-parts.ts";

/**
 * A9: EDC's main-entrance intercom door. A Verkada TD53 video intercom with
 * its built-in reader beside a door on a Verkada AC12, AC42 or AC62. Sources
 * and page numbers: docs/ui/build-v3/typical-gen/intercom-door.md.
 *
 * - The intercom runs on PoE over A1 (TD53 datasheet p.2; "Wire a
 *   Second-Generation Video Intercom": a PoE or PoE+ switch port).
 * - Its built-in reader reaches the controller's RS-485 reader block on L1
 *   White/Green (TD53 datasheet p.2, "to standalone Verkada access controller
 *   via RS-485"; p.4 terminal block "RS-485 B+", "RS-485 A-"), with the
 *   intercom's GND on the reader port's - (TD53 install guide p.21, "Connect
 *   as an external badge reader": A, B, GND to A, B, -). The intercom is
 *   powered by PoE, so L1 Red is spare, cut back and taped in the box.
 * - No relay wire leaves the intercom. A call answered in Command unlocks the
 *   door through the controller, with the intercom's door mode set to
 *   "Paired to a Verkada door" (help page "Configure Second-Generation Video
 *   Intercoms", Door and Unlock: "If the intercom is paired to a Verkada
 *   Access Controller, configure these options in the Access controller
 *   settings"). A relay pair from the intercom to the controller's AUX input
 *   would sit on the unsecured side, where anyone who takes the intercom off
 *   the wall could short it and open the door.
 * - The door itself is A6: strike wet on the door relay, contact on DPI,
 *   REX motion sensor on REX1.
 */

/** Verkada TD53 terminal block as printed on the datasheet (p.4): Relay 1 NC COM NO, Relay 2 NC COM NO, IN3 IN2 IN1 GND, RS-485 B+ A-. */
export const VERKADA_TD53: PartSpec = {
  id: "IC",
  kind: "intercom",
  label: "Video Intercom",
  keyText: "Video Intercom with Built-in Card Reader, Verkada TD53, flush on a double-gang back box",
  productId: "Verkada TD53",
  // TD53 datasheet p.2: 4.7 x 9.0 x 1.3 in.
  size: { w: 4.7, h: 9, d: 1.3 },
  // Verkada publishes no height. The top of the unit at 48 in AFF keeps the call button and the reader
  // inside the ADA forward reach (308.2.1, 309.3), so its centre sits at 43.5 in.
  mount: { heightIn: 43.5, ref: "floor" },
  slot: "wallLatch",
  face: "entry",
  operable: true,
  priority: 10,
  dimension: true,
  // The whole 12-way block in maker order, the PoE jack in its own room on the right (wiring-layout.ts).
  // The terminal block's words in the DS160's size and place.
  terminalBlocks: true,
  terminals: [
    // Datasheet p.4: "PoE or PoE+ enable data connection", an RJ45 the A1 cable plugs into.
    { name: "PoE", text: "RJ45", jack: "rj45", role: "data" },
    { name: "Relay 1 NC", text: "NC", role: "relayNC", contact: "Relay 1" },
    { name: "Relay 1 COM", text: "COM", role: "relayC", contact: "Relay 1" },
    { name: "Relay 1 NO", text: "NO", role: "relayNO", contact: "Relay 1" },
    { name: "Relay 2 NC", text: "NC", role: "relayNC", contact: "Relay 2" },
    { name: "Relay 2 COM", text: "COM", role: "relayC", contact: "Relay 2" },
    { name: "Relay 2 NO", text: "NO", role: "relayNO", contact: "Relay 2" },
    { name: "IN3", role: "signal" },
    { name: "IN2", role: "signal" },
    { name: "IN1", role: "signal" },
    { name: "GND", role: "ground" },
    { name: "RS-485 B+", role: "signal" },
    { name: "RS-485 A-", role: "signal" },
  ],
};

/** A1 (CAT 6) home run from the IDF PoE switch, plugged straight into the intercom's PoE port. */
export const IC_A1: CableSpec = {
  id: "A1", code: "A1", label: "IC-xx-yy", home: "To PoE Switch (By Others)", plugTo: "IC", conductors: [],
};

/** L1 to the reader block: White A, Green B, Black - to the intercom's GND (TD53 install guide p.21); Red spare (the intercom is on PoE). */
export const IC_L1: CableSpec = {
  ...VK_L1,
  homeTerminals: { White: "A", Green: "B", Black: "-" },
  conductors: [
    { color: "White", to: [{ part: "IC", terminal: "RS-485 A-" }] },
    { color: "Green", to: [{ part: "IC", terminal: "RS-485 B+" }] },
    { color: "Black", to: [{ part: "IC", terminal: "GND" }] },
    { color: "Red", to: [], spare: true },
  ],
};

const A9_CABLES: CableSpec[] = [
  IC_A1,
  IC_L1,
  VK_L3,
  vkLock("ES", "+", "-", false),
  vkRex([
    { color: "White", to: [{ part: "REX", terminal: "Relay 1 NO" }] },
    { color: "Green", to: [{ part: "REX", terminal: "Relay 1 C" }] },
    { color: "Red", to: [{ part: "REX", terminal: "Power +" }] },
    { color: "Black", to: [{ part: "REX", terminal: "Power -" }] },
  ]),
];

export const DOOR_VERKADA_INTERCOM: TypicalSpec = {
  code: "A9",
  title: "Door Type A9 Layout and Wiring",
  context: DOOR_CTX,
  parts: [
    VERKADA_DOOR_CONTACT,
    VERKADA_TD53,
    {
      ...verkadaDs160("REX"),
      // As A6 and G1: relay 1 tells REX1, the strike is not broken.
      dipSwitch: [1, 3, 7],
      dipNote: "DIP 1, 3, 7 ON: LED on, fail safe, 0.5 sec, high sensitivity",
    },
    { ...ELECTRIC_STRIKE, keyText: "Electric Strike, fail-secure" },
    junctionBox(),
  ],
  cables: A9_CABLES,
  deviceOrder: ["IC", "REX", "ES", "DC"],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the intercom's built-in reader, or someone answering the call in Command or the Verkada app and unlocking the door, energizes the controller's door relay and releases the electric strike. Set the intercom's door mode to Paired to a Verkada door; no relay wire leaves the intercom, so nothing on the unsecured side can open the door.",
      "Egress: Free egress at all times by mechanical hardware. The REX motion sensor sends a request-to-exit signal to the controller's REX1 input.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
      "Lock Power: Set this door's lock voltage switch on the controller to 12 VDC or 24 VDC to match the strike. Left at None, the relay is dry and the strike gets no power. Check the strike's current: the AC62 wet relay gives 1 A at 12 V or 0.5 A at 24 V.",
      controllerTerminations(A9_CABLES.filter((c) => c.home === PANEL)),
      sensorPowerNote("With no power, the sensor reads as motion all the time, so REX1 stays on and the REX stops working."),
      "Intercom Reader Wiring: Land the intercom's A, B and GND on the reader port's A, B and - (TD53 install guide p.21). The intercom runs on PoE, so cut back L1 Red and tape it in the junction box, at both ends.",
      // Verkada, "Recommended Wires for Access Controllers" (docs/reference/products/verkada-access.md).
      "Reader Cable Shield: Use shielded cable for L1. Ground the drain at one end only, near the intercom.",
      'Video Intercom: Verkada TD53 on PoE (A1). Top of the intercom no higher than 48" above the floor, so the call button and the reader stay within ADA reach. Flush on a double-gang back box, or on the surface box included with it.',
    ],
  },
};
