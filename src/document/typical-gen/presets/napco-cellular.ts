import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { GEMC_BATTERY, GEMC_NL_MOD, gemcWith } from "./napco-alarm-parts.ts";
import { ALARM_I43 } from "./napco-alarm.ts";

/**
 * I57, the NAPCO panel with a cellular communicator (KAL-612 fixes 167 item 4). Ravenwood ES (blind test set 10 job 03)
 * E505 draws a "cellular communicator" beside the GEMC panel, note 9 "provide connection to cellular network"; Ptarmigan
 * (set 10 job 04) and Begich (set 9 job 03) keep the built-in dialer on the phone line, so I43 stays the default and I57
 * is the panel you pick when the set shows a cellular path.
 * - NAPCO StarLink intrusion LTE data sheet A737: StarLink works with GEMC panels, captures the panel's dialer ("auto-dialer
 *   capture"), wires "2 ea. Power (12V & Ground) & 2 ea. Panel (Tip & Ring)", 11-15 VDC from the panel, 71 mA (200 mA
 *   peak in transmission), 5-3/8 x 7-7/8 x 1-7/8 in. SLE-LTEV-CB is the Verizon LTE mercantile (commercial burglary)
 *   model in a metal enclosure.
 */

/** NAPCO StarLink SLE-LTEV-CB on the panel's dialer and 12 V aux (A737). */
export const STARLINK: PartSpec = {
  id: "CELL", kind: "other", label: "Cellular Communicator", nameLines: ["Cellular Communicator, LTE", "(NAPCO StarLink SLE-LTEV-CB)"],
  keyText: "NAPCO, StarLink Commercial Burglary LTE Cellular Communicator (Verizon), Metal Enclosure, SLE-LTEV-CB", productId: "NAPCO SLE-LTEV-CB", drawMa: 71,
  size: { w: 7.875, h: 5.375, d: 1.875 }, mount: { heightIn: 72, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [
    { name: "+12V", text: "+12 VDC", strip: "Power", role: "power+" },
    { name: "GND", text: "GND", role: "power-" },
    { name: "TIP", text: "PANEL TIP", strip: "Panel", role: "data", blockStart: true },
    { name: "RING", text: "PANEL RING", role: "data" },
  ],
};

const wire = (color: string) => ({ color, to: [] });
const cables: CableSpec[] = [
  { id: "A1", code: "A1", label: "BP-xx-yy", home: "To Network Switch (By Others)", plugTo: "NL:ETH", conductors: [] },
  { id: "PWR", code: "", home: "To 120 VAC Circuit (By Electrical Contractor)", conductors: [wire("Black"), wire("White"), wire("Green")] },
  { id: "BAT", code: "", conductors: [wire("Red"), wire("Black")] },
  { id: "CP", code: "", conductors: [wire("Red"), wire("Black")] },
  { id: "TEL", code: "", conductors: [wire("Green"), wire("Red")] },
];

export const ALARM_I57: TypicalSpec = landed({
  ...ALARM_I43,
  code: "I57",
  title: "Intrusion Type I57 Detail",
  context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Control Panel - Closet Backboard", widthIn: 48, parts: ["BP", "NL", "CELL"] }], cableCallout: ["CAT6 (A1)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["BP", "NL", "CELL", "BATT"],
  parts: [gemcWith(["L", "N", "G", "BAT+", "BAT-", "TIP", "RING", "AUX+", "AUX-"]), GEMC_NL_MOD, STARLINK, GEMC_BATTERY],
  cables,
  avLines: [
    { cable: "A1", drops: [{ part: "NL", lands: ["ETH"] }] },
    { cable: "PWR", drops: [{ part: "BP", lands: ["L", "N", "G"] }] },
    { cable: "BAT", from: { part: "BP", lands: ["BAT+", "BAT-"] }, drops: [{ part: "BATT", lands: ["+", "-"] }] },
    { cable: "CP", from: { part: "BP", lands: ["AUX+", "AUX-"] }, drops: [{ part: "CELL", lands: ["+12V", "GND"] }] },
    { cable: "TEL", from: { part: "BP", lands: ["TIP", "RING"] }, drops: [{ part: "CELL", lands: ["TIP", "RING"] }] },
  ],
  operation: { heading: "Control Panel", paragraphs: ["The panel reads up to 255 zones: single-point modules on its BSLC loops, keypads and zone expanders on its burg bus. It reports to the central station over the network module, and its built-in dialer reports over the StarLink cellular communicator when the network is down. The batteries carry it through a power outage."] },
  notes: { heading: "Notes:", paragraphs: [
    "1. Mount the panel in its enclosure on the plywood backboard. Wire its 24 VDC 4 A supply to a dedicated 120 VAC, 15 A circuit, by the electrical contractor (data sheet WI1886).",
    "2. Two 12 VDC batteries in series give its 24 VDC. Connect them last, after all other wiring.",
    "3. Aux power and the burg bus give 12 VDC at 1.4 A in all for the keypads, modules, detectors and the communicator.",
    "4. Plug the GEMC-NL-MOD into the panel's RJ-25 jack and run CAT6 (A1) to the network switch. Test reporting over the network once the panel is up.",
    "5. Mount the StarLink above the panel, with its antenna up. Wire its 12 V and ground to the panel's aux, and its panel tip and ring to the panel's telephone line terminals, so it captures the dialer (StarLink data sheet A737: 71 mA, 200 mA when it sends). Activate it with the central station before you test.",
    "6. Program the zones, areas and reporting in PCD-Windows Quickloader or at a keypad.",
  ] },
});
