import { cableTypeIdFor } from "./cable-types.ts";
import type { CableSpec } from "./device-links.ts";
import { DOOR_VERKADA_MORTISE, DOOR_VERKADA_NO_REX, DOOR_VERKADA_QEL, DOOR_VERKADA_STRIKE } from "./typical-gen/presets/door-verkada.ts";
import { DOOR_VERKADA_MAGLOCK } from "./typical-gen/presets/door-verkada-maglock.ts";
import { DOOR_VERKADA_MAGLOCK_PAIR, DOOR_VERKADA_RIM_GATE } from "./typical-gen/presets/door-verkada-pair-gate.ts";
import { DOOR_VERKADA_INTERCOM, DOOR_VERKADA_TD63, DOOR_VERKADA_TD63_EXISTING, DOOR_VERKADA_TD53_NO_REX, DOOR_VERKADA_TD63_NO_REX, DOOR_VERKADA_TK74, DOOR_VERKADA_TS12 } from "./typical-gen/presets/door-verkada-intercom.ts";
import { DOOR_AIPHONE_IX_DV, DOOR_AIPHONE_IX_SS, DOOR_AIPHONE_IXG_DM7, DOOR_DESK_RELEASE } from "./typical-gen/presets/door-aiphone.ts";
import { DOOR_VERKADA_MANTRAP } from "./typical-gen/presets/door-verkada-mantrap.ts";
import { DOOR_VERKADA_ROLLUP } from "./typical-gen/presets/door-verkada-rollup.ts";
import { DOOR_VERKADA_GATE, DOOR_VERKADA_GATE_TD33 } from "./typical-gen/presets/door-verkada-gate.ts";
import { DOOR_WIRELESS_PIM } from "./typical-gen/presets/door-wireless-pim.ts";
import { DOOR_VERKADA_TD33 } from "./typical-gen/presets/door-verkada-td33.ts";
import { DOOR_VERKADA_TD52 } from "./typical-gen/presets/door-verkada-td52.ts";
import { DOOR_VERKADA_TD33_MAGLOCK } from "./typical-gen/presets/door-verkada-td33-maglock.ts";
import { DOOR_VERKADA_TD53_MAGLOCK } from "./typical-gen/presets/door-verkada-td53-maglock.ts";
import { DOOR_VERKADA_TD53_IOX } from "./typical-gen/presets/door-verkada-iox.ts";
import { DOOR_VERKADA_TD53_OPERATOR } from "./typical-gen/presets/door-verkada-td53-operator.ts";
import { DOOR_VERKADA_MAGLOCK_PB } from "./typical-gen/presets/door-verkada-maglock-pb.ts";
import { DOOR_VERKADA_DOUBLE } from "./typical-gen/presets/door-verkada-double.ts";
import { DOOR_VERKADA_RIM_PAIR } from "./typical-gen/presets/door-rim-exit.ts";
import { DOOR_VERKADA_STRIKE_PAIR } from "./typical-gen/presets/door-verkada-strike-pair.ts";
import { DOOR_VERKADA_TD53_STRIKE_PAIR } from "./typical-gen/presets/door-verkada-td53-strike-pair.ts";
import { DOOR_VERKADA_QEL_PAIR } from "./typical-gen/presets/door-verkada-qel-pair.ts";
import { DOOR_BUTTERFLYMX } from "./typical-gen/presets/door-butterflymx.ts";
import { READER_ONLY } from "./typical-gen/presets/reader-only.ts";
import { READER_ELEVATOR } from "./typical-gen/presets/reader-elevator.ts";
import { VERKADA_AD64 } from "./typical-gen/presets/library-parts-nov14.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import type { Typical, TypicalPart } from "./typicals.ts";

/**
 * EDC's Verkada door typicals in the built-in library: a Verkada AD34 reader
 * on an AC12, AC42 or AC62, every lock powered wet by the controller's door
 * relay. Sources: docs/ui/build-v3/typical-gen/verkada-doors.md.
 */

function part(key: number, description: string, maker = "", partNumber = "", byOthers = false): TypicalPart {
  return { key, description, maker, partNumber, byOthers };
}

const cables = (...codes: string[]): CableSpec => ({ kind: "list", items: codes.map((code) => ({ cableTypeId: cableTypeIdFor(code), count: 1 })) });

const READER = (key: number) => part(key, "Card Reader", "Verkada", "AD34");

/**
 * The door contact EDC buys for a Verkada door: GRI's 4460A, closed loop, which matches the controller's DPI
 * (normally closed). EDC's calcs name it (Union Catholic, hub job 147 gap 5; Clifton's TD33 door). Frankford (hub job
 * 140 gap 6) printed TBD, TBD.
 */
const DOOR_CONTACT_ROW = part(1, "Door Contact", "GRI", "4460A");

/** The maglock doors' form Z push button, Alarm Controls TS-14 (hub job 137 gap 3: it printed TBD maker). */
const PUSH_BUTTON = (key: number) => part(key, "Request-to-exit Push Button, Pneumatic Time Delay, Form Z", "Alarm Controls", "TS-14");

function verkadaDoor(id: string, family: string, number: number, subtitle: string, parts: TypicalPart[], wiring: TypicalSpec, cable: CableSpec): Typical {
  const [ingress, egress, fireAlarm] = (wiring.notes?.paragraphs ?? []).map((p) => p.replace(/^[^:]+:\s*/, ""));
  // The controller terminations line, and any notes after it (A9: the intercom's power and height).
  const more = wiring.notes?.paragraphs.slice(3) ?? [];
  return {
    id,
    kind: "door",
    family,
    number,
    title: "Layout and Wiring",
    subtitle,
    // Drawn from its wiring, so it prints on the detail sheet and its bubble shows its code.
    drawing: { kind: "generated", generator: "typical-gen", spec: null },
    parts,
    operation: { ingress: ingress ?? "", egress: egress ?? "", fireAlarm: fireAlarm ?? "" },
    notes: ["Cable Label: xx-Floor Number, yy-Device Number.", ...more],
    defaultCable: cable,
    cableLabelRule: "CR-D-xx-yy",
    pinned: false,
    library: { id, version: 1 },
    wiring,
  };
}

export const BUILTIN_A6 = verkadaDoor(
  "lib-door-a6", "A", 6, "Verkada Door, Electric Strike, REX Motion Sensor",
  [DOOR_CONTACT_ROW, READER(2), part(3, "Request-to-exit Motion Sensor", "Bosch", "DS160"), part(4, "Electric Strike, fail-secure", "", "", true), part(5, "Junction Box", "", "", true)],
  DOOR_VERKADA_STRIKE, cables("L"),
);

/**
 * A31: A6 with the Verkada AD64 keypad reader (Nyack, hub job 162 gaps 3 and 4: the job made it by hand from A6 with
 * typical swap-part). The AD64 ships on its own mount plate (datasheet: 81 x 131.5 x 22.5 mm with mount plate), the
 * design's "AD64 + Backplate", so the plate is no line of its own.
 */
const A31_SPEC: TypicalSpec = {
  ...DOOR_VERKADA_STRIKE,
  code: "A31",
  title: "Door Type A31 Layout and Wiring",
  parts: DOOR_VERKADA_STRIKE.parts.map((p) => (p.kind === "cardReader" ? { ...p, label: VERKADA_AD64.label, keyText: VERKADA_AD64.keyText, productId: VERKADA_AD64.productId, size: VERKADA_AD64.size, drawMa: VERKADA_AD64.drawMa } : p)),
};

export const BUILTIN_A31 = verkadaDoor(
  "lib-door-a31", "A", 31, "Verkada Door, AD64 Keypad Reader, Electric Strike, REX Motion Sensor",
  [DOOR_CONTACT_ROW, part(2, "Card Reader with Keypad, on its Mounting Backplate", "Verkada", "AD64"), part(3, "Request-to-exit Motion Sensor", "Bosch", "DS160"), part(4, "Electric Strike, fail-secure", "", "", true), part(5, "Junction Box", "", "", true)],
  A31_SPEC, cables("L"),
);

export const BUILTIN_A7 = verkadaDoor(
  "lib-door-a7", "A", 7, "Verkada Door, Electrified Mortise Lock with REX Switch",
  [DOOR_CONTACT_ROW, READER(2), part(3, "Electrified Mortise Lock with REX Switch", "", "", true), part(4, "Electrified Power Transfer Hinge", "", "", true), part(5, "Junction Box", "", "", true)],
  DOOR_VERKADA_MORTISE, cables("L"),
);

/** A28: the QEL exit device door through an EPT-10 (Ringwood Ryerson, hub job 96). */
export const BUILTIN_A28 = verkadaDoor(
  "lib-door-a28", "A", 28, "Verkada Door, Exit Device with Electric Latch Retraction (QEL), EPT-10",
  [DOOR_CONTACT_ROW, READER(2), part(3, "Exit Device with Quiet Electric Latch Retraction (QEL) and RX Switch, 24 VDC", "Von Duprin", "QEL98/99", true), part(4, "Electric Power Transfer, 10 Wires", "Von Duprin", "EPT-10"), part(5, "Junction Box", "", "", true)],
  DOOR_VERKADA_QEL, cables("L"),
);

/** A28 on a pair of doors: a QEL, an EPT-10 and a door contact on each leaf (Denville schools, hub job 156 gap 1). */
export const BUILTIN_A36 = verkadaDoor(
  "lib-door-a36", "A", 36, "Verkada Pair of Doors, Exit Devices with Electric Latch Retraction (QEL) on Both Leaves, EPT-10s",
  [
    { ...DOOR_CONTACT_ROW, perLeaf: true },
    READER(2),
    { ...part(3, "Exit Device with Quiet Electric Latch Retraction (QEL) and RX Switch, 24 VDC", "Von Duprin", "QEL98/99", true), perLeaf: true },
    { ...part(4, "Electric Power Transfer, 10 Wires", "Von Duprin", "EPT-10"), perLeaf: true },
    part(5, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_QEL_PAIR, cables("L"),
);

export const BUILTIN_A8 = verkadaDoor(
  "lib-door-a8", "A", 8, "Verkada Door, Electric Strike, No REX",
  [DOOR_CONTACT_ROW, READER(2), part(3, "Electric Strike, fail-secure", "", "", true), part(4, "Junction Box", "", "", true)],
  // No REX, so no composite: the three cables the drawing shows.
  DOOR_VERKADA_NO_REX, cables("L1", "L3", "L4"),
);

export const BUILTIN_B5 = verkadaDoor(
  "lib-door-b5", "B", 5, "Verkada Door, Maglock, REX Motion Sensor and Push Button",
  [
    DOOR_CONTACT_ROW,
    READER(2),
    part(3, "Magnetic Lock, fail-safe", "Securitron", "M62", true),
    part(4, "Request-to-exit Motion Sensor", "Bosch", "DS160"),
    PUSH_BUTTON(5),
    part(6, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_MAGLOCK, cables("L", "D1", "E1"),
);

/** B5 on a pair of doors: a maglock and a door contact on each leaf, both locks wet on the one door relay (Guardian Moonachie, hub job 137 gap 3). */
export const BUILTIN_B8 = verkadaDoor(
  "lib-door-b8", "B", 8, "Verkada Pair of Doors, Two Maglocks, Two Door Contacts, REX Motion Sensor and Push Button",
  [
    { ...DOOR_CONTACT_ROW, qty: 2 },
    READER(2),
    { ...part(3, "Magnetic Lock, fail-safe, one per leaf", "Securitron", "M62", true), qty: 2 },
    part(4, "Request-to-exit Motion Sensor", "Bosch", "DS160"),
    PUSH_BUTTON(5),
    part(6, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_MAGLOCK_PAIR, cables("L", "D1", "E1"),
);

/** A pedestrian gate: rim strike, panic bar whose RX switch is the REX, no motion sensor (Guardian Moonachie, hub job 137 gap 4). */
export const BUILTIN_A30 = verkadaDoor(
  "lib-door-a30", "A", 30, "Verkada Pedestrian Gate, Rim Strike, Panic Bar with RX Switch",
  [
    DOOR_CONTACT_ROW,
    READER(2),
    part(3, "Rim Exit Device (Panic Bar) with RX Switch", "", "", true),
    part(4, "Electric Strike for Rim Exit Device, fail-secure", "", "", true),
    part(5, "Electric Power Transfer, 2 Wires", "Von Duprin", "EPT-2"),
    part(6, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_RIM_GATE, cables("L"),
);

/** EDC's main-entrance intercom door: the TD53 with its built-in reader is the door's controller, wired to A6's strike, contact and REX (ruling 2026-10-02). */
export const BUILTIN_A9 = verkadaDoor(
  "lib-door-a9", "A", 9, "Verkada Main-Entrance Intercom Door, Electric Strike, REX Motion Sensor",
  [
    DOOR_CONTACT_ROW,
    part(2, "Video Intercom with Built-in Card Reader, semi-flush in a double-gang back box", "Verkada", "TD53"),
    part(3, "Request-to-exit Motion Sensor", "Bosch", "DS160"),
    part(4, "Electric Strike, fail-secure", "", "", true),
    part(5, "Junction Box", "", "", true),
  ],
  // The intercom is the door's controller (ruling 2026-10-02): its PoE home run, the door's own cables
  // to it, and the trigger and sensor power pairs to the lock power supply.
  DOOR_VERKADA_INTERCOM, cables("A1", "L2", "L3", "L4", "E1", "E2"),
);

/** A9 with a Verkada TK74 touchscreen intercom (Daybright's four intercom doors, hub job 50). */
export const BUILTIN_A19 = verkadaDoor(
  "lib-door-a19", "A", 19, "Verkada TK74 Touchscreen Intercom Door, Electric Strike, REX Motion Sensor",
  [
    DOOR_CONTACT_ROW,
    part(2, "Touchscreen Intercom with Built-in Card Reader, on its conduit surface mount (ACC-INT-TK-COND)", "Verkada", "TK74-HW"),
    part(3, "Request-to-exit Motion Sensor", "Bosch", "DS160"),
    part(4, "Electric Strike, fail-secure", "", "", true),
    part(5, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_TK74, cables("A1", "L2", "L3", "L4", "E1", "E2"),
);

/** A9 with a Verkada TD63 (reader and PIN keypad) (Harrington Park's front door, hub job 54). */
export const BUILTIN_A20 = verkadaDoor(
  "lib-door-a20", "A", 20, "Verkada TD63 Intercom Door with Keypad, Electric Strike, REX Motion Sensor",
  [
    DOOR_CONTACT_ROW,
    part(2, "Video Intercom with Built-in Card Reader and Keypad, semi-flush in a double-gang back box", "Verkada", "TD63"),
    part(3, "Request-to-exit Motion Sensor", "Bosch", "DS160"),
    part(4, "Electric Strike, fail-secure", "", "", true),
    part(5, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_TD63, cables("A1", "L2", "L3", "L4", "E1", "E2"),
);

/** A26: A20 with no REX and no door contact (Precision Textiles, hub job 91: free egress, the calc buys neither). */
export const BUILTIN_A26 = verkadaDoor(
  "lib-door-a26", "A", 26, "Verkada TD63 Intercom Door with Keypad, Electric Strike, No REX",
  [
    part(1, "Video Intercom with Built-in Card Reader and Keypad, semi-flush in a double-gang back box", "Verkada", "TD63"),
    part(2, "Electric Strike, fail-secure", "", "", true),
    part(3, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_TD63_NO_REX, cables("A1", "L4", "E1"),
);

/** A29: A26 with the TD53: the intercom strike door with no REX and no door contact (hub jobs 91 and 94). */
export const BUILTIN_A29 = verkadaDoor(
  "lib-door-a29", "A", 29, "Verkada TD53 Intercom Door, Electric Strike, No REX",
  [
    part(1, "Video Intercom with Built-in Card Reader, semi-flush in a double-gang back box", "Verkada", "TD53"),
    part(2, "Electric Strike, fail-secure", "", "", true),
    part(3, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_TD53_NO_REX, cables("A1", "L4", "E1"),
);

/**
 * A39: the TD53 intercom door EDC drew for Beaufort County Schools (blind test set 2 job 01): a door contact on the
 * intercom, no REX, and the strike powered by Verkada's security relay (ACC-IOX-RELAY) in the IDF over an 18/2. The BOM
 * buys the relay with the intercom (bom.ts) and lists its 12 VDC supply by others: the wiring sub provides it (EDC SOW 4A).
 */
export const BUILTIN_A39 = verkadaDoor(
  "lib-door-a39", "A", 39, "Verkada TD53 Intercom Door, Electric Strike on a Security Relay, Door Contact, No REX",
  [
    DOOR_CONTACT_ROW,
    part(2, "Video Intercom with Built-in Card Reader, on its angle mount", "Verkada", "TD53"),
    part(3, "Electric Strike, fail-secure, 12 VDC", "", "", true),
    part(4, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_TD53_IOX, cables("A1", "G1", "L4", "L3"),
);

/** A21: the TS12-N audio intercom door (Boogie Bakery, hub job 62). */
export const BUILTIN_A21 = verkadaDoor(
  "lib-door-a21", "A", 21, "Verkada TS12 Audio Intercom Door, Electric Strike, REX Motion Sensor",
  [
    DOOR_CONTACT_ROW,
    part(2, "Audio-Only Intercom Station, surface in a single-gang back box", "Verkada", "TS12-N"),
    part(3, "Request-to-exit Motion Sensor", "Bosch", "DS160"),
    part(4, "Electric Strike, fail-secure", "", "", true),
    part(5, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_TS12, cables("A1", "L2", "L3", "L4", "E1", "E2"),
);

/**
 * A22: the TD63 at a door an existing panel keeps running; its relay 1 into the panel's request input, the door's
 * hardware, cables and lock power existing and drawn dashed (Waldo International School, hub job 59).
 */
export const BUILTIN_A22 = verkadaDoor(
  "lib-door-a22", "A", 22, "Verkada TD63 Intercom Relaying into an Existing Access Panel, Existing Door Hardware",
  [
    { ...DOOR_CONTACT_ROW, existing: true },
    part(2, "Video Intercom with Built-in Card Reader and Keypad, semi-flush in a double-gang back box", "Verkada", "TD63"),
    { ...part(3, "Request-to-exit Motion Sensor"), existing: true },
    { ...part(4, "Electric Strike"), existing: true },
    part(5, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_TD63_EXISTING, cables("A1"),
);

/** A23: Aiphone IX-DV video door station; its output releases a strike through a lock power supply, no panel (Covenant House, hub job 70). */
export const BUILTIN_A23 = verkadaDoor(
  "lib-door-a23", "A", 23, "Aiphone IX-DV Video Door Station, Electric Strike on a Lock Power Supply, No Access Panel",
  [
    part(1, "IX Series Video Door Station, surface mount", "Aiphone", "IX-DV"),
    part(2, "Electric Strike, fail-secure", "", "", true),
    part(3, "Junction Box", "", "", true),
  ],
  DOOR_AIPHONE_IX_DV, cables("A1", "E1", "L4"),
);

/** A24: the A23 door with the Aiphone IX-SS-2G audio door station. */
export const BUILTIN_A24 = verkadaDoor(
  "lib-door-a24", "A", 24, "Aiphone IX-SS-2G Audio Door Station, Electric Strike on a Lock Power Supply, No Access Panel",
  [
    part(1, "IX Series Audio Door Station, flush in a 2-gang box", "Aiphone", "IX-SS-2G"),
    part(2, "Electric Strike, fail-secure", "", "", true),
    part(3, "Junction Box", "", "", true),
  ],
  DOOR_AIPHONE_IX_SS, cables("A1", "E1", "L4"),
);

/** A27: Aiphone IXG-DM7-HIDA entrance station with HID reader; its relay releases a strike through a lock power supply (OneKey Highland, hub job 133 gap 2). */
export const BUILTIN_A27 = verkadaDoor(
  "lib-door-a27", "A", 27, "Aiphone IXG-DM7-HIDA Entrance Station with HID Reader, Electric Strike on a Lock Power Supply, No Access Panel",
  [
    part(1, "IXG Series Video Entrance Station with HID Reader", "Aiphone", "IXG-DM7-HIDA"),
    part(2, "Surface Mount Box for IXG-DM7", "Aiphone", "SBX-IXGDM7"),
    part(3, "Electric Strike, fail-secure", "", "", true),
    part(4, "Junction Box", "", "", true),
  ],
  DOOR_AIPHONE_IXG_DM7, cables("A1", "E1", "L4"),
);

/** A25: a strike released from the front desk through a lock power supply, no panel (Covenant House's three corridor doors). */
export const BUILTIN_A25 = verkadaDoor(
  "lib-door-a25", "A", 25, "Electric Strike Released from the Front Desk, Lock Power Supply, No Access Panel",
  [
    part(1, "Electric Strike, fail-secure, 12/24 VDC from the lock power supply", "", "", true),
    part(2, "Junction Box", "", "", true),
  ],
  DOOR_DESK_RELEASE, cables("L4"),
);

/** EDC's Verkada roll-up door: Galaxy D2's opening with the AD34, the operator on the door relay set to Dry (bughunt 17). */
export const BUILTIN_D1 = verkadaDoor(
  "lib-door-d1", "D", 1, "Verkada Roll-Up Door, Card Reader, Overhead Contact, Door Operator",
  [
    // In the wiring's order, so each key matches its bubble on the elevation.
    part(1, "Overhead Door Contact, armored cable"),
    part(2, "Junction Box"),
    part(3, "Roll-Up Door Operator", "", "", true),
    READER(4),
    part(5, "Push Button", "", "", true),
  ],
  DOOR_VERKADA_ROLLUP, cables("L1", "L2", "L3", "D1"),
);

/**
 * EDC's vehicle gate (bughunt 23): a Verkada TD53 with its reader on a pedestal is the gate's own
 * controller, and its dry relay 1 opens the slide gate operator on EXIT and COM (LiftMaster CSL24UL
 * manual p.30). The operator and the pedestal are the gate installer's.
 */
export const BUILTIN_D2 = verkadaDoor(
  "lib-door-d2", "D", 2, "Verkada Vehicle Gate, Video Intercom with Card Reader on a Pedestal, Slide Gate Operator",
  [
    part(1, "Video Intercom with Built-in Card Reader, on a gooseneck pedestal (by others)", "Verkada", "TD53"),
    part(2, "Slide Gate Operator", "", "", true),
  ],
  DOOR_VERKADA_GATE, cables("A7", "E1"),
);

/** D2 with the slim TD33 at the gate (Bunge Kearny, hub job 83 gap 3): no strike and no lock supply. */
export const BUILTIN_D3 = verkadaDoor(
  "lib-door-d3", "D", 3, "Verkada Vehicle Gate, Slim Video Intercom with Card Reader on a Pedestal, Slide Gate Operator",
  [
    part(1, "Slim Mullion Video Intercom with Built-in Card Reader, on a gooseneck pedestal (by others)", "Verkada", "TD33"),
    part(2, "Slide Gate Operator", "", "", true),
  ],
  DOOR_VERKADA_GATE_TD33, cables("A7", "E1"),
);

/** One door of a Verkada man trap on an AC42: the lock fires only while the paired door is shut (Verkada's man trap wiring, bughunt 19). */
export const BUILTIN_A10 = verkadaDoor(
  "lib-door-a10", "A", 10, "Verkada Man-Trap Door, Electric Strike, Interlock Contact, REX Motion Sensor",
  [
    DOOR_CONTACT_ROW,
    part(2, "Interlock Door Contact, in the paired door's lock circuit", "GRI", "4460A"),
    READER(3),
    part(4, "Request-to-exit Motion Sensor", "Bosch", "DS160"),
    part(5, "Electric Strike, fail-secure", "", "", true),
    part(6, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_MANTRAP, cables("L", "L3", "E2"),
);

/** Schlage AD-400 wireless lock on a PIM400-485 wired to a Verkada AC12 or AC42 (wireless-lock-vape.md). Only the PIM is wired. */
export const BUILTIN_C2: Typical = {
  ...verkadaDoor(
    "lib-door-c2", "C", 2, "Wireless Lock on a Panel Interface Module (Schlage AD-400, PIM400-485)",
    [
      { ...part(1, "Door Position Switch, lock option DPS"), partOfLock: true },
      part(2, "Wireless Lock with Card Reader, REX and Door Position Switch", "Schlage", "AD-400-CY-70-MT"),
      part(3, "Wireless Panel Interface Module", "Schlage", "PIM400-485"),
    ],
    DOOR_WIRELESS_PIM, cables("L6"),
  ),
  notes: ["Cable Label: xx-Floor Number, yy-PIM Number.", ...(DOOR_WIRELESS_PIM.notes?.paragraphs.slice(3) ?? [])],
  cableLabelRule: "PIM-xx-yy",
};

/**
 * A door whose controller is a Verkada TD33 slim mullion intercom, its built-in reader the door's
 * reader: the A9 wiring for the narrow stile, with no REX (St Leos, gap S30-4). The strike is the
 * hardware installer's; type its model on the Typical's parts row.
 */
export const BUILTIN_A11: Typical = {
  ...verkadaDoor(
    "lib-door-a11", "A", 11, "Verkada TD33 Slim Intercom Door, Electric Strike, No REX",
    [
      part(1, "Door Position Contact, recessed", "GRI", "4460A"),
      part(2, "Slim Mullion Video Intercom with Built-in Card Reader, on its surface mount plate on the mullion", "Verkada", "TD33"),
      part(3, "Electric Strike, fail-secure, 12/24 VDC", "", "", true),
      part(4, "Junction Box", "", "", true),
    ],
    DOOR_VERKADA_TD33, cables("E1", "A1", "L3", "L4"),
  ),
  cableLabelRule: "IC-xx-yy",
};

/** A ButterflyMX video intercom whose dry relay opens the door through the access control panel's REX input (River Edge, gap S6). */
export const BUILTIN_A12: Typical = {
  ...verkadaDoor(
    "lib-door-a12", "A", 12, "ButterflyMX Video Intercom, Relay to the Access Control Panel",
    [
      part(1, "Video Intercom, 8 in. Surface", "ButterflyMX", "8-inch Surface Video Intercom"),
      part(2, "Junction Box", "", "", true),
      part(3, "45-degree Angle Wall Mount", "ButterflyMX", "XBUT-HG003S"),
    ],
    DOOR_BUTTERFLYMX, { kind: "list", items: [{ cableTypeId: cableTypeIdFor("A1"), count: 1 }, { cableTypeId: cableTypeIdFor("F1"), count: 2 }] },
  ),
  cableLabelRule: "IC-xx-yy",
};

/** A Verkada reader with no lock and no door contact: an elevator cab, a pedestal or a time clock (Somerset, Cape May, gap S27). */
export const BUILTIN_A13 = verkadaDoor(
  "lib-door-a13", "A", 13, "Verkada Card Reader Only, No Lock (Elevator Cab, Pedestal or Time Clock)",
  [READER(1), part(2, "Junction Box", "", "", true)],
  READER_ONLY, cables("L1"),
);

/** A34: an elevator cab reader whose door relay enables one call button (Alpine Learning job 31 gap 9; Cape May job 04 gap 9). */
export const BUILTIN_A34 = verkadaDoor(
  "lib-door-a34", "A", 34, "Verkada Card Reader, Elevator Call Button Relay",
  [READER(1), part(2, "Junction Box", "", "", true)],
  READER_ELEVATOR, cables("L1", "E1"),
);

/**
 * A door whose controller is a Verkada TD52, the intercom before the TD53: it has no reader of its own, so the
 * door's AD34 lands on the intercom's RS-485 port (Kent Place's eight intercom doors, Nov 10 content check).
 */
export const BUILTIN_A14: Typical = {
  ...verkadaDoor(
    "lib-door-a14", "A", 14, "Verkada TD52 Intercom Door, Card Reader, Electric Strike, REX Motion Sensor",
    [
      DOOR_CONTACT_ROW,
      part(2, "Video Intercom, on its flush mount plate", "Verkada", "TD52"),
      READER(3),
      part(4, "Request-to-exit Motion Sensor", "Bosch", "DS160"),
      part(5, "Electric Strike, fail-secure", "", "", true),
      part(6, "Junction Box", "", "", true),
    ],
    DOOR_VERKADA_TD52, cables("A1", "L1", "L2", "L3", "L4", "E1", "E2"),
  ),
  cableLabelRule: "IC-xx-yy",
};

/** A6 on a pair of doors: a door contact on each leaf, in series on the one DPI input (Davion's four double doors, Nov 10 content check). */
export const BUILTIN_A15 = verkadaDoor(
  "lib-door-a15", "A", 15, "Verkada Double Door, Electric Strike, REX Motion Sensor, Two Door Contacts",
  [{ ...DOOR_CONTACT_ROW, qty: 2 }, READER(2), part(3, "Request-to-exit Motion Sensor", "Bosch", "DS160"), part(4, "Electric Strike, fail-secure", "", "", true), part(5, "Junction Box", "", "", true)],
  DOOR_VERKADA_DOUBLE, cables("L"),
);

/** A pair of doors with a rim exit device on each leaf, a removable mullion and an HES 9500, no REX motion (Meadowbrook ES, hub job 167 gap 4). */
export const BUILTIN_A32 = verkadaDoor(
  "lib-door-a32", "A", 32, "Verkada Pair of Doors, Rim Exit Devices with RX Switches, Removable Mullion, HES 9500 Strike",
  [
    { ...DOOR_CONTACT_ROW, qty: 2 },
    READER(2),
    { ...part(3, "Rim Exit Device with RX Switch, one per leaf", "", "", true), qty: 2 },
    part(4, "Surface Electric Strike for Rim Exit Device, 12/24 VDC, fail-secure", "HES", "9500"),
    part(5, "Removable Mullion, Quick Disconnect", "", "", true),
    { ...part(6, "Electric Power Transfer, 2 Wires, one per leaf", "Von Duprin", "EPT-2"), qty: 2 },
    part(7, "Junction Box", "", "", true),
  ],
  DOOR_VERKADA_RIM_PAIR, cables("L"),
);

/**
 * A TD33 intercom door with a maglock (Clifton, hub job 35): the intercom's dry relay (30 VDC, 1 A) triggers
 * an AL175ULX lock supply; the REX motion sensor and the push button break the magnet's power directly.
 */
export const BUILTIN_A16: Typical = {
  ...verkadaDoor(
    "lib-door-a16", "A", 16, "Verkada TD33 Slim Intercom Door, Maglock, REX Motion Sensor and Push Button",
    [
      part(1, "Slim Mullion Video Intercom with Built-in Card Reader", "Verkada", "TD33-HW"),
      part(2, "Door Position Contact, HD Metal, Wired", "GRI", "4460A"),
      part(3, "Magnetic Lock, 500 lb Holding Force, Magnetic Bond Sensor, Relock Time Delay, Door Position Switch", "Schlage", "M420P"),
      part(4, "Request-to-exit Motion Sensor", "Schlage", "SCAN 2B"),
      part(5, "Request-to-exit Push Button, Single Gang, Red, \"PUSH TO EXIT\"", "Schlage", "623-RD-EX-SF626"),
      part(6, "Junction Box", "", "", true),
    ],
    DOOR_VERKADA_TD33_MAGLOCK, cables("A1", "E1", "L2", "E2", "L4", "L3"),
  ),
  cableLabelRule: "IC-xx-yy",
};

/** Cables by code, a code given twice counted twice (A17: the REX's and the push button's E1). */
const counted = (...codes: string[]): CableSpec => ({ kind: "list", items: [...new Set(codes)].map((code) => ({ cableTypeId: cableTypeIdFor(code), count: codes.filter((one) => one === code).length })) });

const MG600DT = (key: number) => part(key, "Magnetic Lock, 600 lb, Fail-safe, Built-in Door Status Sensor", "Locknetics", "MG600DT");
// The same form Z pneumatic button B5 to B8 buy: Alarm Controls TS-14 (Daybright, hub job 143 gap 3 printed TBD, TBD).
const PNEUMATIC_PB = (key: number) => PUSH_BUTTON(key);

/**
 * A TD53 intercom door with a maglock (St John's Tenafly, hub job 38, gap 9): the intercom's relay 1 triggers the
 * lock supply; the DS161 and the push button break the magnet's power; L3 is the MG600DT's own door status sensor.
 */
export const BUILTIN_A17: Typical = {
  ...verkadaDoor(
    "lib-door-a17", "A", 17, "Verkada TD53 Intercom Door, Maglock, REX Motion Sensor and Push Button",
    [
      part(1, "Video Intercom with Built-in Card Reader", "Verkada", "TD53"),
      MG600DT(2),
      part(3, "Request-to-exit Motion Sensor", "Bosch", "DS161"),
      PNEUMATIC_PB(4),
      part(5, "Junction Box", "", "", true),
    ],
    DOOR_VERKADA_TD53_MAGLOCK, counted("A1", "E1", "L2", "E2", "E1", "D1", "L4", "L3"),
  ),
  cableLabelRule: "IC-xx-yy",
};

/** A35: A17 plus the existing automatic operator, opened on a grant by the lock supply's second output (Daybright, hub job 143 gap 1). */
export const BUILTIN_A35: Typical = {
  ...verkadaDoor(
    "lib-door-a35", "A", 35, "Verkada TD53 Intercom Door, Maglock, Automatic Door Operator",
    [
      part(1, "Video Intercom with Built-in Card Reader", "Verkada", "TD53"),
      MG600DT(2),
      part(3, "Request-to-exit Motion Sensor", "Bosch", "DS161"),
      PNEUMATIC_PB(4),
      part(5, "Junction Box", "", "", true),
      part(6, "Automatic Door Operator, existing", "", "", true),
    ],
    DOOR_VERKADA_TD53_OPERATOR, counted("A1", "E1", "L2", "E2", "E1", "D1", "L4", "L3", "E1"),
  ),
  cableLabelRule: "IC-xx-yy",
};

/** An AD34 reader door with a maglock and a push button, no REX motion sensor (St John's Tenafly, gap 9). */
export const BUILTIN_A18 = verkadaDoor(
  "lib-door-a18", "A", 18, "Verkada Door, Maglock, Push Button, No REX Motion Sensor",
  [READER(1), MG600DT(2), PNEUMATIC_PB(3), part(4, "Junction Box", "", "", true)],
  DOOR_VERKADA_MAGLOCK_PB, cables("L1", "L2", "D1", "L4", "L3"),
);

/**
 * The rows A44 and A45 share: a 24 V HES 9500 on the mullion for each leaf, an ADI 0E-RXD motion REX, a recessed
 * contact on each leaf, the crash bars kept (EDC's Norwood modular building: calculator 6 x 9500-630, 3 x 0E-RXD).
 */
const STRIKE_PAIR_ROWS = (from: number): TypicalPart[] => [
  { ...part(from, "Surface Electric Strike for Rim Exit Device, fail-secure, at 24 VDC, one per leaf", "HES", "9500-630"), qty: 2 },
  part(from + 1, "Request-to-exit Motion Sensor", "ADI", "0E-RXD"),
  { ...part(from + 2, "Rim Exit Device (Crash Bar), existing, stays", "", "", true), qty: 2 },
  part(from + 3, "Removable Mullion, Quick Disconnect", "", "", true),
  part(from + 4, "Junction Box", "", "", true),
];

/** A44: a pair of doors, a 24 V strike on the mullion for each leaf on one lock supply output, crash bars kept, one motion REX. */
export const BUILTIN_A44 = verkadaDoor(
  "lib-door-a44", "A", 44, "Verkada Pair of Doors, Two HES 9500 Strikes on the Mullion at 24 VDC, Lock Power Supply, REX Motion Sensor",
  [{ ...DOOR_CONTACT_ROW, qty: 2 }, READER(2), ...STRIKE_PAIR_ROWS(3)],
  DOOR_VERKADA_STRIKE_PAIR, cables("L"),
);

/** A45: A44 with a Verkada TD53 as the door's own controller, its relay 1 on the lock supply's trigger. */
export const BUILTIN_A45: Typical = {
  ...verkadaDoor(
    "lib-door-a45", "A", 45, "Verkada TD53 Intercom on a Pair of Doors, Two HES 9500 Strikes at 24 VDC, Lock Power Supply, REX Motion Sensor",
    [part(1, "Video Intercom with Built-in Card Reader", "Verkada", "TD53"), { ...DOOR_CONTACT_ROW, key: 2, qty: 2 }, ...STRIKE_PAIR_ROWS(3)],
    DOOR_VERKADA_TD53_STRIKE_PAIR, cables("A1", "E1", "L2", "E2", "L4", "L3"),
  ),
  cableLabelRule: "IC-xx-yy",
};

export const BUILTIN_VERKADA_DOORS: readonly Typical[] = [BUILTIN_A6, BUILTIN_A7, BUILTIN_A8, BUILTIN_B5, BUILTIN_A9, BUILTIN_A10, BUILTIN_A11, BUILTIN_A12, BUILTIN_A13, BUILTIN_A34, BUILTIN_A14, BUILTIN_A15, BUILTIN_A16, BUILTIN_A17, BUILTIN_A35, BUILTIN_A18, BUILTIN_A19, BUILTIN_A20, BUILTIN_A21, BUILTIN_A22, BUILTIN_A23, BUILTIN_A24, BUILTIN_A25, BUILTIN_A26, BUILTIN_A27, BUILTIN_A28, BUILTIN_A36, BUILTIN_A29, BUILTIN_A39, BUILTIN_A30, BUILTIN_A31, BUILTIN_A32, BUILTIN_A44, BUILTIN_A45, BUILTIN_B8, BUILTIN_D1, BUILTIN_D2, BUILTIN_D3, BUILTIN_C2];
