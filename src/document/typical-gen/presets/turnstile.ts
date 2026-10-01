import type { TypicalSpec } from "../types.ts";
import { CARD_READER, DOOR_A1, junctionBox } from "./door-a1.ts";
import { turnstileController } from "./hardware-more.ts";

/**
 * Turnstile Type T1 after 550 Madison SEC-T04: one lane between two pedestal
 * cabinets, an entry reader and an exit reader on the pedestal tops, and the
 * turnstile's control I/O. The panel's two lock relays close Enter or Exit to
 * Ground for one passage; the turnstile's passage outputs tell the panel a
 * person went through (so a grant is used once, and tailgating can be
 * flagged). Fire alarm release (FACP) is wired by the fire alarm contractor.
 */
export const TURNSTILE: TypicalSpec = {
  code: "T1",
  title: "Turnstile Type T1 Layout and Wiring",
  context: { kind: "door", opening: "turnstile", widthIn: 24, heightIn: 84, frameIn: 12, hingeSide: "right", ceilingIn: 108, conduit: `3/4" Conduit` },
  parts: [
    { ...CARD_READER, label: "Card Reader (Entry)", keyText: "Card Reader (Entry)", mount: { heightIn: 40, ref: "floor" } },
    { ...CARD_READER, id: "CRX", label: "Card Reader (Exit)", keyText: "Card Reader (Exit)", face: "exit", dimension: false, mount: { heightIn: 40, ref: "floor" } },
    turnstileController("TS"),
    junctionBox(),
  ],
  cables: [
    DOOR_A1.cables[0]!,
    {
      id: "L1X", code: "L1", label: "CRX-D-xx-yy", home: "To Access Control Panel",
      conductors: [
        { color: "White", to: [{ part: "CRX", terminal: "RS-485:A" }] },
        { color: "Green", to: [{ part: "CRX", terminal: "RS-485:B" }] },
        { color: "Red", to: [{ part: "CRX", terminal: "Power +" }] },
        { color: "Black", to: [{ part: "CRX", terminal: "Power -" }] },
      ],
    },
    {
      id: "D1", code: "D1", label: "TS-D-xx-yy", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: [{ part: "TS", terminal: "Enter" }] },
        { color: "White", to: [{ part: "TS", terminal: "Exit" }] },
        { color: "Black", to: [{ part: "TS", terminal: "Ground" }] },
      ],
    },
    {
      id: "D1P", code: "D1", label: "TSP-D-xx-yy", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: [{ part: "TS", terminal: "Entry Pass NO" }] },
        { color: "Black", to: [{ part: "TS", terminal: "Entry Pass C" }] },
        { color: "White", to: [{ part: "TS", terminal: "Exit Pass NO" }] },
        { color: "Green", to: [{ part: "TS", terminal: "Exit Pass C" }] },
      ],
    },
  ],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Turnstile Operation",
    paragraphs: [
      "Entry: Valid card read at the entry reader closes the turnstile's Enter input for one passage.",
      "Exit: Valid card read at the exit reader closes the turnstile's Exit input for one passage.",
      "Passage: The turnstile reports each passage, by direction, to the security system.",
      "Fire Alarm Condition: The fire alarm interface (by others) opens the FACP input and the lane is free in both directions.",
    ],
  },
};
