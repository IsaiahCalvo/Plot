import type { CableSpec, TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { EOL_OHMS, FACP, LTE_2, RECEPTACLE, VBX_BATTERY, BE32, be32With, bp52With } from "./verkada-alarm-parts.ts";
import { VERKADA_ALARM_FIELD } from "./verkada-alarm-field.ts";

/**
 * Verkada wired intrusion alarm (family I, kind "alarm"), from Verkada's own
 * install guides (docs/reference/products/verkada-alarms.md). I1 the panel
 * head end with its battery, cellular communicator, first expander and the
 * fire alarm tie-in; I2 an expander out in the building; I3 a keypad; I4 a
 * wired motion sensor; I5 a siren strobe; I6 a door position contact.
 * Keypads, expanders and siren strobes ride the panel's RS-485 ports on
 * shielded 18/4 (D3); motions take 22/4 (D4), contacts 22/2 (L3).
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const base = (code: string): Pick<TypicalSpec, "code" | "title" | "font" | "labelLegend"> => ({ code, title: `Intrusion Type ${code} Detail`, font: "arial", labelLegend: LEGEND });
const wire = (color: string, extra: Partial<CableSpec["conductors"][number]> = {}) => ({ color, to: [], ...extra });

/** Shielded 18/4 on an RS-485 port: Red +, Black −, Green A, White B (BP52 guide p. 16 draws red, black, green, white). */
const bus = (id: string, label: string, extra: Partial<CableSpec> = {}): CableSpec => ({ id, code: "D3", label, conductors: ["Red", "Black", "Green", "White"].map((c) => wire(c)), ...extra });
/** The next BE32 on the chain, drawn in the wiring only. */
const NEXT = { ...be32With(["IN +", "IN -", "IN A", "IN B"], true), id: "BE2", nameLines: ["Next Expander", "(Verkada BE32)"] };
const BUS_LANDS = (port: string) => [`${port} +`, `${port} -`, `${port} A`, `${port} B`];

const BUS_NOTES = [
  "Shielded 18/4 (D3). Land the drain at the panel end only; cut it back and tape it at the device.",
  "The panel's RS-485 ports give 36 VDC: 1.5 A each, 2.0 A for all four together (BP52 datasheet p. 4).",
];

export const ALARM_I1: TypicalSpec = landed({
  ...base("I1"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Alarm Panel - Closet Backboard", widthIn: 48, parts: ["BP", "BE", "REC"] }], cableCallout: ["CAT6 (A1), 18/4 Shielded (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "BAT", "LTE", "BE", "BE2", "FACP", "REC"],
  parts: [bp52With(["WAN", "AC", ...BUS_LANDS("RS485-1"), "Z1", "Z1 COM"]), VBX_BATTERY, LTE_2, be32With([...BUS_LANDS("IN"), ...BUS_LANDS("OUT")]), NEXT, FACP, RECEPTACLE],
  cables: [
    { id: "A1", code: "A1", label: "BP-xx-yy", home: "To Network Switch (By Others)", plugTo: "BP:WAN", conductors: [] },
    { id: "AC", code: "", tickText: "AC Cable (Supplied)", home: "To 120 VAC Unswitched Receptacle", conductors: [] },
    bus("D3", "BE-xx-yy"),
    bus("D3N", "BE-xx-yy"),
    { id: "E2", code: "E2", label: "FPI-xx-yy", conductors: [wire("Red"), wire("Black", { resistor: { ohms: EOL_OHMS, mode: "parallel", across: "C" } })] },
  ],
  avLines: [
    { cable: "A1", drops: [{ part: "BP", lands: ["WAN"] }] },
    { cable: "AC", drops: [{ part: "BP", lands: ["AC"] }] },
    { cable: "D3", from: { part: "BP", lands: BUS_LANDS("RS485-1") }, drops: [{ part: "BE", lands: BUS_LANDS("IN") }] },
    { cable: "D3N", from: { part: "BE", lands: BUS_LANDS("OUT") }, drops: [{ part: "BE2", lands: BUS_LANDS("IN") }] },
    { cable: "E2", from: { part: "BP", lands: ["Z1", "Z1 COM"] }, drops: [{ part: "FACP", lands: ["C", "NO"] }] },
  ],
  operation: { heading: "Alarm Panel", paragraphs: ["The BP52 reports every zone, keypad and siren to Verkada Command over CAT6, and over the ACC-CEL-LTE-2 when the network is down. The ACC-VBX-200WH carries the panel and its RS-485 devices through a power outage."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the BP52 on the plywood backboard on its wall mount plate, with 2 in clear on its left for the door and 8 in clear above it for the antennas (guide p. 9). Two people lift it: 16.2 lb.",
    "2. CAT6 (A1) to the WAN port. Plug the supplied AC cable into an unswitched receptacle on a dedicated circuit only after all wiring is done (guide p. 14).",
    "3. Slide the ACC-VBX-200WH into the battery slot until it clicks, last (guide p. 21). Mount the ACC-CEL-LTE-2 in the door and plug its USB cable into the panel (guide p. 20).",
    `4. Expanders on RS-485: 4 at most per chain, each BE32's OUT to the next one's IN (BE32 datasheet p. 3). ${BUS_NOTES[0]}`,
    `5. ${BUS_NOTES[1]}`,
    "6. Fire alarm tie-in: the fire alarm contractor's common alarm relay (dry, normally open) on zone 1, 18/2 (E2), the 1 kΩ end-of-line resistor across the relay at the fire panel. Program the zone as a 24-hour fire monitor zone in Command.",
  ] },
});

export const ALARM_I2: TypicalSpec = landed({
  ...base("I2"),
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Alarm Expander - Wall Elevation", widthIn: 36, parts: ["BE"] }], cableCallout: ["18/4 Shielded (D3)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "BE", "BE2"],
  parts: [bp52With(BUS_LANDS("RS485-1"), true), { ...BE32, terminals: BE32.terminals.filter((t) => t.name.startsWith("IN") || t.name.startsWith("OUT")) }, NEXT],
  cables: [bus("D3", "BE-xx-yy"), bus("D3N", "BE-xx-yy")],
  avLines: [
    { cable: "D3", from: { part: "BP", lands: BUS_LANDS("RS485-1") }, drops: [{ part: "BE", lands: BUS_LANDS("IN") }] },
    { cable: "D3N", from: { part: "BE", lands: BUS_LANDS("OUT") }, drops: [{ part: "BE2", lands: BUS_LANDS("IN") }] },
  ],
  operation: { heading: "Alarm Expander", paragraphs: ["The BE32 adds 8 zones near the doors and motions it serves, and powers them from the panel's 36 VDC on the RS-485 pair."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the BE32 on its mount plate on the wall, a 4 in square box, or a single or double gang box (guide p. 5). Route the wires through the center opening so the cover fits (p. 12).",
    `2. 4 expanders at most per chain (BE32 datasheet p. 3). ${BUS_NOTES[0]}`,
    "3. With 36 VDC from the panel, 18 AWG carries 38 W to 100 m (328 ft), 29 W to 200 m (656 ft) (guide p. 9).",
    "4. The expander's zones give 12 VDC aux, 1 A in all (guide p. 9).",
  ] },
});

export const VERKADA_ALARM_TYPICALS: readonly TypicalSpec[] = [ALARM_I1, ALARM_I2, ...VERKADA_ALARM_FIELD];
