import type { PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1_OSDP } from "./door-a1.ts";
import { KEY_SWITCH, KEY_SWITCH_RUN } from "./access-buttons-f142.ts";

/**
 * A60: a card reader door with an electrified lockset and a key switch inside (KAL-612 fixes 150, blind test set 9 job
 * 02 round 2 gap 10). A59 was the only key switch door, and it draws an exit device.
 *
 * The engineer's Baxter ES remodel set (RSA Engineering, read 2026-12-02): E501 device schedule "Electrified lockset",
 * connection point "Door power supply", "Coordinate with Division 8 hardware requirements"; "Key switch", connection
 * point "Local electrified lockset", "Connect to system such that lockdown activation will override local lock state",
 * "Install 48" AFF to top of box, near door". The perimeter openings are "X2" electrified lockset pairs with "a key
 * switch per set of doors" (task-full.md; E402 to E405 note 5). So the switch closes a supervised panel input, as A59's
 * does: the panel holds the lockset unlocked while it is turned, and a lockdown still locks it. Wired straight into the
 * lock power, a turned key would beat the lockdown.
 *
 * The door is A1 (Mercury-style dry relay board, OSDP reader, lock on the lock power supply through a power transfer
 * hinge); the engineer leaves mortise or cylindrical to Division 8, so the key row names both. The switch is Securitron's
 * KP1A, the KP1's alternate action (maintained) model: SPDT 7 A, 12/24 VDC bi-color LED at 40 mA, stainless plate,
 * single gang (Securitron KP1 catalog, read 2026-12-02). Plot's I39 already buys the momentary KP1.
 */

const BASE = DOOR_A1_OSDP;

/** Securitron KP1A: the maintained (alternate action) KP1. Its LED is left off the input. */
export const KP1A_SWITCH: PartSpec = {
  ...KEY_SWITCH,
  nameLines: ["Key Switch, Maintained", "(Securitron KP1A)"],
  keyText: "Securitron, Tubular Key Switch, Alternate Action (Maintained), SPDT, Bi-Color LED, Stainless Plate, KP1A",
  productId: "Securitron KP1A",
};

/** A1's lock, worded as the engineer's "electrified lockset": mortise or cylindrical, by Division 8. */
const LOCKSET: PartSpec = {
  ...BASE.parts.find((p) => p.id === "LK")!,
  keyText: "Electrified Lockset, Mortise or Cylindrical, with REX Switch, fail secure, 24 VDC",
  productId: "Electrified lockset, mortise or cylindrical (by others)",
};

export const DOOR_LOCKSET_KEY_SWITCH: TypicalSpec = {
  ...BASE,
  code: "A60",
  title: "Door Type A60 Layout and Wiring",
  parts: [...BASE.parts.filter((p) => p.id !== "JB").map((p) => (p.id === "LK" ? LOCKSET : p)), KP1A_SWITCH, ...BASE.parts.filter((p) => p.id === "JB")],
  cables: [...BASE.cables, KEY_SWITCH_RUN],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read switches the lock power supply's output, which releases the lockset. Staff can also turn the key switch inside: the panel holds the door unlocked until they turn it off.",
      "Egress: Free egress at all times by the inside lever. The lockset's REX switch tells the panel's REX input and shunts the door contact.",
      "Fire Alarm Condition: Fail-secure: the lockset stays locked from the entry side. You can always leave from the inside.",
      "Panel: L1 to the reader port, L2 White and Green to the REX input, L3 to the door input, L4 Red and Black to a lock supply output that the panel's lock relay switches.",
      "E1 (KS-D): Red from the key switch's NO, Black from its C, to a supervised input on the panel, with the end-of-line resistors at the switch. Set the input to hold this door unlocked while it is closed. A lockdown overrides it and locks the door.",
      "Mount the key switch inside, near the door, 48 in above the floor to the top of its box. One key switch serves a pair of doors.",
      "The lockset is a mortise or cylindrical lock with a REX switch, by the door hardware trade: match the lock supply's voltage to it.",
    ],
  },
};
