import type { CableSpec, TypicalSpec } from "../types.ts";
import { ROOM, jump, landed } from "./lens-kit.ts";
import { RECEPTACLE } from "./verkada-alarm-parts.ts";
import { GRI_200_36, HUSD15BL } from "./alarm-field-parts.ts";
import { TL880LE } from "./alarm-f141-parts.ts";
import { DSC_BATTERY, DSC_CONTACT, DSC_EOL_OHMS, HS2128, HS2LCD, HSM2108, HSM2204, PDL1_W18G, PTD1640U, SD15W, hs2128With, hsm2108With } from "./dsc-alarm-parts.ts";

/**
 * DSC PowerSeries Neo wired intrusion alarm (family I, kind "alarm"), the panel line an engineer's school set names
 * (KAL-612 fixes 120; blind test set 7 job 02, SE-300 p12 and SE-705A p25). I18 the HS2128 head end with its
 * transformer and battery; I19 an HSM2108 zone expander on Corbus; I20 an HS2LCD keypad on Corbus; I21 a motion
 * sensor on a zone; I22 a siren on the panel's Bell output; I23 a door contact on a zone. Keypads and expanders ride
 * Corbus on 18/4 (D3); motions take 22/4 (D4), contacts 22/2 (L3), the siren 18/2 (E2). Facts and pages are on the
 * parts (dsc-alarm-parts.ts) and in docs/reference/products/dsc.md.
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const base = (code: string): Pick<TypicalSpec, "code" | "title" | "font" | "labelLegend"> => ({ code, title: `Intrusion Type ${code} Detail`, font: "arial", labelLegend: LEGEND });
const wire = (color: string, extra: Partial<CableSpec["conductors"][number]> = {}) => ({ color, to: [], ...extra });
const EOL = { ohms: DSC_EOL_OHMS, mode: "series" as const };
const CORBUS = ["RED", "BLK", "YEL", "GRN"];
const corbusCable = (label: string): CableSpec => ({ id: "D3", code: "D3", label, conductors: ["Red", "Black", "Yellow", "Green"].map((c) => wire(c)) });
const CORBUS_NOTE = "Corbus on 18/4 (D3): Red to RED, Black to BLK, Yellow to YEL, Green to GRN. Keep every module within 1,000 ft of wire of the panel (install guide p3). Wire with the panel powered down.";
const EOL_NOTE = (lead: string) => `The 5.6 kΩ end-of-line resistor goes in series on ${lead} at the device, never at the panel, so the zone is supervised to the device. End every unused zone with a 5.6 kΩ resistor at the board.`;

export const ALARM_I18: TypicalSpec = landed({
  ...base("I18"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Alarm Panel - Closet Backboard", widthIn: 48, parts: ["BP", "XF", "REC"] }], cableCallout: ["18/2 (E2)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "BATT", "CELL", "XF", "REC"],
  // The HS2128 has no network port of its own: the TL880LE dual-path communicator on its PC-Link reports over LTE and
  // the Internet (KAL-612 fixes 141; DSC TL880LE/TL880LT data sheet, HS2128 v1.1 and up).
  parts: [{ ...HS2128, terminals: HS2128.terminals.filter((t) => ["AC1", "AC2", "BAT+", "BAT-"].includes(t.name)) }, DSC_BATTERY, TL880LE, PTD1640U, RECEPTACLE],
  cables: [
    { id: "AC", code: "", home: "To 120 VAC Unswitched Receptacle", conductors: [] },
    { id: "XF", code: "E2", conductors: [wire("Red"), wire("Black")] },
    { id: "BAT", code: "", conductors: [wire("Red"), wire("Black")] },
  ],
  avLines: [
    { cable: "AC", drops: [{ part: "XF", lands: ["Plug"] }] },
    { cable: "XF", from: { part: "XF", lands: ["1", "2"] }, drops: [{ part: "BP", lands: ["AC1", "AC2"] }] },
    { cable: "BAT", from: { part: "BP", lands: ["BAT+", "BAT-"] }, drops: [{ part: "BATT", lands: ["+", "-"] }] },
  ],
  operation: { heading: "Alarm Panel", paragraphs: ["The HS2128 reads 8 zones on its own board and up to 120 more on HSM2108 expanders, runs its keypads and expanders on Corbus, and sounds the sirens on its Bell output. The battery carries it through a power outage."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the HS2128 in its cabinet on the plywood backboard. Plug the 16.5 VAC, 40 VA transformer into an unswitched receptacle on a dedicated circuit, and run it to AC on 18/2 (E2) (install guide p4).",
    "2. Connect the 12 VDC battery last, after all other wiring (install guide p2).",
    "3. AUX gives 700 mA in all, shared with the PGM outputs and Corbus; keep 100 mA for Corbus (install guide p3). Add an HSM2300 power supply when the modules need more.",
    "4. Up to 15 HSM2108 expanders and 16 keypads ride Corbus (install guide pp6, 9). " + CORBUS_NOTE,
    "5. Bell output: 700 mA at 10.4 to 12.5 VDC. With no siren on it, put a 1 kΩ resistor across BELL+ and BELL− (install guide p5).",
    "6. Program the zones and outputs, and the communicator, at the keypad or with DLS.",
    "7. Plug the TL880LE into the panel's PC-Link header and mount it in the cabinet; it reports over LTE and the Internet, 150 mA (TL880LE data sheet).",
  ] },
});

export const ALARM_I19: TypicalSpec = landed({
  ...base("I19"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Zone Expander - Wall Elevation", widthIn: 36, parts: ["BE"] }], cableCallout: ["18/4 (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "BE"],
  parts: [hs2128With(CORBUS, true), { ...HSM2108, terminals: HSM2108.terminals.filter((t) => CORBUS.includes(t.name)) }],
  cables: [corbusCable("BE-xx-yy")],
  avLines: [{ cable: "D3", from: { part: "BP", lands: CORBUS }, drops: [{ part: "BE", lands: CORBUS }] }],
  operation: { heading: "Zone Expander", paragraphs: ["The HSM2108 adds 8 zones near the doors and motion sensors it serves, and powers them from Corbus through its VAUX output."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the HSM2108 in its own cabinet. Jumper TAM to BLK when you use no tamper switch (HSM2108 manual).",
    `2. ${CORBUS_NOTE}`,
    "3. The board draws 30 mA; VAUX gives 12.5 VDC at 100 mA at most for its zones' detectors (HSM2108 manual). Add an HSM2300 power supply beside it for more.",
    "4. The panel numbers the expander's zones by its address: set it at the keypad when you enroll the module.",
  ] },
});

export const ALARM_I20: TypicalSpec = landed({
  ...base("I20"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Keypad at the Entry - Wall Elevation", widthIn: 36 }], cableCallout: ["18/4 (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "KP"],
  parts: [hs2128With(CORBUS, true), HS2LCD],
  cables: [corbusCable("KP-xx-yy")],
  avLines: [{ cable: "D3", from: { part: "BP", lands: CORBUS }, drops: [{ part: "KP", lands: CORBUS }] }],
  operation: { heading: "Keypad", paragraphs: ["Users arm and disarm with their own codes. The keypad takes power and data from Corbus, so it runs on the panel's battery."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the HS2LCD where you reach it from the way in and out, with all four screws, or on a single gang box (install guide).",
    `2. ${CORBUS_NOTE}`,
    "3. 55 to 105 mA from Corbus (install guide).",
    "4. Keypad shall be mounted {KP} AFF to center, unless otherwise noted, so its top stays within the 48 in reach range.",
  ] },
});

export const ALARM_I21: TypicalSpec = landed({
  ...base("I21"),
  context: { kind: "av", ...ROOM, ceilingIn: 120, views: [{ mount: "wall", caption: "Corner or Wall Mount - Elevation", widthIn: 36 }], cableCallout: ["22/4 Cable (D4)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BE", "MS"],
  parts: [hsm2108With(["VAUX", "VAUX COM", "Z1", "Z1 COM"], true), PDL1_W18G],
  cables: [{ id: "D4", code: "D4", label: "MS-xx-yy", conductors: [wire("Red"), wire("Black"), wire("Green", { resistor: EOL }), wire("White")] }],
  avLines: [{ cable: "D4", from: { part: "BE", lands: ["VAUX", "VAUX COM", "Z1", "Z1 COM"] }, drops: [{ part: "MS", lands: ["+", "-", "AL 1", "AL 2"] }] }],
  operation: { heading: "Motion Sensor", paragraphs: ["The expander's VAUX powers the sensor; its alarm relay holds the zone closed through the resistor and opens on motion."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount level on a flat wall or in a corner, 7 to 10 ft above the floor (Bosch data sheet p3). Aim it so intruders cross its view, away from windows, heaters and vents.",
    `2. 22/4 (D4): Red and Black to VAUX and COM, Green and White to Zn and COM. ${EOL_NOTE("the Green lead at AL")}`,
    "3. 9 to 15 VDC, 25 mA at most (Bosch data sheet p3). VAUX gives 100 mA, so one expander powers four sensors; add an HSM2300 for more.",
    "4. Set the range switch for the room: long range (60 ft) in corridors and big rooms, short range (25 ft) in small ones. The tamper pair is not used.",
  ] },
});

export const ALARM_I22: TypicalSpec = landed({
  ...base("I22"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Surface Wall Mount - Elevation", widthIn: 36 }], cableCallout: ["18/2 Cable (E2)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "SS"],
  parts: [hs2128With(["BELL+", "BELL-"], true), SD15W],
  cables: [{ id: "E2", code: "E2", label: "SS-xx-yy", conductors: [wire("Red"), wire("Black")] }],
  avLines: [{ cable: "E2", from: { part: "BP", lands: ["BELL+", "BELL-"] }, drops: [{ part: "SS", lands: ["Red", "Black"] }] }],
  operation: { heading: "Siren", paragraphs: ["The panel's Bell output sounds the siren on an alarm. The Bell output is supervised, so a cut wire shows as trouble at the keypad."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. 18/2 (E2): Red lead (warble tone) to BELL+, Black to BELL−. Cap the yellow lead (steady tone) unless the owner wants it.",
    "2. Each siren draws up to 404 mA at 12 VDC, and the Bell output gives 700 mA (install guide p5): one siren a Bell output. Put more sirens on an HSM2204 output module or an HSM2300 power supply.",
    "3. Siren shall be mounted {SS} AFF to center, unless otherwise noted.",
  ] },
});

export const ALARM_I23: TypicalSpec = landed({
  ...base("I23"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Door Frame Head - Elevation", widthIn: 36 }], cableCallout: ["22/2 Cable (L3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BE", "DPC"],
  parts: [hsm2108With(["Z1", "Z1 COM"], true), DSC_CONTACT],
  cables: [{ id: "L3", code: "L3", label: "DPC-xx-yy", conductors: [wire("Red", { resistor: EOL }), wire("Black")] }],
  avLines: [{ cable: "L3", from: { part: "BE", lands: ["Z1", "Z1 COM"] }, drops: [{ part: "DPC", lands: ["A", "B"] }] }],
  operation: { heading: "Door Position Contact", paragraphs: ["The contact is closed while the door is shut. Opening the door opens the zone; a cut or shorted wire reads as trouble."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Switch on the frame head, magnet on the door's top edge, on the latch side, aligned; GRI gives a 1 in working gap.",
    `2. 22/2 (L3) to Zn and COM. ${EOL_NOTE("the Red lead")}`,
    "3. Program the zone for single end-of-line supervision at the keypad.",
  ] },
});

/**
 * I24: the HSM2204 output module on Corbus, with its own transformer and battery, for sirens past the panel's 700 mA
 * Bell output (KAL-612 fixes 126; DSC's HSM2300/HSM2204 installation instructions v1.1 and the HSM2204 product page,
 * facts on the part in dsc-alarm-parts.ts). Each output takes 500 mA and the module 1,000 mA in all, so two 404 mA
 * sirens a module, one an output (O1 and O2).
 */
export const ALARM_I24: TypicalSpec = landed({
  ...base("I24"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Output Module - Closet Backboard", widthIn: 48, parts: ["OM", "XF", "REC"] }], cableCallout: ["18/4 (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "OM", "BATT", "XF", "REC"],
  parts: [hs2128With(CORBUS, true), HSM2204, DSC_BATTERY, PTD1640U, RECEPTACLE],
  cables: [
    corbusCable("BE-xx-yy"),
    { id: "AC", code: "", home: "To 120 VAC Unswitched Receptacle", conductors: [] },
    { id: "XF", code: "E2", conductors: [wire("Red"), wire("Black")] },
    { id: "BAT", code: "", conductors: [wire("Red"), wire("Black")] },
    { id: "S1", code: "E2", label: "SS-xx-yy", from: "OM", home: "To Siren 1 (O1)", conductors: [wire("Red"), wire("Black")] },
    { id: "S2", code: "E2", label: "SS-xx-yy", from: "OM", home: "To Siren 2 (O2)", conductors: [wire("Red"), wire("Black")] },
  ],
  avLines: [
    { cable: "D3", from: { part: "BP", lands: CORBUS }, drops: [{ part: "OM", lands: CORBUS }] },
    { cable: "AC", drops: [{ part: "XF", lands: ["Plug"] }] },
    { cable: "XF", from: { part: "XF", lands: ["1", "2"] }, drops: [{ part: "OM", lands: ["AC1", "AC2"] }] },
    { cable: "BAT", from: { part: "OM", lands: ["BAT+", "BAT-"] }, drops: [{ part: "BATT", lands: ["+", "-"] }] },
    { cable: "S1", from: { part: "OM", lands: ["AUX+", "O1"] }, drops: [] },
    { cable: "S2", from: { part: "OM", lands: ["AUX+", "O2"] }, drops: [] },
  ],
  jumpers: [jump("OM", "TAM", "OM", "BLK")],
  operation: { heading: "Output Module", paragraphs: ["The HSM2204 gives the panel four more outputs and 1 A more power for sirens. It runs on Corbus, and its own transformer and battery power the sirens on it."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the HSM2204 in its own cabinet. Plug the 16.5 VAC, 40 VA transformer into an unswitched receptacle, and run it to AC on 18/2 (E2). Jumper TAM to BLK when you use no tamper switch.",
    `2. ${CORBUS_NOTE}`,
    "3. Each output takes 500 mA, and AUX+ gives 1,000 mA in all: one 15 W siren an output, two a module. Wire the siren's + to AUX+ and its − to O1 or O2.",
    "4. O1 is supervised like the Bell output: put a 1 kΩ resistor (EOLR-1) across it when it drives a siren or has nothing on it.",
    "5. Connect the 12 VDC battery last. Program each output as a bell output at the keypad when you enroll the module. The HSM2204 is not for fire alarm signals.",
  ] },
});

/**
 * I32: a wired panic (hold-up) button on its own DSC zone (KAL-612 fixes 128; blind test set 8 job 03 rank 3: Plot's only
 * wired panic was the LENS LD2 on a Verkada zone). The Potter HUSD-15BL's N.C. contact holds the zone closed through the
 * 5.6 kΩ resistor; both buttons pressed open it and the switch latches until reset (Potter data sheet 8880126).
 */
export const ALARM_I32: TypicalSpec = landed({
  ...base("I32"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", under: "desk", caption: "Under the Desk or Counter - Section", widthIn: 36 }], cableCallout: ["22/2 Cable (L3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BE", "PB"],
  parts: [hsm2108With(["Z1", "Z1 COM"], true), HUSD15BL],
  cables: [{ id: "L3", code: "L3", label: "PB-xx-yy", conductors: [wire("Red", { resistor: EOL }), wire("Black")] }],
  avLines: [{ cable: "L3", from: { part: "BE", lands: ["Z1", "Z1 COM"] }, drops: [{ part: "PB", lands: ["NC", "COMM"] }] }],
  operation: { heading: "Wired Panic Button", paragraphs: ["The button's contact is closed at rest. Pressing both buttons opens the zone, and the panel sends a silent panic alarm whether it is armed or not. The button latches until you reset it with its tool."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Fix the button under the desk or counter top, out of sight, where the seated person's hand reaches it. Confirm each spot with the owner.",
    `2. 22/2 (L3): Red to N.C. and Zn, Black to COMM and COM. Leave N.O. unused. ${EOL_NOTE("the Red lead")}`,
    "3. Give each button its own zone, so the call center sees which room called. Program it as a 24-hour silent panic zone at the keypad.",
  ] },
});

/**
 * I33: an overhead door contact on a DSC zone (KAL-612 fixes 137; blind test set 8 job 03 gap 3: the coiling garage door
 * took I23's frame-head 4460A). The GRI 200-36 sits on the floor under the door's bottom edge, its magnet on the door,
 * 2-1/2 in apart at most; its 36 in armored lead runs to a box on the wall, where the zone's 22/2 lands with the
 * resistor (GRI 200/250 series data sheet; facts on the part in alarm-field-parts.ts).
 */
export const ALARM_I33: TypicalSpec = landed({
  ...base("I33"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", on: "floor", caption: "Overhead Door at the Floor - Section", widthIn: 36 }], cableCallout: ["22/2 Cable (L3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BE", "DPC"],
  parts: [hsm2108With(["Z1", "Z1 COM"], true), GRI_200_36],
  cables: [{ id: "L3", code: "L3", label: "DPC-xx-yy", conductors: [wire("Red", { resistor: EOL }), wire("Black")] }],
  avLines: [{ cable: "L3", from: { part: "BE", lands: ["Z1", "Z1 COM"] }, drops: [{ part: "DPC", lands: ["A", "B"] }] }],
  operation: { heading: "Overhead Door Contact", paragraphs: ["The contact is closed while the door is down. Raising the door opens the zone; a cut or shorted wire reads as trouble."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Fix the switch to the floor under the door's bottom edge, beside the guide on the inside, and the magnet to the door's bottom edge above it, 2-1/2 in apart at most when the door is down (GRI data sheet). Drill the lead anchors with a 1/4 in masonry bit.",
    "2. Run the 36 in armored lead along the floor and up the wall to a junction box beside the door, out of the door's path.",
    `3. In the box, splice 22/2 (L3) to the two leads and run it to Zn and COM. ${EOL_NOTE("the Red lead")}`,
    "4. Program the zone for single end-of-line supervision at the keypad.",
  ] },
});

export const DSC_ALARM_TYPICALS: readonly TypicalSpec[] = [ALARM_I18, ALARM_I19, ALARM_I20, ALARM_I21, ALARM_I22, ALARM_I23, ALARM_I24, ALARM_I32, ALARM_I33];
