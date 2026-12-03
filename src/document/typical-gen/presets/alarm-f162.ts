import type { PartSpec, TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { backBox } from "./av-parts.ts";
import { BOSCH_EOL_OHMS, b9512gWith } from "./bosch-alarm-parts.ts";
import { PDL1_W18G } from "./dsc-alarm-parts.ts";
import { B299_REMOTE, D9127U, DS1101I } from "./alarm-f141-parts.ts";

/**
 * A single-point module (POPIT) at a new powered detector (KAL-612 fixes 162 item 2). The engineer puts every
 * non-addressable device, new or kept, on its own single point zone module on the bus (blind test set 10 job 04, answer
 * E201 general notes 4 and 6; E401 A1 draws "1PT" at the glass break and the motion sensor). Plot's I38 was for a kept
 * device only, so new glass breaks and motions went on home runs to B208 points.
 * - I55: a Bosch DS1101i glass break on a D9127U.
 * - I56: a Bosch ISC-PDL1-W18G motion sensor on a D9127U.
 * Both run one 22/4 (D4) along the POPIT data loop: Green and White the loop, Red and Black the panel's +AUX POWER for
 * the detectors, so no detector needs a home run for power (D9127 data sheet: the POPIT powers nothing; DS1101i 23 mA,
 * ISC-PDL1-W18G 25 mA at 12 VDC). The detector's alarm relay lands on the POPIT's sensor loop with the 33 kΩ resistor.
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const base = (code: string): Pick<TypicalSpec, "code" | "title" | "font" | "labelLegend"> => ({ code, title: `Intrusion Type ${code} Detail`, font: "arial", labelLegend: LEGEND });
const wire = (color: string, extra: Record<string, unknown> = {}) => ({ color, to: [], ...extra });
const CALLOUT = (cable: string): [string, string] => [cable, "thru J-hooks or 3/4\" conduit"];

/** The closet end: the panel's +AUX POWER beside the B299's POPIT bus terminals. */
const AUX_AND_POPIT: PartSpec = {
  ...B299_REMOTE,
  terminals: [...b9512gWith(["AUX+", "AUX-"]).terminals, ...B299_REMOTE.terminals],
  nameLines: ["Panel +AUX POWER and B299 POPIT Bus", "(Bosch B9512G and B299, in the closet)"],
};

/** The POPIT in its 4" box (note 2): the 22/4 loops in and out there, its data pair on the POPIT, its power pair on to the detector. */
const POPIT_IN_BOX: PartSpec = { ...D9127U, within: "BOX" };

/** The detector's relay on the POPIT's sensor loop: C and N.C. through the 33 kΩ resistor (D9127 data sheet). */
const LOOP = { id: "LOOP", code: "", conductors: [wire("Red", { resistor: { ohms: 33000, mode: "series" } }), wire("Black")] };

const NOTES = (what: string, ma: string, mount: string): string[] => [
  `1. ${mount}`,
  "2. Mount the D9127U in the 4\" square box near the detector, its 3/4\" conduit stubbed above the ceiling. Set its point number on its switches before you close the box (D9127 data sheet).",
  "3. 22/4 (D4) along the POPIT data loop: Green and White to the B299's POPIT + and −, Red and Black to the panel's +AUX POWER and COMMON. Splice each pair through to the next module. All data loops on a B299 together stay within 1,800 ft of 22 AWG (B299 installation guide).",
  `4. Land the ${what}'s alarm relay on the POPIT's sensor terminals with the 33 kΩ end-of-line resistor at the ${what}. ${ma} Count it against the panel's 1.4 A +AUX POWER.`,
];

export const ALARM_I55: TypicalSpec = landed({
  ...base("I55"),
  context: { kind: "av", ...ROOM, ceilingIn: 120, views: [{ mount: "wall", caption: "Ceiling or Wall Facing the Glass - Elevation", widthIn: 36 }], cableCallout: CALLOUT("22/4 Cable (D4)") },
  deviceOrder: ["PX", "SP", "GB"],
  parts: [AUX_AND_POPIT, POPIT_IN_BOX, DS1101I, backBox("BOX", "4\" Square Box", 96)],
  cables: [
    { id: "D4", code: "D4", label: "GB-xx-yy", conductors: [wire("Red"), wire("Black"), wire("Green"), wire("White")] },
    { ...LOOP },
  ],
  avLines: [
    { cable: "D4", from: { part: "PX", lands: ["AUX+", "AUX-", "DATA+", "DATA-"] }, drops: [{ part: "SP", lands: [null, null, "DATA+", "DATA-"] }, { part: "GB", lands: ["+", "-", null, null] }] },
    { cable: "LOOP", from: { part: "SP", lands: ["LOOP1", "LOOP2"] }, drops: [{ part: "GB", lands: ["C", "NC"] }] },
  ],
  operation: { heading: "Glass Break on a Single-Point Module", paragraphs: ["The panel's +AUX POWER powers the detector. Its alarm relay holds the POPIT's loop closed through the resistor and opens when glass breaks; the POPIT reports it to the B299 in the closet."] },
  notes: { heading: "Notes:", paragraphs: NOTES("glass break", "23 mA at 12 VDC (Bosch data sheet).", "Mount the glass break on the ceiling, or on the wall facing or beside the glass, within 25 ft of every pane it covers (Bosch data sheet).") },
});

export const ALARM_I56: TypicalSpec = landed({
  ...base("I56"),
  context: { kind: "av", ...ROOM, ceilingIn: 120, views: [{ mount: "wall", caption: "Corner or Wall Mount - Elevation", widthIn: 36 }], cableCallout: CALLOUT("22/4 Cable (D4)") },
  deviceOrder: ["PX", "SP", "MS"],
  parts: [AUX_AND_POPIT, POPIT_IN_BOX, PDL1_W18G, backBox("BOX", "4\" Square Box", 96)],
  cables: [
    { id: "D4", code: "D4", label: "MS-xx-yy", conductors: [wire("Red"), wire("Black"), wire("Green"), wire("White")] },
    { ...LOOP },
  ],
  avLines: [
    { cable: "D4", from: { part: "PX", lands: ["AUX+", "AUX-", "DATA+", "DATA-"] }, drops: [{ part: "SP", lands: [null, null, "DATA+", "DATA-"] }, { part: "MS", lands: ["+", "-", null, null] }] },
    { cable: "LOOP", from: { part: "SP", lands: ["LOOP1", "LOOP2"] }, drops: [{ part: "MS", lands: ["AL 1", "AL 2"] }] },
  ],
  operation: { heading: "Motion Sensor on a Single-Point Module", paragraphs: ["The panel's +AUX POWER powers the sensor. Its alarm relay holds the POPIT's loop closed through the resistor and opens on motion; the POPIT reports it to the B299 in the closet."] },
  notes: { heading: "Notes:", paragraphs: NOTES("motion sensor", "25 mA at most (Bosch data sheet p3).", "Mount the motion sensor level on a flat wall or in a corner, 7 to 10 ft above the floor (Bosch data sheet p3), aimed so intruders cross its view.") },
});

export const F162_BOSCH_TYPICALS: readonly TypicalSpec[] = [ALARM_I55, ALARM_I56];
