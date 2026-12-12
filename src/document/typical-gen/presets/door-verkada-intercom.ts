import { withWallMount } from "../intercom-mount.ts";
import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { ELECTRIC_STRIKE } from "./hardware-locks.ts";
import { VERKADA_DOOR_CONTACT, verkadaDs160 } from "./door-verkada-parts.ts";

/**
 * A9: EDC's main-entrance intercom door. A Verkada TD53 video intercom with
 * its built-in reader is the door's own access controller (ruling 2026-10-02,
 * docs/spec/v2/typicals-decisions.md): it takes no AC12, AC43 or AC62 port and
 * no RS-485 runs to a panel. Wired as Verkada's TD53 install guide p.20,
 * "Option 1: Connect as an access controller":
 *
 * - PoE over A1 from the IDF switch (TD53 guide p.3: 802.3af, 802.3at for the
 *   extended temperature range).
 * - The door contact on IN 1 and the REX motion sensor's relay 1 on IN 2, each
 *   with GND ("DPI must connect to IN 1", "REX must connect to IN 2").
 * - The TD53's relays are dry (30 VDC at 1 A, p.3), so relay 1 NO and COM
 *   trigger a lock power supply's input; the supply's output powers the
 *   fail-secure strike on NO and COM. The supply's AUX output powers the sensor.
 * - The relay sits on the unsecured side, which the circuit checker calls an
 *   exposed release; the ruling keeps Verkada's wiring (circuitExceptions).
 * Earlier sources (reader-mode wiring): docs/ui/build-v3/typical-gen/intercom-door.md.
 */

/** Verkada TD53 terminal block as printed on the datasheet (p.4): Relay 1 NC COM NO, Relay 2 NC COM NO, IN3 IN2 IN1 GND, RS-485 B+ A-. */
const TD53_BASE: PartSpec = {
  id: "IC",
  kind: "intercom",
  label: "Video Intercom",
  keyText: "Video Intercom with Built-in Card Reader, Verkada TD53, semi-flush in a double-gang back box",
  productId: "Verkada TD53",
  // TD53 datasheet p.2: 4.7 x 9.0 x 1.3 in.
  size: { w: 4.7, h: 9, d: 1.3 },
  // TD53 guide p.3: PoE+ (802.3at), Class 4, 25.5 W.
  poe: { class: 4, watts: 25.5 },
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

/** The TD53 as EDC sets it: semi-flush on a double-gang back box, at the A&E drawing's depth (intercom-mount.ts). */
export const VERKADA_TD53: PartSpec = withWallMount(TD53_BASE, "semiFlush")!;

/** A1 (CAT 6) home run from the IDF PoE switch, plugged straight into the intercom's PoE port. */
export const IC_A1: CableSpec = {
  id: "A1", code: "A1", label: "IC-xx-yy", home: "To PoE Switch (By Others)", plugTo: "IC", conductors: [],
};

/** The intercom is the home end of the door's own cables: its terminal block is the panel. */
const TO_INTERCOM = "To Video Intercom";

/** Door contact L3 to the intercom: DPI must be IN 1 (TD53 install guide p.20). */
export const IC_L3: CableSpec = {
  id: "L3", code: "L3", label: "DC-D-xx-yy", home: TO_INTERCOM, homePart: "IC",
  homeTerminals: { Red: "IN1", Black: "GND" },
  conductors: [
    { color: "Red", to: [{ part: "DC", terminal: "C" }] },
    { color: "Black", to: [{ part: "DC", terminal: "NC" }] },
  ],
};

/** REX L2 to the intercom: REX must be IN 2 (TD53 install guide p.20). Red and Black spare: the sensor's power comes on E2. */
export const IC_L2: CableSpec = {
  id: "L2", code: "L2", label: "REX-D-xx-yy", home: TO_INTERCOM, homePart: "IC",
  homeTerminals: { White: "IN2", Green: "GND" },
  conductors: [
    { color: "White", to: [{ part: "REX", terminal: "Relay 1 NO" }] },
    { color: "Green", to: [{ part: "REX", terminal: "Relay 1 C" }] },
    { color: "Red", to: [], spare: true },
    { color: "Black", to: [], spare: true },
  ],
};

/**
 * E1 to the lock power supply's trigger input: the intercom's relay 1 NO and
 * COM to IN and GND (TD53 install guide p.20, "Connect as an access controller").
 */
export const IC_E1: CableSpec = {
  id: "E1", code: "E1", label: "IC-D-xx-yy", home: "To Lock Power Supply",
  homeTerminals: { Red: "IN", Black: "GND" },
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "Relay 1 NO" }] },
    { color: "Black", to: [{ part: "IC", terminal: "Relay 1 COM" }] },
  ],
};

/** E2: the motion sensor's 12 VDC from the lock power supply's AUX output (the intercom gives no power out). */
export const IC_E2: CableSpec = {
  id: "E2", code: "E2", label: "REX-P-xx-yy", home: "To Lock Power Supply", homeRoles: SUPPLY_PAIR,
  homeTerminals: { Red: "AUX +", Black: "AUX -" },
  conductors: [
    { color: "Red", to: [{ part: "REX", terminal: "Power +" }] },
    { color: "Black", to: [{ part: "REX", terminal: "Power -" }] },
  ],
};

/** L4: the strike on the supply's output, fail secure on NO and COM (TD53 install guide p.20). The TD53's relays are dry (30 VDC, 1 A; p.3). */
export const IC_L4: CableSpec = {
  id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply", homeRoles: SUPPLY_PAIR,
  homeTerminals: { Red: "NO", Black: "COM" },
  conductors: [
    { color: "Red", to: [{ part: "ES", terminal: "+" }] },
    { color: "Black", to: [{ part: "ES", terminal: "-" }] },
  ],
};

const A9_CABLES: CableSpec[] = [IC_E1, IC_A1, IC_L2, IC_E2, IC_L4, IC_L3];

export const DOOR_VERKADA_INTERCOM: TypicalSpec = {
  code: "A9",
  title: "Door Type A9 Layout and Wiring",
  context: DOOR_CTX,
  parts: [
    VERKADA_DOOR_CONTACT,
    VERKADA_TD53,
    {
      ...verkadaDs160("REX"),
      // As A6 and G1: relay 1 tells the intercom's REX input, the strike is not broken.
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
      ...intercomDoorNotes("TD53", "p.20"),
      'Video Intercom: Verkada TD53 on PoE (A1), 4.7 x 9.0 x 1.3 in (TD53 datasheet p.2). Keep the top of the intercom no higher than 48" above the floor, so the call button and reader stay within ADA reach.',
      "Mount it semi-flush in a double-gang back box, or on the surface box that ships with it (TD53 install guide pp.9-15).",
    ],
  },
  circuitExceptions: [
    {
      key: "exposed:IC",
      why: "Ruled 2026-10-02: the TD53 is the door's own controller, so its relay 1 triggers the lock power supply, as Verkada's TD53 install guide p.20 wires it. The supply sits on the secure side, and the TD53 reports tamper by its accelerometer (p.3).",
    },
  ],
};

/**
 * The Door Operation notes of a Verkada intercom door (A9's TD53, a TD63 copy):
 * short lines, one idea each. The intercom is the door's own controller
 * (ruling 2026-10-02, typicals-decisions.md). `guide` is the install guide
 * page that wires it as an access controller (TD53 p.20); `keypad` adds the PIN.
 */
export function intercomDoorNotes(model: string, guide: string, keypad = false): string[] {
  return [
    `Ingress: ${keypad ? "Enter a valid PIN on the intercom keypad, tap" : "Tap"} a card on the intercom's built-in reader, or answer the call in Command or the Verkada app. The intercom's relay 1 then switches the lock power supply, which releases the electric strike.`,
    "Egress: Free egress at all times by mechanical hardware. The REX motion sensor tells the intercom's IN 2 that someone is leaving, so the door does not report a forced open.",
    "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
    `Set up the intercom as the door's own access controller (${model} install guide ${guide}). It takes no port on an access control panel, and nothing runs to one.`,
    `Intercom Terminations (${model} install guide ${guide}):`,
    "L3: Red IN 1 (the door contact must be on IN 1), Black GND.",
    "L2: White IN 2 (the REX must be on IN 2), Green GND. Red and Black are spare: cut them back and tape them in the junction box.",
    "E1: Red Relay 1 NO, Black Relay 1 COM, to the lock power supply's trigger input IN and GND.",
    "E2: Red and Black bring 12 VDC from the lock power supply's AUX output to the motion sensor.",
    "L4: Red NO, Black COM on the lock power supply's output (fail secure).",
    "Lock Power Supply: Mount it on the secure side. The intercom's relays are dry (30 VDC at 1 A), so they cannot power the strike themselves.",
  ];
}

/**
 * Verkada TK74 touchscreen intercom with built-in reader, on its conduit surface mount (ACC-INT-TK-COND), as
 * Daybright's four doors (hub job 50). TK74 datasheet (docs.verkada.com, read 2026-11-14): 4.8 x 13.5 x 1.34 in,
 * PoE+ 802.3at 25.5 W (PoE++ 40 W for the cold range), 3 dry inputs, 2 dry relays (30 VDC at 1 A), 1 RS-485.
 * Its I/O counts match the TD53's, so it takes the TD53's terminal words and the same access-controller wiring.
 */
export const VERKADA_TK74: PartSpec = {
  ...TD53_BASE,
  keyText: "Touchscreen Intercom with Built-in Card Reader, Verkada TK74-HW, on its conduit surface mount (ACC-INT-TK-COND)",
  productId: "Verkada TK74",
  size: { w: 4.8, h: 13.5, d: 1.34 },
  poe: { class: 4, watts: 25.5 },
  // Top of the unit at 48 in AFF (ADA reach, as the TD53): its centre at 41.25 in.
  mount: { heightIn: 41.25, ref: "floor" },
};

/** A19: A9 with the TK74 in place of the TD53. */
export const DOOR_VERKADA_TK74: TypicalSpec = {
  ...DOOR_VERKADA_INTERCOM,
  code: "A19",
  title: "Door Type A19 Layout and Wiring",
  parts: DOOR_VERKADA_INTERCOM.parts.map((part) => (part.id === VERKADA_TD53.id && part.kind === "intercom" ? VERKADA_TK74 : part)),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      ...intercomDoorNotes("TD53", "p.20").map((line) => line.replace("(TD53 install guide p.20)", "(as Verkada's TD53 install guide p.20 wires it; the TK74 has the same inputs and relays)")),
      'Touchscreen Intercom: Verkada TK74 on PoE+ (A1, 802.3at, 25.5 W; 802.3bt for the -40 F range), 4.8 x 13.5 x 1.34 in (TK74 datasheet). Keep the top no higher than 48" above the floor, so the screen and reader stay within ADA reach.',
      "Mount it on its conduit surface mount (ACC-INT-TK-COND) or side angle mount (ACC-INT-TK-ANGLE), bought separately.",
    ],
  },
  circuitExceptions: [
    { key: "exposed:IC", why: "As A9 (ruled 2026-10-02): the TK74 is the door's own controller, so its relay 1 triggers the lock power supply. The supply sits on the secure side." },
  ],
};

/**
 * Verkada TD63 video intercom with reader and keypad, semi-flush in a double-gang box (Harrington Park, hub job 54).
 * Verkada's intercom table (docs/reference/products/verkada-access.md): 4.7 x 10.4 x 1.3 in, same I/O and accessory
 * family as the TD53, and the same terminal block (datasheet p.4).
 */
export const VERKADA_TD63: PartSpec = withWallMount({
  ...TD53_BASE,
  keyText: "Video Intercom with Built-in Card Reader and Keypad, Verkada TD63, semi-flush in a double-gang back box",
  productId: "Verkada TD63",
  size: { w: 4.7, h: 10.4, d: 1.3 },
  // Top of the unit at 48 in AFF (ADA reach, as the TD53): its centre at 42.8 in.
  mount: { heightIn: 42.8, ref: "floor" },
}, "semiFlush")!;

/** A20: A9 with the TD63 (reader and PIN keypad) in place of the TD53. */
export const DOOR_VERKADA_TD63: TypicalSpec = {
  ...DOOR_VERKADA_INTERCOM,
  code: "A20",
  title: "Door Type A20 Layout and Wiring",
  parts: DOOR_VERKADA_INTERCOM.parts.map((part) => (part.kind === "intercom" ? VERKADA_TD63 : part)),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      ...intercomDoorNotes("TD53", "p.20", true).map((line) => line.replace("(TD53 install guide p.20)", "(as Verkada's TD53 install guide p.20 wires it; the TD63 has the same inputs and relays)")),
      'Video Intercom: Verkada TD63 on PoE (A1), 4.7 x 10.4 x 1.3 in. Keep the top of the intercom no higher than 48" above the floor, so the keypad and reader stay within ADA reach.',
      "Mount it semi-flush in a double-gang back box, or on its surface box.",
    ],
  },
  circuitExceptions: [
    { key: "exposed:IC", why: "As A9 (ruled 2026-10-02): the TD63 is the door's own controller, so its relay 1 triggers the lock power supply. The supply sits on the secure side." },
  ],
};

/**
 * A26: the TD63 door with no REX and no door contact (Precision Textiles, hub job 91: reception to the office, free
 * egress; EDC's calc buys the TD63, its strike and the lock supply, no motion sensor and no contact). Only the
 * intercom's CAT6, its relay to the lock supply, and the strike's power stay.
 */
export const DOOR_VERKADA_TD63_NO_REX: TypicalSpec = {
  ...DOOR_VERKADA_TD63,
  code: "A26",
  title: "Door Type A26 Layout and Wiring",
  parts: DOOR_VERKADA_TD63.parts.filter((part) => part.id !== "REX" && part.kind !== "doorContact"),
  cables: [IC_E1, IC_A1, IC_L4],
  deviceOrder: ["IC", "ES"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      ...intercomDoorNotes("TD53", "p.20", true)
        .filter((line) => !/^L[23]:|^E2:/.test(line))
        .map((line) =>
          line
            .replace(/^Egress: .*/, "Egress: Free egress at all times by mechanical hardware. No REX and no door contact: the door reports no forced or held open.")
            .replace("(TD53 install guide p.20)", "(as Verkada's TD53 install guide p.20 wires it; the TD63 has the same inputs and relays)"),
        ),
      'Video Intercom: Verkada TD63 on PoE (A1), 4.7 x 10.4 x 1.3 in. Keep the top of the intercom no higher than 48" above the floor, so the keypad and reader stay within ADA reach.',
      "Mount it semi-flush in a double-gang back box, or on its surface box or angle mount.",
    ],
  },
};

/**
 * A29: A26 with the TD53 (no keypad) in place of the TD63: the intercom strike door with no REX and no door contact
 * (Precision Textiles and job 94, hub jobs 91 and 94: the calculator buys neither, and A9 drew both).
 */
export const DOOR_VERKADA_TD53_NO_REX: TypicalSpec = {
  ...DOOR_VERKADA_TD63_NO_REX,
  code: "A29",
  title: "Door Type A29 Layout and Wiring",
  parts: DOOR_VERKADA_TD63_NO_REX.parts.map((part) => (part.id === "IC" ? VERKADA_TD53 : part)),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      ...intercomDoorNotes("TD53", "p.20")
        .filter((line) => !/^L[23]:|^E2:/.test(line))
        .map((line) => line.replace(/^Egress: .*/, "Egress: Free egress at all times by mechanical hardware. No REX and no door contact: the door reports no forced or held open.")),
      'Video Intercom: Verkada TD53 on PoE (A1), 4.7 x 9.0 x 1.3 in (TD53 datasheet p.2). Keep the top of the intercom no higher than 48" above the floor, so the call button and reader stay within ADA reach.',
      "Mount it semi-flush in a double-gang back box, or on the surface box that ships with it (TD53 install guide pp.9-15).",
    ],
  },
};

/**
 * Verkada TS12-N square audio intercom (no camera, no reader), as Boogie Bakery's audio door (hub job 62).
 * Datasheet p.2: 5.0 x 5.0 x 2.2 in. Drawn on the TD53's terminal block (PoE, a door relay and inputs).
 */
export const VERKADA_TS12: PartSpec = {
  ...TD53_BASE,
  label: "Audio Intercom",
  // TS12 datasheet: PoE 802.3af. Class 3 (12.95 W) taken as its budget; Verkada lists no class.
  poe: { class: 3, watts: 12.95 },
  keyText: "Audio Intercom, Verkada TS12-N, surface in a single-gang back box",
  productId: "Verkada TS12",
  size: { w: 5.0, h: 5.0, d: 2.2 },
  mount: { heightIn: 45.5, ref: "floor" },
};

/** A21: A9 with the TS12-N audio intercom (no camera, no reader) in place of the TD53 (Boogie Bakery, hub job 62). */
export const DOOR_VERKADA_TS12: TypicalSpec = {
  ...DOOR_VERKADA_INTERCOM,
  code: "A21",
  title: "Door Type A21 Layout and Wiring",
  parts: DOOR_VERKADA_INTERCOM.parts.map((part) => (part.kind === "intercom" ? VERKADA_TS12 : part)),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      ...intercomDoorNotes("TD53", "p.20", true).map((line) => line.replace("(TD53 install guide p.20)", "(as Verkada's TD53 install guide p.20 wires it; the TS12 is wired the same way)")),
      "Audio Intercom: Verkada TS12-N on PoE (A1), 5.0 x 5.0 x 2.2 in. Audio only: no camera and no card reader. A visitor calls, staff answer and release the door.",
    ],
  },
  circuitExceptions: [
    { key: "exposed:IC", why: "As A9 (ruled 2026-10-02): the intercom is the door's own controller, so its relay 1 triggers the lock power supply. The supply sits on the secure side." },
  ],
};

/** The existing panel that keeps running the door (Waldo: an existing ACM8), named on its cables. */
const TO_EXISTING_PANEL = "To Existing Access Control Panel";

/**
 * A22: a Verkada TD63 at a door an existing access control panel keeps running (Waldo International School, hub job 59).
 * The intercom does not control the door: its relay 1 closes the panel's request input over a reused reader pair, and
 * the panel releases its own lock. The door contact, REX motion sensor, electric strike, their cables and the lock
 * power stay; only the intercom and its CAT6 are new. The existing parts and cables are drawn dashed.
 */
const A22_RELAY: CableSpec = {
  id: "L1", code: "L1", label: "IC-D-xx-yy", home: `${TO_EXISTING_PANEL} (Request Input)`, existing: true,
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "Relay 1 NO" }] },
    { color: "Black", to: [{ part: "IC", terminal: "Relay 1 COM" }] },
  ],
};
const { homePart: _icHome, homeTerminals: _icTerms, ...L3_LOOSE } = IC_L3;
const A22_CONTACT: CableSpec = { ...L3_LOOSE, home: TO_EXISTING_PANEL, existing: true };
const A22_REX: CableSpec = {
  id: "L2", code: "L2", label: "REX-D-xx-yy", home: TO_EXISTING_PANEL, existing: true,
  conductors: [
    { color: "White", to: [{ part: "REX", terminal: "Relay 1 NO" }] },
    { color: "Green", to: [{ part: "REX", terminal: "Relay 1 C" }] },
    { color: "Red", to: [{ part: "REX", terminal: "Power +" }] },
    { color: "Black", to: [{ part: "REX", terminal: "Power -" }] },
  ],
};
const A22_STRIKE: CableSpec = { ...IC_L4, home: "To Existing Lock Power Supply", existing: true };

export const DOOR_VERKADA_TD63_EXISTING: TypicalSpec = {
  code: "A22",
  title: "Door Type A22 Layout and Wiring",
  context: DOOR_CTX,
  parts: [
    { ...VERKADA_DOOR_CONTACT, existing: true },
    VERKADA_TD63,
    { ...verkadaDs160("REX"), existing: true },
    { ...ELECTRIC_STRIKE, keyText: "Electric Strike", existing: true },
    junctionBox(),
  ],
  cables: [A22_RELAY, IC_A1, A22_REX, A22_STRIKE, A22_CONTACT],
  deviceOrder: ["IC", "REX", "ES", "DC"],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Enter a PIN or tap a card at the intercom, or answer the call in Command or the Verkada app. The intercom's relay 1 closes the existing panel's request input, and the panel releases the door as it does today.",
      "Egress: Unchanged. Free egress at all times by mechanical hardware; the existing REX motion sensor stays on the existing panel.",
      "Fire Alarm Condition: Unchanged. The existing panel and lock power behave on a fire alarm as they do today.",
      "Dashed parts and cables are existing and stay. Only the intercom and its CAT6 are new.",
      "L1: test the reused reader pair, then land Red on Relay 1 NO and Black on Relay 1 COM; at the panel, on the door's request input (field verify which input, and set it in the panel's software).",
      'Video Intercom: Verkada TD63 on PoE (A1), 4.7 x 10.4 x 1.3 in. Keep the top of the intercom no higher than 48" above the floor, so the keypad and reader stay within ADA reach.',
    ],
  },
  circuitExceptions: [
    { key: "exposed:IC", why: "The intercom's relay 1 asks the existing panel to open the door; the panel, on the secure side, still controls the lock." },
  ],
};
