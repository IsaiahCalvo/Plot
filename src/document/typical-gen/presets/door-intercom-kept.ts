import type { CableSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1, junctionBox } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { ELECTRIC_STRIKE } from "./hardware-locks.ts";
import { VERKADA_DOOR_CONTACT } from "./door-verkada-parts.ts";
import { IC_A1, IC_E1, IC_L3, IC_L4, VERKADA_TD53 } from "./door-verkada-intercom.ts";

/**
 * A40: a door its existing Verkada intercom already runs, kept on a retrofit. EDC's Ringwood design (Rev A, 3-2-2026,
 * blind test 2 job 07) pp.1, 3 and 4, AC-Door-1 at Ryerson, Erskine and Hewitt: "The Verkada Intercom also currently
 * controls the door. The intercom will act as the door controller for this door. EDC to disable the existing iSonos
 * reader. Reuse all locking hardware." Each school's box counts a new DPI on that door ("(3) Dpi Sensors" for three
 * doors) and "1 Door on existing intercom license": no reader, no AC12 port, no door license.
 *
 * So only the door contact and its L3 to the intercom's IN 1 are new (Verkada's TD53 install guide p.20: "DPI must
 * connect to IN 1"). The intercom, its CAT6, its relay pair to the lock power supply, the supply and the lock stay,
 * drawn dashed. The intercom is drawn as a TD53, the model EDC's district intercoms are; field verify the model.
 */

const KEPT_A1: CableSpec = { ...IC_A1, home: "To Existing PoE Switch", existing: true };
const KEPT_E1: CableSpec = { ...IC_E1, home: "To Existing Lock Power Supply", existing: true };
const KEPT_L4: CableSpec = { ...IC_L4, home: "To Existing Lock Power Supply", existing: true };

export const DOOR_VERKADA_INTERCOM_KEPT: TypicalSpec = {
  code: "A40",
  title: "Door Type A40 Layout and Wiring",
  context: DOOR_CTX,
  parts: [
    VERKADA_DOOR_CONTACT,
    { ...VERKADA_TD53, keyText: "Existing Verkada Video Intercom, stays and runs the door (field verify the model)", existing: true },
    { ...ELECTRIC_STRIKE, keyText: "Existing Electrified Lock, stays", existing: true },
    junctionBox(),
  ],
  cables: [KEPT_E1, KEPT_A1, KEPT_L4, IC_L3],
  deviceOrder: ["IC", "ES", "DC"],
  // The door contact is all the door buys: its Bill of Materials row, not the existing intercom's.
  leadPart: "DC",
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Unchanged. Tap a card on the existing intercom's reader, or answer the call in Command or the Verkada app. The intercom's relay 1 switches the existing lock power supply, which releases the lock.",
      "Egress: Unchanged. Free egress at all times by mechanical hardware.",
      "Fire Alarm Condition: Unchanged. The existing lock and its supply behave on a fire alarm as they do today.",
      "The existing Verkada intercom stays and runs this door. Set it up as the door's own access controller in Command (TD53 install guide p.20). It takes no port on an access control panel, and the door rides on the intercom's license: buy no door license.",
      "Take the old system's reader off this door. Dashed parts and cables are existing and stay. Only the door contact and its cable are new.",
      "L3: Red IN 1 (the door contact must be on IN 1), Black GND, on the existing intercom.",
    ],
  },
  circuitExceptions: [
    { key: "exposed:IC", why: "As A9 (ruled 2026-10-02): the existing intercom is the door's own controller, so its relay 1 triggers the lock power supply, which sits on the secure side. Nothing here changes that wiring." },
  ],
};
