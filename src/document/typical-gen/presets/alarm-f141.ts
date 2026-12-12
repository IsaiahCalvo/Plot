import type { CableSpec, TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { backBox } from "./av-parts.ts";
import { BOSCH_EOL_OHMS, b208With, b9512gWith } from "./bosch-alarm-parts.ts";
import { DSC_EOL_OHMS, hsm2108With } from "./dsc-alarm-parts.ts";
import { B299_REMOTE, D9127U, DS1101I, KEPT_SENSOR, KP1, MONITORED_RELAY } from "./alarm-f141-parts.ts";

/**
 * Intrusion Typicals added for KAL-612 fixes 141 (blind test set 9: job 03 asks for about 50 glass breaks, fire alarm
 * and building alarm inputs and single-point modules for the old devices; job 02 for glass breaks in every classroom and
 * a key switch at each set of doors). Plot had none for Bosch or DSC: the blind runs copied the motion Typical and
 * swapped its part (job 03 gaps 7 to 9, job 02 gaps 2 and 11).
 * - I34 Bosch and I35 DSC: a DS1101i glass break, powered like the motion sensor, its relay on a point or zone.
 * - I36 Bosch and I37 DSC: a monitored dry relay (fire alarm alarm, trouble, flow or supervisory; a building alarm).
 * - I38 Bosch: a D9127U single-point module (POPIT) at an old, kept contact, on the B299's POPIT bus.
 * - I39 Bosch and I40 DSC: an arming key switch on a point programmed as a momentary keyswitch.
 * Facts and pages are on the parts (alarm-f141-parts.ts) and in docs/reference/products/bosch-intrusion.md.
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const base = (code: string): Pick<TypicalSpec, "code" | "title" | "font" | "labelLegend"> => ({ code, title: `Intrusion Type ${code} Detail`, font: "arial", labelLegend: LEGEND });
const wire = (color: string, extra: Partial<CableSpec["conductors"][number]> = {}) => ({ color, to: [], ...extra });
const BOSCH_EOL = { ohms: BOSCH_EOL_OHMS, mode: "series" as const };
const DSC_EOL = { ohms: DSC_EOL_OHMS, mode: "series" as const };
const POINT = ["P1", "P1 COM"];
const ZONE = ["Z1", "Z1 COM"];
const CALLOUT = (cable: string): [string, string] => [cable, "thru J-hooks or 3/4\" conduit"];

/** The closet end of a detector's 22/4 on Bosch: +AUX POWER and COMMON beside the B208 point (as I29 draws it). */
const BOSCH_POINT_AND_AUX = {
  ...b208With(POINT, true),
  terminals: [...b9512gWith(["AUX+", "AUX-"]).terminals, ...b208With(POINT).terminals],
  nameLines: ["Panel +AUX POWER and B208 Point", "(Bosch B9512G and B208, in the closet)"],
};

export const ALARM_I34: TypicalSpec = landed({
  ...base("I34"),
  context: { kind: "av", ...ROOM, ceilingIn: 120, views: [{ mount: "wall", caption: "Ceiling or Wall Facing the Glass - Elevation", widthIn: 36 }], cableCallout: CALLOUT("22/4 Cable (D4)") },
  deviceOrder: ["BE", "GB"],
  parts: [BOSCH_POINT_AND_AUX, DS1101I],
  cables: [{ id: "D4", code: "D4", label: "GB-xx-yy", conductors: [wire("Red"), wire("Black"), wire("Green", { resistor: BOSCH_EOL }), wire("White")] }],
  avLines: [{ cable: "D4", from: { part: "BE", lands: ["AUX+", "AUX-", "P1", "P1 COM"] }, drops: [{ part: "GB", lands: ["+", "-", "C", "NC"] }] }],
  operation: { heading: "Glass Break Detector", paragraphs: ["The panel's +AUX POWER powers the detector. It listens for breaking glass; its alarm relay holds the point closed through the resistor and opens when glass breaks."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount on the ceiling, or on the wall facing or beside the glass, within 25 ft of every pane it covers (Bosch data sheet). Keep it away from bells, fans and vents. Use it with motion sensors, not in place of them.",
    "2. 22/4 (D4): Red and Black to +AUX POWER and COMMON, Green and White to the point and its COM. The 1 kΩ end-of-line resistor goes in series on the Green lead at the detector. The tamper pair is not used.",
    "3. 6 to 15 VDC, 23 mA at 12 VDC (Bosch data sheet): count it against the panel's 1.4 A +AUX POWER.",
    "4. Test each detector with the DS1110i tester after the room is finished.",
  ] },
});

export const ALARM_I35: TypicalSpec = landed({
  ...base("I35"),
  context: { kind: "av", ...ROOM, ceilingIn: 120, views: [{ mount: "wall", caption: "Ceiling or Wall Facing the Glass - Elevation", widthIn: 36 }], cableCallout: CALLOUT("22/4 Cable (D4)") },
  deviceOrder: ["BE", "GB"],
  parts: [hsm2108With(["VAUX", "VAUX COM", ...ZONE], true), DS1101I],
  cables: [{ id: "D4", code: "D4", label: "GB-xx-yy", conductors: [wire("Red"), wire("Black"), wire("Green", { resistor: DSC_EOL }), wire("White")] }],
  avLines: [{ cable: "D4", from: { part: "BE", lands: ["VAUX", "VAUX COM", ...ZONE] }, drops: [{ part: "GB", lands: ["+", "-", "C", "NC"] }] }],
  operation: { heading: "Glass Break Detector", paragraphs: ["The expander's VAUX powers the detector. It listens for breaking glass; its alarm relay holds the zone closed through the resistor and opens when glass breaks."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount on the ceiling, or on the wall facing or beside the glass, within 25 ft of every pane it covers (Bosch data sheet). Keep it away from bells, fans and vents. Use it with motion sensors, not in place of them.",
    "2. 22/4 (D4): Red and Black to VAUX and COM, Green and White to Zn and COM. The 5.6 kΩ end-of-line resistor goes in series on the Green lead at the detector. The tamper pair is not used.",
    "3. 23 mA at 12 VDC (Bosch data sheet). VAUX gives 100 mA, so one expander powers four detectors; add an HSM2300 for more.",
    "4. Test each detector with the DS1110i tester after the room is finished.",
  ] },
});

const relayCable = (eol: number): CableSpec => ({ id: "E2", code: "E2", label: "MP-xx-yy", conductors: [wire("Red"), wire("Black", { resistor: { ohms: eol, mode: "parallel", across: "C" } })] });
const RELAY_NOTES = (eol: string, point: string) => [
  `1. One relay a ${point}: the fire alarm panel's alarm, trouble, sprinkler flow and supervisory relays each take their own ${point}, as does each building alarm (boiler, fuel oil, generator run or trouble, phase loss, freeze). The fire alarm or controls contractor furnishes and sets each relay.`,
  `2. 18/2 (E2): Red to C, Black to N.O. The ${eol} end-of-line resistor goes across C and N.O. at the relay, so a cut wire reads as trouble.`,
  `3. Program each fire ${point} as a 24-hour fire supervisory ${point} that reports to the central station whether the system is armed or not, and each building alarm as a 24-hour ${point}.`,
];

export const ALARM_I36: TypicalSpec = landed({
  ...base("I36"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Relay at the Fire Alarm or Controls Panel - Elevation", widthIn: 36, parts: ["MP"] }], cableCallout: CALLOUT("18/2 Cable (E2)") },
  deviceOrder: ["BE", "MP"],
  parts: [b208With(POINT, true), MONITORED_RELAY],
  cables: [relayCable(BOSCH_EOL_OHMS)],
  avLines: [{ cable: "E2", from: { part: "BE", lands: POINT }, drops: [{ part: "MP", lands: ["C", "NO"] }] }],
  operation: { heading: "Monitor Point", paragraphs: ["The relay is open at rest. When the fire alarm or building system closes it, it shorts the resistor and the point reports to the central station."] },
  notes: { heading: "Notes:", paragraphs: RELAY_NOTES("1 kΩ", "point") },
});

export const ALARM_I37: TypicalSpec = landed({
  ...base("I37"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Relay at the Fire Alarm or Controls Panel - Elevation", widthIn: 36, parts: ["MP"] }], cableCallout: CALLOUT("18/2 Cable (E2)") },
  deviceOrder: ["BE", "MP"],
  parts: [hsm2108With(ZONE, true), MONITORED_RELAY],
  cables: [relayCable(DSC_EOL_OHMS)],
  avLines: [{ cable: "E2", from: { part: "BE", lands: ZONE }, drops: [{ part: "MP", lands: ["C", "NO"] }] }],
  operation: { heading: "Monitor Point", paragraphs: ["The relay is open at rest. When the fire alarm or building system closes it, it shorts the resistor and the zone reports to the central station."] },
  notes: { heading: "Notes:", paragraphs: RELAY_NOTES("5.6 kΩ", "zone") },
});

/**
 * I38: a D9127U POPIT at an old, kept contact or detector, on the B299 POPEX module's POPIT bus (B299 installation guide;
 * D9127 data sheet). Job 03's engineer puts "single point zone modules" on the panel's bus for the non-addressable devices
 * it keeps (answer E401 p12). The old sensor loop stays; the new data loop runs back to the closet.
 */
export const ALARM_I38: TypicalSpec = landed({
  ...base("I38"),
  context: { kind: "av", ...ROOM, ceilingIn: 120, views: [{ mount: "wall", caption: "Above the Ceiling at the Old Device - Elevation", widthIn: 36 }], cableCallout: CALLOUT("22/2 Twisted Pair (G1)") },
  deviceOrder: ["PX", "SP", "DEV"],
  // Note 1: the D9127U goes in an outlet box (D9127 data sheet).
  parts: [B299_REMOTE, D9127U, KEPT_SENSOR, backBox("BOX", "4\" Square Box", 96)],
  cables: [
    { id: "G1", code: "G1", label: "SP-xx-yy", conductors: [wire("Red"), wire("Black")] },
    { id: "LOOP", code: "", conductors: [wire("Red", { resistor: { ohms: 33000, mode: "series" } }), wire("Black")] },
  ],
  avLines: [
    { cable: "G1", from: { part: "PX", lands: ["DATA+", "DATA-"] }, drops: [{ part: "SP", lands: ["DATA+", "DATA-"] }] },
    { cable: "LOOP", from: { part: "SP", lands: ["LOOP1", "LOOP2"] }, drops: [{ part: "DEV", lands: ["A", "B"] }] },
  ],
  operation: { heading: "Single-Point Module", paragraphs: ["The POPIT gives one old contact or detector its own point on the POPIT bus. It reports the loop's state to the B299 in the closet, which passes it to the panel on SDI2."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the D9127U in an outlet box above the ceiling or in a closet near the old device. Set its point number on its switches before you close the box (D9127 data sheet).",
    "2. Data loop on 22/2 twisted pair (G1), six twists a foot, to the B299's POPIT bus. All data loops on a B299 together stay within 1,800 ft of 22 AWG.",
    "3. Land the old device's loop on the POPIT's sensor terminals with the 33 kΩ end-of-line resistor at the far end of the loop. Keep the loop under 100 Ω.",
    "4. One B299 on a B9512G takes points 9 to 99 at address 0; six B299s at most (B299 installation guide).",
  ] },
});

const keyCable = (eol: number): CableSpec => ({ id: "L3", code: "L3", label: "KS-xx-yy", conductors: [wire("Red"), wire("Black", { resistor: { ohms: eol, mode: "parallel", across: "C" } })] });
const KEY_NOTES = (eol: string, point: string, program: string) => [
  "1. Mount the key switch on a single gang box beside the door it serves, where the user reaches it from outside or inside as the owner picks.",
  `2. 22/2 (L3): Red to C, Black to N.O. The ${eol} end-of-line resistor goes across C and N.O. at the switch. Leave N.C. and the LED leads unused unless the owner wants the armed light; then run 18/2 to a panel output.`,
  `3. Program the ${point} as ${program}: each turn of the key arms or disarms its area.`,
];

export const ALARM_I39: TypicalSpec = landed({
  ...base("I39"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Key Switch Beside the Door - Elevation", widthIn: 36 }], cableCallout: CALLOUT("22/2 Cable (L3)") },
  deviceOrder: ["BE", "KS"],
  parts: [b208With(POINT, true), KP1],
  cables: [keyCable(BOSCH_EOL_OHMS)],
  avLines: [{ cable: "L3", from: { part: "BE", lands: POINT }, drops: [{ part: "KS", lands: ["C", "NO"] }] }],
  operation: { heading: "Arming Key Switch", paragraphs: ["Turning the key closes the switch for a moment and shorts the resistor. The panel arms the switch's area, or disarms it when it is armed."] },
  notes: { heading: "Notes:", paragraphs: [...KEY_NOTES("1 kΩ", "point", "a momentary keyswitch point"), "4. Key switch shall be mounted {KS} AFF to center, unless otherwise noted."] },
});

export const ALARM_I40: TypicalSpec = landed({
  ...base("I40"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Key Switch Beside the Door - Elevation", widthIn: 36 }], cableCallout: CALLOUT("22/2 Cable (L3)") },
  deviceOrder: ["BE", "KS"],
  parts: [hsm2108With(ZONE, true), KP1],
  cables: [keyCable(DSC_EOL_OHMS)],
  avLines: [{ cable: "L3", from: { part: "BE", lands: ZONE }, drops: [{ part: "KS", lands: ["C", "NO"] }] }],
  operation: { heading: "Arming Key Switch", paragraphs: ["Turning the key closes the switch for a moment and shorts the resistor. The panel arms the switch's partition, or disarms it when it is armed."] },
  notes: { heading: "Notes:", paragraphs: [...KEY_NOTES("5.6 kΩ", "zone", "a momentary keyswitch arm zone"), "4. Key switch shall be mounted {KS} AFF to center, unless otherwise noted."] },
});

export const F141_BOSCH_TYPICALS: readonly TypicalSpec[] = [ALARM_I34, ALARM_I36, ALARM_I38, ALARM_I39];
export const F141_DSC_TYPICALS: readonly TypicalSpec[] = [ALARM_I35, ALARM_I37, ALARM_I40];
