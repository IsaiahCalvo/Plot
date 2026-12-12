import type { CableSpec, DoorContext, PartSpec, TypicalSpec } from "../types.ts";
import { CARD_READER_SE011, DOOR_A1, DOOR_A1_OSDP, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { rexMotion, rexPushButton } from "./hardware-devices.ts";
import { DOOR_STRIKE_MOTION } from "./door-se011-g1.ts";

/**
 * Doors with separate hardware: the lock does not carry the REX or the door
 * switch, so a motion sensor, a push button or the lock's own sensor does.
 * B4 here and G1 (door-se011-g1.ts) reproduce SE-011 one to one: Schneider's
 * device, door, heights, wording and layout, measured on its pages.
 */

const L1 = DOOR_A1.cables[0]!;
/** SE-011's door (A1): 3'-6" x 8'-0", 3" frame face, 10'-0" ceiling. */
export const SE011_DOOR = DOOR_A1.context as DoorContext;
/** EDC's library door (A1-OSDP): 3'-0" x 7'-0" under a 9'-0" ceiling. */
export const DOOR_CTX = DOOR_A1_OSDP.context as DoorContext;

/** SE-011 SEC-L03 B4's magnetic lock: Red/Black coil; its door contact on White, Black (common) and Red. */
const B4_MAGLOCK: PartSpec = {
  id: "ML",
  kind: "maglock",
  label: "Magnetic Lock w/ Built-in Door Contact",
  nameLines: ["Magnetic Lock w/", "Built-in Door Contact"],
  keyText: "Electromagnetic Lock (by others)",
  productId: "Electromagnetic lock with door contact (by others)",
  size: { w: 10.5, h: 2.9, d: 1.6 },
  // SE-011 draws the cage door's lock at 42", bubble on the latch jamb, with no conduit of its own.
  mount: { heightIn: 42, ref: "floor" },
  slot: "latchJamb",
  face: "exit",
  elevation: { fromCenterIn: 22.45, conduit: false },
  terminals: [
    { name: "Lock +", lead: "Red", role: "power+" },
    { name: "Lock -", lead: "Black", role: "power-" },
    { name: "DPS NO", lead: "White", role: "relayNO" },
    { name: "DPS C", lead: "Black", role: "relayC" },
    { name: "DPS NC", lead: "Red", role: "relayNC" },
  ],
  internals: [
    { kind: "coil", terminals: ["Lock +", "Lock -"], caption: "Lock" },
    { kind: "contactNO", terminals: ["DPS NO", "DPS C"] },
    { kind: "contactNC", terminals: ["DPS NC", "DPS C"], caption: "Door Contact" },
  ],
};

/** SE-011 B4's pneumatic button: leads straight onto the NO and NC contacts, no terminal circles. */
const B4_BUTTON: PartSpec = {
  ...rexPushButton("PB"),
  bareLeads: true,
  boxLayout: { w: 49.5, pins: [6.75, 13.5, 36, 42.75] },
  internals: [{ kind: "pushButtonZ", terminals: ["NO 1", "NO 2", "NC 1", "NC 2"] }],
  dimension: true,
  elevation: { fromCenterIn: 33.2, lane: 2.25, dim: { dx: 13.5, floor: [-5.37, 5] } },
};

const lands = (part: string, ...terms: string[]) => terms.map((terminal) => ({ part, terminal }));

/**
 * Door Type B4 as SE-011 SEC-L03 (page 83) draws it: cage door, card reader,
 * magnetic lock with built-in door contact, REX motion sensor, pneumatic push
 * button, junction box. In the junction box, lock power from L4 runs through
 * E1 to the motion sensor's relay 2, back on E1 to the button's NC pole on
 * D1, and from D1 on to the lock: either one drops the lock. The button's NO
 * pole is spliced onto the REX pair of L2, in parallel with relay 1, so the
 * button also tells the panel (the DPDT rule). Every joint is in the box.
 *
 * SE-011 labels the REX pair it splices "Red / Black", the motion sensor's
 * power (its own device end lands L2 Red on + and Black on -); spliced there
 * the button would join + to -. Under Isaiah's four-conductor REX rule
 * Red/Black carry the sensor's power from the panel and Green/White the REX
 * signal, so Plot splices the button onto Green / White
 * (audit/doors-cabling-rules.md).
 */
export const DOOR_MAGLOCK: TypicalSpec = {
  code: "B4",
  title: "Door Type B4 Layout and Wiring",
  titleFont: "calibri",
  titleAt: 85.4,
  context: { ...SE011_DOOR, opening: "gate", mesh: { pitch: 6, bar: 0.75, dx: 0.37, dxEntry: 3.43 }, trim: { entry: "plate", exit: "plate" }, floorLabel: true, callout: { many: { below: 3 } } },
  parts: [
    {
      id: "DC",
      kind: "doorContact",
      label: "Door Contact",
      keyText: "Door Contact (integrated with lock by others)",
      productId: "Built into the magnetic lock (by others)",
      size: { w: 1, h: 1, d: 1 },
      mount: { heightIn: 0, ref: "frameTop" },
      slot: "frameHead",
      face: "exit",
      elevation: { fromCenterIn: 15.6, conduit: true, conduitTo: "side" },
      terminals: [],
    },
    { ...CARD_READER_SE011, elevation: { fromCenterIn: 33.6 } },
    B4_MAGLOCK,
    {
      ...rexMotion("REX"),
      // Relay 2 breaks maglock power: 4 s hold (4 OFF, 5 and 6 ON) with timer restart (2 ON), so the lock stays
      // released while someone is in view (docs/reference/products/bosch-ds160.md; Bosch guide §4.2-4.4).
      dipSwitch: [1, 2, 3, 5, 6, 7],
      dipNote: "DIP 1, 2, 3, 5, 6, 7 ON: LED on, timer restarts, fail safe, 4 sec, high sensitivity",
      mount: { heightIn: 11.7, ref: "ceiling" },
      elevation: { fromCenterIn: 0 },
    },
    B4_BUTTON,
    { ...junctionBox(), byOthers: false },
  ],
  cables: [
    L1,
    {
      id: "L2", code: "L2", label: "REX-D-xx-yy", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR, tickSide: "left", topTickSide: "right", homeDx: -2.23,
      columnOver: lands("REX", "Relay 1 C", "Relay 1 NO"),
      // Isaiah's four-conductor REX: Red/Black (sensor power) run through the box unspliced, left of the
      // Green/White REX pair the button is spliced onto, so every conductor can be tested in the box.
      boxConductors: ["Black", "Red", "Green", "White"],
      boxCenter: ["Green", "White"],
      conductors: [
        { color: "Black", to: lands("REX", "Power -") },
        { color: "Red", to: lands("REX", "Power +") },
        { color: "Green", to: lands("REX", "Relay 1 C") },
        { color: "White", to: lands("REX", "Relay 1 NO") },
      ],
    },
    {
      id: "E1", code: "E1", inBox: true,
      conductors: [
        { color: "Red", to: lands("REX", "Relay 2 NC") },
        { color: "Black", to: lands("REX", "Relay 2 C") },
      ],
    },
    {
      id: "D1", code: "D1", inBox: true, boxConductors: ["White", "Green", "Black", "Red"],
      conductors: [
        { color: "White", to: lands("PB", "NO 1") },
        { color: "Green", to: lands("PB", "NO 2") },
        { color: "Red", to: lands("PB", "NC 1") },
        { color: "Black", to: lands("PB", "NC 2") },
      ],
    },
    {
      id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply", homeRoles: SUPPLY_PAIR,
      conductors: [
        { color: "Red", to: lands("ML", "Lock +") },
        { color: "Black", to: lands("ML", "Lock -") },
      ],
    },
    {
      id: "L3", code: "L3", label: "DC-D-xx-yy", home: "To Access Control Panel", tickSide: "left",
      conductors: [
        { color: "Red", to: lands("ML", "DPS NO") },
        { color: "Black", to: lands("ML", "DPS C") },
      ],
    },
  ],
  // Measured on SE-011 page 83, points under the junction box top.
  boxSplices: [
    { y: 121.22, ends: [{ cable: "E1", color: "Red" }, { cable: "L4", color: "Red", part: "stop" }] },
    { y: 125.9, ends: [{ cable: "E1", color: "Black" }, { cable: "D1", color: "Black" }] },
    { y: 125.9, ends: [{ cable: "D1", color: "Red" }, { cable: "L4", color: "Red", part: "resume" }] },
    { y: 131.13, ends: [{ cable: "L2", color: "White" }, { cable: "D1", color: "Green", dot: false }] },
    { y: 131.7, jog: 4.42, ends: [{ cable: "L2", color: "Green" }, { cable: "D1", color: "White", dot: false }] },
  ],
  deviceOrder: ["CR", "REX", "PB", "ML"],
  layout: { deviceGaps: [11.53, 4.48, 12.38], jbPad: [5.68, 25.05], jbLeft: -13.01, columnGap: 10, legendRight: 24.5, jbLabelGap: 3.19, keysAt: [211, 71.4], keysWidth: 160, notesAt: [21.7, 175.5], notesWidth: 222 },
  labelLegend: ["Cable Label:", "yy-access control board", "zz-port number"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read releases the electromagnetic lock and allows ingress.",
      "Egress: Request-to-exit motion sensor and/or request-to-exit push button provide(s) request-to-exit signal to security system and unlock(s) the electromagnetic lock and allow(s) egress.",
      "Fire Alarm Condition: In the event of fire alarm, fail-safe lock allows free ingress and egress.",
    ],
  },
};

export { DOOR_STRIKE_MOTION };

