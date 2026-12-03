import type { CableSpec, PartSpec, Terminal, TypicalSpec } from "../types.ts";
import { ROOM, landed } from "./lens-kit.ts";
import { SDI2, b9512gWith } from "./bosch-alarm-parts.ts";
import { BURG_BUS, gemcWith } from "./napco-alarm-parts.ts";

/**
 * Relay outputs to the building controls (KAL-612 fixes 161, item 2). The engineers report the alarm's armed and alarm
 * states to the building automation (DDC) panel on relays: Ptarmigan (set 10 job 04) E401 note 6, "Provide relay output
 * module RM3008 for outputs to the DDC. Reconnect DDC panel to new security control panel", with Security Arm/Disarm,
 * Security Alarm and Phase Loss on the riser's "Output to DDC System"; Ravenwood (set 10 job 03) E505 note 5, Security
 * Arm/Disarm and Security Alarm. The module sits with the panel on its bus; one cable runs to the DDC panel's inputs.
 * - I53 Bosch B308 octo-output module on SDI2 (B308 data sheet: 8 Form C relays, 1.0 A at 5 to 24 VDC; PWR, A, B, COM
 *   on SDI2; 22 mA plus 16 mA a relay, 150 mA with all on; 2.9 x 5.0 x 0.6 in; in the panel's enclosure or a D203).
 * - I54 NAPCO GEMC-RM3008 relay module on the burg bus (Gemini C-Series installation instructions vol. 3: 8 relays,
 *   contacts 2 A at 30 V; 22 mA plus 12 mA a relay; up to 11 on the burg bus, spec A593B). NAPCO tech FAQ 850: the GEMC
 *   has no programmable output that follows arming, so a relay module gives it.
 * The Block sits at the DDC panel, so its cable (18/6, C1, RO-xx-yy) is measured from there to the alarm panel.
 */

const LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
const base = (code: string): Pick<TypicalSpec, "code" | "title" | "font" | "labelLegend"> => ({ code, title: `Intrusion Type ${code} Detail`, font: "arial", labelLegend: LEGEND });
const wire = (color: string) => ({ color, to: [] });

/** The three outputs the designs land: armed (arm/disarm), alarm, and one more the controls contractor asks for. */
const OUTPUTS = ["Armed", "Alarm", "Spare"] as const;

function relays(): Terminal[] {
  return OUTPUTS.flatMap((word, i) => [
    { name: `C${i + 1}`, text: `C${i + 1}`, role: "relayC" as const, contact: word, ...(i === 0 ? { strip: "Relays" } : { blockStart: true }) },
    { name: `NO${i + 1}`, text: `NO${i + 1}`, role: "relayNO" as const, contact: word },
  ]);
}

type BusRole = "power+" | "power-" | "data";
function busIn(names: readonly string[], text: readonly string[], roles: readonly BusRole[]): Terminal[] {
  return names.map((name, i) => ({ name, text: text[i]!, role: roles[i]!, ...(i === 0 ? { strip: "Bus" } : {}) }));
}

const B308: PartSpec = {
  id: "BE", kind: "other", label: "Relay Output Module", nameLines: ["Octo-Output Module, 8 Relays", "(Bosch B308, in the Panel's Enclosure)"],
  keyText: "Bosch, Octo-Output Module on SDI2, 8 Form C Relays, B308", productId: "Bosch B308", drawMa: 150, mountRole: "box",
  size: { w: 2.9, h: 5, d: 0.6 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [...busIn(SDI2, ["PWR", "A", "B", "COM"], ["power+", "data", "data", "power-"]), ...relays()],
};

const RM3008: PartSpec = {
  id: "BE", kind: "other", label: "Relay Output Module", nameLines: ["Relay Module, 8 Relays", "(NAPCO GEMC-RM3008, at the Panel)"],
  keyText: "NAPCO, Gemini C-Series 8-Relay Output Module, GEMC-RM3008", productId: "NAPCO GEMC-RM3008", drawMa: 118, mountRole: "box",
  size: { w: 4.5, h: 6, d: 1.25 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [...busIn(BURG_BUS, ["RED (+)", "BLK (−)", "GRN", "YEL"], ["power+", "power-", "data", "data"]), ...relays()],
};

/** The building automation panel, by the controls contractor: one dry contact input for each output. */
const DDC: PartSpec = {
  id: "DDC", kind: "other", label: "Building Controls Panel", nameLines: ["Building Automation (DDC) Panel"],
  keyText: "Building Automation (DDC) Panel, Dry Contact Inputs", productId: "DDC panel (by controls contractor)",
  byOthers: true, role: "remote", size: { w: 16, h: 20, d: 6 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: OUTPUTS.flatMap((word, i) => [
    { name: `DI${i + 1}`, text: `DI ${i + 1} (${word})`, role: "signal" as const, ...(i === 0 ? {} : { blockStart: true }) },
    { name: `DI${i + 1} COM`, text: "COM", role: "signal" as const },
  ]),
};

const C1: CableSpec = { id: "C1", code: "C1", label: "RO-xx-yy", conductors: ["Red", "Black", "White", "Green", "Yellow", "Blue"].map(wire) };
const C1_LINE = { cable: "C1", from: { part: "BE", lands: ["C1", "NO1", "C2", "NO2", "C3", "NO3"] }, drops: [{ part: "DDC", lands: ["DI1", "DI1 COM", "DI2", "DI2 COM", "DI3", "DI3 COM"] }] };
const OPERATION = "The module's relay 1 closes while the alarm is armed and opens when it is disarmed. Relay 2 closes while the alarm is in alarm. The building controls read each on a dry contact input to set the building back or call for help.";
const C1_NOTE = "18/6 (C1) from the module to the building controls panel: Red and Black on relay 1 (armed), White and Green on relay 2 (alarm), Yellow and Blue on relay 3 (spare), each C and N.O. to one dry contact input and its common. The controls contractor lands and programs the inputs.";

function relayTypical(code: string, module: PartSpec, panel: PartSpec, bus: CableSpec, busNames: readonly string[], notes: string[], heading: string): TypicalSpec {
  return landed({
    ...base(code),
    leadPart: "BE",
    context: { kind: "av", ...ROOM, views: [{ mount: "backboard", caption: "Relay Module at the Alarm Panel, Cable to the Building Controls - Elevation", widthIn: 48, parts: ["BE"] }], cableCallout: ["18/6 (C1)", "thru J-hooks or 3/4\" conduit"] },
    deviceOrder: ["BP", "BE", "DDC"],
    parts: [panel, module, DDC],
    cables: [bus, C1],
    avLines: [{ cable: bus.id, from: { part: "BP", lands: [...busNames] }, drops: [{ part: "BE", lands: [...busNames] }] }, C1_LINE],
    operation: { heading, paragraphs: [OPERATION] },
    notes: { heading: "Notes:", paragraphs: notes.map((n, i) => `${i + 1}. ${n}`) },
  });
}

export const ALARM_I53: TypicalSpec = relayTypical("I53", B308, b9512gWith([...SDI2], true),
  { id: "SDI2", code: "", conductors: ["Red", "Yellow", "Green", "Black"].map(wire) }, SDI2, [
    "Mount the B308 in the panel's B8103 enclosure, or in a D203 beside it, and set its address. It takes up to 1.0 A at 24 VDC on each relay (B308 data sheet).",
    "SDI2 from the panel: Red to PWR, Yellow to A, Green to B, Black to COM.",
    C1_NOTE,
    "Program relay 1 to follow the area's armed state and relay 2 to follow its alarm. It draws 22 mA, plus 16 mA for each relay that is on: count it against the panel's aux power.",
  ], "Relay Outputs to the Building Controls (Bosch B308)");

export const ALARM_I54: TypicalSpec = relayTypical("I54", RM3008, gemcWith([...BURG_BUS], true),
  { id: "BURG", code: "", conductors: ["Red", "Black", "Green", "Yellow"].map(wire) }, BURG_BUS, [
    "Mount the GEMC-RM3008 at the panel and set its address. Each relay takes up to 2 A at 30 VDC (installation instructions).",
    "Burg bus from the panel: Red to RED (+), Black to BLK (−), Green to GRN, Yellow to YEL.",
    C1_NOTE,
    "Program relay 1 to follow the area's armed state and relay 2 to follow its alarm. It draws 22 mA, plus 12 mA for each relay that is on: count it against the panel's 1.4 A.",
  ], "Relay Outputs to the Building Controls (NAPCO GEMC-RM3008)");

export const RELAY_OUTPUT_TYPICALS: readonly TypicalSpec[] = [ALARM_I53, ALARM_I54];
