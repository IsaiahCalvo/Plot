import type { CableSpec, DoorContext, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1_OSDP } from "./door-a1.ts";
import { DOOR_MAGLOCK_SUPPLY } from "./door-verkada-maglock.ts";
import { FIRE_RELEASE, OPERATOR_BUTTON_EXCEPTION, OPERATOR_CABLES, OPERATOR_NOTES, OPERATOR_PARTS } from "./door-plain-mercury.ts";

/**
 * Pairs of doors and a maglock door with an operator on a dry-relay panel (Mercury, Lenel, AMAG), from blind test set 6:
 *
 * - B9, an electrified lock on each leaf: Galaxy package 2 cable type M, "L1, L2, L3, (2) L4, Access Control Card Reader
 *   Door with 2 Locks" (SEC-A02-P2, p.4), nine pairs on levels 3 to 5 (ACS schedules p.24 to p.29). Each lock has its
 *   own L4 home run (two lock supply outputs); one L2 is split in the box to both REX switches; the contacts are in
 *   series on L3, as Schneider's pairs draw them (550 Madison SEC-L03 B1, p.57: "L3 ... D1" from contact to contact).
 * - B10, one multipoint lock on the active leaf: 550 Madison SEC-L03 B1 and B2 (p.57), "Multipoint Lock w/ REX (By
 *   Others)" through the electric hinge, a door contact on each leaf in series. Doors SC1-22A and 1-11 (p.55).
 * - B11, a maglock door with a door operator: 550 Madison SEC-L07 E1 (p.61), "Magnetic Lock (By Others)", "Door Operator
 *   (By Others)", entry and exit "Push to Open Button (By Others)" each on D1 to the panel, the operator on its own run;
 *   "The motion sensor and the push button release the magnetic lock". Doors SC1-10B, SC1-22B, C-13A (p.55). Library
 *   B6's maglock wiring (lock supply output, motion REX and push button breaking the lock power) with A48's operator.
 */

const lands = (part: string, ...terms: string[]) => terms.map((terminal) => ({ part, terminal }));
const BASE = DOOR_A1_OSDP;
const pick = (id: string): PartSpec => BASE.parts.find((p) => p.id === id)!;
const cable = (id: string): CableSpec => BASE.cables.find((c) => c.id === id)!;
const PAIR_CTX: DoorContext = { ...(BASE.context as DoorContext), opening: "pair", widthIn: 72 };

const leafContact = (id: string, leaf: "active" | "inactive"): PartSpec => ({
  ...pick("DC"), id, leaf, keyAs: leaf === "inactive" ? "DC" : undefined,
  nameLines: ["Door Contact", leaf === "active" ? "Active Leaf" : "Inactive Leaf"],
  elevation: { fromCenterIn: leaf === "active" ? -12 : 12, ...(leaf === "active" ? { conduit: false, linkTo: "DC2" } : {}) },
});
const leafLock = (id: string, leaf: "active" | "inactive", label: string): PartSpec => ({
  ...pick("LK"), id, leaf, keyAs: leaf === "inactive" ? "LK" : undefined,
  keyText: `${label} (by others)`,
  nameLines: [label.replace(" with REX Switch", " w/"), leaf === "active" ? "REX, Active Leaf" : "REX, Inactive Leaf"],
  elevation: { fromCenterIn: leaf === "active" ? -9 : 9 },
});
const leafHinge = (id: string, leaf: "active" | "inactive"): PartSpec => ({ ...pick("PTH"), id, leaf, keyAs: leaf === "inactive" ? "PTH" : undefined });

/** L3: the active leaf's contact NO, on in series through the inactive leaf's (jumper DC C to DC2 NO in the box). */
const PAIR_L3: CableSpec = { ...cable("L3"), conductors: [{ color: "Red", to: lands("DC", "NO") }, { color: "Black", to: lands("DC2", "C") }] };
const CONTACTS_IN_SERIES = [{ a: { part: "DC", terminal: "C" }, b: { part: "DC2", terminal: "NO" }, atSplice: true, dots: [true, false] as [boolean, boolean] }];

/** The inactive leaf's REX run from the box through its own hinge, spliced to L2 White and Green. */
const L2B: CableSpec = {
  ...cable("L2"), id: "L2b", inBox: true, via: ["PTH2"], label: undefined, home: undefined, homeRoles: undefined,
  conductors: [{ color: "White", to: lands("LK2", "REX NO") }, { color: "Green", to: lands("LK2", "REX C") }],
} as CableSpec;
/** The inactive leaf's own lock home run (Galaxy type M: "(2) L4"). */
const L4B: CableSpec = {
  ...cable("L4"), id: "L4b", label: "LU-D-xx-yy-2", via: ["PTH2"], fireRelease: FIRE_RELEASE,
  conductors: [{ color: "Red", to: lands("LK2", "Lock +") }, { color: "Black", to: lands("LK2", "Lock -") }],
};

const PAIR_NOTES_TAIL = [
  "Door Contacts: One on the frame head over each leaf, in series on L3. The door input reads closed only while both leaves are shut.",
  FIRE_RELEASE,
];

export const DOOR_PAIR_TWO_LOCKS: TypicalSpec = {
  ...BASE,
  code: "B9",
  title: "Door Type B9 Layout and Wiring",
  context: PAIR_CTX,
  parts: [
    leafContact("DC", "active"), leafContact("DC2", "inactive"), pick("CR"),
    leafLock("LK", "active", "Electrified Mortise Lock with REX Switch"), leafLock("LK2", "inactive", "Electrified Mortise Lock with REX Switch"),
    leafHinge("PTH", "active"), leafHinge("PTH2", "inactive"), pick("JB"),
  ],
  cables: [cable("L1"), PAIR_L3, { ...cable("L4"), fireRelease: FIRE_RELEASE }, cable("L2"), L4B, L2B],
  jumpers: CONTACTS_IN_SERIES,
  boxSplices: [
    { y: 120, ends: [{ cable: "L2", color: "White" }, { cable: "L2b", color: "White", dot: false }] },
    { y: 126, ends: [{ cable: "L2", color: "Green" }, { cable: "L2b", color: "Green", dot: false }] },
  ],
  deviceOrder: ["CR", "LK", "LK2", "PTH", "PTH2", "DC", "DC2"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read releases both electrified locks and allows entry.",
      "Egress: Free egress at all times by either leaf. Each lock's built-in REX switch tells the panel's REX input; the two switches are spliced in parallel on L2 White and Green.",
      "Fire Alarm Condition: The fail-safe locks let the door open both ways. Fail-secure locks allow free egress and no ingress.",
      "Locks: Each lock runs through its own power transfer hinge on its own L4 to its own lock supply output. Trigger both outputs from the panel's one lock relay.",
      ...PAIR_NOTES_TAIL,
    ],
  },
};

export const DOOR_PAIR_MULTIPOINT: TypicalSpec = {
  ...BASE,
  code: "B10",
  title: "Door Type B10 Layout and Wiring",
  context: PAIR_CTX,
  parts: [
    leafContact("DC", "active"), leafContact("DC2", "inactive"), pick("CR"),
    { ...leafLock("LK", "active", "Multipoint Lock with REX Switch"), nameLines: ["Multipoint Lock w/", "REX Switch"] },
    leafHinge("PTH", "active"), pick("JB"),
  ],
  cables: [cable("L1"), PAIR_L3, { ...cable("L4"), fireRelease: FIRE_RELEASE }, cable("L2")],
  jumpers: CONTACTS_IN_SERIES,
  deviceOrder: ["CR", "LK", "PTH", "DC", "DC2"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: A valid card read releases the electrified multipoint lock and allows entry.",
      "Egress: Free egress at all times. The multipoint lock's built-in REX switch tells the panel.",
      "Fire Alarm Condition: The fail-safe lock lets the door open both ways. A fail-secure lock allows free egress and no ingress.",
      "Lock: One multipoint lock on the active leaf throws the inactive leaf's top and bottom bolts too. It runs through the power transfer hinge on L4 and L2.",
      ...PAIR_NOTES_TAIL,
    ],
  },
};

const B6 = DOOR_MAGLOCK_SUPPLY;
const [b6In, b6Out, b6Fire, ...b6Rest] = B6.notes!.paragraphs;

export const DOOR_MAGLOCK_OPERATOR: TypicalSpec = {
  ...B6,
  code: "B11",
  title: "Door Type B11 Layout and Wiring",
  parts: [...B6.parts, ...OPERATOR_PARTS],
  cables: [...B6.cables, ...OPERATOR_CABLES],
  deviceOrder: [...(B6.deviceOrder ?? B6.parts.filter((p) => p.kind !== "junctionBox").map((p) => p.id)), "PBN", "PBX", "OP"],
  circuitExceptions: [...(B6.circuitExceptions ?? []), OPERATOR_BUTTON_EXCEPTION],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      `${b6In} The entry push-to-open button then opens the door with the operator.`,
      `${b6Out} The exit push-to-open button opens the door with the operator.`,
      `${b6Fire} The operator stays on its own fire alarm wiring (by others).`,
      ...b6Rest,
      ...OPERATOR_NOTES,
    ],
  },
};
