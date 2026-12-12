import type { TypicalSpec } from "../types.ts";
import { CARD_READER, DOOR_A1, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { turnstileController } from "./hardware-more.ts";

const lands = (part: string, ...terms: string[]) => terms.map((terminal) => ({ part, terminal }));

/**
 * Turnstile Type T1 after 550 Madison SEC-T04 (page 76): one lane between two
 * pedestal cabinets, an entry reader and an exit reader on the pedestal tops,
 * and the turnstile's control I/O and words as Madison has them: the two
 * valid cables (TS-PEDX-IN-VALID and TS-PEDX-OUT-VALID) close Enter or Exit
 * to Ground for one passage, the fire alarm interface panel opens FACP, and
 * General Alarm goes to the access control I/O module on D1 (TS-PED1-IN-Alarm,
 * typical for only lane 1). Every label box is its own. Codes follow the one
 * cable table (cable-codes.md), not Madison's: the valid outputs are dry relay
 * outputs on E1 (22/2), not L4 (now the lock cable); Madison's "2C#18AWG" FACP
 * pair is E2 (18/2); D1 (18/4) shows its two spares.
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
      id: "VI", code: "E1", label: "TS-PEDX-IN-VALID", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: lands("TS", "Enter") },
        { color: "Black", to: lands("TS", "Ground") },
      ],
    },
    // Madison brings the second conductor of OUT-VALID, FACP and TS-PED1-IN-Alarm to one point with
    // IN-VALID's Black, which lands on Ground: every input has its return. Plot splices them in the box.
    {
      id: "VO", code: "E1", label: "TS-PEDX-OUT-VALID", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: lands("TS", "Exit") },
        { color: "Black", to: [] },
      ],
    },
    {
      id: "FA", code: "E2", label: "FACP", home: "To TS FA Interface Panel", tickSide: "right", topTickSide: "right",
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
        // D1 is 18/4: the alarm takes one pair, White/Green are spare and stop short in the box.
        { color: "White", to: [], spare: true },
        { color: "Green", to: [], spare: true },
      ],
    },
  ],
  // The returns: OUT-VALID Black, FACP Black and D1 Red spliced onto IN-VALID's Black, which lands on Ground.
  boxSplices: [
    {
      y: 121.22,
      ends: [
        { cable: "VI", color: "Black" },
        { cable: "VO", color: "Black", part: "stop" },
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
