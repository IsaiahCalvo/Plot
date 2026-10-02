import type { TypicalSpec } from "../types.ts";
import { CARD_READER, DOOR_A1, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { turnstileController } from "./hardware-more.ts";

const lands = (part: string, ...terms: string[]) => terms.map((terminal) => ({ part, terminal }));

/**
 * Turnstile Type T1 after 550 Madison SEC-T04 (page 76): one lane between two
 * pedestal cabinets, an entry reader and an exit reader on the pedestal tops,
 * and the turnstile's control I/O, cables and words as Madison has them: the
 * two valid cables (L4, TS-PEDX-IN-VALID and TS-PEDX-OUT-VALID) close Enter or
 * Exit to Ground for one passage, the fire alarm interface panel opens FACP
 * on a 2C#18AWG, and General Alarm goes to the access control I/O module on
 * D1 (TS-PED1-IN-Alarm, typical for only lane 1). Every label box is its own.
 */
export const TURNSTILE: TypicalSpec = {
  code: "T1",
  title: "Turnstile Type T1 Layout and Wiring",
  context: { kind: "door", opening: "turnstile", widthIn: 24, heightIn: 84, frameIn: 12, hingeSide: "right", ceilingIn: 108, conduit: "3/4” Conduit" },
  parts: [
    { ...CARD_READER, label: "Card Reader (Entry)", keyText: "Card Reader (Entry)", mount: { heightIn: 40, ref: "floor" } },
    { ...CARD_READER, id: "CRX", label: "Card Reader (Exit)", keyText: "Card Reader (Exit)", face: "exit", dimension: false, mount: { heightIn: 40, ref: "floor" } },
    turnstileController("TS"),
    junctionBox(),
  ],
  cables: [
    { ...DOOR_A1.cables[0]!, label: "TS-PEDX-IN" },
    {
      id: "L1X", code: "L1", label: "TS-PEDX-OUT", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR,
      conductors: [
        { color: "White", to: lands("CRX", "RS-485:A") },
        { color: "Green", to: lands("CRX", "RS-485:B") },
        { color: "Red", to: lands("CRX", "Power +") },
        { color: "Black", to: lands("CRX", "Power -") },
      ],
    },
    {
      id: "L4", code: "L4", label: "TS-PEDX-IN-VALID", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: lands("TS", "Enter") },
        { color: "Black", to: lands("TS", "Ground") },
      ],
    },
    // Madison brings the second conductor of OUT-VALID, FACP and TS-PED1-IN-Alarm to one point with
    // IN-VALID's Black, which lands on Ground: every input has its return. Plot splices them in the box.
    {
      id: "L4X", code: "L4", label: "TS-PEDX-OUT-VALID", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: lands("TS", "Exit") },
        { color: "Black", to: [] },
      ],
    },
    {
      id: "FA", code: "2C#18AWG", label: "FACP", home: "To TS FA Interface Panel", tickSide: "right", topTickSide: "right",
      conductors: [
        { color: "Red", to: lands("TS", "FACP") },
        { color: "Black", to: [] },
      ],
    },
    {
      id: "D1", code: "D1", label: "TS-PED1-IN-Alarm", home: "To ACP I/O Module", tickSide: "right", topTickSide: "right",
      conductors: [
        { color: "Red", to: [] },
        { color: "Black", to: lands("TS", "General Alarm") },
      ],
    },
  ],
  // The returns: OUT-VALID Black, FACP Black and D1 Red spliced onto IN-VALID's Black, which lands on Ground.
  boxSplices: [
    {
      y: 121.22,
      ends: [
        { cable: "L4", color: "Black" },
        { cable: "L4X", color: "Black", part: "stop" },
        { cable: "FA", color: "Black", part: "stop" },
        { cable: "D1", color: "Red", part: "stop" },
      ],
    },
  ],
  layout: { columnGap: 40, jbPad: [16, 22] },
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Turnstile Operation",
    paragraphs: [
      "Entry: Valid card read at the entry reader closes the turnstile's Enter input to Ground for one passage.",
      "Exit: Valid card read at the exit reader closes the turnstile's Exit input to Ground for one passage.",
      "Fire Alarm Condition: The TS FA interface panel (by others) opens the FACP input and the lane is free in both directions.",
      "General Alarm: The turnstile's General Alarm reports to the access control I/O module (typical for only lane 1).",
    ],
  },
};
