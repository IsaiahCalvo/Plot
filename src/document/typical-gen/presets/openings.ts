import type { CableSpec, DoorContext, TypicalSpec } from "../types.ts";
import { CARD_READER, DOOR_A1, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { doorContact, glassBreak, rexPushButton } from "./hardware-devices.ts";
import { ELECTRIC_STRIKE } from "./hardware-locks.ts";
import { doorOperator, overheadContact } from "./hardware-more.ts";

/** Openings that are not a swing door: overhead, cage gate, sliding glass, turnstile lane. */

const L1 = DOOR_A1.cables[0]!;
const L3: CableSpec = DOOR_A1.cables[1]!;
/** D1 is 18/4: the dry Open Input takes Red/Black; White/Green are spare and stop short, SE-011's way (A1 L2). */
const out = (part: string): CableSpec => ({
  id: "D1", code: "D1", label: "OUT-D-xx-yy", home: "To Access Control Panel",
  conductors: [
    { color: "Red", to: [{ part, terminal: "Open" }] },
    { color: "Black", to: [{ part, terminal: "Open Com" }] },
    { color: "White", to: [], spare: true },
    { color: "Green", to: [], spare: true },
  ],
});
/**
 * L2 to a form C push button, four conductors (Isaiah's REX rule): White on
 * NO, Green on C; the button takes no power, so Red/Black are spare, cut in the box.
 */
const L2_BUTTON: CableSpec = {
  id: "L2", code: "L2", label: "REX-D-xx-yy", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR,
  conductors: [
    { color: "White", to: [{ part: "PB", terminal: "NO" }] },
    { color: "Green", to: [{ part: "PB", terminal: "C" }] },
    { color: "Red", to: [], spare: true },
    { color: "Black", to: [], spare: true },
  ],
};

/** Door Type D2 reproduces Galaxy SEC-L05 one to one (door-galaxy-d2.ts). */
export { DOOR_OVERHEAD } from "./door-galaxy-d2.ts";

const lands = (part: string, ...terms: string[]) => terms.map((terminal) => ({ part, terminal }));

/**
 * A cage door or gate (the mesh door of SE-011 SEC-L03 B4): card reader,
 * gate contact, fail-safe electric strike, push button inside. EDC's IT-cage
 * door. The push button is a two-pole (form Z) button wired the way SE-011
 * B4 wires one, every joint in the junction box (Isaiah's DPDT rule): its NC
 * pole breaks the strike's power (L4 to D1 and back), its NO pole is spliced
 * onto L2 and sends the request-to-exit.
 */
export const DOOR_CAGE: TypicalSpec = {
  code: "D5",
  title: "Door Type D5 Layout and Wiring",
  context: { ...DOOR_CTX, opening: "gate" },
  parts: [
    // Exit view, SE-011 B4's way: every run leaves the box's right edge, the farthest highest, so none crosses
    // (push button top + 2.25 pt, strike at the centre line, contact 2.25 pt under it). The button sits a lane
    // (6.75 pt) beyond the strike's jamb run so the two runs never share a line.
    { ...doorContact("DC"), label: "Gate Contact", keyText: "Gate Contact", elevation: { lane: 6.75 } },
    { ...CARD_READER },
    { ...ELECTRIC_STRIKE, productId: "Electric strike, fail-safe (by others)", elevation: { lane: 4.5 } },
    { ...rexPushButton("PB"), slot: "wallLatch", elevation: { fromCenterIn: 36.6, lane: 2.25 } },
    junctionBox(),
  ],
  cables: [
    L1,
    {
      id: "L2", code: "L2", label: "REX-D-xx-yy", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR, topTickSide: "right", columnOver: lands("PB", "NO 1"), columnShift: -20,
      conductors: [
        { color: "Green", to: [] },
        { color: "White", to: [] },
        { color: "Red", to: [], spare: true },
        { color: "Black", to: [], spare: true },
      ],
      // Isaiah's four-conductor REX rule: the button needs no power, so Red/Black break out and are cut in the box.
      boxConductors: ["Green", "White", "Red", "Black"],
    },
    {
      id: "D1", code: "D1", inBox: true, boxConductors: ["White", "Green", "Red", "Black"],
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
        { color: "Red", to: lands("ES", "+") },
        { color: "Black", to: lands("ES", "-") },
      ],
    },
    L3,
  ],
  boxSplices: [
    { y: 121.22, ends: [{ cable: "D1", color: "Red" }, { cable: "L4", color: "Red", part: "stop" }] },
    { y: 125.9, ends: [{ cable: "D1", color: "Black" }, { cable: "L4", color: "Red", part: "resume" }] },
    { y: 131.13, ends: [{ cable: "L2", color: "White", part: "stop" }, { cable: "D1", color: "Green", dot: false }] },
    { y: 131.7, jog: 4.42, ends: [{ cable: "L2", color: "Green", part: "stop" }, { cable: "D1", color: "White", dot: false }] },
  ],
  deviceOrder: ["CR", "PB", "ES", "DC"],
  layout: { columnGap: 10 },
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read releases the electric strike and allows ingress.",
      "Egress: Request-to-exit push button breaks power to the electric strike, provides request-to-exit signal to security system and allows egress.",
      "Fire Alarm Condition: In the event of fire alarm, fail-safe strike allows free ingress and egress.",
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
  // Exit view: the glass-break run leaves the box's left edge above the contact's, so the two never cross.
  parts: [{ ...doorContact("DC"), elevation: { lane: 4.5 } }, { ...CARD_READER }, doorOperator("OP", "sliding"), { ...glassBreak("GB"), elevation: { lane: 2.25 } }, junctionBox()],
  cables: [
    L1,
    L3,
    out("OP"),
    {
      // A four-conductor cable like the REX cable (power plus the alarm contact), so it takes that cable's code, L2, not the operator's D1.
      id: "GB", code: "L2", label: "GB-D-xx-yy", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR,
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
