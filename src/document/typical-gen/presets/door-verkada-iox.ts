import type { CableSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { ELECTRIC_STRIKE } from "./hardware-locks.ts";
import { VERKADA_DOOR_CONTACT } from "./door-verkada-parts.ts";
import { IC_A1, IC_L3, intercomDoorNotes, VERKADA_TD53 } from "./door-verkada-intercom.ts";

/**
 * A39: a Verkada TD53 intercom door whose strike is released by Verkada's security relay (ACC-IOX-RELAY) in the IDF,
 * with a door contact and no REX. EDC's Beaufort County Schools design, first issue (blind test set 2 job 01: WHS
 * Design.pdf pp.1-2, SOW 3 and 4A, both calculators): "Two (2) Verkada ACC-IOX-RELAY installed here [the IDF] with 18/2
 * cabling ran alongside the Cat6 to each intercom. 18/2 cable will provide 12V momentarily to the strike"; "DPI Sensor
 * installed on the door and wired to the Intercom AUX input"; no REX anywhere. EDC's other jobs buy one IOX relay per
 * TD53 too (Hardyston 129, OLSS 138, Union Catholic 147).
 *
 * Verkada ACC-IOX-RELAY Security Relay install guide (docs.verkada.com, read 2026-11-23):
 * - p.7: install it on the secure side of the door, on its mount plate or in a junction box.
 * - p.10: it talks to the intercom over RS-485 only, White = A, Green = B; shielded cable for that link.
 * - p.6: 12 VDC in, 20 W max, from an external supply (ACC-WA-30W/12V or another 12 VDC 30 W supply); the output is
 *   wet at 12 VDC 0.75 A or 24 VDC 0.5 A by its switch, or dry at 1 A, 30 VDC.
 * - p.11: fail secure, Lock + on NO and Lock - on COM.
 * The intercom is the door's own controller (TD53 install guide p.20): the door contact must be on IN 1.
 * Rev B of the same job (8/14/2026) dropped the relay for a 12 V supply in the IDF switched by the TD53's own relay 1;
 * that split is an owner's call (docs/research/rule-evidence-audit.md).
 */

/** Where the relay's cables end: the relay in the IDF (the notes say where; the Cable Schedule names the closet). */
const TO_RELAY = "To Security Relay (ACC-IOX-RELAY)";

/** G1: the intercom's RS-485 to the security relay's A and B (relay install guide p.10: White = A, Green = B). */
export const IOX_G1: CableSpec = {
  id: "G1", code: "G1", label: "IC-D-xx-yy", home: TO_RELAY,
  homeTerminals: { White: "A", Green: "B" },
  conductors: [
    { color: "White", to: [{ part: "IC", terminal: "RS-485 A-" }] },
    { color: "Green", to: [{ part: "IC", terminal: "RS-485 B+" }] },
  ],
};

/** L4: 12 VDC from the relay's wet output to the fail-secure strike, Lock + on NO and Lock - on COM (p.11). */
export const IOX_L4: CableSpec = {
  id: "L4", code: "L4", label: "LU-D-xx-yy", home: TO_RELAY, homeRoles: SUPPLY_PAIR,
  homeTerminals: { Red: "NO", Black: "COM" },
  conductors: [
    { color: "Red", to: [{ part: "ES", terminal: "+" }] },
    { color: "Black", to: [{ part: "ES", terminal: "-" }] },
  ],
};

/** The A9 lines this door keeps: the intercom as its own controller, its height and mount. */
const A9_LINES = intercomDoorNotes("TD53", "p.20");

export const DOOR_VERKADA_TD53_IOX: TypicalSpec = {
  code: "A39",
  title: "Door Type A39 Layout and Wiring",
  context: DOOR_CTX,
  parts: [VERKADA_DOOR_CONTACT, VERKADA_TD53, { ...ELECTRIC_STRIKE, keyText: "Electric Strike, fail-secure, 12 VDC" }, junctionBox()],
  cables: [IOX_G1, IC_A1, IOX_L4, IC_L3],
  deviceOrder: ["IC", "ES", "DC"],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Tap a card on the intercom's built-in reader, or answer the call in Command or the Verkada app. The intercom tells the security relay in the IDF over RS-485, and the relay puts 12 VDC on the strike, which releases.",
      "Egress: Free egress at all times by mechanical hardware. No REX: the door contact still reports the door open or held open, but Command cannot tell a person leaving from a forced door.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
      A9_LINES[3]!,
      "Intercom Terminations (TD53 install guide p.20):",
      A9_LINES[5]!,
      "G1: White RS-485 A, Green RS-485 B. Use shielded cable (security relay install guide p.10).",
      "Security Relay Terminations (ACC-IOX-RELAY install guide pp.10-11), in the IDF on the secure side:",
      "G1: White A, Green B.",
      "L4: Red NO, Black COM (fail secure). Set the relay's output switch to 12VDC, so it powers the strike.",
      "Security Relay Power: 12 VDC, 20 W max, from a 12 VDC supply in the IDF, such as Verkada's ACC-WA-30W/12V (install guide p.6). Set its end-of-line switch On.",
      'Video Intercom: Verkada TD53 on PoE (A1), 4.7 x 9.0 x 1.3 in (TD53 datasheet p.2). Keep the top of the intercom no higher than 48" above the floor, so the call button and reader stay within ADA reach.',
      "Mount it on its angle mount (ACC-INT-ANGLE-2) facing the walkway, or semi-flush in a double-gang back box.",
    ],
  },
};
