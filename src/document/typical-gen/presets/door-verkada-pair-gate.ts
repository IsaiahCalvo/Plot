import type { CableSpec, DoorContext, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { DOOR_VERKADA_MAGLOCK } from "./door-verkada-maglock.ts";
import { DOOR_VERKADA_MORTISE } from "./door-verkada.ts";
import { ELECTRIC_STRIKE, exitDevice, powerTransfer } from "./hardware-locks.ts";
import { controllerTerminations, sensorPowerNote, SHIELD_NOTE, VERKADA_DOOR_CONTACT, VK_FIRE_RELEASE, VK_L3, vkLock } from "./door-verkada-parts.ts";

/**
 * B8: B5 on a pair of doors (Guardian Moonachie, hub job 137 gap 3: the main entrance pair took B7, the generic
 * lock-supply pair with an OSDP reader and TBD parts). A Securitron M62 on each leaf, both wet on the controller's
 * door relay (NC and COM), spliced + to + and − to − beside the locks: two M62s draw 500 mA at 12 V or 300 mA at
 * 24 V (M62 instructions 500-10420, 250 mA / 150 mA each), inside the AC12 and AC42 wet output (700 mA at 12 V,
 * 350 mA at 24 V) and the AC62's (1 A / 0.5 A). A door contact on each leaf, in series on DPI, as A15. The motion
 * sensor's relay 2 and the push button still break the locks' power in the junction box, so either drops both.
 */
const leafContact = (id: string, leaf: "active" | "inactive"): PartSpec => ({
  ...VERKADA_DOOR_CONTACT, id, leaf,
  nameLines: ["Door Contact", `${leaf === "active" ? "Active" : "Inactive"} Leaf`],
});

/** L3: Red to the active leaf's contact, on through the inactive leaf's, Black back to the GND beside DPI. */
const PAIR_L3: CableSpec = {
  ...VK_L3,
  conductors: [
    { color: "Red", to: [{ part: "DC", terminal: "C" }] },
    { color: "Black", to: [{ part: "DC2", terminal: "NC" }] },
  ],
};

const B8_CABLES: CableSpec[] = DOOR_VERKADA_MAGLOCK.cables.map((cable) => (cable.id === "L3" ? PAIR_L3 : cable));

export const DOOR_VERKADA_MAGLOCK_PAIR: TypicalSpec = {
  ...DOOR_VERKADA_MAGLOCK,
  code: "B8",
  title: "Door Type B8 Layout and Wiring",
  context: { ...(DOOR_CTX as DoorContext), opening: "pair", widthIn: 72 },
  parts: DOOR_VERKADA_MAGLOCK.parts.flatMap((part): PartSpec[] => {
    if (part.kind === "maglock") {
      return [
        { ...part, leaf: "active", nameLines: ["Magnetic Lock", "Active Leaf"], drawMa: 250, elevation: { fromCenterIn: 9 } },
        { ...part, id: "ML2", leaf: "inactive", keyAs: "ML", nameLines: ["Magnetic Lock", "Inactive Leaf"], drawMa: 250, elevation: { fromCenterIn: -9 } },
      ];
    }
    if (part.id === "DC") {
      return [
        { ...leafContact("DC", "active"), elevation: { fromCenterIn: 24, conduit: false, linkTo: "DC2" } },
        { ...leafContact("DC2", "inactive"), keyAs: "DC", elevation: { fromCenterIn: -24 } },
      ];
    }
    return [part];
  }),
  cables: B8_CABLES,
  jumpers: [
    // The inactive leaf's lock takes its leads from the active leaf's, + to + and − to −, beside the locks.
    { a: { part: "ML", terminal: "Lock +" }, b: { part: "ML2", terminal: "Lock +" } },
    { a: { part: "ML", terminal: "Lock -" }, b: { part: "ML2", terminal: "Lock -" } },
    // The DPI loop goes on from the active leaf's contact to the inactive leaf's, spliced in the box.
    { a: { part: "DC", terminal: "NC" }, b: { part: "DC2", terminal: "C" }, atSplice: true, dots: [true, false] },
  ],
  layout: { columnGap: 10, keysAt: [250, 71.37], keysWidth: 140 },
  deviceOrder: ["CR", "REX", "PB", "ML", "ML2", "DC", "DC2"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader opens the controller's door relay and releases both magnetic locks.",
      "Egress: Request-to-exit motion sensor and/or request-to-exit push button break power to both magnetic locks directly, provide request-to-exit signal to the controller's REX1 input and allow egress.",
      "Fire Alarm Condition: The fire alarm cuts the magnetic locks' power, so both leaves are free both ways. " + VK_FIRE_RELEASE,
      controllerTerminations(B8_CABLES),
      "Magnetic Locks: One on the frame head over each leaf, both on L4, spliced + to + and − to −. Two Securitron M62s draw 500 mA at 12 V or 300 mA at 24 V, inside the controller's wet lock output (AC12, AC42: 700 mA at 12 V, 350 mA at 24 V). Heavier locks go on a lock power supply, the door's lock voltage switch set to None.",
      "Door Contacts: One on the frame head over each leaf, in series on L3. The DPI reads closed only while both leaves are shut.",
      sensorPowerNote("With no power, the sensor reads as motion all the time, so the magnetic locks stay released."),
      SHIELD_NOTE,
    ],
  },
};

/**
 * A30: a pedestrian gate with a rim strike and a panic bar (Guardian Moonachie, hub job 137 gap 4: the yard gates took
 * A6, whose REX motion sensor does not belong on an outdoor gate with a push bar). The fail-secure rim strike sits on
 * the latch post, wet on the door relay (NO and COM) as A6's strike; the panic bar's RX switch tells REX1 over L2,
 * Green/White through a Von Duprin EPT-2 (the booklet's transfer for two device wires), Red/Black spare, as A7.
 */
const RIM_STRIKE: PartSpec = { ...ELECTRIC_STRIKE, keyText: "Electric Strike for Rim Exit Device, fail-secure", productId: "Electric rim strike, fail-secure (by others)" };
const PANIC_BAR: PartSpec = {
  ...exitDevice({ id: "LK" }),
  keyText: "Rim Exit Device (Panic Bar) with RX Switch",
  productId: "Rim exit device with RX switch (by others)",
};
const EPT2: PartSpec = { ...powerTransfer("PTH", 2), keyText: "Von Duprin, Electric Power Transfer, 2 Wires, EPT-2", productId: "Von Duprin EPT-2", byOthers: false, mount: { heightIn: 40, ref: "floor" } };

const [a7L1, a7L3, , a7L2] = DOOR_VERKADA_MORTISE.cables;
const A30_CABLES: CableSpec[] = [
  a7L1!,
  a7L3!,
  vkLock("ES", "+", "-", false),
  {
    ...a7L2!,
    conductors: a7L2!.conductors.map((k) => ({ ...k, to: k.to.map((to) => (to.part !== "LK" ? to : { ...to, terminal: to.terminal === "REX NO" ? "RX NO" : "RX C" })) })),
  },
];

export const DOOR_VERKADA_RIM_GATE: TypicalSpec = {
  ...DOOR_VERKADA_MORTISE,
  code: "A30",
  title: "Door Type A30 Layout and Wiring",
  parts: DOOR_VERKADA_MORTISE.parts.flatMap((part) => (part.id === "LK" ? [PANIC_BAR, RIM_STRIKE] : part.id === "PTH" ? [EPT2] : [part])),
  cables: A30_CABLES,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader energizes the controller's door relay and releases the rim strike.",
      "Egress: Free egress at all times by the panic bar. The panic bar's RX switch provides request-to-exit signal to the controller's REX1 input.",
      "Fire Alarm Condition: Fail-secure strike stays locked from the entry side; people can always leave by the panic bar.",
      controllerTerminations(A30_CABLES),
      "Gate: The panic bar's RX switch (order it with the bar from the gate vendor) runs to the EPT-2 on the hinge post. Where the gate frame has no room for the EPT-2, an armored door loop (by others) carries L2 across the hinge. Outdoor runs in rated conduit; reader and contact rated for outdoor use.",
      SHIELD_NOTE,
    ],
  },
};
