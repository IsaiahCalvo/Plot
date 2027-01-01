import type { PartSpec, TypicalSpec } from "../types.ts";
import { junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { GALAXY_DOOR, GALAXY_READER } from "./door-galaxy.ts";
import { rexPushButton } from "./hardware-devices.ts";
import { doorOperator, overheadContact } from "./hardware-more.ts";

const lands = (part: string, ...terms: string[]) => terms.map((terminal) => ({ part, terminal }));

/** The box low on the jamb where the floor contact's armored cable starts (Galaxy keys it 2, as the junction box). */
const LOW_BOX: PartSpec = {
  id: "JB2",
  kind: "junctionBox",
  label: "Junction Box",
  productId: "Junction box at the jamb",
  keyAs: "JB",
  size: { w: 4, h: 4, d: 2 },
  mount: { heightIn: 18.5, ref: "floor" },
  slot: "wallLatch",
  face: "exit",
  elevation: { fromCenterIn: 50.7, conduit: true, lane: 2.25 },
  terminals: [],
};

/**
 * Door Type D2 as Galaxy SEC-L05 (page 129) draws it: a roll-up door, card
 * reader outside, push button (by others) inside, the gate contact in the
 * floor on armored cable from a box low on the jamb, the roll-up operator's
 * open input on D1. No ceiling and no junction box in the wiring, as Galaxy
 * draws it; the contact is supervised by a GRI 6644-1 resistor assembly on
 * L3. Words, positions and the Door Operation text are Galaxy's (its
 * revision deltas are job marks and are not carried, Isaiah's ruling).
 */
export const DOOR_OVERHEAD: TypicalSpec = {
  code: "D2",
  title: "Door Type D2 Layout and Wiring",
  titleFont: "calibri",
  titleAt: 104.2,
  context: {
    ...GALAXY_DOOR,
    opening: "overhead",
    // Galaxy's frame: 84 in opening, 3 in jambs and head, 24 in of wall each side (801.00 and 803.25 pt on the exit view).
    widthIn: 84,
    heightIn: 96,
    frameIn: 3,
    wallIn: 24,
    ceilingIn: 120,
    noCeiling: true,
    callout: { one: { below: 7.8 }, many: { below: 9, above: 7.15, dx: -4.4 }, home: { text: "1” Conduit", at: 20.25, rise: 6.75, knee: 4.5, end: 11.25 } },
  },
  parts: [
    { ...overheadContact("DC"), label: "Door Contact", keyText: "Gate Contact", mount: { heightIn: 4.9, ref: "floor" }, elevation: { fromCenterIn: 37.3, conduit: false, from: "JB2", callout: "Armored Cable" } },
    { ...junctionBox(), byOthers: false },
    {
      ...doorOperator("OP", "rollUp"),
      keyText: "Roll-Up Door Operator (by others)",
      nameLines: ["Roll-Up Door", "Operator"],
      byOthers: false,
      boxCaption: ["Open", "Input"],
      boxLayout: { w: 27, pins: [6.75, 20.25] },
      mount: { heightIn: 98, ref: "floor" },
      elevation: { fromCenterIn: 43.2 },
      terminals: [{ name: "Open", text: "", role: "signal" }, { name: "Open Com", text: "", role: "signal" }],
      pinY: 6.75,
    },
    { ...GALAXY_READER, elevation: { fromCenterIn: 57.1 } },
    {
      ...rexPushButton("PB", "C", "exit"),
      nameLines: ["Push", "Button", "(by other)"],
      keyText: "Push Button (by others)",
      mount: { heightIn: 42, ref: "floor" },
      elevation: { fromCenterIn: -57.3, tap: false },
    },
    LOW_BOX,
  ],
  cables: [
    {
      id: "L1", code: "L1", label: "CR-310-Ryyzz", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR, columnShift: -3.45,
      conductors: [
        { color: "Black", to: lands("CR", "Ground") },
        { color: "Red", to: lands("CR", "+VDC") },
        { color: "White", to: lands("CR", "Data 1/Clk") },
        { color: "Green", to: lands("CR", "Data 0") },
      ],
    },
    {
      id: "L3", code: "L3", label: "DC-310-Ryyzz", home: "To Access Control Panel", tickSide: "left",
      assembly: { tag: 166.4, fan: 173.3, dots: 213.8, box: 235.12, out: 285.8 },
      conductors: [
        { color: "Red", to: lands("DC", "NO") },
        { color: "Black", to: lands("DC", "C") },
      ],
    },
    {
      // Galaxy draws a two-conductor REX (Red NO, Black C). Isaiah's rule: four conductors, the REX
      // pair on White/Green; the button takes no power, so Red/Black are spare, marked as Galaxy marks spares.
      id: "L2", code: "L2", label: "REX-310-Ryyzz", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR, spareLabel: "Spare",
      conductors: [
        { color: "White", to: lands("PB", "NO") },
        { color: "Green", to: lands("PB", "C") },
        { color: "Red", to: [], spare: true },
        { color: "Black", to: [], spare: true },
      ],
    },
    {
      // D1 is 18/4 (one cable table): the dry Open Input takes Red/Black; White/Green are spare and
      // stop short under the tag, G5's way, marked as Galaxy marks spares.
      id: "D1", code: "D1", label: "OUT-310-Ryyzz", home: "To Access Control Panel", fanWordsLow: true, spareLabel: "Spare",
      conductors: [
        { color: "Red", to: lands("OP", "Open") },
        { color: "Black", to: lands("OP", "Open Com") },
        { color: "White", to: [], spare: true },
        { color: "Green", to: [], spare: true },
      ],
    },
  ],
  deviceOrder: ["CR", "DC", "PB", "OP"],
  layout: { deviceGaps: [29.25, 25.87, 37.13], devicesLeft: 54.5, noWiringBox: true, labelH: 40.5, keysAt: [248.1, 72.6], keysWidth: 150, notesAt: [34.1, 166.6], notesFont: "calibri" },
  notes: {
    heading: "Door Operation",
    paragraphs: ["Ingress: Valid card read signal roll up door operator and allows ingress.", "Egress: Gate is operated via gate controls.", "Fire Alarm Condition: N/A."],
  },
};
