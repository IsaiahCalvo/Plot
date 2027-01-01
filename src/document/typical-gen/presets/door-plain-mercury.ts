import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1_OSDP } from "./door-a1.ts";
import { doorOperator } from "./hardware-more.ts";

/**
 * Plain doors on a dry-relay panel (Mercury, Lenel, AMAG): the doors blind test set 6 built by hand from wiring files
 * (550 Madison gap 10, Galaxy levels 3 to 5 gap 2). Each is library A1 (OSDP reader, electrified mortise lock with a
 * built-in REX through a power transfer hinge, contact, box) with parts taken off or put on, as Schneider draws them:
 *
 * - A46, lock only: 550 Madison SEC-L02 door type A3 (p.56): no reader, "No entry allowed", the lock and its REX, the
 *   contact; "an alarm will be sent to the access control system when the door is opened"; fail-safe free on a fire
 *   alarm. Used on 550's stair doors 3-01, 4-01, 5-01 and the like (door schedule p.55).
 * - A47, reader only: Galaxy package 2 cable type N "L1, L3, Access Control Card Reader Door" (SEC-A02-P2, p.4) on
 *   doors such as 03H34 and 03M13; 550 Madison F1 (p.62), a reader and a contact, no lock: "A valid card read shunts
 *   the alarm".
 * - A48, door operator with the lock by others: Galaxy cable type P "L1, L2, L3, (2) L4, (3) D1, Access Control Card
 *   Reader Door with Auto Operator" (p.4; doors 03V12A, 03V12B, 03Z11, hardware ADO and ACT, p.24); 550 Madison D4
 *   and D5 (p.60): "The entry Push to Open Button enables the door operator", the operator on its own run "To Access
 *   Control Panel", each push-to-open button on its own D1 "To Access Control Panel".
 */

const BASE = DOOR_A1_OSDP;
const without = (spec: TypicalSpec, parts: string[], cables: string[]): Pick<TypicalSpec, "parts" | "cables"> => ({
  parts: spec.parts.filter((p) => !parts.includes(p.id)),
  cables: spec.cables.filter((c) => !cables.includes(c.id)),
});

/** The lock run, fail-safe on the lock supply, released by the fire alarm through the supply's fire input. */
export const FIRE_RELEASE = "Wire the fire alarm control panel's relay (by others) to the lock power supply's fire alarm input, which drops every fail-safe output.";
const fireSafeL4 = (cable: CableSpec): CableSpec => (cable.id === "L4" ? { ...cable, fireRelease: FIRE_RELEASE } : cable);

export const DOOR_LOCK_ONLY: TypicalSpec = {
  ...BASE,
  code: "A46",
  title: "Door Type A46 Layout and Wiring",
  ...without(BASE, ["CR"], ["L1"]),
  cables: without(BASE, ["CR"], ["L1"]).cables.map(fireSafeL4),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: No entry. The door has no reader, so the lock stays locked from the entry side.",
      "Egress: Free egress at all times. The lock's built-in REX switch tells the panel, and the door contact sends an alarm when the door opens without it.",
      "Fire Alarm Condition: The fire alarm drops the lock supply's fail-safe output, so the door is free both ways. A fail-secure lock stays locked from the entry side.",
      FIRE_RELEASE,
      "Panel: Set up the door with no reader. L2 White and Green to the REX input, L3 to the door input, L4 Red and Black to a fail-safe lock supply output that the panel's lock relay switches.",
    ],
  },
};

export const DOOR_READER_ONLY: TypicalSpec = {
  ...BASE,
  code: "A47",
  title: "Door Type A47 Layout and Wiring",
  ...without(BASE, ["LK", "PTH"], ["L2", "L4"]),
  deviceOrder: ["CR", "DC"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read logs the entry and shunts the door contact's alarm. The door has no lock.",
      "Egress: Free egress at all times. Opening the door without a card read sends a door forced alarm.",
      "Fire Alarm Condition: No lock, so a fire alarm changes nothing at this door.",
      "Panel: Set up the door with a reader and a door input and no lock output. L1 to the reader port, L3 to the door input.",
    ],
  },
};

/** A push-to-open button by others: a dry contact only (550 Madison D4, D5, E1: "Push to Open Button (By Others)"). */
const pushToOpen = (id: string, face: "entry" | "exit"): PartSpec => ({
  id,
  kind: "actuator",
  label: face === "entry" ? "Push to Open Button (Entry)" : "Push to Open Button (Exit)",
  nameLines: ["Push to Open", face === "entry" ? "Button (Entry)" : "Button (Exit)"],
  keyText: "Push to Open Button, Entry and Exit (by others)",
  keyAs: id === "PBN" ? undefined : "PBN",
  productId: "Push to open button, dry contact (by others)",
  byOthers: true,
  size: { w: 4.5, h: 4.5, d: 1 },
  mount: { heightIn: 38, ref: "floor" },
  slot: face === "entry" ? "wallLatch" : "wallHinge",
  face,
  operable: true,
  terminals: [{ name: "N.O.", role: "relayNO" }, { name: "COM", role: "relayC" }],
  internals: [{ kind: "contactNO", terminals: ["N.O.", "COM"] }],
});

export const OPERATOR_BY_OTHERS: PartSpec = {
  ...doorOperator("OP", "swing"),
  keyText: "Automatic Door Operator (by others)",
  terminals: [{ name: "Open", text: "Activate", role: "signal" }, { name: "Open Com", text: "Common", role: "signal" }],
};

/** D1 (18/4): one pair used, White and Green spare (Galaxy type P's three D1 runs; 550 D4's DO, N_act and X_act). */
const d1 = (id: string, label: string, home: string, part: string, a: string, b: string): CableSpec => ({
  id, code: "D1", label, home,
  homeTerminals: home.endsWith("(Output)") ? { Red: "NO", Black: "C" } : undefined,
  conductors: [
    { color: "Red", to: [{ part, terminal: a }] },
    { color: "Black", to: [{ part, terminal: b }] },
    { color: "White", to: [], spare: true },
    { color: "Green", to: [], spare: true },
  ],
});

/** The operator and its two buttons: the panel reads each button and fires the operator after the lock lets go. */
export const OPERATOR_PARTS: PartSpec[] = [OPERATOR_BY_OTHERS, pushToOpen("PBN", "entry"), pushToOpen("PBX", "exit")];
export const OPERATOR_CABLES: CableSpec[] = [
  d1("DO", "DO-D-xx-yy", "To Access Control Panel (Output)", "OP", "Open", "Open Com"),
  d1("NA", "N_ACT-D-xx-yy", "To Access Control Panel (Input)", "PBN", "N.O.", "COM"),
  d1("XA", "X_ACT-D-xx-yy", "To Access Control Panel (Input)", "PBX", "N.O.", "COM"),
];
/** The entry button lands on a panel input, never on the lock: the panel decides (550 Madison D4: "enables the door operator"). */
export const OPERATOR_BUTTON_EXCEPTION = {
  key: "exposed:PBN",
  why: "The entry push-to-open button only asks the panel. The panel fires the operator while the door is already unlocked and never releases the lock for this button, so shorting its wires opens no locked door.",
};
export const OPERATOR_NOTES = [
  "Door Operator: The operator and both push-to-open buttons are by others. D1 (DO) runs from a panel output relay, NO and C, to the operator's activate input. Never put voltage on the activate input.",
  "Push to Open Buttons: Each button's dry contact runs on its own D1 to a panel input. Program the panel so the entry button fires the operator only while the door is unlocked (after a valid card read or on an unlock schedule), and the exit button releases the lock, then fires the operator.",
  "Set the operator's lock delay (0.5 to 2 seconds) so the lock lets go before the door moves.",
];

export const DOOR_OPERATOR_LOCK_BY_OTHERS: TypicalSpec = {
  ...BASE,
  code: "A48",
  title: "Door Type A48 Layout and Wiring",
  parts: [...BASE.parts.map((p) => (p.id === "LK" ? { ...p, keyText: "Electrified Mortise Lock with REX Switch (by others)" } : p)), ...OPERATOR_PARTS],
  cables: [...BASE.cables, ...OPERATOR_CABLES],
  deviceOrder: ["CR", "PBN", "LK", "PTH", "PBX", "OP", "DC"],
  circuitExceptions: [OPERATOR_BUTTON_EXCEPTION],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read releases the electrified lock and allows entry. The entry push-to-open button then opens the door with the operator.",
      "Egress: Free egress at all times. The lock's built-in REX switch tells the panel. The exit push-to-open button opens the door with the operator.",
      "Fire Alarm Condition: The fail-safe lock lets the door open both ways; a fail-secure lock allows free egress and no ingress. The operator stays on its own fire alarm wiring (by others).",
      ...OPERATOR_NOTES,
    ],
  },
};
