import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { DS1101I, KP1, MONITORED_RELAY } from "./alarm-f141-parts.ts";
import { DSC_CONTACT, PDL1_W18G } from "./dsc-alarm-parts.ts";
import { HUSD15BL } from "./alarm-field-parts.ts";
import { GEMC_1PT, NAPCO_EOL_OHMS, SLC, gemcWith } from "./napco-alarm-parts.ts";

/**
 * NAPCO Gemini C-Series points (KAL-612 fixes 161): every device on its own GEMC-BSLC-1PT single-point zone module on the
 * panel's BSLC loop, as the engineers draw it (Ptarmigan E401 notes 4 and 5: "each non-addressable device shall be
 * connected to a single point zone module which shall then be connected to the BSLC bus"; Ravenwood E505 note 7).
 * - Contacts, panic buttons, key switches and building alarm relays take the loop pair alone: 22/1P (G1), Ptarmigan's
 *   cable 2, "multi-drop RS-485 communications cable - 1 pair".
 * - Motions and glass breaks also need 12 V: 22/4 (D4), Ravenwood's cable 1, "multi-drop communications/power cable".
 * I46 motion, I47 door contact, I48 glass break, I49 monitor point, I50 panic button, I51 key switch. The device closes
 * the 1PT's zone through NAPCO's 2.2 kΩ resistor (WI1718 Fig. 4); a normally open one takes it across its contact.
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const wire = (color: string, extra: Partial<CableSpec["conductors"][number]> = {}) => ({ color, to: [], ...extra });
const SERIES = { ohms: NAPCO_EOL_OHMS, mode: "series" as const };
const ACROSS = { ohms: NAPCO_EOL_OHMS, mode: "parallel" as const, across: "C" };
const LOOP_NOTE = "The BSLC loop is not polarized: land it on the module's terminals 3 and 4 (WI1718). Each module has its own factory ID; enter it with the zone number when you program the zone. Keep the zone lead under 300 Ω.";

type Point = {
  code: string; device: PartSpec; lands: [string, string]; tag: string; normallyOpen?: boolean; powered?: boolean;
  caption: string; mount?: "wall" | "backboard"; under?: "desk"; heading: string; operation: string; notes: string[];
};

function slcPoint(p: Point): TypicalSpec {
  const cable: CableSpec = p.powered
    ? { id: "D4", code: "D4", label: `${p.tag}-xx-yy`, conductors: [wire("Red"), wire("Black"), wire("Green"), wire("White")] }
    : { id: "G1", code: "G1", label: `${p.tag}-xx-yy`, conductors: [wire("Red"), wire("Black")] };
  const lead: CableSpec = { id: "ZONE", code: "", conductors: p.normallyOpen ? [wire("Red"), wire("Black", { resistor: ACROSS })] : [wire("Red", { resistor: SERIES }), wire("Black")] };
  const panel = gemcWith(p.powered ? ["AUX+", "AUX-", ...SLC] : [...SLC], true);
  const line = p.powered
    ? { cable: "D4", from: { part: "BP", lands: ["AUX+", "AUX-", "SLC+", "SLC-"] }, drops: [{ part: "SP", lands: [null, null, "3", "4"] }, { part: p.device.id, lands: ["+", "-", null, null] }] }
    : { cable: "G1", from: { part: "BP", lands: ["SLC+", "SLC-"] }, drops: [{ part: "SP", lands: ["3", "4"] }] };
  const callout = p.powered ? "22/4 Cable (D4)" : "22/1P Cable (G1)";
  return landed({
    code: p.code, title: `Intrusion Type ${p.code} Detail`, font: "arial", labelLegend: LEGEND,
    // The device names the Device and its BOM row; the single-point module is its own row.
    leadPart: p.device.id,
    context: { kind: "av", ...ROOM, ...(p.powered ? { ceilingIn: 120 } : {}), views: [{ mount: p.mount ?? "wall", ...(p.under ? { under: p.under } : {}), caption: p.caption, widthIn: 36, ...(p.mount === "backboard" ? { parts: [p.device.id] } : {}) }], cableCallout: [callout, "thru J-hooks or 3/4\" conduit"] },
    deviceOrder: ["BP", "SP", p.device.id],
    parts: [panel, GEMC_1PT, p.device],
    cables: [cable, lead],
    avLines: [line, { cable: "ZONE", from: { part: "SP", lands: ["1", "2"] }, drops: [{ part: p.device.id, lands: p.lands }] }],
    operation: { heading: p.heading, paragraphs: [p.operation] },
    notes: { heading: "Notes:", paragraphs: p.notes.map((n, i) => `${i + 1}. ${n}`) },
  });
}

const MODULE_NOTE = "Mount the GEMC-BSLC-1PT on its plate above the ceiling or in a box near the device.";
const powered = (part: string) => `22/4 (D4): Red and Black to the panel's AUX + and − and the ${part}'s + and −, Green and White to the BSLC loop. ${LOOP_NOTE}`;
const loop = `22/1P (G1) is the BSLC loop. ${LOOP_NOTE}`;

export const ALARM_I46 = slcPoint({
  code: "I46", device: PDL1_W18G, lands: ["AL 1", "AL 2"], tag: "MS", powered: true, caption: "Corner or Wall Mount - Elevation", heading: "Motion Sensor",
  operation: "The panel's aux power powers the sensor. Its alarm relay holds the single-point module's zone closed through the resistor and opens on motion.",
  notes: ["Mount level on a flat wall or in a corner, 7 to 10 ft above the floor (Bosch data sheet p3). Aim it so intruders cross its view.", `${MODULE_NOTE} The 2.2 kΩ resistor goes in series on the Red lead at AL.`, powered("sensor"), "9 to 15 VDC, 25 mA at most: count it against the panel's 1.4 A."],
});

export const ALARM_I47 = slcPoint({
  code: "I47", device: DSC_CONTACT, lands: ["A", "B"], tag: "DPC", caption: "Door Frame Head - Elevation", heading: "Door Position Contact",
  operation: "The contact is closed while the door is shut. Opening the door opens the zone of its single-point module, which reports on the BSLC loop.",
  notes: ["Switch on the frame head, magnet on the door's top edge, on the latch side, aligned; GRI gives a 1 in working gap.", `${MODULE_NOTE} The 2.2 kΩ resistor goes in series on the Red lead at the contact.`, loop, "For a pair of doors, wire the two contacts in series on one module and program it as one zone."],
});

export const ALARM_I48 = slcPoint({
  code: "I48", device: DS1101I, lands: ["C", "NC"], tag: "GB", powered: true, caption: "Ceiling or Wall Facing the Glass - Elevation", heading: "Glass Break Detector",
  operation: "The panel's aux power powers the detector. It listens for breaking glass; its alarm relay holds the module's zone closed through the resistor and opens when glass breaks.",
  notes: ["Mount on the ceiling, or on the wall facing or beside the glass, within 25 ft of every pane it covers (Bosch data sheet).", `${MODULE_NOTE} The 2.2 kΩ resistor goes in series on the Red lead at the detector.`, powered("detector"), "23 mA at 12 VDC: count it against the panel's 1.4 A. Test each detector with the DS1110i tester."],
});

export const ALARM_I49 = slcPoint({
  code: "I49", device: MONITORED_RELAY, lands: ["C", "NO"], tag: "MP", normallyOpen: true, mount: "backboard", caption: "Relay at the Fire Alarm or Controls Panel - Elevation", heading: "Monitor Point",
  operation: "The relay is open at rest. When the building system closes it, it shorts the resistor and the zone reports to the central station.",
  notes: ["One relay a module: each building alarm (boiler, fuel oil, generator run or trouble, phase loss, freeze) takes its own. The controls contractor furnishes and sets each relay.", `${MODULE_NOTE} The 2.2 kΩ resistor goes across C and N.O. at the relay.`, loop, "Program each as a 24-hour zone."],
});

export const ALARM_I50 = slcPoint({
  code: "I50", device: HUSD15BL, lands: ["NC", "COMM"], tag: "PB", mount: "wall", under: "desk", caption: "Under the Desk or Counter - Section", heading: "Wired Panic Button",
  operation: "The button's contact is closed at rest. Pressing both buttons opens the zone, and the panel sends a silent panic alarm whether it is armed or not.",
  notes: ["Fix the button under the desk or counter top, out of sight, where the seated person's hand reaches it.", `${MODULE_NOTE} The 2.2 kΩ resistor goes in series on the Red lead at N.C.; leave N.O. unused.`, loop, "Give each button its own module and program it as a 24-hour silent panic zone."],
});

export const ALARM_I51 = slcPoint({
  code: "I51", device: KP1, lands: ["C", "NO"], tag: "KS", normallyOpen: true, caption: "Key Switch Beside the Door - Elevation", heading: "Arming Key Switch",
  operation: "Turning the key closes the switch for a moment and shorts the resistor. The panel arms the switch's area, or disarms it when it is armed.",
  notes: ["Mount the key switch on a single gang box beside the door it serves.", `${MODULE_NOTE} The 2.2 kΩ resistor goes across C and N.O. at the switch.`, loop, "Program the zone as a keyswitch arming zone. Key switch shall be mounted {KS} AFF to center, unless otherwise noted."],
});

export const NAPCO_POINT_TYPICALS: readonly TypicalSpec[] = [ALARM_I46, ALARM_I47, ALARM_I48, ALARM_I49, ALARM_I50, ALARM_I51];
