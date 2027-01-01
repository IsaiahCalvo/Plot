import type { TypicalSpec } from "../types.ts";
import { DOOR_STRIKE } from "./door-strike.ts";
import { DOOR_CONTACT, junctionBox } from "./door-a1.ts";
import { DOOR_MONITOR_E1 } from "./door-monitor-e1.ts";

/**
 * A51, a locked door with an electric strike and no reader, on a dry-relay panel (Mercury, Lenel, AMAG). The engineer's
 * AC2 on St. Joseph Public Schools' bid set (T402, "Door w/ Electric Strike" elevation and "Door w/ Electric Hardware
 * Riser"): a door position sensor on input 1-1, the strike or retractor (Von Duprin 6000 Series) on output 1-1 through
 * the lock supply, no reader and no REX; "Electric strike allows door to be (un)locked via software" (functional
 * description). Blind test set 7 job 04 built it from A46 by hand: the BOM printed TBD for the strike and Issue said it
 * had no voltage. Von Duprin 6000 Series: 12 or 24 VDC, continuous duty, field selectable (Von Duprin 6000 Series
 * electric strike data sheet). Library A5's strike door with its reader and REX taken off.
 */
export const DOOR_STRIKE_ONLY: TypicalSpec = {
  ...DOOR_STRIKE,
  code: "A51",
  title: "Door Type A51 Layout and Wiring",
  parts: DOOR_STRIKE.parts
    .filter((part) => part.id !== "CR" && part.id !== "REX")
    .map((part) => (part.id === "ES"
      ? { ...part, label: "Electric Strike", keyText: "Von Duprin, Electric Strike, 12/24 VDC, fail-secure, 6000 Series", productId: "Von Duprin 6000 Series", byOthers: false }
      : part)),
  cables: DOOR_STRIKE.cables.filter((cable) => cable.id === "L3" || cable.id === "L4"),
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: No reader. The panel unlocks the strike from the access control software or on a schedule; set this up with the owner before you install it.",
      "Egress: Free egress at all times by the door's mechanical hardware. The door contact reports door open, held open and forced open.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side; people can always leave from the inside.",
      "Panel: Set up the door with no reader. L3 to the door input, L4 Red and Black to a lock supply output that the panel's lock relay switches.",
    ],
  },
};


/**
 * E4, a local door alarm: a sounder with its own keyswitch in a 2-gang box beside the door, on the door's contact, that
 * reports to the access control panel. The engineer's iLDA on Yonkers Community School 35's conformed set (SE-705
 * p.24, "Intelligent Local Door Alarm", 9 to 32 VAC/VDC, 2-gang box 1/2 in deep, 95 or 105 dB, an access delay that
 * shunts it; "D" cable, 8 conductors, from the panel's termination box: power from lock power, ALARM and BYPASS to two
 * inputs, SHUNT/SILENCE from a relay output; SE-100 p.2 puts one on each in/out exterior door). Blind test set 7 job 02
 * gave those doors a contact only (E1). The cable is D2, 22 AWG 8 conductors (cable-types.ts).
 */
const DOOR_ALARM = {
  id: "DA",
  kind: "other" as const,
  label: "Local Door Alarm",
  nameLines: ["Local Door", "Alarm"],
  keyText: "Local Door Alarm, Sounder and Keyswitch, 12/24 VDC, 2-Gang Box",
  productId: "Local door alarm, 12/24 VDC (iLDA or equal)",
  byOthers: false,
  size: { w: 4.6, h: 4.6, d: 1.5 },
  mount: { heightIn: 48, ref: "floor" as const },
  slot: "wallLatch" as const,
  face: "exit" as const,
  showAllTerminals: true,
  terminals: [
    { name: "+", text: "+12/24 VDC", role: "power+" as const },
    { name: "-", text: "−12/24 VDC", role: "power-" as const },
    { name: "DC", text: "Door Contact In", role: "signal" as const },
    { name: "DC Com", text: "Door Contact Common", role: "signal" as const },
    { name: "Alarm NO", text: "Alarm NO", role: "relayNO" as const, contact: "Alarm" },
    { name: "Alarm C", text: "Alarm C", role: "relayC" as const, contact: "Alarm" },
    { name: "Bypass NO", text: "Bypass NO", role: "relayNO" as const, contact: "Bypass" },
    { name: "Bypass C", text: "Bypass C", role: "relayC" as const, contact: "Bypass" },
    { name: "Shunt", text: "Shunt/Silence In", role: "signal" as const },
    { name: "Shunt Com", text: "Shunt Common", role: "signal" as const },
  ],
};

export const DOOR_LOCAL_ALARM: TypicalSpec = {
  ...DOOR_MONITOR_E1,
  code: "E4",
  title: "Door Type E4 Layout and Wiring",
  parts: [
    { ...DOOR_CONTACT, mount: { heightIn: -0.3, ref: "frameTop" }, elevation: { fromLatchIn: 9 } },
    DOOR_ALARM,
    junctionBox(),
  ],
  cables: [
    {
      id: "D2", code: "D2", label: "DA-D-xx-yy", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: [{ part: "DA", terminal: "+" }] },
        { color: "Black", to: [{ part: "DA", terminal: "-" }] },
        { color: "Green", to: [{ part: "DA", terminal: "Alarm NO" }] },
        { color: "White", to: [{ part: "DA", terminal: "Alarm C" }] },
        { color: "Yellow", to: [{ part: "DA", terminal: "Bypass NO" }] },
        { color: "Orange", to: [{ part: "DA", terminal: "Bypass C" }] },
        { color: "Blue", to: [{ part: "DA", terminal: "Shunt" }] },
        { color: "Brown", to: [{ part: "DA", terminal: "Shunt Com" }] },
      ],
    },
  ],
  // The contact wires straight to the alarm's own door contact input at the door, as the engineer's wiring diagram
  // shows it: no run of its own to the panel.
  jumpers: [
    { a: { part: "DC", terminal: "NC" }, b: { part: "DA", terminal: "DC" } },
    { a: { part: "DC", terminal: "C" }, b: { part: "DA", terminal: "DC Com" } },
  ],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: No card reader and no electric lock.",
      "Egress: Free egress at all times. Opening the door sounds the alarm at the door unless its keyswitch or the panel's shunt bypasses it, and the alarm relay tells the panel.",
      "Fire Alarm Condition: No lock; a fire alarm changes nothing at this door.",
      "D2: Red and Black to lock power, 12 or 24 VDC. Green and White, the alarm relay, to one panel input. Yellow and Orange, the bypass relay, to a second input. Blue and Brown from a panel relay output to Shunt/Silence, so the panel can silence it on a schedule.",
      "The door contact wires to the alarm's own door contact input, not to the panel.",
    ],
  },
};
