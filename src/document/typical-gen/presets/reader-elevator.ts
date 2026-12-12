import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { READER_ONLY } from "./reader-only.ts";

/**
 * A34: an elevator reader whose door relay enables the cab's call button (Alpine Learning, hub job 31 gap 9: EDC's
 * design put two elevator readers on AC42 ports with the controller's relay in the call-button circuit, which the
 * rebuild could only say in a Sheet note; Cape May, hub job 04 gap 9, had the same elevator cab reader).
 *
 * Sources, each read:
 * - Verkada, "AX11 Elevator Installation" (help.verkada.com, read 2026-11-16): readers mount inside the cab; each
 *   floor's two button control leads, one pair, land on one relay output; the leads are "wired as Normally Open
 *   (NO)" in a standard setup, and closing them is a button press; some elevator makers use the opposite, so check
 *   the elevator manual; the control leads "should be provided as part of the elevator system installation".
 * - Verkada, "Wire a door to a Verkada access controller" (help.verkada.com): a door's lock relay set to dry gives
 *   a plain NO / COM contact.
 * The reader, its cable and the controller port are A13's. One relay enables one call button (one floor); a cab
 * with more floors on access takes Verkada's AX11 (16 floors), which this detail does not draw.
 */

/** The elevator controller's call-button control leads, provided by the elevator installer. Drawn at the cable's far end only. */
const ELEVATOR_LEADS: PartSpec = {
  id: "EC",
  kind: "doorOperator",
  label: "Elevator Controller",
  keyText: "Elevator Controller, call button control leads (by elevator contractor)",
  productId: "Elevator controller (by elevator contractor)",
  byOthers: true,
  keyed: false,
  role: "remote",
  size: { w: 10, h: 8, d: 3 },
  mount: { heightIn: 48, ref: "floor" },
  slot: "backboard",
  face: "exit",
  nameLines: ["Elevator Controller"],
  terminals: [
    { name: "Call Lead 1", text: "Call Lead", role: "signal" },
    { name: "Call Lead 2", text: "Call Lead", role: "signal" },
  ],
};

/** E1 (22/2, door relays and dry outputs): the controller's door relay, set dry, in series with the call button. */
const CALL_E1: CableSpec = {
  id: "E1",
  code: "E1",
  label: "EL-D-xx-yy",
  home: "To Access Control Panel",
  homeTerminals: { Red: "NO", Black: "COM" },
  conductors: [
    { color: "Red", to: [{ part: "EC", terminal: "Call Lead 1" }] },
    { color: "Black", to: [{ part: "EC", terminal: "Call Lead 2" }] },
  ],
};

export const READER_ELEVATOR: TypicalSpec = {
  ...READER_ONLY,
  code: "A34",
  title: "Door Type A34 Layout and Wiring",
  parts: [...READER_ONLY.parts, ELEVATOR_LEADS],
  cables: [...READER_ONLY.cables, CALL_E1],
  notes: {
    heading: "Reader Operation",
    paragraphs: [
      "Ingress: Tap a card in the cab: the controller closes the door relay and the call button works for the unlock time.",
      "Egress: None: there is no door.",
      "Fire Alarm Condition: None from this reader. Fire service recall is the elevator controller's.",
      "Set up the port on the Verkada controller (AC42 or AC62) as a door with no lock and no door contact, and set its relay to dry.",
      "Elevator Cab: The elevator contractor runs L1 in the traveling cable, mounts the reader in the car station and gives the call button's two control leads at the elevator controller.",
      "Run E1 from the controller's door relay NO and COM to the two control leads. Most elevators take a normally open contact; if the elevator manual says normally closed, land Red on NC.",
      "One relay enables one call button. For more floors on access, use a Verkada AX11.",
      "Verkada Controller Terminations: L1 White A, Green B, Red +, Black −. E1 Red NO, Black COM.",
    ],
  },
};
