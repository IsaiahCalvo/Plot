import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { MONITORED_RELAY } from "./alarm-f141-parts.ts";
import { BURG_BUS, GEMC_BATTERY, GEMC_BK1, GEMC_EZM8, GEMC_NL_MOD, GEMC_PANEL, NAPCO_EOL_OHMS, gemcWith } from "./napco-alarm-parts.ts";

/**
 * NAPCO Gemini C-Series head end (family I, kind "alarm"; KAL-612 fixes 161). Blind test set 10 jobs 03 and 04 and set 9
 * job 03 all specify a NAPCO GEMC panel; Plot offered only Verkada, DSC and Bosch (round 1 summary, gap 161).
 * - I43 the GEMC-BURG256KT panel with its built-in dialer on the owner's phone line and the GEMC-NL-MOD on the LAN
 *   (Ptarmigan E401 notes 3 and 8; Ravenwood E505 notes 3 and 9).
 * - I44 a GEMC-EZM8 zone expander and I45 a GEMC-BK1 keypad on the burg bus (Ptarmigan E401: "keypad/communication
 *   cable", BK1 keypads at the main entrance and corridor).
 * - I52 the fire alarm input: the F8ZCPIM in the panel takes the fire alarm panel's alarm, trouble, flow and supervisory
 *   relays, with a GEMC-FK1 fire keypad on the panel's front (Ptarmigan E401 note 1 and the fire keypad callout).
 * Facts and sources: napco-alarm-parts.ts, docs/reference/products/napco-intrusion.md.
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const base = (code: string): Pick<TypicalSpec, "code" | "title" | "font" | "labelLegend"> => ({ code, title: `Intrusion Type ${code} Detail`, font: "arial", labelLegend: LEGEND });
const wire = (color: string, extra: Partial<CableSpec["conductors"][number]> = {}) => ({ color, to: [], ...extra });
const BUS: string[] = [...BURG_BUS];
const busCable = (label: string): CableSpec => ({ id: "D3", code: "D3", label, conductors: ["Red", "Black", "Green", "Yellow"].map((c) => wire(c)) });
const BUS_NOTE = "Burg bus on 18/4 (D3): Red to RED (+), Black to BLK (−), Green to GRN, Yellow to YEL, at the panel's burglary module. Keep each run within 1,000 ft of 18 AWG (750 ft of 22 AWG). Remove AC and battery power before you wire.";

export const ALARM_I43: TypicalSpec = landed({
  ...base("I43"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Control Panel - Closet Backboard", widthIn: 48, parts: ["BP", "NL"] }], cableCallout: ["CAT6 (A1)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "NL", "BATT"],
  parts: [gemcWith(["L", "N", "G", "BAT+", "BAT-", "LINE1"]), GEMC_NL_MOD, GEMC_BATTERY],
  cables: [
    { id: "A1", code: "A1", label: "BP-xx-yy", home: "To Network Switch (By Others)", plugTo: "NL:ETH", conductors: [] },
    { id: "TEL", code: "", home: "To RJ31X Jack on the Phone Line (By Others)", plugTo: "BP:LINE1", conductors: [] },
    { id: "PWR", code: "", home: "To 120 VAC Circuit (By Electrical Contractor)", conductors: [wire("Black"), wire("White"), wire("Green")] },
    { id: "BAT", code: "", conductors: [wire("Red"), wire("Black")] },
  ],
  avLines: [
    { cable: "A1", drops: [{ part: "NL", lands: ["ETH"] }] },
    { cable: "TEL", drops: [{ part: "BP", lands: ["LINE1"] }] },
    { cable: "PWR", drops: [{ part: "BP", lands: ["L", "N", "G"] }] },
    { cable: "BAT", from: { part: "BP", lands: ["BAT+", "BAT-"] }, drops: [{ part: "BATT", lands: ["+", "-"] }] },
  ],
  operation: { heading: "Control Panel", paragraphs: ["The panel reads up to 255 zones: single-point modules on its BSLC loops, keypads and zone expanders on its burg bus. It reports to the central station over the network module, with its own dialer on the phone line as the backup path. The batteries carry it through a power outage."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the panel in its enclosure on the plywood backboard. Wire its 24 VDC 4 A supply to a dedicated 120 VAC, 15 A circuit, by the electrical contractor (data sheet WI1886).",
    "2. Two 12 VDC batteries in series give its 24 VDC. Connect them last, after all other wiring.",
    "3. Aux power and the burg bus give 12 VDC at 1.4 A in all for the keypads, modules and detectors.",
    "4. Plug the GEMC-NL-MOD into the panel's RJ-25 jack and run CAT6 (A1) to the network switch. Test reporting over the network once the panel is up.",
    "5. Plug the owner's phone line into TELCO LINE 1 through an RJ31X jack, so the built-in dialer reports when the network is down.",
    "6. Program the zones, areas and reporting in PCD-Windows Quickloader or at a keypad.",
  ] },
});

export const ALARM_I44: TypicalSpec = landed({
  ...base("I44"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Zone Expander - Wall Elevation", widthIn: 36, parts: ["BE"] }], cableCallout: ["18/4 (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "BE"],
  parts: [gemcWith(BUS, true), GEMC_EZM8],
  cables: [busCable("BE-xx-yy")],
  avLines: [{ cable: "D3", from: { part: "BP", lands: BUS }, drops: [{ part: "BE", lands: BUS }] }],
  operation: { heading: "Zone Expander", paragraphs: ["The GEMC-EZM8 adds 8 supervised zones on the burg bus, for old wired devices close together that need no single-point module of their own."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the GEMC-EZM8 in its own enclosure or inside the panel's enclosure.",
    `2. ${BUS_NOTE}`,
    "3. Set its address on its switches; the panel takes 31 on the burg bus. End each zone with a 2.2 kΩ resistor at the device.",
    "4. The module draws 60 mA: count it against the panel's 1.4 A.",
  ] },
});

export const ALARM_I45: TypicalSpec = landed({
  ...base("I45"),
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Keypad at the Entry - Wall Elevation", widthIn: 36 }], cableCallout: ["18/4 (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "KP"],
  parts: [gemcWith(BUS, true), GEMC_BK1],
  cables: [busCable("KP-xx-yy")],
  avLines: [{ cable: "D3", from: { part: "BP", lands: BUS }, drops: [{ part: "KP", lands: BUS }] }],
  operation: { heading: "Keypad", paragraphs: ["Users arm and disarm their areas with their own codes. The keypad takes power and data from the burg bus, so it runs on the panel's batteries."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the GEMC-BK1 on a double-gang box near the entry door it serves.",
    `2. ${BUS_NOTE} On 22 AWG, keep a run within 1,000 ft divided by the keypads on it (BK1 spec sheet).`,
    "3. 110 mA, 120 mA with its 4-zone expander in use: count it against the panel's 1.4 A.",
    "4. Keypad shall be mounted {KP} AFF to center, unless otherwise noted.",
  ] },
});

/** The fire alarm panel's relays, by others, in the order the module's first four zones take them. */
const FIRE_RELAYS = [{ id: "FA1", word: "Alarm" }, { id: "FA2", word: "Trouble" }, { id: "FA3", word: "Waterflow" }, { id: "FA4", word: "Supervisory" }] as const;
function fireRelay(id: string, word: string, first: boolean): PartSpec {
  return {
    ...MONITORED_RELAY, id, label: `${word} Relay`, nameLines: [`Fire Alarm Panel ${word} Relay`, "(by others)"],
    keyText: `Fire Alarm Panel ${word} Relay, Normally Open, by Others`, productId: `Fire alarm ${word.toLowerCase()} relay`,
    size: { w: 3, h: 2, d: 1 }, ...(first ? {} : { keyed: false }),
    terminals: [{ name: "C", text: "C", role: "relayC", contact: word }, { name: "NO", text: "NO", role: "relayNO", contact: word, blockStart: true }],
  };
}

/** The F8ZCPIM plugs into the panel: its first four zones, drawn in the closet at the head of the 22/8 from the relays. */
const F8ZCPIM: PartSpec = {
  id: "FI", kind: "other", label: "Fire Alarm Input Module", nameLines: ["Fire Zone Plug-In Module, 8 Zones", "(NAPCO GEMC-F8ZCPIM, in the panel)"],
  keyText: "NAPCO, Gemini C-Series 8-Zone Conventional Fire Plug-In Module, GEMC-F8ZCPIM", productId: "NAPCO GEMC-F8ZCPIM",
  // In the closet, in the panel's enclosure: the head end the relays' cable lands on, bought with this Typical.
  role: "remote", mountRole: "box",
  size: { w: 4, h: 3, d: 1 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [1, 2, 3, 4].flatMap((n) => [
    { name: `Z${n}`, text: `Z${n}`, role: "signal" as const, zone: { loop: `Zone ${n}`, end: "hi" as const, eolOhms: NAPCO_EOL_OHMS }, ...(n === 1 ? { strip: "Fire Zones" } : { blockStart: true }) },
    { name: `Z${n} COM`, text: "COM", role: "signal" as const, zone: { loop: `Zone ${n}`, end: "lo" as const, eolOhms: NAPCO_EOL_OHMS } },
  ]),
};
const FK1: PartSpec = {
  id: "FK", kind: "other", label: "Fire Keypad", nameLines: ["LCD Fire Keypad, on the Panel", "(NAPCO GEMC-FK1)"],
  keyText: "NAPCO, Gemini C-Series LCD Fire Keypad, Red, GEMC-FK1", productId: "NAPCO GEMC-FK1",
  role: "remote",
  size: { w: 5.875, h: 4.375, d: 1 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

export const ALARM_I52: TypicalSpec = landed({
  ...base("I52"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Relays at the Fire Alarm Panel - Wall Elevation", widthIn: 48, parts: FIRE_RELAYS.map((r) => r.id) }], cableCallout: ["22/8 (D2)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["FI", "FK", ...FIRE_RELAYS.map((r) => r.id)],
  parts: [F8ZCPIM, FK1, ...FIRE_RELAYS.map((r, i) => fireRelay(r.id, r.word, i === 0))],
  cables: [{ id: "D2", code: "D2", label: "FAI-xx-yy", conductors: ["White", "Black", "Red", "Green", "Brown", "Blue", "Orange", "Yellow"].map((c, i) => wire(c, i % 2 === 1 ? { resistor: { ohms: NAPCO_EOL_OHMS, mode: "parallel" as const, across: "C" } } : {})) }],
  avLines: [{ cable: "D2", from: { part: "FI", lands: ["Z1", "Z1 COM", "Z2", "Z2 COM", "Z3", "Z3 COM", "Z4", "Z4 COM"] }, drops: FIRE_RELAYS.map((r, i) => ({ part: r.id, lands: Array.from({ length: 8 }, (_, k) => (k === i * 2 ? "C" : k === i * 2 + 1 ? "NO" : null)) })) }],
  operation: { heading: "Fire Alarm Input", paragraphs: ["The fire alarm panel closes one relay for each condition. The plug-in module in the burglary panel reads each on its own zone, the fire keypad on the panel's front shows it, and the panel reports it whether it is armed or not."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Plug the GEMC-F8ZCPIM into the panel and mount the GEMC-FK1 fire keypad on the panel's front.",
    "2. Each relay takes its own zone: alarm on zone 1, trouble on 2, waterflow on 3 and supervisory on 4. Run 22/8 (D2) from the fire alarm panel's relays to the module, with a 2.2 kΩ end-of-line resistor across C and N.O. at each relay. The fire alarm contractor furnishes and sets the relays.",
    "3. Program each zone as a 24-hour fire supervisory zone that reports to the central station.",
  ] },
});

export const NAPCO_HEAD_TYPICALS: readonly TypicalSpec[] = [ALARM_I43, ALARM_I44, ALARM_I45, ALARM_I52];
