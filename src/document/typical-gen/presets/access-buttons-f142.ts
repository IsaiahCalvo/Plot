import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { backBox } from "./av-parts.ts";
import { rexPushButton } from "./hardware-devices.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { DOOR_MERCURY_QEL } from "./door-lenel-f129.ts";

/**
 * Buttons that only close an access control panel input (KAL-612 fixes 142, blind test set 9 job 02).
 *
 * The engineer's Baxter ES remodel set (RSA Engineering, E501 device schedule and one-line, read 2026-12-02):
 * - "Door release pushbutton", connection point "Local release, connect door contact and latch/strike monitor
 *   indicator"; "Exterior controlled door and office door each have pushbutton, mount side-by-side and label";
 *   "Install 48" AFF to top of box if not in casework or above/below counter". One-line note 12: "Provide connection
 *   for new door release pushbutton, typical of (2) at each position", drawn to the access control panel.
 * - "Lockdown button", connection point "Access control system"; "All lockdown buttons re-lock all doors and release
 *   magnetic door holders. Card readers shall remain active for select groups". One-line note 7: "Lockdown pushbutton,
 *   connect to input on door controller, typical of (3)".
 * Both are inputs, not doors: no reader, no lock, no door port and no door license. They land as a door monitor point
 * does (an MR16IN input on Mercury, an AUX input on Verkada), with the panel's software doing the rest. A panic or
 * duress button is a different thing: it is an intrusion zone (I10, I14, I31, I32).
 *
 * The engineer names no model. Plot buys a Dortronics 5211-MP23/BXE6 for the door release (momentary, engraved for its
 * door) and an STI SS2422LD-EN Stopper Station with its shield for the lockdown, the family EDC's LENS jobs buy
 * (lens-devices.ts STOPPER), so nobody presses it by accident (KAL-612 fix 169; round 3 printed TBD).
 */

/** The panel's input, bought on its own panel row (an MR16IN on Mercury, an AUX input on Verkada), so not keyed here. */
const PANEL_INPUT: PartSpec = {
  id: "ACU", kind: "other", label: "Access Control Panel", nameLines: ["Access Control Panel", "(Input)"],
  productId: "Access control panel input", byOthers: false, role: "remote", keyed: false,
  size: { w: 13, h: 16, d: 5 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "IN", text: "IN", role: "signal" },
    { name: "GND", text: "GND", role: "signal" },
  ],
};

/** Top of a single-gang box at 48 in (E501): its center sits 2 in lower. */
const CENTER_IN = 46;

/** A form C button contact, its screws named as the contact (no pigtail colors: the cable's own colors land on them). */
const formC: PartSpec = {
  ...rexPushButton("PB", "C", "exit"),
  terminals: [{ name: "NO", text: "NO", role: "relayNO" }, { name: "C", text: "C", role: "relayC" }, { name: "NC", text: "NC", role: "relayNC" }],
};

/** A momentary door release button, labeled for its door. */
export const DOOR_RELEASE_BUTTON: PartSpec = {
  ...formC,
  id: "DRB",
  label: "Door Release Button",
  nameLines: ["Door Release Button", "(Momentary, Labeled)"],
  keyText: "Dortronics, Door Release Pushbutton, Momentary, Black Mushroom, Single Gang, Engraved for its Door, 5211-MP23/BXE6",
  productId: "Dortronics 5211-MP23/BXE6",
  mount: { heightIn: CENTER_IN, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  within: "BBX",
};

/** A lockdown button: a mushroom button under a hinged cover. */
export const LOCKDOWN_BUTTON: PartSpec = {
  ...formC,
  id: "LKB",
  label: "Lockdown Button",
  nameLines: ["Lockdown Button", "(Under a Hinged Cover)"],
  keyText: "STI, Stopper Station with Shield, Blue, Key-to-Reset, LOCKDOWN, SS2422LD-EN",
  productId: "STI SS2422LD-EN",
  // SS2422LD-EN with its shield: 4.87 x 3.25 x 1.62 in (sti-global.com product page).
  size: { w: 3.25, h: 4.87, d: 1.62 },
  mount: { heightIn: CENTER_IN, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  within: "BBX",
};

/** E1 to one supervised panel input, its end-of-line resistors at the button (as A49's E1). */
const inputRun = (label: string): CableSpec => ({
  id: "E1", code: "E1", label, home: "To Access Control Panel (Input)",
  conductors: [
    { color: "Red", to: [], resistor: { ohms: 1000, mode: "series" } },
    { color: "Black", to: [], resistor: { ohms: 1000, mode: "parallel", across: "NO" } },
  ],
});

function buttonTypical(code: string, button: PartSpec, label: string, caption: string, notes: readonly string[]): TypicalSpec {
  return landed({
    code,
    title: `Door Type ${code} Layout and Wiring`,
    font: "arial",
    labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Device Number"],
    context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption, widthIn: 48 }], cableCallout: ["22/2 Cable (E1)", "thru J-hooks or 3/4\" conduit"] },
    deviceOrder: [button.id, "ACU"],
    parts: [button, backBox("BBX", "Single Gang Box", CENTER_IN, { w: 2, h: 4, d: 2.125 }), PANEL_INPUT],
    cables: [inputRun(label)],
    avLines: [{ cable: "E1", from: { part: "ACU", lands: ["IN", "GND"] }, drops: [{ part: button.id, lands: ["NO", "C"] }] }],
    notes: { heading: "Notes:", paragraphs: notes.map((note, i) => `${i + 1}. ${note}`) },
  });
}

/** A57: a door release button at a desk on a panel input (Baxter E501 "Door release pushbutton"). */
export const DESK_RELEASE_A57: TypicalSpec = buttonTypical(
  "A57", DOOR_RELEASE_BUTTON, "REL-xx-yy", "Door Release Button - Wall or Desk Elevation",
  [
    "E1: Red from the button's NO to a supervised input on the access control panel, Black from its C to the GND beside it, with the end-of-line resistors at the button. On a Verkada controller, use a free AUX input and leave the resistors off.",
    "In the access control software, set the input to unlock its door for a few seconds and to log who pressed it.",
    "Mount the button 48 in above the floor to the top of its box, or in the desk or casework. Where two doors each have one, mount them side by side and label each for its door.",
    "It takes no door port and no door license.",
  ],
);

/** A58: a lockdown button on a panel input (Baxter E501 "Lockdown button"). */
export const LOCKDOWN_A58: TypicalSpec = buttonTypical(
  "A58", LOCKDOWN_BUTTON, "LKD-xx-yy", "Lockdown Button - Wall Elevation",
  [
    "E1: Red from the button's NO to a supervised input on the access control panel, Black from its C to the GND beside it, with the end-of-line resistors at the button. On a Verkada controller, use a free AUX input and leave the resistors off.",
    "In the access control software, set the input to start the lockdown: lock the doors in the group and pick which card groups still work. Set up how staff end it with the owner.",
    "Mount the button 48 in above the floor to the top of its box, or in the desk or casework.",
    "It takes no door port and no door license. A panic or duress button that calls for help is an intrusion zone, not this.",
  ],
);

/**
 * A59: A55's card reader door (Mercury, QEL exit device with its RX switch, EPT-10) with a key switch inside. Baxter
 * E502 details 1 and 3 ("Controlled door, electrified exit device"): "Electric key switch on the inside of the
 * building", the exit device "with latchbolt monitoring and request-to-exit switch", an electric hinge or power
 * transfer; E501 device schedule "Key switch ... connect to system such that lockdown activation will override local
 * lock state", "Install 48" AFF to top of box, near door"; E402 to E405 note 5 "provide new key switch for each set of
 * doors". The switch closes a supervised panel input (as A49's station relay does), so the panel holds the door
 * unlocked while it is turned and a lockdown still locks it. Wired into the lock power instead, a turned key would
 * beat the lockdown, which the engineer rules out.
 */
export const KEY_SWITCH: PartSpec = {
  ...formC,
  id: "KS",
  label: "Key Switch",
  // Securitron's KP1A, as A60 to A62 buy it (Securitron KP1 catalog, read 2026-12-02: the KP1's alternate action model,
  // SPDT 7 A, single gang stainless plate). A59 printed maker and part TBD for 18 doors while A61 and A62 bought the
  // KP1A on the same job (blind test set 10 job 02 round 2 gap 8); ASD G002 "Key switch ... by Div 28" names no model.
  nameLines: ["Key Switch, Maintained", "(Securitron KP1A)"],
  keyText: "Securitron, Tubular Key Switch, Alternate Action (Maintained), SPDT, Bi-Color LED, Stainless Plate, KP1A",
  productId: "Securitron KP1A",
  mount: { heightIn: CENTER_IN, ref: "floor" },
  slot: "wallLatch",
  face: "exit",
  priority: 8,
};

export const KEY_SWITCH_RUN: CableSpec = {
  id: "E1", code: "E1", label: "KS-D-xx-yy", home: "To Access Control Panel (Input)",
  conductors: [
    { color: "Red", to: [{ part: "KS", terminal: "NO" }], resistor: { ohms: 1000, mode: "series" } },
    { color: "Black", to: [{ part: "KS", terminal: "C" }], resistor: { ohms: 1000, mode: "parallel", across: "NO" } },
  ],
};

/**
 * The held open alarm through the reader's beeper. Both RSA Engineering sets ask it of every controlled door, not only
 * the operator doors: ASD multi-site access control (blind test set 10 job 02) G002 sheet note 7 "Local audible alarm
 * through card reader to sound when door is propped open", on the one-line every reader door hangs from (task-full.md:
 * "Per controlled door: ... local audible alarm at the reader when held open"); Ravenwood ES (job 03) one-line note 11.
 * A59 is that engineer's reader door, so it carries the note as A61 and A62 do (job 02 round 2 gap 8: 18 doors lacked it).
 */
export const HELD_OPEN_DOOR_NOTE = "Held Open Alarm: Set a held open time for this door in the panel. When the door stays open past it, the panel sounds the card reader's beeper at the door.";

export const DOOR_QEL_KEY_SWITCH: TypicalSpec = {
  ...DOOR_MERCURY_QEL,
  code: "A59",
  title: "Door Type A59 Layout and Wiring",
  parts: [...DOOR_MERCURY_QEL.parts.filter((p) => p.id !== "JB"), KEY_SWITCH, ...DOOR_MERCURY_QEL.parts.filter((p) => p.id === "JB")],
  cables: [...DOOR_MERCURY_QEL.cables, KEY_SWITCH_RUN],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read switches the lock power supply's output, which retracts the exit device's latch. Staff can also turn the key switch inside: the panel holds the latch back until they turn it off.",
      "Egress: Free egress at all times by the push bar. The exit device's RX switch tells the panel's REX input and shunts the door contact.",
      "Fire Alarm Condition: Fail-secure: the latch stays out from the entry side. You can always leave from the inside.",
      "Panel: L1 to the reader port, L2 White and Green to the REX input, L3 to the door input, L4 Red and Black to a 24 VDC lock supply output that the panel's lock relay switches.",
      "E1 (KS-D): Red from the key switch's NO, Black from its C, to a supervised input on the panel, with the end-of-line resistors at the switch. Set the input to hold this door unlocked while it is closed. A lockdown overrides it and locks the door.",
      "Mount the key switch inside, near the door, 48 in above the floor to the top of its box. One key switch serves a pair of doors.",
      "The QEL takes 24 VDC, 1.0 A inrush and 0.14 A holding: give it its own fused 24 V output. Where a long run cannot carry the inrush, a Von Duprin PS914 with 900-2RS (by others) powers the QEL, switched by the panel's lock relay.",
      HELD_OPEN_DOOR_NOTE,
    ],
  },
};
