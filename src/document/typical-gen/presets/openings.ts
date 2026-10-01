import type { CableSpec, DoorContext, TypicalSpec } from "../types.ts";
import { CARD_READER, DOOR_A1, junctionBox } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { doorContact, glassBreak, rexPushButton } from "./hardware-devices.ts";
import { ELECTRIC_STRIKE } from "./hardware-locks.ts";
import { doorOperator, overheadContact } from "./hardware-more.ts";

/** Openings that are not a swing door: overhead, cage gate, sliding glass, turnstile lane. */

const L1 = DOOR_A1.cables[0]!;
const L3: CableSpec = DOOR_A1.cables[1]!;
const out = (part: string): CableSpec => ({
  id: "D1", code: "D1", label: "OUT-D-xx-yy", home: "To Access Control Panel",
  conductors: [
    { color: "Red", to: [{ part, terminal: "Open" }] },
    { color: "Black", to: [{ part, terminal: "Open Com" }] },
  ],
});
/** L2 to a form C push button: Red on NO (White lead), Black on C, as Galaxy SEC-L05 D2. */
const L2_BUTTON: CableSpec = {
  id: "L2", code: "L2", label: "REX-D-xx-yy", home: "To Access Control Panel",
  conductors: [
    { color: "Red", to: [{ part: "PB", terminal: "NO" }] },
    { color: "Black", to: [{ part: "PB", terminal: "C" }] },
  ],
};

/**
 * Door Type D2 after Galaxy SEC-L05: a 10'-0" x 10'-0" roll-up door, card
 * reader outside, push button inside, the door contact in the floor on
 * armored cable (supervised with GRI's 1 kΩ / 1 kΩ resistor assembly), and the
 * roll-up operator's open input driven by a panel output.
 */
export const DOOR_OVERHEAD: TypicalSpec = {
  code: "D2",
  title: "Door Type D2 Layout and Wiring",
  context: { kind: "door", opening: "overhead", widthIn: 120, heightIn: 120, frameIn: 4, hingeSide: "right", ceilingIn: 168, conduit: `3/4" Conduit` },
  parts: [overheadContact("DC"), junctionBox(), doorOperator("OP", "rollUp"), { ...CARD_READER }, { ...rexPushButton("PB", "C", "exit"), slot: "wallHinge" }],
  cables: [
    L1,
    {
      id: "L3", code: "L3", label: "DC-D-xx-yy", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: [{ part: "DC", terminal: "NO" }], resistor: { ohms: 1000, mode: "series" } },
        { color: "Black", to: [{ part: "DC", terminal: "C" }], resistor: { ohms: 1000, mode: "parallel", across: "NO" } },
      ],
    },
    L2_BUTTON,
    out("OP"),
  ],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read signals the roll-up door operator to open and allows ingress.",
      "Egress: Request-to-exit push button signals the security system, which opens the door through the operator.",
      "Fire Alarm Condition: N/A.",
    ],
  },
};

/**
 * A cage door or gate (the mesh door of SE-011 SEC-L03 B4): card reader,
 * gate contact, electric strike, push button inside. EDC's IT-cage door.
 */
export const DOOR_CAGE: TypicalSpec = {
  code: "D5",
  title: "Door Type D5 Layout and Wiring",
  context: { ...DOOR_CTX, opening: "gate" },
  parts: [{ ...doorContact("DC"), label: "Gate Contact", keyText: "Gate Contact" }, { ...CARD_READER }, { ...ELECTRIC_STRIKE }, rexPushButton("PB", "C", "exit"), junctionBox()],
  cables: [
    L1,
    L3,
    {
      id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply",
      conductors: [
        { color: "Red", to: [{ part: "ES", terminal: "+" }] },
        { color: "Black", to: [{ part: "ES", terminal: "-" }] },
      ],
    },
    L2_BUTTON,
  ],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read releases the electric strike and allows ingress.",
      "Egress: Free egress at all times. Request-to-exit push button provides request-to-exit signal to security system.",
      "Fire Alarm Condition: In the event of fire alarm, fail-safe strike allows free ingress and egress. Fail-secure strike allows free egress and no ingress.",
    ],
  },
};

const SLIDER: DoorContext = { ...DOOR_CTX, opening: "slider", widthIn: 72, glass: true };

/**
 * An automatic bi-parting sliding glass door: card reader outside, door
 * contact at the head where the panels meet, the operator (by others) opened
 * by a panel output, a glass-break detector inside.
 */
export const DOOR_SLIDER: TypicalSpec = {
  code: "G5",
  title: "Door Type G5 Layout and Wiring",
  context: SLIDER,
  parts: [doorContact("DC"), { ...CARD_READER }, doorOperator("OP", "sliding"), glassBreak("GB"), junctionBox()],
  cables: [
    L1,
    L3,
    out("OP"),
    {
      id: "D1G", code: "D1", label: "GB-D-xx-yy", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: [{ part: "GB", terminal: "V+" }] },
        { color: "Black", to: [{ part: "GB", terminal: "V-" }] },
        { color: "White", to: [{ part: "GB", terminal: "NC" }] },
        { color: "Green", to: [{ part: "GB", terminal: "C" }] },
      ],
    },
  ],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read signals the sliding door operator to open and allows ingress.",
      "Egress: The operator's activation sensor (by others) opens the door. Free egress at all times.",
      "Fire Alarm Condition: The operator follows its own fire alarm interface (by others); breakout panels give egress.",
      "Glass Break: The glass-break detector reports broken glass to the security system.",
    ],
  },
};
