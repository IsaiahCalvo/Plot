import type { CableSpec, DoorContext, Jumper, PartSpec, TypicalSpec } from "../types.ts";
import { junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { DOOR_VERKADA_RIM_PAIR, HES_9500 } from "./door-rim-exit.ts";
import { exitDevice } from "./hardware-locks.ts";
import { rexMotion } from "./hardware-devices.ts";
import { controllerTerminations, SHIELD_NOTE, VERKADA_DOOR_CONTACT, VERKADA_READER, VK_L1, VK_L3, vkRex } from "./door-verkada-parts.ts";

/**
 * A44 and A45: a pair of doors with crash bars kept on both leaves, a removable center mullion, and a fail-secure HES
 * 9500 on the mullion for each leaf, both strikes on one output of a 24 V Altronix lock supply in the closet. A dry relay
 * triggers that output, so both leaves release together. One motion REX a door, powered all the time.
 *
 * Source: EDC's Norwood Public School modular building design (REV A, 11-13-2026, install notes 1 to 7) and scope
 * (In Scope 1 to 4): "Fit two fail-secure HES 9500 rim strikes per mullion; retain crash bars and release both leaves
 * together", "Each opening: two GRI 180-12WG-W recessed contacts, one per leaf in series, and one 0E-RXD REX sensor.
 * Keep REX power continuous", "Install AC43 and Altronix 24V supply at the network closet", "Use AC43/TD53 dry relays to
 * trigger one Altronix lock output per opening. Connect supply trouble to AC43 AUX", "Locate mullion disconnects above
 * the ceiling". Calculator: 6 x 9500-630, 3 x 0E-RXD, 1 x AL600ULACMCB.
 *
 * Makers: HES 9400/9500/9600 install instructions and the HES strike catalog (AADSS1058482): 12 or 24 VDC, 450 mA at
 * 12 VDC, 250 mA at 24 VDC, continuous duty, fail secure as shipped. ADI 0E-RXD manual: 12 or 24 VAC/VDC, 16 mA at
 * 12 VDC and 20 mA at 24 VDC, two form C relays at 2 A 30 V, terminals + − NC C NO NC C NO, 7 to 15 ft AFF, latch 0.5 to
 * 64 s on DIP 4 to 6, fail safe on DIP 2. Altronix ACM series install guide: SW1 OFF for 24 VDC, each ACM8 output
 * triggered by a dry contact on IN and GND, NO and COM fail secure (docs/reference/products/altronix.md).
 */

/** The HES 9500 set for 24 VDC, on the mullion for one leaf. */
const strike24 = (id: string, leaf: "active" | "inactive"): PartSpec => ({
  ...HES_9500,
  id,
  leaf,
  label: "Electric Strike, Rim",
  nameLines: ["Electric Strike,", leaf === "active" ? "Active Leaf" : "Inactive Leaf"],
  keyText: "HES, Surface Electric Strike for Rim Exit Device, fail-secure, at 24 VDC, 9500-630",
  productId: "HES 9500-630",
  // HES catalog AADSS1058482: 250 mA at 24 VDC.
  drawMa: 250,
  slot: "latchJamb",
  ...(leaf === "inactive" ? { keyAs: "ES" } : {}),
});

/** ADI's 0E-RXD request-to-exit motion sensor, terminals as its manual prints them. */
export const ADI_0E_RXD: PartSpec = {
  ...rexMotion("REX"),
  keyText: "ADI, Request-to-exit Motion Sensor, 0E-RXD",
  productId: "ADI 0E-RXD",
  size: { w: 7, h: 1.8, d: 1.9 },
  // 0E-RXD manual: 16 mA at 12 VDC, 20 mA at 24 VDC.
  drawMa: 20,
  terminals: [
    { name: "Power +", text: "+", role: "power+" },
    { name: "Power -", text: "−", role: "power-" },
    { name: "Relay 1 NC", text: "NC", role: "relayNC", contact: "Relay 1", blockStart: true },
    { name: "Relay 1 C", text: "C", role: "relayC", contact: "Relay 1" },
    { name: "Relay 1 NO", text: "NO", role: "relayNO", contact: "Relay 1" },
    { name: "Relay 2 NC", text: "NC", role: "relayNC", contact: "Relay 2", blockStart: true },
    { name: "Relay 2 C", text: "C", role: "relayC", contact: "Relay 2" },
    { name: "Relay 2 NO", text: "NO", role: "relayNO", contact: "Relay 2" },
  ],
};

const leafContact = (id: string, leaf: "active" | "inactive"): PartSpec => ({
  ...VERKADA_DOOR_CONTACT, id, leaf,
  nameLines: ["Door Contact", `${leaf === "active" ? "Active" : "Inactive"} Leaf`],
});

/** The crash bars stay: mechanical free exit on each leaf, nothing wired to them. */
const keptBar = (id: string, leaf: "active" | "inactive"): PartSpec => ({
  ...exitDevice({ id, leaf }),
  label: "Rim Exit Device (Crash Bar)",
  nameLines: ["Rim Exit Device", leaf === "active" ? "Active Leaf" : "Inactive Leaf"],
  keyText: "Rim Exit Device (Crash Bar), existing, stays",
  productId: "Rim exit device, existing",
  byOthers: true,
  existing: true,
  // Mechanical: no wire reaches it and it draws nothing from the lock supply.
  drawMa: 0,
  terminals: [],
  internals: [],
  ...(leaf === "inactive" ? { keyAs: "EX" } : {}),
});

const MULLION = DOOR_VERKADA_RIM_PAIR.parts.find((part) => part.id === "MUL")!;

/**
 * The pair's parts in key order (keys follow the parts' order, typical-gen/parts.ts): contacts, the controller, the
 * strikes, the REX, the crash bars, the mullion, the box. `controller` is the reader (A44) or the intercom (A45).
 */
export const pairParts = (controller: PartSpec, contactsFirst: boolean): PartSpec[] => {
  const contacts = [
    { ...leafContact("DC", "active"), elevation: { fromCenterIn: -12, conduit: false, linkTo: "DC2" } },
    { ...leafContact("DC2", "inactive"), keyAs: "DC", elevation: { fromCenterIn: 12 } },
  ];
  return [
    ...(contactsFirst ? [...contacts, controller] : [controller, ...contacts]),
    { ...strike24("ES", "active"), elevation: { fromCenterIn: -1 } },
    { ...strike24("ES2", "inactive"), elevation: { fromCenterIn: 1 } },
    ADI_0E_RXD,
    { ...keptBar("EX", "active"), elevation: { fromCenterIn: -18 } },
    { ...keptBar("EX2", "inactive"), elevation: { fromCenterIn: 18 } },
    MULLION,
    junctionBox(),
  ];
};

/** L3: the two contacts in series, Red to the active leaf's, Black back from the inactive leaf's. */
const PAIR_L3: CableSpec = { ...VK_L3, conductors: [{ color: "Red", to: [{ part: "DC", terminal: "C" }] }, { color: "Black", to: [{ part: "DC2", terminal: "NC" }] }] };

/** L4: both strikes on one lock supply output, fail secure on NO and COM (ACM8 OUTPUT: NO + and COM −). */
const SUPPLY_L4: CableSpec = {
  id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply", homeRoles: SUPPLY_PAIR,
  homeTerminals: { Red: "NO", Black: "COM" },
  conductors: [
    { color: "Red", to: [{ part: "ES", terminal: "+" }] },
    { color: "Black", to: [{ part: "ES", terminal: "-" }] },
  ],
};

export const PAIR_JUMPERS: Jumper[] = [
  // The inactive leaf's strike takes its leads from the active leaf's, + to + and − to −, at the mullion's quick disconnect.
  { a: { part: "ES", terminal: "+" }, b: { part: "ES2", terminal: "+" } },
  { a: { part: "ES", terminal: "-" }, b: { part: "ES2", terminal: "-" } },
  // The door contact loop goes on from the active leaf's to the inactive leaf's, spliced in the box.
  { a: { part: "DC", terminal: "NC" }, b: { part: "DC2", terminal: "C" }, atSplice: true, dots: [true, false] },
];

export const REX_DIPS = "Motion Sensor: Mount the 0E-RXD over the door on the inside, 7 to 15 ft above the floor. Set DIP 2 ON (fail safe) and DIP 4, 5 and 6 OFF (0.5 s latch). Its power stays on all the time: nothing breaks it.";
export const STRIKE_NOTE = "Strikes: One HES 9500 on the mullion for each leaf, both set for 24 VDC (250 mA each at 24 VDC, HES catalog). Splice the inactive leaf's leads to L4 at the mullion's quick disconnect above the ceiling, + to + and − to −. Leave slack there so the mullion comes out.";
export const SUPPLY_NOTE = "Lock Power Supply: Altronix AL600ULACMCB in the closet, SW1 OFF for 24 VDC. One output a door, both strikes on it (500 mA). Wire the supply's AC FAIL contact to a controller AUX input so Command reports a supply fault.";
export const CONTACTS_NOTE = "Door Contacts: One on the frame head over each leaf, in series on L3. The door reads closed only while both leaves are shut.";

const A44_CABLES: CableSpec[] = [
  VK_L1,
  // The REX pair on REX1; Red and Black power the sensor from the controller's 12 V AUX, on all the time.
  vkRex([
    { color: "White", to: [{ part: "REX", terminal: "Relay 1 NO" }] },
    { color: "Green", to: [{ part: "REX", terminal: "Relay 1 C" }] },
    { color: "Red", to: [{ part: "REX", terminal: "Power +" }] },
    { color: "Black", to: [{ part: "REX", terminal: "Power -" }] },
  ]),
  PAIR_L3,
  SUPPLY_L4,
];

/** A44: an AD34 reader door on a Verkada controller whose door relay, set dry, triggers the lock supply output. */
export const DOOR_VERKADA_STRIKE_PAIR: TypicalSpec = {
  ...DOOR_VERKADA_RIM_PAIR,
  code: "A44",
  title: "Door Type A44 Layout and Wiring",
  context: { ...(DOOR_CTX as DoorContext), opening: "pair", widthIn: 72 },
  parts: pairParts(VERKADA_READER, true),
  cables: A44_CABLES,
  jumpers: PAIR_JUMPERS,
  boxSplices: undefined,
  deviceOrder: ["CR", "REX", "ES", "ES2", "EX", "EX2", "MUL", "DC", "DC2"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader closes the controller's door relay, which triggers the lock power supply output and releases both strikes on the mullion together.",
      "Egress: Free egress at all times by either crash bar. The REX motion sensor tells the controller's REX1 that someone is leaving.",
      "Fire Alarm Condition: The fail-secure strikes stay locked from the entry side; people can always leave by the crash bars.",
      controllerTerminations(A44_CABLES),
      "Door Relay: Set this door's voltage switch to None. Land a jumper from the door relay's NO and COM to the lock power supply output's trigger IN and GND.",
      STRIKE_NOTE,
      SUPPLY_NOTE,
      REX_DIPS,
      CONTACTS_NOTE,
      SHIELD_NOTE,
    ],
  },
};
