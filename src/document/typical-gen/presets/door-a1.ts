import type { PartSpec, TypicalSpec } from "../types.ts";

/**
 * Door Type A1 as Schneider drew it for Rock Center (SE-011, SEC-L01): single
 * door, card reader, door contact, electrified mortise lock with built-in REX
 * (by others), power transfer hinge (by others), junction box (by others).
 * Terminals are placeholders copied from that sheet until the EDC product
 * library (docs/reference/products/) has the real install-sheet terminals.
 */

export const CARD_READER: PartSpec = {
  id: "CR",
  kind: "cardReader",
  label: "Card Reader",
  productId: "OSDP card reader (placeholder, per SE-011)",
  size: { w: 1.9, h: 4.8, d: 0.9 },
  mount: { heightIn: 42, ref: "floor" },
  slot: "wallLatch",
  face: "entry",
  operable: true,
  priority: 10,
  dimension: true,
  terminals: [
    { name: "RS-485:A", pin: "12" },
    { name: "RS-485:B", pin: "11" },
    { name: "Exit Button", pin: "10" },
    { name: "Exit Button (GND)", pin: "9" },
    { name: "Door Switch", pin: "8" },
    { name: "Door Switch (GND)", pin: "7" },
    { name: "Relay 1a", text: "Relay 1", pin: "6" },
    { name: "Relay 1b", text: "Relay 1", pin: "5" },
    { name: "Power In +24VDC", pin: "2" },
    { name: "Power In -", pin: "1" },
  ],
};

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
  mount: { heightIn: -9, ref: "ceiling" },
  slot: "aboveCeiling",
  face: "exit",
  terminals: [],
});

export const DOOR_A1: TypicalSpec = {
  code: "A1",
  title: "Door Type A1 Layout and Wiring",
  context: { kind: "door", widthIn: 36, heightIn: 84, frameIn: 2, hingeSide: "right", ceilingIn: 108, wallIn: 16, conduit: `3/4" Conduit` },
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
      terminals: [
        { name: "Lock +", lead: "Red" },
        { name: "Lock -", lead: "Black" },
        { name: "REX C", lead: "White" },
        { name: "REX NO", lead: "Black" },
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
        { color: "Red", to: [{ part: "CR", terminal: "Power In +24VDC" }] },
        { color: "Black", to: [{ part: "CR", terminal: "Power In -" }] },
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
      conductors: [
        { color: "White", to: [{ part: "LK", terminal: "REX C" }] },
        { color: "Green", to: [{ part: "LK", terminal: "REX NO" }] },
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
