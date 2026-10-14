import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_OVERHEAD } from "./door-galaxy-d2.ts";
import { doorOperator } from "./hardware-more.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { VERKADA_TD53 } from "./door-verkada-intercom.ts";

/**
 * D2: EDC's vehicle gate (bughunt 21, Left 4; ruling 2026-10-13). A Verkada TD53 video
 * intercom with its built-in reader on a pedestal at the entry lane is the gate's own access
 * controller, as A9's door, and its dry relay opens the gate operator. Sources, each read:
 *
 * - Verkada TD53 datasheet p.2 and install guide pp.3, 20 (docs/reference/products/verkada-access.md):
 *   PoE (802.3at for the extended temperature range), IP66, two dry relays at 30 VDC 1 A,
 *   "Connect as an access controller".
 * - LiftMaster CSL24UL commercial slide gate operator installation manual
 *   (docs/reference/products/liftmaster.md): p.30 "Access control device wiring" lands the
 *   access control device on the control board's EXIT and COM (a soft open: it keeps the
 *   gate's safeties on); p.30 asks for Class 2 power-limited cable (CL2, CL2R, CL2P or CL2X);
 *   p.31 the Fire Dept Open input; p.34 the exit loop.
 *
 * The operator, its loops, its key switch and the pedestal are the gate installer's (by others),
 * as D1's roll-up operator is. No part number is new: the TD53 is Verkada's, and the operator is
 * named as an example of the maker's input, not specified.
 */

const D2 = DOOR_OVERHEAD;
const d2Part = (id: string): PartSpec => D2.parts.find((p) => p.id === id)!;

/** The TD53 on a gooseneck pedestal at the driver's window, facing the entry lane. */
const PEDESTAL_TD53: PartSpec = {
  ...VERKADA_TD53,
  keyText: "Video Intercom with Built-in Card Reader, Verkada TD53, on a gooseneck pedestal (by others)",
};

/** The slide gate operator's control board, as the CSL24UL manual p.30 prints it: EXIT and COM. */
const GATE_OPERATOR: PartSpec = {
  ...doorOperator("OP", "sliding"),
  label: "Slide Gate Operator",
  productId: "Slide gate operator (by others), e.g. LiftMaster CSL24UL",
  keyText: "Slide Gate Operator (by others)",
  nameLines: ["Slide Gate", "Operator"],
  byOthers: false,
  boxCaption: ["Exit", "Input"],
  boxLayout: d2Part("OP").boxLayout,
  // On its pad beside the gate, inside the fence. The manual gives no box size here, so it keeps D1's outline.
  slot: "wallHinge",
  face: "exit",
  mount: { heightIn: 18, ref: "floor" },
  terminals: [
    { name: "EXIT", text: "", role: "signal" },
    { name: "COM", text: "", role: "signal" },
  ],
  pinY: d2Part("OP").pinY,
};

/** A7 (outdoor CAT 6) from the closet's PoE switch to the intercom's PoE jack, under the drive. */
const GATE_A7: CableSpec = { id: "A7", code: "A7", label: "IC-xx-yy", home: "To PoE Switch (By Others)", plugTo: "IC", conductors: [] };

/** E1: the intercom's relay 1 NO and COM to the operator's EXIT and COM (CSL24UL manual p.30). */
const GATE_E1: CableSpec = {
  id: "E1", code: "E1", label: "IC-D-xx-yy", home: "To Slide Gate Operator", homePart: "OP",
  homeTerminals: { Red: "EXIT", Black: "COM" },
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "Relay 1 NO" }] },
    { color: "Black", to: [{ part: "IC", terminal: "Relay 1 COM" }] },
  ],
};

export const DOOR_VERKADA_GATE: TypicalSpec = {
  ...D2,
  code: "D2",
  title: "Door Type D2 Layout and Wiring",
  titleFont: undefined,
  titleAt: undefined,
  // A slide gate in a fence: A9's door frame and callouts, the opening drawn as a gate, no ceiling.
  // No lever: a vehicle slide gate has no handle on either face (bughunt 23's visual check).
  context: { ...DOOR_CTX, opening: "gate", widthIn: 144, heightIn: 72, noCeiling: true, trim: { entry: "none", exit: "none" } },
  parts: [PEDESTAL_TD53, GATE_OPERATOR],
  // E1 first, as A9 lists it: the house tail is D-xx-yy, so A7 keeps its own IC-xx-yy and the two tags differ.
  cables: [GATE_E1, GATE_A7],
  deviceOrder: ["IC", "OP"],
  layout: { noWiringBox: true },
  notes: {
    heading: "Gate Operation",
    paragraphs: [
      "Ingress: Tap a card on the intercom's built-in reader, or answer the call in Command or the Verkada app. The intercom's relay 1 closes the gate operator's EXIT input, which opens the gate.",
      "Egress: The gate operator's exit loop (by others) opens the gate for a car leaving.",
      "Fire Alarm Condition: The fire department opens the gate from a key switch on the operator's Fire Dept Open input (by others, operator manual p.31).",
      "Set up the intercom as the gate's own access controller (TD53 install guide p.20). It takes no port on an access control panel, and nothing runs to one.",
      "Intercom Terminations: E1 Red Relay 1 NO, Black Relay 1 COM. Set relay 1 to Door Unlock in Command.",
      "Gate Operator Terminations (LiftMaster CSL24UL manual p.30): E1 Red EXIT, Black COM. EXIT is the input the maker gives an access control device: it opens the gate and keeps the gate's safeties on.",
      "The intercom's relays are dry (30 VDC at 1 A), so they put no power on the operator's input.",
      "Run A7 and E1 in conduit under the drive, in cable rated for outdoor and wet locations. The operator's manual asks for Class 2 power-limited cable (CL2 or better) on its inputs (p.30).",
      "Video Intercom: Verkada TD53 on PoE (A7), IP66 (TD53 datasheet p.2), on a gooseneck pedestal (by others) at the driver's window. Verkada publishes no mounting height: it is drawn at A9's 43 1/2\" to its center; set it on site.",
    ],
  },
  circuitExceptions: [
    {
      key: "exposed:IC",
      why: "Ruled 2026-10-13: the TD53 is the gate's own controller on the unsecured side, as A9's is (TD53 install guide p.20). Its relay only asks the operator to open; the operator's own safeties stay on (CSL24UL manual p.30).",
    },
  ],
};
