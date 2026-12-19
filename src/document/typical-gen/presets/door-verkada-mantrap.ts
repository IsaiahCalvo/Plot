import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { ELECTRIC_STRIKE } from "./hardware-locks.ts";
import { IC_E2 } from "./door-verkada-intercom.ts";
import { controllerTerminations, SHIELD_NOTE, VERKADA_DOOR_CONTACT, VERKADA_READER, verkadaDs160, VK_L1, VK_L3, vkRex } from "./door-verkada-parts.ts";

/**
 * A10: one door of a Verkada man trap (a vestibule of two doors where one
 * must be shut before the other opens). Both doors take A10, on one AC42.
 * Wired as Verkada's help center draws it, "Set Up Access Control for a Man
 * Trap" (help.verkada.com, access-control/installation/wire-a-door-to-a-
 * verkada-access-controller/set-up-access-control-for-a-man-trap):
 *
 * - Each door's voltage switch on the AC42 is set to None (dry relay).
 * - The door relay's NO goes to a lock power supply's trigger input (IN /
 *   PUSH); its COM runs out to the OTHER door's second door contact and back
 *   to the trigger's GND. So the relay can only fire the lock while the other
 *   door is shut: "Connecting the interior door's lock in series with the
 *   exterior door's contact switch does not allow the interior door to open
 *   until the exterior door is closed."
 * - The supply's NO and COM power the lock.
 * - The door's own contact stays on its DPI input.
 *
 * Verkada's picture draws one direction (the inner door through the outer
 * door's contact). A man trap holds both ways, so each door's lock runs
 * through the other's contact (bughunt 19 ruling, 2026-10-07). This door's
 * second contact (DC2, L3 "IL") therefore lands in the paired door's trigger
 * loop, not on this door's own relay.
 */

/** The second contact on this door, in the paired door's lock trigger loop. Closed while this door is shut. */
export const INTERLOCK_CONTACT: PartSpec = {
  ...VERKADA_DOOR_CONTACT,
  id: "DC2",
  label: "Interlock Door Contact",
  keyText: "Interlock Door Contact, in the paired door's lock circuit",
  // In the hinge jamb near the head, so it keeps clear of the DPI contact over the latch.
  slot: "hingeJamb",
  mount: { heightIn: -6, ref: "frameTop" },
};

/** Words for where the interlock pair lands: the paired door's relay COM and its supply's trigger GND (Verkada's man trap drawing). */
const PAIRED = "To Access Control Panel";

/** L3 (IL): this door's interlock contact, wired in series in the paired door's trigger loop. */
export const MT_IL: CableSpec = {
  id: "IL", code: "L3", label: "IL-D-xx-yy", home: PAIRED,
  homeTerminals: { Red: "COM (paired door)", Black: "Lock supply trigger GND (paired door)" },
  conductors: [
    { color: "Red", to: [{ part: "DC2", terminal: "C" }] },
    { color: "Black", to: [{ part: "DC2", terminal: "NC" }] },
  ],
};

/** L4: the strike on the lock power supply's output, fail secure on NO and COM. The AC42's relay is set to None (dry). */
export const MT_L4: CableSpec = {
  id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply", homeRoles: SUPPLY_PAIR,
  homeTerminals: { Red: "NO", Black: "COM" },
  conductors: [
    { color: "Red", to: [{ part: "ES", terminal: "+" }] },
    { color: "Black", to: [{ part: "ES", terminal: "-" }] },
  ],
};

/**
 * L2: the motion sensor's relay to REX1. Red and Black are spare: the sensor takes its 12 V from the lock
 * power supply's AUX output on E2, as A9 does, so four man-trap doors never overload the AC42's 250 mA
 * AUX (bughunt 20, Left 1; ruling 2026-10-07, made by Claude, Isaiah may overrule).
 */
const MT_L2: CableSpec = (({ homeRatings: _, ...rest }) => rest)(vkRex([
  { color: "White", to: [{ part: "REX", terminal: "Relay 1 NO" }] },
  { color: "Green", to: [{ part: "REX", terminal: "Relay 1 C" }] },
  { color: "Red", to: [], spare: true },
  { color: "Black", to: [], spare: true },
]));

const A10_CABLES: CableSpec[] = [VK_L1, VK_L3, MT_IL, MT_L2, IC_E2, MT_L4];

export const DOOR_VERKADA_MANTRAP: TypicalSpec = {
  code: "A10",
  title: "Door Type A10 Layout and Wiring",
  context: DOOR_CTX,
  parts: [
    VERKADA_DOOR_CONTACT,
    INTERLOCK_CONTACT,
    VERKADA_READER,
    {
      ...verkadaDs160("REX"),
      // As A6: relay 1 tells REX1, the strike is not broken.
      dipSwitch: [1, 3, 7],
      dipNote: "DIP 1, 3, 7 ON: LED on, fail safe, 0.5 sec, high sensitivity",
    },
    { ...ELECTRIC_STRIKE, keyText: "Electric Strike, fail-secure" },
    junctionBox(),
  ],
  cables: A10_CABLES,
  deviceOrder: ["CR", "REX", "ES", "DC", "DC2"],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read fires the AC42's door relay. The lock power supply releases the strike only while the paired door is shut.",
      "Egress: Free egress at all times by mechanical hardware. The REX motion sensor tells the AC42's REX1 that someone is leaving.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
      controllerTerminations([VK_L1, VK_L3, MT_L2]).replace("(AC12, AC42 or AC62)", "(AC42)").replace(" (AUX; AC12: 12V Out +)", " (AUX)").replace(" (AUX; AC12: 12V Out -)", " (AUX)").replace(" (AUX; AC12: 12V Out −)", " (AUX)"),
      "Man Trap: Both doors of the vestibule take Type A10 on the same AC42. One door cannot unlock until the other is shut (Verkada, \"Set Up Access Control for a Man Trap\").",
      "Set each door's voltage switch on the AC42 to None. Land a jumper from the door relay's NO to the lock power supply's trigger input (IN).",
      "Land the paired door's IL cable between this door's relay COM and the trigger input's GND, so the paired door's interlock contact sits in series with this door's lock.",
      "L4: Red NO, Black COM on the lock power supply's output (fail secure).",
      "E2: Red and Black bring 12 VDC from the lock power supply's AUX output to the motion sensor, so the AC42's 12 V AUX keeps its 250 mA for other doors. With no power, the sensor reads as motion all the time, so REX1 stays on and the REX stops working.",
      SHIELD_NOTE,
    ],
  },
};
