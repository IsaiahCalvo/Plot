import type { CableSpec, TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { RECEPTACLE } from "./verkada-alarm-parts.ts";
import { PDL1_W18G, DSC_CONTACT } from "./dsc-alarm-parts.ts";
import { HUSD15BL } from "./alarm-field-parts.ts";
import { B444 } from "./alarm-f141-parts.ts";
import { B208, B942, B9512G, BOSCH_EOL_OHMS, D126, D1640, SDI2, b208With, b9512gWith } from "./bosch-alarm-parts.ts";

/**
 * Bosch G Series wired intrusion alarm (family I, kind "alarm"; KAL-612 fixes 128, blind test set 8 job 02: an existing
 * Bosch B9512G gets new B208 expanders, motion sensors, door contacts and a panic button). I26 the B9512G head end with
 * its D1640 transformer and D126 battery; I27 a B208 on SDI2; I28 a B942 keypad on SDI2; I29 a motion sensor on a
 * point, powered from the panel's +AUX POWER; I30 a door contact on a point; I31 a panic button on a point. Every
 * point is supervised with a 1 kΩ resistor at the device. SDI2 runs on 18/4 (D3, unshielded, B208 manual). Facts and
 * pages are on the parts (bosch-alarm-parts.ts) and in docs/reference/products/bosch-intrusion.md.
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const base = (code: string): Pick<TypicalSpec, "code" | "title" | "font" | "labelLegend"> => ({ code, title: `Intrusion Type ${code} Detail`, font: "arial", labelLegend: LEGEND });
const wire = (color: string, extra: Partial<CableSpec["conductors"][number]> = {}) => ({ color, to: [], ...extra });
const EOL = { ohms: BOSCH_EOL_OHMS, mode: "series" as const };
const BUS: string[] = [...SDI2];
const sdi2Cable = (label: string): CableSpec => ({ id: "D3", code: "D3", label, conductors: ["Red", "Yellow", "Green", "Black"].map((c) => wire(c)) });
const SDI2_NOTE = "SDI2 on 18/4 (D3), unshielded: Red to PWR (R), Yellow to A (Y), Green to B (G), Black to COM (B). Keep each module within 1,000 ft of wire of the panel (B208 manual), a B942 keypad within 520 ft (B942 manual). Remove AC and battery power before you wire.";
const EOL_NOTE = (lead: string) => `The 1 kΩ end-of-line resistor goes in series on ${lead} at the device, never at the panel, so the point is supervised to the device. End every unused point with a 1 kΩ resistor at the board.`;
const POINT = ["P1", "P1 COM"];

export const ALARM_I26: TypicalSpec = landed({
  ...base("I26"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Control Panel - Closet Backboard", widthIn: 48, parts: ["BP", "XF", "REC"] }], cableCallout: ["CAT6 (A1), 18/2 (E2)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "BATT", "CELL", "XF", "REC"],
  // The on-board Ethernet reports over the owner's LAN and the B444 plug-in LTE communicator is the backup path
  // (KAL-612 fixes 141; blind test set 9 job 03 gap 6: the riser asks for a network path and a backup path, E401 p12).
  parts: [{ ...B9512G, terminals: B9512G.terminals.filter((t) => ["ETH", "AC1", "AC2", "BAT+", "BAT-"].includes(t.name)) }, D126, B444, D1640, RECEPTACLE],
  cables: [
    { id: "A1", code: "A1", label: "BP-xx-yy", home: "To Network Switch (By Others)", plugTo: "BP:ETH", conductors: [] },
    { id: "AC", code: "", home: "To 120 VAC Unswitched Receptacle", conductors: [] },
    { id: "XF", code: "E2", conductors: [wire("Red"), wire("Black")] },
    { id: "BAT", code: "", conductors: [wire("Red"), wire("Black")] },
  ],
  avLines: [
    { cable: "A1", drops: [{ part: "BP", lands: ["ETH"] }] },
    { cable: "AC", drops: [{ part: "XF", lands: ["Plug"] }] },
    { cable: "XF", from: { part: "XF", lands: ["1", "2"] }, drops: [{ part: "BP", lands: ["AC1", "AC2"] }] },
    { cable: "BAT", from: { part: "BP", lands: ["BAT+", "BAT-"] }, drops: [{ part: "BATT", lands: ["+", "-"] }] },
  ],
  operation: { heading: "Control Panel", paragraphs: ["The B9512G reads 8 points on its own board and up to 591 more on B208 modules, runs its keypads and modules on SDI2, and reports over its own Ethernet port, with the B444 on LTE when the network is down. The battery carries it through a power outage."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the B9512G in its B8103 enclosure on the plywood backboard. Plug the D1640 16.5 VAC, 40 VA transformer into an unswitched receptacle and run it to the transformer terminals on 18/2 (E2) (quick installation guide).",
    "2. Connect the D126 battery last, after all other wiring.",
    "3. +AUX POWER gives 12 VDC at 1.4 A in all for the keypads, modules and detectors. Add a B520 power supply module when they need more (data sheet).",
    "4. Up to 32 keypads and 59 B208 modules ride its two SDI2 buses. " + SDI2_NOTE,
    "5. Outputs A and B give up to 1 A at 12 VDC each for sirens (quick installation guide step 6).",
    "6. Program the points, outputs and reporting in RPS or at a keypad.",
    "7. CAT6 (A1) to the on-board Ethernet port. Plug the B444 into the panel's cellular slot and put its antenna on top of the enclosure (B444 data sheet: 40 mA standby, 150 mA in alarm).",
  ] },
});

export const ALARM_I27: TypicalSpec = landed({
  ...base("I27"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Octo-Input Module - Wall Elevation", widthIn: 36, parts: ["BE"] }], cableCallout: ["18/4 (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "BE"],
  parts: [b9512gWith(BUS, true), { ...B208, terminals: B208.terminals.filter((t) => BUS.includes(t.name)) }],
  cables: [sdi2Cable("BE-xx-yy")],
  avLines: [{ cable: "D3", from: { part: "BP", lands: BUS }, drops: [{ part: "BE", lands: BUS }] }],
  operation: { heading: "Octo-Input Module", paragraphs: ["The B208 adds 8 supervised points on SDI2, near the doors and sensors it serves. Its address sets its point numbers: address 1 is points 11 to 18."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the B208 in the enclosure's 3-hole pattern, in the panel's B8103 or its own enclosure. Add an ICP-EZTS tamper switch on its own enclosure (B208 manual).",
    `2. ${SDI2_NOTE} Use the terminal strip or the interconnect cable to the panel, not both.`,
    "3. Set a unique address, 01 to 59 on a B9512G, on its two switches, then cycle power: it reads them only at power-up.",
    "4. The module draws 35 mA. Its points reach at most 100 Ω of wire, detectors included.",
  ] },
});

export const ALARM_I28: TypicalSpec = landed({
  ...base("I28"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Keypad at the Entry - Wall Elevation", widthIn: 36 }], cableCallout: ["18/4 (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "KP"],
  parts: [b9512gWith(BUS, true), B942],
  cables: [sdi2Cable("KP-xx-yy")],
  avLines: [{ cable: "D3", from: { part: "BP", lands: BUS }, drops: [{ part: "KP", lands: BUS }] }],
  operation: { heading: "Keypad", paragraphs: ["Users arm and disarm with their own codes on the touch screen. The keypad takes power and data from SDI2, so it runs on the panel's battery."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the B942 on its flush or surface mounting plate where you reach it from the way in and out.",
    `2. ${SDI2_NOTE}`,
    "3. 200 mA standby, 300 mA in alarm (B942 manual): count it against +AUX POWER.",
    "4. Keypad shall be mounted {KP} AFF to center, unless otherwise noted, so its top stays within the 48 in reach range.",
  ] },
});

/**
 * The closet end of a motion's one 22/4: the panel's +AUX POWER and COMMON beside the B208 point it lands on (a B208 has
 * no power output of its own, B208 manual), drawn as one box so the one cable draws once.
 */
const CLOSET_POINT_AND_AUX = {
  ...b208With(POINT, true),
  terminals: [...b9512gWith(["AUX+", "AUX-"]).terminals, ...b208With(POINT).terminals],
  nameLines: ["Panel +AUX POWER and B208 Point", "(Bosch B9512G and B208, in the closet)"],
};

/** The motion's power from the panel's +AUX POWER in the closet, its alarm relay on a point (B208 or the panel). */
export const ALARM_I29: TypicalSpec = landed({
  ...base("I29"),
  context: { kind: "av", ...ROOM, ceilingIn: 120, views: [{ mount: "wall", caption: "Corner or Wall Mount - Elevation", widthIn: 36 }], cableCallout: ["22/4 Cable (D4)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BE", "MS"],
  parts: [CLOSET_POINT_AND_AUX, PDL1_W18G],
  cables: [{ id: "D4", code: "D4", label: "MS-xx-yy", conductors: [wire("Red"), wire("Black"), wire("Green", { resistor: EOL }), wire("White")] }],
  avLines: [
    { cable: "D4", from: { part: "BE", lands: ["AUX+", "AUX-", "P1", "P1 COM"] }, drops: [{ part: "MS", lands: ["+", "-", "AL 1", "AL 2"] }] },
  ],
  operation: { heading: "Motion Sensor", paragraphs: ["The panel's +AUX POWER powers the sensor; its alarm relay holds the point closed through the resistor and opens on motion."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount level on a flat wall or in a corner, 7 to 10 ft above the floor (Bosch data sheet p3). Aim it so intruders cross its view, away from windows, heaters and vents.",
    `2. 22/4 (D4): Red and Black to +AUX POWER and COMMON, Green and White to the point and its COM. ${EOL_NOTE("the Green lead at AL")}`,
    "3. 9 to 15 VDC, 25 mA at most (Bosch data sheet p3): count it against the panel's 1.4 A +AUX POWER.",
    "4. Set the range switch for the room: long range (60 ft) in corridors and big rooms, short range (25 ft) in small ones. The tamper pair is not used.",
  ] },
});

export const ALARM_I30: TypicalSpec = landed({
  ...base("I30"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Door Frame Head - Elevation", widthIn: 36 }], cableCallout: ["22/2 Cable (L3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BE", "DPC"],
  parts: [b208With(POINT, true), DSC_CONTACT],
  cables: [{ id: "L3", code: "L3", label: "DPC-xx-yy", conductors: [wire("Red", { resistor: EOL }), wire("Black")] }],
  avLines: [{ cable: "L3", from: { part: "BE", lands: POINT }, drops: [{ part: "DPC", lands: ["A", "B"] }] }],
  operation: { heading: "Door Position Contact", paragraphs: ["The contact is closed while the door is shut. Opening the door opens the point; a cut or shorted wire reads as trouble."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Switch on the frame head, magnet on the door's top edge, on the latch side, aligned; GRI gives a 1 in working gap.",
    `2. 22/2 (L3) to the point and its COM. ${EOL_NOTE("the Red lead")}`,
    "3. Program the point as a perimeter door, single end-of-line, in RPS or at a keypad.",
  ] },
});

/** I31: the Potter HUSD-15BL on its own point (as DSC's I32), with Bosch's 1 kΩ resistor. */
export const ALARM_I31: TypicalSpec = landed({
  ...base("I31"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", under: "desk", caption: "Under the Desk or Counter - Section", widthIn: 36 }], cableCallout: ["22/2 Cable (L3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BE", "PB"],
  parts: [b208With(POINT, true), HUSD15BL],
  cables: [{ id: "L3", code: "L3", label: "PB-xx-yy", conductors: [wire("Red", { resistor: EOL }), wire("Black")] }],
  avLines: [{ cable: "L3", from: { part: "BE", lands: POINT }, drops: [{ part: "PB", lands: ["NC", "COMM"] }] }],
  operation: { heading: "Wired Panic Button", paragraphs: ["The button's contact is closed at rest. Pressing both buttons opens the point, and the panel sends a silent panic alarm whether it is armed or not. The button latches until you reset it with its tool."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Fix the button under the desk or counter top, out of sight, where the seated person's hand reaches it. Confirm each spot with the owner.",
    `2. 22/2 (L3): Red to N.C. and the point, Black to COMM and COM. Leave N.O. unused. ${EOL_NOTE("the Red lead")}`,
    "3. Give each button its own point, so the call center sees which room called. Program it as a 24-hour silent panic point.",
  ] },
});

export const BOSCH_ALARM_TYPICALS: readonly TypicalSpec[] = [ALARM_I26, ALARM_I27, ALARM_I28, ALARM_I29, ALARM_I30, ALARM_I31];
