import type { CableSpec, DoorContext, PartSpec, TypicalSpec } from "../types.ts";
import { junctionBox } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { DOOR_VERKADA_STRIKE } from "./door-verkada.ts";
import { controllerTerminations, sensorPowerNote, SHIELD_NOTE, VERKADA_DOOR_CONTACT, VK_L3 } from "./door-verkada-parts.ts";

/**
 * A15: A6 on a pair of doors, a door contact on each leaf (Davion, Nov 10 content check: EDC's Visio marks
 * "2 X DPI" at four double doors, and its calculator buys the second contact for each). The two contacts
 * are in series on the controller's one DPI input, so the loop is closed only while both leaves are shut:
 * Verkada's DPI is a dry contact the controller expects normally closed ("Wire a Door to an Access
 * Controller", help.verkada.com, read 2026-11-10), and a series loop is how I9 puts two leaves on one alarm
 * zone. One input cannot tell which leaf opened. The reader, strike and REX are A6's.
 */
const leafContact = (id: string, leaf: "active" | "inactive"): PartSpec => ({
  ...VERKADA_DOOR_CONTACT, id, leaf,
  nameLines: ["Door Contact", `${leaf === "active" ? "Active" : "Inactive"} Leaf`],
});

const [a6L1, , a6L4, a6L2] = DOOR_VERKADA_STRIKE.cables;

/** L3: Red to the active leaf's contact, on through the inactive leaf's, Black back to the GND beside DPI. */
const DOUBLE_L3: CableSpec = {
  ...VK_L3,
  conductors: [
    { color: "Red", to: [{ part: "DC", terminal: "C" }] },
    { color: "Black", to: [{ part: "DC2", terminal: "NC" }] },
  ],
};

const A15_CABLES: CableSpec[] = [a6L1!, DOUBLE_L3, a6L4!, a6L2!];

export const DOOR_VERKADA_DOUBLE: TypicalSpec = {
  ...DOOR_VERKADA_STRIKE,
  code: "A15",
  title: "Door Type A15 Layout and Wiring",
  context: { ...(DOOR_CTX as DoorContext), opening: "pair", widthIn: 72 },
  parts: [
    { ...leafContact("DC", "active"), elevation: { fromCenterIn: -12, conduit: false, linkTo: "DC2" } },
    { ...leafContact("DC2", "inactive"), keyAs: "DC", elevation: { fromCenterIn: 12 } },
    ...DOOR_VERKADA_STRIKE.parts.filter((part) => part.id !== "DC" && part.kind !== "junctionBox"),
    junctionBox(),
  ],
  cables: A15_CABLES,
  // The loop goes on from the active leaf's contact to the inactive leaf's, spliced in the box.
  jumpers: [{ a: { part: "DC", terminal: "NC" }, b: { part: "DC2", terminal: "C" }, atSplice: true, dots: [true, false] }],
  deviceOrder: ["CR", "REX", "ES", "DC", "DC2"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read on the Verkada reader energizes the controller's door relay and releases the electric strike on the active leaf.",
      "Egress: Free egress at all times by mechanical hardware. REX motion sensor provides request-to-exit signal to the controller's REX1 input.",
      "Fire Alarm Condition: Fail-secure strike stays locked from the entry side; people can always leave from the inside.",
      controllerTerminations(A15_CABLES),
      "Door Contacts: One on the frame head over each leaf, in series on L3. Red goes to the active leaf's contact; its other lead is spliced in the junction box to the inactive leaf's contact; Black comes back from that contact. The DPI reads closed only while both leaves are shut, and cannot tell which leaf opened.",
      sensorPowerNote("With no power, the sensor reads as motion all the time, so REX1 stays on and the REX stops working."),
      SHIELD_NOTE,
    ],
  },
};
