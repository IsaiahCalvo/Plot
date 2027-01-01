import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1_OSDP, SUPPLY_PAIR } from "./door-a1.ts";
import { exitDevice, powerTransfer } from "./hardware-locks.ts";

/**
 * The locks EDC carries itself, as allowances, on a Mercury (i-PRO MonitorCast) job: OWNCS, Option A (blind test 2 job
 * 09), the calculator's Parts Calculator: "ND80EU-L-626 Electrified lever, less cylinder" with "RX (ND option)", "9927-F-EO
 * x 3' x 626 Exit device parts allowance", "M996L-R/V-06-626 Motor trim parts allowance", "RX (9927 option)" and
 * "EPT10-689 Power transfer parts allowance", 12 of them for 12 leaves. The SOW and SEC-L01 note 1: "Hardware remains an
 * allowance pending the approved door schedule." So these parts are bought, and their rows say allowance.
 *
 * Makers' facts: Schlage ND-Series Electrified data sheet 104999 (ND80EU electrically unlocked, fail secure; auto-detects
 * 12/24 VDC; 240 mA peak, 10 mA hold; request-to-exit switch kit N123-062, switch 2 A at 30 VDC). Von Duprin M996L
 * motorized lever trim (Allegion knowledge base: 12 or 24 VDC regulated, field-selectable fail safe or fail secure).
 * The M996L's lead colors are not published there: Red and Black stand in.
 */

/** A42's lock: A1's lock part, as Schlage's electrified cylindrical lever with its RX switch. */
const ND80EU: PartSpec = {
  ...DOOR_A1_OSDP.parts.find((part) => part.id === "LK")!,
  label: "Electrified Lever w/ RX Switch",
  nameLines: ["Electrified Lever w/", "RX Switch"],
  keyText: "Electrified Cylindrical Lever with RX Switch, Schlage ND80EU-RX, fail secure (allowance)",
  productId: "Schlage ND80EU-RX",
  byOthers: false,
  drawMa: 240,
};

/** The EPT-10 EDC buys on every electrified leaf (OWNCS: 12 for 12 leaves). */
const EPT10: PartSpec = { ...powerTransfer("PTH", 10), keyText: "Electric Power Transfer, 10 Wires, Von Duprin EPT-10 (allowance)", productId: "Von Duprin EPT-10", byOthers: false };

export const DOOR_MERCURY_ND80: TypicalSpec = {
  ...DOOR_A1_OSDP,
  code: "A42",
  title: "Door Type A42 Layout and Wiring",
  parts: DOOR_A1_OSDP.parts.map((part) => (part.id === "LK" ? ND80EU : part.id === "PTH" ? EPT10 : part)),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read switches the lock power supply's output and unlocks the lever.",
      "Egress: Free egress at all times by the inside lever. Its RX switch tells the panel's REX input that someone is leaving.",
      "Fire Alarm Condition: The fail-secure lever stays locked from the entry side. You can still exit freely.",
      "Lock: Schlage ND80EU-RX takes 12 or 24 VDC (it finds which), 240 mA peak and 10 mA to hold (ND-Series Electrified data sheet).",
      "The lever and the EPT-10 are allowances until the door hardware schedule is approved. Field verify each leaf.",
    ],
  },
};

/** A43's exit device: Von Duprin 9927 exit only with its RX switch (Von Duprin booklet p.12: Blue NO, Green C, Yellow NC). */
const EXIT_RX: PartSpec = {
  ...exitDevice({ id: "EX" }),
  keyText: "Exit Device, Exit Only, with RX Switch, Von Duprin 9927-EO (allowance)",
  productId: "Von Duprin 9927-EO with RX",
  byOthers: false,
};

/** A43's lock: the M996L motorized trim on the entry side, which locks and frees the outside lever. */
const MOTOR_TRIM: PartSpec = {
  ...DOOR_A1_OSDP.parts.find((part) => part.id === "LK")!,
  id: "LK",
  label: "Motorized Lever Trim",
  nameLines: ["Motorized", "Lever Trim"],
  keyText: "Motorized Lever Trim, Von Duprin M996L, set fail secure (allowance)",
  productId: "Von Duprin M996L-R/V",
  byOthers: false,
  face: "entry",
  terminals: [
    { name: "Trim +", lead: "Red", role: "power+" },
    { name: "Trim -", lead: "Black", role: "power-" },
  ],
  internals: [{ kind: "coil", terminals: ["Trim +", "Trim -"], caption: "Trim" }],
};

const cableOf = (id: string): CableSpec => DOOR_A1_OSDP.cables.find((cable) => cable.id === id)!;
const TRIM_L4: CableSpec = { ...cableOf("L4"), homeRoles: SUPPLY_PAIR, conductors: [{ color: "Red", to: [{ part: "LK", terminal: "Trim +" }] }, { color: "Black", to: [{ part: "LK", terminal: "Trim -" }] }] };
const RX_L2: CableSpec = {
  ...cableOf("L2"),
  conductors: [
    { color: "White", to: [{ part: "EX", terminal: "RX NO" }] },
    { color: "Green", to: [{ part: "EX", terminal: "RX C" }] },
    { color: "Red", to: [], spare: true },
    { color: "Black", to: [], spare: true },
  ],
};

export const DOOR_MERCURY_EXIT_TRIM: TypicalSpec = {
  ...DOOR_A1_OSDP,
  code: "A43",
  title: "Door Type A43 Layout and Wiring",
  parts: [...DOOR_A1_OSDP.parts.filter((part) => part.id !== "LK" && part.id !== "PTH" && part.id !== "JB"), EXIT_RX, MOTOR_TRIM, EPT10, DOOR_A1_OSDP.parts.find((part) => part.id === "JB")!],
  cables: DOOR_A1_OSDP.cables.map((cable) => (cable.id === "L4" ? TRIM_L4 : cable.id === "L2" ? RX_L2 : cable)),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read switches the lock power supply's output, and the motorized trim lets the outside lever open the door.",
      "Egress: Free egress at all times by the push bar. Its RX switch tells the panel's REX input that someone is leaving.",
      "Fire Alarm Condition: Set the trim fail secure: the outside lever stays locked, and you can still exit freely.",
      "Trim: Von Duprin M996L takes 12 or 24 VDC regulated; set fail safe or fail secure on its own switch. Red and Black stand in for its leads (not published).",
      "The exit device, trim, RX switch and EPT-10 are allowances until the door hardware schedule is approved. On a pair, each controlled leaf takes its own set.",
    ],
  },
};
