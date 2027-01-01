import type { CableSpec, DoorContext, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { DOOR_STRIKE } from "./door-strike.ts";
import { DOOR_VERKADA_MORTISE } from "./door-verkada.ts";
import { ELECTRIC_STRIKE, exitDevice, powerTransfer } from "./hardware-locks.ts";
import { controllerTerminations, SHIELD_NOTE, VERKADA_DOOR_CONTACT, VK_L1, VK_L3, vkLock } from "./door-verkada-parts.ts";
import { GRI_4400A, SCHLAGE_MT11 } from "./library-parts-nov14.ts";

/**
 * HES 9500 surface electric strike for rim exit devices (HES 9400/9500/9600 installation instructions, see
 * docs/reference/products/door-hardware-common.md): 12 or 24 VDC, continuous duty, two pigtails, fail secure as
 * shipped. EDC supplies it (Meadowbrook, hub job 167 gap 4; OCVTS Jackson, hub job 168 gap 2).
 */
export const HES_9500: PartSpec = {
  ...ELECTRIC_STRIKE,
  label: "Electric Strike, Rim",
  nameLines: ["Electric Strike", "(HES 9500)"],
  keyText: "HES, Surface Electric Strike for Rim Exit Device, 12/24 VDC, fail-secure, 9500",
  productId: "HES 9500",
  byOthers: false,
  drawMa: 450,
};

/** A rim exit device with its RX switch, by the door hardware supplier. */
const rimExit = (id: string, leaf?: "active" | "inactive"): PartSpec => ({
  ...exitDevice({ id, ...(leaf ? { leaf } : {}) }),
  label: "Rim Exit Device w/ RX Switch",
  nameLines: ["Rim Exit Device w/", leaf === "inactive" ? "RX Switch, Inactive" : "RX Switch"],
  keyText: "Rim Exit Device with RX Switch (by others)",
  productId: "Rim exit device with RX switch (by others)",
});

/** Von Duprin EPT-2: the booklet's transfer for two device wires (the RX switch's NO and C). */
const ept2 = (id: string, leaf?: "active" | "inactive"): PartSpec => ({
  ...powerTransfer(id, 2, leaf),
  keyText: "Von Duprin, Electric Power Transfer, 2 Wires, EPT-2",
  productId: "Von Duprin EPT-2",
  byOthers: false,
  mount: { heightIn: 40, ref: "floor" },
});

/** The REX pair on L2: White to RX NO, Green to RX C; Red and Black spare. */
const rxL2 = (base: CableSpec, part: string): CableSpec => ({
  ...base,
  conductors: base.conductors.map((k) =>
    k.color === "White" ? { color: "White", to: [{ part, terminal: "RX NO" }] }
      : k.color === "Green" ? { color: "Green", to: [{ part, terminal: "RX C" }] }
        : { color: k.color, to: [], spare: true }),
});

const leafContact = (id: string, leaf: "active" | "inactive"): PartSpec => ({
  ...VERKADA_DOOR_CONTACT, id, leaf,
  nameLines: ["Door Contact", `${leaf === "active" ? "Active" : "Inactive"} Leaf`],
});

const [a7L1, , , a7L2] = DOOR_VERKADA_MORTISE.cables;
const PAIR_L3: CableSpec = { ...VK_L3, conductors: [{ color: "Red", to: [{ part: "DC", terminal: "C" }] }, { color: "Black", to: [{ part: "DC2", terminal: "NC" }] }] };
const A32_L2: CableSpec = { ...rxL2(a7L2!, "EX"), via: ["PTH"] };
/** The inactive leaf's RX switch: White and Green spliced to L2's in the box, through its own EPT-2. */
const A32_L2B: CableSpec = { ...rxL2(a7L2!, "EX2"), id: "L2b", inBox: true, via: ["PTH2"], label: undefined, home: undefined, homeTerminals: undefined, homeRatings: undefined } as CableSpec;
const A32_CABLES: CableSpec[] = [a7L1!, PAIR_L3, vkLock("ES", "+", "-", false), A32_L2, A32_L2B];

/**
 * A32: a Verkada pair of doors with a rim exit device on each leaf, a removable mullion between them and an HES 9500
 * on the mullion for the active leaf, no REX motion sensor (Meadowbrook ES, hub job 167 gap 4: EDC's door on all six;
 * A15 added a DS160 to each and overloaded the AC42's 12 V AUX). Each bar's RX switch reaches the box through its own
 * EPT-2; the two are in parallel on REX1, so pushing either bar tells the controller before its leaf opens. The
 * contacts are A15's, in series on DPI.
 */
export const DOOR_VERKADA_RIM_PAIR: TypicalSpec = {
  ...DOOR_VERKADA_MORTISE,
  code: "A32",
  title: "Door Type A32 Layout and Wiring",
  context: { ...(DOOR_CTX as DoorContext), opening: "pair", widthIn: 72 },
  parts: [
    { ...leafContact("DC", "active"), elevation: { fromCenterIn: -12, conduit: false, linkTo: "DC2" } },
    { ...leafContact("DC2", "inactive"), keyAs: "DC", elevation: { fromCenterIn: 12 } },
    ...DOOR_VERKADA_MORTISE.parts.filter((part) => part.id === "CR"),
    { ...rimExit("EX", "active"), elevation: { fromCenterIn: -18 } },
    { ...rimExit("EX2", "inactive"), keyAs: "EX", elevation: { fromCenterIn: 18 } },
    { ...HES_9500, slot: "latchJamb", elevation: { fromCenterIn: -1 } },
    {
      id: "MUL", kind: "other", label: "Removable Mullion", nameLines: ["Removable Mullion,", "Quick Disconnect"],
      keyText: "Removable Mullion, Quick Disconnect (by others)", productId: "Removable mullion, quick disconnect (by others)",
      byOthers: true, size: { w: 2, h: 84, d: 2 }, mount: { heightIn: 0, ref: "floor" }, slot: "latchJamb", face: "exit", terminals: [],
    },
    ept2("PTH", "active"),
    { ...ept2("PTH2", "inactive"), keyAs: "PTH" },
    junctionBox(),
  ],
  cables: A32_CABLES,
  jumpers: [
    { a: { part: "DC", terminal: "NC" }, b: { part: "DC2", terminal: "C" }, atSplice: true, dots: [true, false] },
  ],
  // The inactive leaf's RX switch in parallel with the active leaf's, spliced in the box.
  boxSplices: [
    { y: 120, ends: [{ cable: "L2", color: "White" }, { cable: "L2b", color: "White", dot: false }] },
    { y: 126, ends: [{ cable: "L2", color: "Green" }, { cable: "L2b", color: "Green", dot: false }] },
  ],
  deviceOrder: ["CR", "EX", "EX2", "ES", "MUL", "PTH", "PTH2", "DC", "DC2"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader energizes the controller's door relay and releases the strike on the mullion for the active leaf.",
      "Egress: Free egress at all times by either exit device. Each exit device's RX switch provides request-to-exit signal to the controller's REX1 input.",
      "Fire Alarm Condition: Fail-secure strike stays locked from the entry side; people can always leave by the exit devices.",
      controllerTerminations(A32_CABLES),
      "RX Switches: Each exit device's RX switch runs through its own EPT-2 to the junction box, where the two are spliced in parallel on L2 White and Green. Red and Black are spare.",
      "Strike: The HES 9500 mounts on the removable mullion. Leave enough slack in L4 at the mullion's quick disconnect to take the mullion out.",
      "Door Contacts: One on the frame head over each leaf, in series on L3. The DPI reads closed only while both leaves are shut.",
      SHIELD_NOTE,
    ],
  },
};

/** L3 for GRI's 4400A: its NO and C, closed while the door is shut, supervised as A5's contact. */
const [a5L1, a5L3, a5L4, a5L2] = DOOR_STRIKE.cables;
const A33_L3: CableSpec = {
  ...a5L3!,
  conductors: [
    { color: "Red", to: [{ part: "DC", terminal: "NO" }], resistor: { ohms: 1000, mode: "series" } },
    { color: "Black", to: [{ part: "DC", terminal: "C" }], resistor: { ohms: 1000, mode: "parallel", across: "NO" } },
  ],
};
/** The MT11 on the panel's own OSDP reader port: the AD34's four leads, no Verkada landings. */
const { homeTerminals: _t, homeRatings: _r, ...A33_L1 } = VK_L1;
const A33_CABLES: CableSpec[] = [{ ...A33_L1, home: a5L1!.home }, A33_L3, { ...a5L4!, homeRoles: SUPPLY_PAIR }, { ...rxL2(a5L2!, "EX"), via: ["PTH"] }];

/**
 * A33: a card reader door on a dry-relay panel (Mercury, i-PRO MonitorCast) with a rim exit device and an HES 9500,
 * no REX motion sensor (OCVTS Jackson, hub job 168 gaps 1 and 2: A5 printed reader, contact and REX motion TBD and
 * bought seven motions EDC does not list). Schlage MT11 mullion reader, GRI 4400A contact, the bar's RX switch through
 * an EPT-2 to the panel's REX input, the strike on the lock power supply switched by the panel's door relay.
 */
export const DOOR_RIM_STRIKE: TypicalSpec = {
  ...DOOR_STRIKE,
  code: "A33",
  title: "Door Type A33 Layout and Wiring",
  context: DOOR_A1.context,
  parts: [
    { ...GRI_4400A, id: "DC", mount: { heightIn: 1, ref: "frameTop" }, slot: "frameHead", face: "exit", boxNote: "When the door is closed" },
    { ...SCHLAGE_MT11, id: "CR" },
    { ...rimExit("EX"), elevation: { fromCenterIn: 6 } },
    HES_9500,
    ept2("PTH"),
    junctionBox(),
  ],
  cables: A33_CABLES,
  deviceOrder: ["CR", "EX", "ES", "PTH", "DC"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read switches the lock power supply's output and releases the strike.",
      "Egress: Free egress at all times by the exit device. Its RX switch provides request-to-exit signal to the panel's REX input.",
      "Fire Alarm Condition: Fail-secure strike stays locked from the entry side; people can always leave by the exit device.",
      "RX Switch: The exit device's RX switch runs through the EPT-2 to the junction box, on L2 White and Green. Red and Black are spare.",
    ],
  },
};
