import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";

/**
 * Door Type A1 as Schneider drew it for Rock Center (SE-011, SEC-L01): single
 * door, card reader, door contact, electrified mortise lock with built-in REX
 * (by others), power transfer hinge (by others), junction box (by others).
 * Every terminal and lead is explained, with sources, in
 * docs/reference/typicals/component-primer.md.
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
 * OSDP (RS-485) reader: the data pair plus the power pair, labelled as the
 * primer (docs/reference/typicals/component-primer.md) sets out from HID Signo,
 * Verkada AD34 and Brivo: A to A, B to B by letter, no polarity sign. Colours
 * are L1's (SE-011): White A, Green B (the pair), Red +, Black GND.
 */
export const CARD_READER_OSDP: PartSpec = {
  ...READER_BASE,
  productId: "OSDP card reader (e.g. HID Signo, Verkada AD34)",
  terminals: [
    { name: "RS-485:A", text: "RS-485 A" },
    { name: "RS-485:B", text: "RS-485 B" },
    { name: "Power +", text: "+12 VDC" },
    { name: "Power -", text: "GND" },
  ],
};

/**
 * Wiegand reader: HID Signo terminal-strip model, terminals 1-10 with HID's
 * descriptions (Install Guide PLT-03704, page 3), shortened to fit the box.
 * `showAllTerminals` keeps the unused ones on the drawing.
 */
export const CARD_READER_WIEGAND: PartSpec = {
  ...READER_BASE,
  productId: "Wiegand card reader, terminal strip (e.g. HID Signo 20/40)",
  showAllTerminals: true,
  terminals: [
    { name: "+VDC", pin: "1" },
    { name: "Ground (RTN)", pin: "2" },
    { name: "Data 1", pin: "3" },
    { name: "Data 0", pin: "4" },
    { name: "LED (GRN)", pin: "5" },
    { name: "Beeper", pin: "6" },
    { name: "Hold", pin: "7" },
    { name: "LED (RED)", pin: "8" },
    { name: "Tamper 2", pin: "9" },
    { name: "Tamper 1", pin: "10" },
  ],
};

/**
 * L1 for a Wiegand reader: six conductors, colours as HID and Verkada give
 * them (Red +, Black GND, Green D0, White D1, Orange green LED, Brown red LED).
 */
export const L1_WIEGAND: CableSpec = {
  id: "L1", code: "L1", label: "CR-D-xx-yy", home: "To Access Control Panel",
  conductors: [
    { color: "Red", to: [{ part: "CR", terminal: "+VDC" }] },
    { color: "Black", to: [{ part: "CR", terminal: "Ground (RTN)" }] },
    { color: "White", to: [{ part: "CR", terminal: "Data 1" }] },
    { color: "Green", to: [{ part: "CR", terminal: "Data 0" }] },
    { color: "Orange", to: [{ part: "CR", terminal: "LED (GRN)" }] },
    { color: "Brown", to: [{ part: "CR", terminal: "LED (RED)" }] },
  ],
};

/** Door Type A1 with the Wiegand reader and its six-conductor L1. */
export function withWiegandReader(spec: TypicalSpec): TypicalSpec {
  return {
    ...spec,
    parts: spec.parts.map((p) => (p.id === "CR" ? CARD_READER_WIEGAND : p)),
    cables: spec.cables.map((c) => (c.id === "L1" ? L1_WIEGAND : c)),
  };
}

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
  // SE-011: 18" over the ceiling (13.5 pt at 1:96).
  mount: { heightIn: -18, ref: "ceiling" },
  slot: "aboveCeiling",
  face: "exit",
  terminals: [],
});

export const DOOR_A1: TypicalSpec = {
  code: "A1",
  title: "Door Type A1 Layout and Wiring",
  // 3'-0" x 7'-0", the most common commercial single door, until the job's door schedule says otherwise (withDoorSize).
  context: { kind: "door", widthIn: 36, heightIn: 84, frameIn: 2, hingeSide: "right", ceilingIn: 108, conduit: `3/4" Conduit` },
  parts: [
    DOOR_CONTACT,
    CARD_READER,
    {
      id: "LK",
      kind: "lock",
      label: "Electric Lock w/ Built-in REX Switch",
      nameLines: ["Electric Lock w/", "Built-in REX Switch"],
      keyText: "Electrified Mortise Lock with REX Switch",
      productId: "Electrified mortise lock (by others)",
      byOthers: true,
      size: { w: 1, h: 8, d: 1 },
      // Strike centreline 38" above the floor: the standard hollow-metal frame prep
      // (Black Mountain Door tech data: "38" to center of lock or latch strike").
      mount: { heightIn: 38, ref: "floor" },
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
      // Drawn level with the lock, as SE-011 does, so the wire through the leaf reads straight.
      mount: { heightIn: 38, ref: "floor" },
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
