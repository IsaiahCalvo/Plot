import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { OPERATOR_PARTS } from "./door-plain-mercury.ts";
import { DOOR_QEL_KEY_SWITCH, HELD_OPEN_DOOR_NOTE } from "./access-buttons-f142.ts";
import { AIPHONE_IX_DA, STATION_POE, STATION_RELEASE } from "./door-aiphone-operator.ts";
import { DOOR_PAIR_TWO_LOCKS } from "./door-pair-mercury.ts";

/**
 * Openings with a door operator on a dry-relay panel (Mercury, Lenel, AMAG), from blind test set 10 (KAL-612 fixes 163).
 *
 * The evidence, both engineer's sets by RSA Engineering for the Anchorage School District (read 2026-12-03):
 * - ASD multi-site access control (job 02) G001 Door Hardware Schedule: doors 101-A1, 101-B3 and A101-A3 (vestibule
 *   interior doors) take an automatic door operator and nothing else, no reader, no contact; J134-1 "Provide new
 *   wireless actuators for existing LCN 4600 series ADO". Every reader door also takes a key switch. G002 one-line: the
 *   ADO actuators land on an "ADO Sequencer" (120 VAC, sheet note 2), and the sequencer lands on the access control
 *   panel; the key switch is "one per set (inner/outer)"; sheet note 7 "Local audible alarm through card reader to sound
 *   when door is propped open"; note 9 "Provide integration for automatic door operator at doors shown". G002 device
 *   schedule: "Automatic door operator actuator, connection point door operator/power supply, install 48" AFF/AFG to top
 *   of box, next to VIC and/or CR"; "Key switch, access control system, key switch by Div 28".
 * - Ravenwood ES (job 03) E501 device schedule: "Automatic door operator actuator ... incoming path to school inactive
 *   unless door unlocked and/or valid card read. Egress path always active, retract latch and open door upon
 *   activation"; one-line note 11 "Local audible alarm through card reader when door held open"; the main vestibule
 *   doors draw ADO actuators, an ADO sequencer on 120 VAC, the electrified exit device, the reader, the video intercom
 *   field station and a key switch "one per set (inner/outer)".
 *
 * The sequencer is Camden's CX-33 (Camden CX-33 spec sheet 4465, read 2026-12-03): 12 to 24 V AC/DC, 105 mA typical and
 * 320 mA maximum, four dry inputs and one wet, three form C relays at 3 A, 24 VDC, 2 x 6 x 7/8 in, and sequencing modes
 * for an electric lock with an operator ("2-Door Airlock", "Bi-Directional Door Sequencer"). It is powered from the
 * operator's own low-voltage supply: LCN's 4640 series cut sheet gives its controller a "built-in 12/24 VDC power supply"
 * on 120 VAC, which is the engineer's 120 VAC to the operator.
 */

const SEQ_CENTER_IN = -18;

/** Camden CX-33 in the door's junction box above the ceiling, on the secure side. */
export const ADO_SEQUENCER: PartSpec = {
  id: "SEQ",
  kind: "other",
  label: "ADO Sequencer",
  nameLines: ["ADO Sequencer", "(Camden CX-33)"],
  keyText: "Door Sequencer Logic Relay, 12-24 VAC/VDC, 4 Dry Inputs, 3 Form C Relays, Camden CX-33",
  productId: "Camden CX-33",
  byOthers: false,
  size: { w: 6, h: 2, d: 0.875 },
  mount: { heightIn: SEQ_CENTER_IN, ref: "ceiling" },
  slot: "aboveCeiling",
  face: "exit",
  // In the junction box: its number stands just left of the box's, with no conduit of its own.
  elevation: { fromCenterIn: -6, conduit: false },
  // In this order the short runs at the door nest without crossing: the exit button's pair inside the entry button's on
  // the left, the panel's run from above in the middle, the operator's pairs nested on the right.
  terminals: [
    { name: "COM 2", text: "Input Common", role: "signal" },
    { name: "IN2", text: "Exit Button", role: "signal" },
    { name: "COM 1", text: "Input Common", role: "signal" },
    { name: "IN1", text: "Entry Button", role: "signal" },
    { name: "IN3", text: "Enable", role: "signal" },
    { name: "COM 3", text: "Input Common", role: "signal" },
    { name: "R2 NO", text: "Relay 2 NO", role: "relayNO", contact: "Relay 2" },
    { name: "R2 C", text: "Relay 2 C", role: "relayC", contact: "Relay 2" },
    { name: "-", text: "Common", role: "power-" },
    { name: "+", text: "12-24 V", role: "power+" },
    { name: "R1 C", text: "Relay 1 C", role: "relayC", contact: "Relay 1" },
    { name: "R1 NO", text: "Relay 1 NO", role: "relayNO", contact: "Relay 1" },
  ],
  internals: [
    { kind: "contactNO", terminals: ["R1 NO", "R1 C"] },
    { kind: "contactNO", terminals: ["R2 NO", "R2 C"] },
  ],
};

const [OP_BY_OTHERS, PBN, PBX] = OPERATOR_PARTS as [PartSpec, PartSpec, PartSpec];

/** The operator, with its controller's own 12/24 VDC accessory output that powers the sequencer. */
export const OPERATOR_WITH_AUX: PartSpec = {
  ...OP_BY_OTHERS,
  terminals: [
    ...OP_BY_OTHERS.terminals,
    { name: "Aux +", text: "12/24 VDC", role: "source+" },
    { name: "Aux -", text: "Common", role: "source-" },
  ],
};

/** The buttons, at the engineer's 48 in to the top of the box, beside the reader or station. */
const button = (part: PartSpec): PartSpec => ({ ...part, mount: { heightIn: 45.75, ref: "floor" } });
export const SEQ_BUTTONS: PartSpec[] = [button(PBN), button(PBX)];

/** Short runs at the door: each button and the operator to the sequencer in the box, and the operator's aux power. No colors: the door trade's own wire. */
export const SEQ_JUMPERS = [
  // Lanes stack in list order, so the innermost pair comes first: the exit button's COM, then outward.
  { a: { part: "PBX", terminal: "COM" }, b: { part: "SEQ", terminal: "COM 2" } },
  { a: { part: "PBX", terminal: "N.O." }, b: { part: "SEQ", terminal: "IN2" } },
  { a: { part: "PBN", terminal: "COM" }, b: { part: "SEQ", terminal: "COM 1" } },
  { a: { part: "PBN", terminal: "N.O." }, b: { part: "SEQ", terminal: "IN1" } },
  { a: { part: "SEQ", terminal: "R1 NO" }, b: { part: "OP", terminal: "Open" } },
  { a: { part: "SEQ", terminal: "R1 C" }, b: { part: "OP", terminal: "Open Com" } },
  { a: { part: "OP", terminal: "Aux +" }, b: { part: "SEQ", terminal: "+" } },
  { a: { part: "OP", terminal: "Aux -" }, b: { part: "SEQ", terminal: "-" } },
];

/**
 * D1 from the panel to the sequencer: Red and Black from a panel output relay to the enable input (closed while the door
 * may open from outside). On a door with a lock, White and Green bring relay 2 back to a panel input, so an exit press
 * unlocks the door before relay 1 opens it; on a door with no lock they are spare.
 */
export function sequencerRun(lock: boolean): CableSpec {
  return {
    id: "SQ", code: "D1", label: "SEQ-D-xx-yy",
    home: lock ? "To Access Control Panel (Output and Input)" : "To Access Control Panel (Output)",
    // The relay pair on the board's NO and C, the screws a Mercury, Lenel or AMAG port names (A48's DO, D6). The return
    // pair takes a spare panel input, which the board numbers itself, as A59's key switch run does: the old "Output NO",
    // "Input" names are on no Mercury board, so the panel check and job check failed every A61 and A62 on one (blind
    // test set 10 jobs 02 and 03, round 2, bug 1).
    homeTerminals: { Red: "NO", Black: "C" },
    conductors: [
      { color: "Red", to: [{ part: "SEQ", terminal: "IN3" }] },
      { color: "Black", to: [{ part: "SEQ", terminal: "COM 3" }] },
      lock ? { color: "White", to: [{ part: "SEQ", terminal: "R2 NO" }] } : { color: "White", to: [], spare: true },
      lock ? { color: "Green", to: [{ part: "SEQ", terminal: "R2 C" }] } : { color: "Green", to: [], spare: true },
    ],
  };
}

// The entry button lands on the sequencer, never on the panel or a lock, so the circuit checker finds no exposed
// release on it and these Typicals need no exception for it.

// A door with no operator takes the plain held open note (job 01 round 2 bug 3: A63 named an operator it lacks).
export const HELD_OPEN_NOTE = `${HELD_OPEN_DOOR_NOTE} Set the operator's hold open time shorter than the panel's.`;
export const SEQUENCER_NOTE = "ADO Sequencer: Camden CX-33 in the junction box on the secure side, powered from the operator's 12/24 VDC accessory output (105 mA, 320 mA at most). Entry button to IN1 and COM 1, exit button to IN2 and COM 2. Relay 1 NO and C to the operator's activate input. Never put voltage on the activate input.";

const A59 = DOOR_QEL_KEY_SWITCH;
const a59 = (id: string): PartSpec => A59.parts.find((part) => part.id === id)!;
const [a59Panel, a59Key, a59Mount, a59Qel] = A59.notes!.paragraphs.slice(3);

/**
 * D6: an operator opening with no reader and no lock (ASD 101-A1, 101-B3, A101-A3; J134-1's actuators). The panel
 * holds the sequencer's enable input closed while the opening may be used from outside (an unlock schedule, or the
 * outer door's valid read on a vestibule) and opens it in a lockdown; the exit button always opens the door.
 */
export const DOOR_OPERATOR_OPENING: TypicalSpec = {
  ...A59,
  code: "D6",
  title: "Door Type D6 Layout and Wiring",
  parts: [OPERATOR_WITH_AUX, ...SEQ_BUTTONS, ADO_SEQUENCER, a59("JB")],
  cables: [sequencerRun(false)],
  jumpers: SEQ_JUMPERS,
  deviceOrder: ["PBN", "PBX", "SEQ", "OP"],
  circuitExceptions: [],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: The entry push to open button opens the door with the operator while the panel enables it: on the unlock schedule, or after a valid card read at the outer door of a vestibule. In a lockdown the panel takes the enable away and the entry button does nothing.",
      "Egress: The exit push to open button always opens the door with the operator. The door has no lock.",
      "Fire Alarm Condition: No lock at this opening. The operator stays on its own fire alarm wiring (by others).",
      "Panel: Set up the opening as an output with no reader. D1 (SEQ) Red and Black from a panel output relay, NO and C, to the sequencer's IN3 and COM 3. White and Green are spare.",
      SEQUENCER_NOTE,
      "Set the sequencer so IN1 fires relay 1 only while IN3 is closed, and IN2 fires relay 1 at any time.",
      "Mount each push to open button 48 in above the floor to the top of its box, beside the door, clear of its swing.",
    ],
  },
};

/** The operator and its sequencer added to A59's reader door, the key switch and its run kept. */
const WITH_OPERATOR = {
  parts: [...A59.parts.filter((part) => part.id !== "JB"), OPERATOR_WITH_AUX, ...SEQ_BUTTONS, ADO_SEQUENCER, a59("JB")],
  cables: [...A59.cables, sequencerRun(true)],
  jumpers: [...(A59.jumpers ?? []), ...SEQ_JUMPERS],
  circuitExceptions: [...(A59.circuitExceptions ?? [])],
};
const OPERATOR_DOOR_NOTES = [
  "Sequence: Program the panel to close the sequencer's enable (D1 Red and Black) while the door is unlocked: a valid card read, the key switch, or the unlock schedule. On an exit press the sequencer closes relay 2 (D1 White and Green) to a panel input set to unlock the door, then fires the operator.",
  SEQUENCER_NOTE,
  "Set relay 1's delay (0.5 to 2 seconds) so the latch retracts before the door moves.",
  HELD_OPEN_NOTE,
];

/**
 * A61: a card reader door with an electrified exit device, a key switch inside, a door operator and its sequencer (ASD
 * 101-A4, 101-B6, A101-A2, R139, R140: operator, reader, key switch, contact, EPT and electrified exit device).
 */
export const DOOR_QEL_OPERATOR_KEY_SWITCH: TypicalSpec = {
  ...A59,
  code: "A61",
  title: "Door Type A61 Layout and Wiring",
  ...WITH_OPERATOR,
  deviceOrder: ["CR", "KS", "LK", "PTH", "DC", "PBN", "PBX", "SEQ", "OP"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read retracts the exit device's latch, and the entry push to open button then opens the door with the operator. Staff can also turn the key switch inside: the panel holds the door unlocked until they turn it off.",
      "Egress: Free egress at all times by the push bar. The exit push to open button retracts the latch and opens the door with the operator.",
      "Fire Alarm Condition: Fail-secure: the latch stays out from the entry side. The operator stays on its own fire alarm wiring (by others).",
      a59Panel!, a59Key!, a59Mount!, a59Qel!,
      ...OPERATOR_DOOR_NOTES,
    ],
  },
};

/** The station's call and release words, after A52's (an unanswered call leaves the door locked). */
const STATION_NOTES = [
  "Program the station's door release contact (Aiphone IX Support Tool), and the panel input to unlock this door in the access control software.",
  "E1 (IC-D): Red N/O, Black COM, to a supervised input on the panel, with its end-of-line resistors at the station. The contact is dry, 24 V at 0.5 A, and never carries lock power.",
  "Door Station: Aiphone IX-DA on PoE (A1, 802.3af), 3-13/16 x 5-1/16 x 1-5/8 in, surface mount. Keep the top of the station 48 in above the floor.",
];
const STATION_EXCEPTION = { key: "exposed:IC", why: "The station's door release contact only asks the panel to open the door. The panel, on the secure side, still switches the lock power supply, and the input is supervised, so a cut or shorted pair reports a fault." };
/** The reader under the station, as A52 stands it: the call button keeps the ADA height. */
const readerUnderStation = (part: PartSpec): PartSpec => (part.id === "CR" ? { ...part, priority: 9, mount: { heightIn: 34, ref: "floor" as const }, dimension: false } : part);

/**
 * A62: A61 with a video door station released through a panel input: the vestibule's outer door (Ravenwood E401 and
 * E501: video intercom field station, reader, ADO actuators and sequencer, electrified exit device, key switch; ASD
 * 101-A4 and R139 with their stations "next to ADO and/or CR").
 */
export const DOOR_QEL_OPERATOR_STATION: TypicalSpec = {
  ...DOOR_QEL_OPERATOR_KEY_SWITCH,
  code: "A62",
  title: "Door Type A62 Layout and Wiring",
  parts: [...WITH_OPERATOR.parts.filter((part) => part.id !== "JB").map(readerUnderStation), AIPHONE_IX_DA, a59("JB")],
  cables: [...WITH_OPERATOR.cables, STATION_POE, STATION_RELEASE],
  deviceOrder: ["IC", "CR", "KS", "LK", "PTH", "DC", "PBN", "PBX", "SEQ", "OP"],
  circuitExceptions: [...WITH_OPERATOR.circuitExceptions, STATION_EXCEPTION],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      `${DOOR_QEL_OPERATOR_KEY_SWITCH.notes!.paragraphs[0]} Or a visitor calls from the door station, staff answer at the master station and press its door release: the station's contact closes a supervised input on the panel, and the panel unlocks the door and enables the entry button.`,
      ...DOOR_QEL_OPERATOR_KEY_SWITCH.notes!.paragraphs.slice(1),
      ...STATION_NOTES,
    ],
  },
};

const B9 = DOOR_PAIR_TWO_LOCKS;
/** TY-500's "EL/ELR": an electric lockset or an exit device with latch retraction, by the door hardware trade. */
const EITHER_LOCK = "Electrified Lock with REX Switch, Lockset or Exit Device with Latch Retraction";
const eitherLock = (part: PartSpec): PartSpec => (part.kind === "lock" ? { ...part, keyText: `${EITHER_LOCK} (by others)`, nameLines: ["Electrified Lock w/", part.leaf === "inactive" ? "REX, Inactive Leaf" : "REX, Active Leaf"] } : part);
const [b9In, b9Out, b9Fire, ...b9Rest] = B9.notes!.paragraphs;

/**
 * A63: a pair of doors with an electrified lock and a power transfer on each leaf, a contact on each leaf, a reader, and
 * a video door station released through a panel input. The fire station's public vestibule (Worcester South Division
 * Fire Station, Perkins&Will Addendum 4, TY-500 detail 4 "DD-TYPE 1": "Dual with (2) DPS, CR, (2) PT, (2) EL/ELR", and
 * TY-200 a video intercom substation "VI" at door 121a.1). B9's pair (Galaxy package 2 cable type M) with A52's station.
 */
export const DOOR_PAIR_STATION: TypicalSpec = {
  ...B9,
  code: "A63",
  title: "Door Type A63 Layout and Wiring",
  parts: [...B9.parts.filter((part) => part.id !== "JB").map(readerUnderStation).map(eitherLock), AIPHONE_IX_DA, B9.parts.find((part) => part.id === "JB")!],
  cables: [...B9.cables, STATION_POE, STATION_RELEASE],
  deviceOrder: ["IC", ...(B9.deviceOrder ?? [])],
  circuitExceptions: [...(B9.circuitExceptions ?? []), STATION_EXCEPTION],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      `${b9In} Or a visitor calls from the door station, staff answer at the master station and press its door release: the station's contact closes a supervised input on the panel, and the panel releases both locks. An unanswered call leaves the door locked.`,
      b9Out!,
      b9Fire!,
      ...b9Rest,
      HELD_OPEN_DOOR_NOTE,
      ...STATION_NOTES,
    ],
  },
};
