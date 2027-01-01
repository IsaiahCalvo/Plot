import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { CARD_READER_OSDP, DOOR_A1_OSDP } from "./door-a1.ts";
import { READER_ONLY } from "./reader-only.ts";

/**
 * G1: elevator floor control on a dry-relay panel (Mercury, Lenel, AMAG), not Verkada. 550 Madison SEC-L08 door type G1
 * (p.62): the card reader inside the cab on C1 "Travel Cable (By Others)", "A valid card read signals elevator controls
 * to enable floor select buttons based on permissions assigned to the card", and "Each Floor Button will require one 2
 * conductor wire from the access control panel to the elevator interface panel" ("Elevator 1 Floor X Enable", "Typical
 * for all floors served by the elevator cab"; ELV-W3 8 conductors, ELV-C1 16, ELV-F1 32). The relays sit on an output
 * board in the elevator panel (550 riser p.17: relay panels in EMR 5-08 and service EMR 38-04).
 *
 * The board is the panel family's own output module (Mercury MR16OUT: 16 Form C relays, MR16OUT installation manual;
 * Lenel sells it as LNL-1200, AMAG's is the M2150-AC8). It is the panel's, not a G1 part: the detail's key lists only
 * what the drawing shows (test/outdoor-run-key-extras), and the panel's board list does not take it yet (550 Madison
 * gap 6: `panel board --add MR16OUT` refused), so a job buys it with `bom add` until the panel builder adds it. The reader and L1 are
 * A1's; the cab's traveling cable is the elevator contractor's, as A34 and 550 G1 say.
 */

/** The elevator contractor's interface panel: one enable pair per floor. Drawn at the far end of E1, keyed as G1's third row. */
const ELEVATOR_INTERFACE: PartSpec = {
  id: "EIP",
  kind: "doorOperator",
  label: "Elevator Interface Panel",
  keyText: "Elevator Interface Panel, one floor enable pair per floor",
  productId: "Elevator interface panel (by elevator contractor)",
  byOthers: true,
  role: "remote",
  size: { w: 12, h: 12, d: 4 },
  mount: { heightIn: 48, ref: "floor" },
  slot: "backboard",
  face: "exit",
  nameLines: ["Elevator Interface", "Panel"],
  terminals: [
    { name: "Floor X Enable", text: "Floor X Enable", role: "signal" },
    { name: "Floor X Common", text: "Floor X Common", role: "signal" },
  ],
};

/** E1 (22/2): one relay a floor, NO and C, to that floor's enable pair. Drawn once: typical for every floor on access. */
const FLOOR_E1: CableSpec = {
  id: "E1",
  code: "E1",
  label: "EL-xx-yy-FLR",
  home: "To Access Control Panel (Relay Output Board)",
  homeTerminals: { Red: "NO", Black: "C" },
  conductors: [
    { color: "Red", to: [{ part: "EIP", terminal: "Floor X Enable" }] },
    { color: "Black", to: [{ part: "EIP", terminal: "Floor X Common" }] },
  ],
};

export const ELEVATOR_FLOOR_RELAYS: TypicalSpec = {
  ...READER_ONLY,
  code: "G1",
  title: "Door Type G1 Layout and Wiring",
  parts: [{ ...CARD_READER_OSDP, keyText: "Card Reader, in the elevator cab's car station" }, READER_ONLY.parts.find((p) => p.id === "JB")!, ELEVATOR_INTERFACE],
  cables: [{ ...DOOR_A1_OSDP.cables.find((c) => c.id === "L1")!, label: "CR-EL-xx-yy" }, FLOOR_E1],
  deviceOrder: ["CR", "EIP"],
  notes: {
    heading: "Elevator Operation",
    paragraphs: [
      "Ingress: A valid card read in the cab enables the floor buttons the card has rights to, for the set time.",
      "Egress: None: there is no door.",
      "Fire Alarm Condition: None from this reader. Fire service recall is the elevator controller's.",
      "Elevator Cab: The elevator contractor runs L1 in the traveling cable, mounts the reader in the car station and gives one floor enable pair per floor at the elevator interface panel.",
      "Floor Relays: One relay on the panel's relay output board per floor on access (16 relays a board). Run one E1 per floor from the relay's NO and C to that floor's enable pair. Most elevators take a normally open contact; if the elevator manual says normally closed, land Red on NC.",
      "Panel: Set up the reader as an elevator reader with its floor outputs on the relay board, not as a door. It takes no lock output and no door input.",
    ],
  },
};
