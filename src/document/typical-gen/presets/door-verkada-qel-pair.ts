import type { CableSpec, DoorContext, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { DOOR_VERKADA_QEL } from "./door-verkada.ts";
import { controllerTerminations, SHIELD_NOTE, VERKADA_DOOR_CONTACT, VK_L3 } from "./door-verkada-parts.ts";

/**
 * A36: library A28 on a pair of doors (Denville schools, hub job 156 gap 1: four existing exterior pairs with vertical
 * rod exit devices, built as single-leaf A28). A QEL exit device and its EPT-10 on each leaf, a door contact over each
 * leaf in series on DPI (as A15 and A32 do). Both QELs are on the one door relay, spliced in the box, and both RX
 * switches in parallel on REX1, so a push on either bar signals the controller.
 *
 * Von Duprin Electrical Options booklet: QEL 24 VDC, 1.0 A inrush, 0.14 A holding; the PS914 with a 900-2RS board in
 * switched by the door relay powers them (component-primer.md, "Local power supply for latch retraction").
 */

const parts = DOOR_VERKADA_QEL.parts;
const pick = (id: string): PartSpec => parts.find((p) => p.id === id)!;

const leafContact = (id: string, leaf: "active" | "inactive"): PartSpec => ({
  ...VERKADA_DOOR_CONTACT, id, leaf,
  nameLines: ["Door Contact", `${leaf === "active" ? "Active" : "Inactive"} Leaf`],
});

const qel = (id: string, leaf: "active" | "inactive"): PartSpec => ({
  ...pick("LK"), id, leaf,
  nameLines: ["Exit Device w/", leaf === "active" ? "QEL and RX Switch" : "QEL and RX, Inactive"],
});

const ept10 = (id: string, leaf: "active" | "inactive"): PartSpec => ({ ...pick("PTH"), id, leaf });

const [l1, , l4, l2] = DOOR_VERKADA_QEL.cables;
const PAIR_L3: CableSpec = { ...VK_L3, conductors: [{ color: "Red", to: [{ part: "DC", terminal: "C" }] }, { color: "Black", to: [{ part: "DC2", terminal: "NC" }] }] };

/** The inactive leaf's run from the box through its own EPT-10, spliced to the active leaf's cable. */
const leafRun = (base: CableSpec, id: string): CableSpec => ({
  ...base,
  id,
  inBox: true,
  via: ["PTH2"],
  label: undefined,
  home: undefined,
  homeTerminals: undefined,
  homeRatings: undefined,
  homeRoles: undefined,
  conductors: base.conductors.map((k) => ({ ...k, to: k.to.map((to) => (to.part === "LK" ? { ...to, part: "LK2" } : to)) })),
} as CableSpec);

const A36_CABLES: CableSpec[] = [l1!, PAIR_L3, l4!, l2!, leafRun(l4!, "L4b"), leafRun(l2!, "L2b")];

export const DOOR_VERKADA_QEL_PAIR: TypicalSpec = {
  ...DOOR_VERKADA_QEL,
  code: "A36",
  title: "Door Type A36 Layout and Wiring",
  context: { ...(DOOR_CTX as DoorContext), opening: "pair", widthIn: 72 },
  parts: [
    { ...leafContact("DC", "active"), elevation: { fromCenterIn: -12, conduit: false, linkTo: "DC2" } },
    { ...leafContact("DC2", "inactive"), keyAs: "DC", elevation: { fromCenterIn: 12 } },
    pick("CR"),
    { ...qel("LK", "active"), elevation: { fromCenterIn: -18 } },
    { ...qel("LK2", "inactive"), keyAs: "LK", elevation: { fromCenterIn: 18 } },
    ept10("PTH", "active"),
    { ...ept10("PTH2", "inactive"), keyAs: "PTH" },
    pick("JB"),
  ],
  cables: A36_CABLES,
  jumpers: [
    { a: { part: "DC", terminal: "NC" }, b: { part: "DC2", terminal: "C" }, atSplice: true, dots: [true, false] },
  ],
  boxSplices: [
    { y: 108, ends: [{ cable: "L4", color: "Red" }, { cable: "L4b", color: "Red", dot: false }] },
    { y: 114, ends: [{ cable: "L4", color: "Black" }, { cable: "L4b", color: "Black", dot: false }] },
    { y: 120, ends: [{ cable: "L2", color: "White" }, { cable: "L2b", color: "White", dot: false }] },
    { y: 126, ends: [{ cable: "L2", color: "Green" }, { cable: "L2b", color: "Green", dot: false }] },
  ],
  deviceOrder: ["CR", "LK", "LK2", "PTH", "PTH2", "DC", "DC2"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader energizes the controller's door relay, which retracts the latches of both exit devices.",
      "Egress: Free egress at all times by either push bar. Each exit device's RX switch provides request-to-exit signal to the controller's REX1 input.",
      "Fire Alarm Condition: Fail-secure: the latches stay out from the entry side; people can always leave from the inside.",
      controllerTerminations(A36_CABLES),
      "QELs: Each exit device runs through its own EPT-10 to the junction box, where the two QELs are spliced in parallel on L4 and the two RX switches in parallel on L2 White and Green. L2 Red and Black are spare.",
      "Power: Each QEL takes 24 VDC, 1.0 A inrush and 0.14 A holding, so two pull 2.0 A at once, more than any Verkada lock output gives. Power both from a Von Duprin PS914 with a 900-2RS (by others), switched by the door relay set to dry.",
      "Door Contacts: One on the frame head over each leaf, in series on L3. The DPI reads closed only while both leaves are shut.",
      SHIELD_NOTE,
    ],
  },
};
