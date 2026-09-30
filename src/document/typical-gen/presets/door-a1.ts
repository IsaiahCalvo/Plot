import type { PartSpec, TypicalSpec } from "../types.ts";

/**
 * Door Type A1 as Schneider drew it for Rock Center (SE-011, SEC-L01): single
 * door, card reader, door contact, electrified mortise lock with built-in REX
 * (by others), power transfer hinge (by others), junction box (by others).
 * Terminals are placeholders copied from that sheet until the EDC product
 * library (docs/reference/products/) has the real install-sheet terminals.
 */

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
} as const satisfies Partial<PartSpec>;

/**
 * OSDP (RS-485) reader: four conductors, power pair plus the A/B data pair.
 * Colours on L1 follow Verkada AD34 (docs/reference/products/verkada-access.md):
 * +12V red, GND black, A white, B green.
 */
export const CARD_READER_OSDP: PartSpec = {
  ...READER_BASE,
  productId: "OSDP card reader (e.g. Verkada AD34)",
  terminals: [
    { name: "RS-485:A", text: "A/485+" },
    { name: "RS-485:B", text: "B/485-" },
    { name: "Power +", text: "+12V" },
    { name: "Power -", text: "GND" },
  ],
};

/**
 * The full-terminal reader SE-011 draws on A1 (Wiegand-capable, ten screw
 * terminals). `showAllTerminals` keeps the unused ones on the drawing.
 */
export const CARD_READER_WIEGAND: PartSpec = {
  ...READER_BASE,
  productId: "Card reader, full terminal block (placeholder, per SE-011)",
  showAllTerminals: true,
  terminals: [
    { name: "RS-485:A", pin: "12" },
    { name: "RS-485:B", pin: "11" },
    { name: "Exit Button", pin: "10" },
    { name: "Exit Button (GND)", pin: "9" },
    { name: "Door Switch", pin: "8" },
    { name: "Door Switch (GND)", pin: "7" },
    { name: "Relay 1a", text: "Relay 1", pin: "6" },
    { name: "Relay 1b", text: "Relay 1", pin: "5" },
    { name: "Power +", text: "Power In +24VDC", pin: "2" },
    { name: "Power -", text: "Power In -", pin: "1" },
  ],
};

/** A1's reader: OSDP, only the four terminals the typical wires. */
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
    { name: "NO", lead: "Red" },
    { name: "C", lead: "Brown" },
    { name: "NC", lead: "White" },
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
  mount: { heightIn: -16, ref: "ceiling" },
  slot: "aboveCeiling",
  face: "exit",
  terminals: [],
});

export const DOOR_A1: TypicalSpec = {
  code: "A1",
  title: "Door Type A1 Layout and Wiring",
  context: { kind: "door", widthIn: 36, heightIn: 84, frameIn: 2, hingeSide: "right", ceilingIn: 108, wallIn: 22, conduit: `3/4" Conduit` },
  parts: [
    DOOR_CONTACT,
    CARD_READER,
    {
      id: "LK",
      kind: "lock",
      label: "Electric Lock w/ Built-in REX Switch",
      keyText: "Electrified Mortise Lock with REX Switch",
      productId: "Electrified mortise lock (by others)",
      byOthers: true,
      size: { w: 1, h: 8, d: 1 },
      mount: { heightIn: 40, ref: "floor" },
      slot: "latchEdge",
      face: "exit",
      // Built-in REX is a form C (SPDT) switch. SE-011: white = normally open,
      // black = common (middle), red = normally closed; the panel takes NO + C.
      terminals: [
        { name: "Lock +", lead: "Red" },
        { name: "Lock -", lead: "Black" },
        { name: "REX NO", lead: "White" },
        { name: "REX C", lead: "Black" },
        { name: "REX NC", lead: "Red" },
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
      mount: { heightIn: 40, ref: "floor" },
      slot: "hingeJamb",
      face: "exit",
      terminals: ["1", "2", "3", "4", "5", "6", "7", "8"].map((n) => ({ name: n })),
    },
    junctionBox(),
  ],
  cables: [
    {
      id: "L1", code: "L1", label: "CR-D-xx-yy", home: "To Access Control Panel",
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
      id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply", via: ["PTH"],
      conductors: [
        { color: "Red", to: [{ part: "LK", terminal: "Lock +" }] },
        { color: "Black", to: [{ part: "LK", terminal: "Lock -" }] },
      ],
    },
    {
      id: "L2", code: "L2", label: "REX-D-xx-yy", home: "To Access Control Panel", via: ["PTH"],
      // Four conductors, as SE-011 draws it: white and green run through the
      // hinge to the REX switch; red and black are spares, cut in the box.
      conductors: [
        { color: "White", to: [{ part: "LK", terminal: "REX NO" }] },
        { color: "Green", to: [{ part: "LK", terminal: "REX C" }] },
        { color: "Red", to: [] },
        { color: "Black", to: [] },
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
