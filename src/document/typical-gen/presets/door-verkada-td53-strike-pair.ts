import type { CableSpec, TypicalSpec } from "../types.ts";
import { DOOR_VERKADA_INTERCOM, IC_A1, IC_L2, IC_L3, IC_L4, intercomDoorNotes, VERKADA_TD53 } from "./door-verkada-intercom.ts";
import { CONTACTS_NOTE, PAIR_JUMPERS, pairParts, REX_DIPS, STRIKE_NOTE, SUPPLY_NOTE } from "./door-verkada-strike-pair.ts";
import { SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import type { DoorContext } from "../types.ts";

/**
 * A45: A44's pair of doors with a Verkada TD53 as the door's own controller (A9's wiring, TD53 install guide p.20,
 * "Connect as an access controller"): the two leaf contacts in series on IN 1, the motion REX on IN 2, and relay 1
 * triggering the 24 V lock supply's output that powers both strikes. It takes no port on a panel.
 *
 * Source: EDC's Norwood Public School modular building design (REV A, 11-13-2026, install note 1: "D-1-01: use TD53
 * as the front controller/intercom; connect contacts to IN1 and REX to IN2"; note 5: "Use AC43/TD53 dry relays to
 * trigger one Altronix lock output per opening") and scope (In Scope 2: "Connect front contacts and REX directly to
 * TD53"; In Scope 3: "one standalone TD53 intercom/card reader to control the front entrance").
 */

/** L3 to the intercom's IN 1: the active leaf's contact, on in series through the inactive leaf's. */
const PAIR_IC_L3: CableSpec = { ...IC_L3, conductors: [{ color: "Red", to: [{ part: "DC", terminal: "C" }] }, { color: "Black", to: [{ part: "DC2", terminal: "NC" }] }] };

/**
 * L1, the composite's reader leg, to the lock supply: its pair takes relay 1 to the output's trigger IN and GND, and its
 * 18/2 powers the motion sensor from the supply's AUX output, on all the time (0E-RXD: 12 or 24 VDC). One composite home
 * run a door, the TD53's as well, as EDC's Norwood scope allows ("100 feet of composite door cable per opening (300 feet
 * total), 100 feet of Cat6 to the intercom"; calculator: 300 ft composite access cable). It was three cables, E1, E2 and
 * L4 (blind test set 4 job 02, gap 2).
 */
const PAIR_IC_L1: CableSpec = {
  id: "L1", code: "L1", label: "RLY-xx-yy", home: "To Lock Power Supply", homeRoles: SUPPLY_PAIR,
  // Typed by what it carries, not as the reader leg it is in the composite (blind test set 4 job 02 round 3, bug 2).
  carries: "Lock Trigger and REX Power",
  homeTerminals: { White: "IN", Green: "GND", Red: "AUX +", Black: "AUX -" },
  conductors: [
    { color: "White", to: [{ part: "IC", terminal: "Relay 1 NO" }] },
    { color: "Green", to: [{ part: "IC", terminal: "Relay 1 COM" }] },
    { color: "Red", to: [{ part: "REX", terminal: "Power +" }] },
    { color: "Black", to: [{ part: "REX", terminal: "Power -" }] },
  ],
};

const A45_CABLES: CableSpec[] = [PAIR_IC_L1, IC_A1, IC_L2, IC_L4, PAIR_IC_L3];

/** Notes as A9 prints them, with the pair's words in place of the one strike's. */
const pairNotes = (): string[] => intercomDoorNotes("TD53", "p.20").map((line) => line
  .replace("which releases the electric strike.", "which releases both strikes on the mullion together.")
  .replace("The fail-secure strike stays locked from the entry side. You can still exit freely.", "The fail-secure strikes stay locked from the entry side. You can still exit freely by either crash bar.")
  .replace("Free egress at all times by mechanical hardware.", "Free egress at all times by either crash bar.")
  .replace("L3: Red IN 1 (the door contact must be on IN 1), Black GND.", "L3: Red IN 1 (the door contacts must be on IN 1), Black GND.")
  .replace("E1: Red Relay 1 NO, Black Relay 1 COM, to the lock power supply's trigger input IN and GND.", "L1: White Relay 1 NO, Green Relay 1 COM, to the lock power supply's trigger input IN and GND. Red and Black bring power from the supply's AUX output to the motion sensor.")
  .replace("L4: Red NO, Black COM on the lock power supply's output (fail secure).", "L4: Red NO, Black COM on the lock power supply's output (fail secure). L1 and L4 ride one composite cable (L) home to the closet.")
  .replace(/^E2: .*$/, ""))
  .filter(Boolean);

export const DOOR_VERKADA_TD53_STRIKE_PAIR: TypicalSpec = {
  ...DOOR_VERKADA_INTERCOM,
  code: "A45",
  title: "Door Type A45 Layout and Wiring",
  context: { ...(DOOR_CTX as DoorContext), opening: "pair", widthIn: 72 },
  parts: pairParts(VERKADA_TD53, false),
  cables: A45_CABLES,
  jumpers: PAIR_JUMPERS,
  deviceOrder: ["IC", "REX", "ES", "ES2", "EX", "EX2", "MUL", "DC", "DC2"],
  // Norwood's design and calculator buy no ACC-IOX-RELAY: relay 1 triggers the supply's input in the closet (note 5).
  noSecurityRelay: true,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      ...pairNotes(),
      'Video Intercom: Verkada TD53 on PoE (A1), 4.7 x 9.0 x 1.3 in (TD53 datasheet p.2). Keep the top of the intercom no higher than 48" above the floor, so the call button and reader stay within ADA reach.',
      STRIKE_NOTE,
      SUPPLY_NOTE,
      REX_DIPS,
      CONTACTS_NOTE,
    ],
  },
};
