import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";

/**
 * Door Type A1 as Schneider drew it for Rock Center (SE-011, SEC-L01): single
 * door, card reader, door contact, electrified mortise lock with built-in REX
 * (by others), power transfer hinge (by others), junction box (by others).
 * Every terminal and lead is explained, with sources, in
 * docs/reference/typicals/component-primer.md.
 */

/**
 * A home run's Red and Black from a supply: the lock power supply's output on
 * L4, the panel's reader and REX power on L1 and L2 (Isaiah's four-conductor
 * REX rule). The circuit checker reads it (document/circuit).
 */
export const SUPPLY_PAIR = { Red: "source+", Black: "source-" } as const satisfies CableSpec["homeRoles"];

const READER_BASE = {
  id: "CR",
  kind: "cardReader",
  label: "Card Reader",
  size: { w: 1.9, h: 4.8, d: 0.9 },
  mount: { heightIn: 42, ref: "floor" },
  slot: "wallLatch",
  face: "entry",
  operable: true,
  priority: 10,
  dimension: true,
  // SE-011 and Galaxy caption every reader block in Arial.
  nameFont: "arial",
} as const satisfies Partial<PartSpec>;

/**
 * OSDP (RS-485) reader: the data pair plus the power pair, labelled as the
 * primer (docs/reference/typicals/component-primer.md) sets out from HID Signo,
 * Verkada AD34 and Brivo: A to A, B to B by letter, no polarity sign. Colours
 * are L1's (SE-011): White A, Green B (the pair), Red +, Black GND.
 */
export const CARD_READER_OSDP: PartSpec = {
  ...READER_BASE,
  productId: "OSDP card reader (e.g. HID Signo, Verkada AD34)",
  terminals: [
    { name: "RS-485:A", text: "RS-485 A", role: "signal" },
    { name: "RS-485:B", text: "RS-485 B", role: "signal" },
    { name: "Power +", text: "+12 VDC", role: "power+" },
    { name: "Power -", text: "GND", role: "power-" },
  ],
};

/**
 * Wiegand reader: HID Signo terminal-strip model, terminals 1-10 with HID's
 * descriptions (Install Guide PLT-03704, page 3), shortened to fit the box.
 * `showAllTerminals` keeps the unused ones on the drawing.
 */
export const CARD_READER_WIEGAND: PartSpec = {
  ...READER_BASE,
  productId: "Wiegand card reader, terminal strip, +12 VDC (e.g. HID Signo 20/40)",
  showAllTerminals: true,
  terminals: [
    { name: "+VDC", pin: "1", role: "power+" },
    { name: "Ground (RTN)", pin: "2", role: "power-" },
    { name: "Data 1", pin: "3", role: "signal" },
    { name: "Data 0", pin: "4", role: "signal" },
    { name: "LED (GRN)", pin: "5", role: "signal" },
    { name: "Beeper", pin: "6", role: "signal" },
    { name: "Hold", pin: "7", role: "signal" },
    { name: "LED (RED)", pin: "8", role: "signal" },
    { name: "Tamper 2", pin: "9", role: "signal" },
    { name: "Tamper 1", pin: "10", role: "signal" },
  ],
};

/**
 * The Wiegand reader cable: six conductors, colours as HID and Verkada give
 * them (Red +, Black GND, Green D0, White D1, Orange green LED, Brown red LED).
 * Code L5, not L1: L1 is the four-conductor RS-485 (OSDP) reader cable, and
 * the Legend must describe the cable the drawing shows (cable-codes.md). It
 * keeps the net id "L1" so it takes the reader cable's place in the layout.
 */
export const L5_WIEGAND: CableSpec = {
  id: "L1", code: "L5", label: "CR-D-xx-yy", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR,
  conductors: [
    { color: "Red", to: [{ part: "CR", terminal: "+VDC" }] },
    { color: "Black", to: [{ part: "CR", terminal: "Ground (RTN)" }] },
    { color: "White", to: [{ part: "CR", terminal: "Data 1" }] },
    { color: "Green", to: [{ part: "CR", terminal: "Data 0" }] },
    { color: "Orange", to: [{ part: "CR", terminal: "LED (GRN)" }] },
    { color: "Brown", to: [{ part: "CR", terminal: "LED (RED)" }] },
  ],
};

/** Door Type A1 with the Wiegand reader and its six-conductor L5. */
export function withWiegandReader(spec: TypicalSpec): TypicalSpec {
  return {
    ...spec,
    // Only the device swaps: the reader keeps the reproduction's place on the wall.
    parts: spec.parts.map((p) => (p.id === "CR" ? { ...CARD_READER_WIEGAND, elevation: p.elevation } : p)),
    cables: spec.cables.map((c) => (c.id === "L1" ? L5_WIEGAND : c)),
  };
}

/**
 * SE-011's own reader block (SEC-L01 A1, SEC-L03 B4, SEC-L07 G1), word for word
 * with Schneider's typos ("RS:485: B", "+24DV"): ten terminals, the OSDP pair
 * on 12 and 11, +24 VDC power on 2 and 1. L1 lands the same four conductors
 * as on the OSDP reader, so the two swap freely. Caption in Arial, as SE-011.
 */
export const CARD_READER_SE011: PartSpec = {
  ...READER_BASE,
  productId: "Card reader, SE-011 terminal strip (OSDP, +24 VDC)",
  showAllTerminals: true,
  terminals: [
    { name: "RS-485:A", pin: "12", role: "signal" },
    { name: "RS-485:B", text: "RS:485: B", pin: "11", role: "signal" },
    { name: "Exit Button", pin: "10", role: "signal" },
    { name: "Exit Button (GND)", pin: "9", role: "signal" },
    { name: "Door Switch", pin: "8", role: "signal" },
    { name: "Door Switch (GND)", pin: "7", role: "signal" },
    { name: "Relay 1 A", text: "Relay 1", pin: "6", role: "signal" },
    { name: "Relay 1 B", text: "Relay 1", pin: "5", role: "signal" },
    { name: "Power +", text: "Power In +24DV", pin: "2", role: "power+" },
    { name: "Power -", text: "Power In -", pin: "1", role: "power-" },
  ],
};

/** The reader EDC library typicals use: OSDP, only the four terminals the typical wires. */
export const CARD_READER = CARD_READER_OSDP;

export const DOOR_CONTACT: PartSpec = {
  id: "DC",
  kind: "doorContact",
  label: "Door Contact",
  productId: "Recessed door contact (placeholder)",
  size: { w: 1, h: 1, d: 1 },
  mount: { heightIn: 1, ref: "frameTop" },
  slot: "frameHead",
  face: "exit",
  boxNote: "When the door is open",
  terminals: [
    { name: "NO", lead: "Red", role: "relayNO" },
    { name: "C", lead: "Brown", role: "relayC" },
    { name: "NC", lead: "White", role: "relayNC" },
  ],
  internals: [
    { kind: "contactNO", terminals: ["NO", "C"] },
    { kind: "contactNC", terminals: ["NC", "C"] },
  ],
};

export const junctionBox = (key = "Junction Box"): PartSpec => ({
  id: "JB",
  kind: "junctionBox",
  label: key,
  productId: "4-11/16 in. box (by others)",
  byOthers: true,
  role: "enclosure",
  size: { w: 5, h: 5, d: 2.5 },
  // SE-011: 18" over the ceiling (13.5 pt at 1:96).
  mount: { heightIn: -18, ref: "ceiling" },
  slot: "aboveCeiling",
  face: "exit",
  terminals: [],
});

export const DOOR_A1: TypicalSpec = {
  code: "A1",
  title: "Door Type A1 Layout and Wiring",
  // Schneider's door, as the reproduction rule says: 3'-6" x 8'-0" under a
  // 10'-0" ceiling, 3" frame face. EDC's 3'-0" x 7'-0" lives in A1-OSDP.
  context: { kind: "door", widthIn: 42, heightIn: 96, frameIn: 3, hingeSide: "right", ceilingIn: 120, conduit: "3/4” Conduit" },
  titleAt: 71.3,
  // SE-011 page 81: the junction box starts 21.36 pt into the column.
  layout: { jbLeft: 21.36, jbPad: [11.74, 11.25] },
  parts: [
    // SE-011 page 81: the contact's bubble is centred 9 in in from the latch jamb, 0.3 in under the head.
    { ...DOOR_CONTACT, mount: { heightIn: -0.3, ref: "frameTop" }, elevation: { fromLatchIn: 9 } },
    // SE-011 page 81: the reader's bubble is centred 105.75 pt across, 12 in out from the latch edge
    // (the frame plus 9 in of wall), not the default 7.875 in of wall.
    { ...CARD_READER_SE011, elevation: { fromLatchIn: -12 } },
    {
      id: "LK",
      kind: "lock",
      label: "Electric Lock w/ Built-in REX Switch",
      nameLines: ["Electric Lock w/", "Built-in REX Switch"],
      keyText: "Electrified Mortise Lock with REX Switch",
      productId: "Electrified mortise lock (by others)",
      byOthers: true,
      size: { w: 1, h: 8, d: 1 },
      // SE-011 draws the lock level with the reader, 42" above the floor.
      mount: { heightIn: 42, ref: "floor" },
      slot: "latchEdge",
      face: "exit",
      // Built-in REX is a form C (SPDT) switch. SE-011: white = normally open,
      // black = common (middle), red = normally closed; the panel takes NO + C.
      terminals: [
        { name: "Lock +", lead: "Red", role: "power+" },
        { name: "Lock -", lead: "Black", role: "power-" },
        { name: "REX NO", lead: "White", role: "relayNO" },
        { name: "REX C", lead: "Black", role: "relayC" },
        { name: "REX NC", lead: "Red", role: "relayNC" },
      ],
      internals: [
        { kind: "coil", terminals: ["Lock +", "Lock -"], caption: "Lock" },
        { kind: "contactNO", terminals: ["REX NO", "REX C"] },
        { kind: "contactNC", terminals: ["REX NC", "REX C"], caption: "REX Switch" },
      ],
    },
    {
      id: "PTH",
      kind: "powerTransfer",
      label: "Electrified Power Transfer Hinge",
      productId: "Electrified power transfer hinge (by others)",
      byOthers: true,
      role: "passThrough",
      size: { w: 4.5, h: 4.5, d: 0.2 },
      // Drawn level with the lock, as SE-011 does, so the wire through the leaf reads straight.
      mount: { heightIn: 42, ref: "floor" },
      slot: "hingeJamb",
      face: "exit",
      terminals: ["1", "2", "3", "4", "5", "6", "7", "8"].map((n) => ({ name: n })),
    },
    junctionBox(),
  ],
  cables: [
    {
      id: "L1", code: "L1", label: "CR-D-xx-yy", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR,
      conductors: [
        { color: "White", to: [{ part: "CR", terminal: "RS-485:A" }] },
        { color: "Green", to: [{ part: "CR", terminal: "RS-485:B" }] },
        { color: "Red", to: [{ part: "CR", terminal: "Power +" }] },
        { color: "Black", to: [{ part: "CR", terminal: "Power -" }] },
      ],
    },
    {
      id: "L3", code: "L3", label: "DC-D-xx-yy", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: [{ part: "DC", terminal: "NO" }] },
        { color: "Black", to: [{ part: "DC", terminal: "C" }] },
      ],
    },
    {
      id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply", homeRoles: SUPPLY_PAIR, via: ["PTH"], stripTagDx: 0.84, breakoutDx: -0.34,
      conductors: [
        { color: "Red", to: [{ part: "LK", terminal: "Lock +" }] },
        { color: "Black", to: [{ part: "LK", terminal: "Lock -" }] },
      ],
    },
    {
      id: "L2", code: "L2", label: "REX-D-xx-yy", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR, via: ["PTH"],
      // Four conductors, as SE-011 draws it: white and green run through the
      // hinge to the REX switch; red and black are spares, cut in the box.
      conductors: [
        { color: "White", to: [{ part: "LK", terminal: "REX NO" }] },
        { color: "Green", to: [{ part: "LK", terminal: "REX C" }] },
        { color: "Red", to: [], spare: true },
        { color: "Black", to: [], spare: true },
      ],
    },
  ],
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Device Number"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read releases electric lock and allows ingress.",
      "Egress: Free egress at all times. Request-to-exit switch in electric lock provides request-to-exit signal to security system.",
      "Fire Alarm Condition: In the event of fire alarm, fail-safe lock allows free ingress and egress. Fail-secure lock allows free egress and no ingress.",
    ],
  },
};

/**
 * A door typical with the job's door size (door schedule or architect).
 * The ceiling stays the job's; if none is given it is kept at least 24 in
 * over the door head (SE-011: 8'-0" door under a 10'-0" ceiling).
 */
export function withDoorSize(spec: TypicalSpec, widthIn: number, heightIn: number, ceilingIn?: number): TypicalSpec {
  if (spec.context.kind !== "door") throw new Error(`Typical ${spec.code} is not a door`);
  const ctx = spec.context;
  return { ...spec, context: { ...ctx, widthIn, heightIn, ceilingIn: ceilingIn ?? Math.max(ctx.ceilingIn, heightIn + 24) } };
}

/**
 * EDC's library copy of A1 (A1-OSDP): the SE-011 reproduction with only the
 * device swapped, the 4-wire OSDP reader (HID Signo, Verkada AD34) in place
 * of Schneider's 10-terminal block, on EDC's 3'-0" x 7'-0" door under a
 * 9'-0" ceiling until the job's door schedule says otherwise.
 */
export const DOOR_A1_OSDP: TypicalSpec = {
  ...withDoorSize(DOOR_A1, 36, 84, 108),
  code: "A1-OSDP",
  title: "Door Type A1-OSDP Layout and Wiring",
  titleAt: undefined,
  layout: undefined,
  parts: DOOR_A1.parts.map((p) => (p.id === "CR" ? { ...CARD_READER_OSDP, elevation: p.elevation } : p)),
};
