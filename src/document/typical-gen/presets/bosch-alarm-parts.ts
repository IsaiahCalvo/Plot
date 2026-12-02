import type { PartSpec, Terminal } from "../types.ts";

/**
 * Bosch B Series / G Series wired intrusion alarm parts (KAL-612 fixes 128). Blind test set 8 job 02's spec extends an
 * existing Bosch B9512G with B208 zone expanders; Plot had no Bosch parts (plot-result gaps.md rank 7, rank 10).
 * Facts, pages and sources: docs/reference/products/bosch-intrusion.md.
 * - B9512G/B8512G Quick Installation Guide (Bosch 18617903499): panel label 16.5 VAC 40 VA, BATTERY + and −, +AUX POWER
 *   12 VDC 1.4 A, COMMON, OUTPUT A (1) and B (2) up to 1 A at 12 VDC, ON-BOARD POINTS 1 to 8 with COM and a 1 kΩ EOL
 *   (P/N 15093130-004), SDI2 PWR+/R, A/Y, B/G, COM/B; enclosures B8103, D8103, D8108A, D8109; batteries D126 and D1218.
 * - B9512G data sheet (18617768075): 599 points (8 on board), 32 keypads, two SDI2 buses, D1640 16.5 VAC 40 VA plug-in
 *   transformer, D126 12 V 7 Ah, B8103 16 x 16 x 3.5 in, board 10.625 x 7.75 x 1.875 in.
 * - B208 data sheet and installation manual: SDI2 PWR, A, B, COM; 8 inputs, each "Point" and "COM"; 1 kΩ single EOL
 *   (also 2 kΩ, none, dual 1 kΩ); 35 mA; 2.5 x 3.8 x 0.6 in; SDI2 up to 1,000 ft of unshielded 22 or 18 AWG; addresses
 *   01 to 59 on a B9512G, points address x 10 + 1 to 8.
 * - B942 installation manual: R, Y, G, B on SDI2; 200 mA standby, 300 mA alarm; 6.2 x 4.7 x 0.6 in; SDI2 up to 520 ft
 *   of 18 AWG.
 */

/** Bosch's end-of-line resistor: 1 kΩ (on-board points diagram, P/N 15093130-004; B208 manual: ICP-1K22AWG-10). */
export const BOSCH_EOL_OHMS = 1000;
/** Points on a B9512G's own board. */
export const BOSCH_PANEL_POINTS = 8;
/** B208 modules a B9512G takes (addresses 01 to 59, B208 manual), a B8512G 9. */
export const BOSCH_EXPANDERS: Readonly<Record<string, number>> = { B9512G: 59, B8512G: 9, B6512: 9, B5512: 4, B4512: 2 };
/** Each output A and B gives up to 1 A at 12 VDC (quick installation guide step 6). */
export const BOSCH_OUTPUT_MA = 1000;

/** SDI2 as the panel prints it: PWR+/R, A/Y, B/G, COM/B. */
export const SDI2 = ["PWR", "A", "B", "COM"] as const;
function sdi2(out: boolean, strip = "SDI2"): Terminal[] {
  return [
    { name: "PWR", text: "PWR", strip, role: out ? "source+" : "power+" },
    { name: "A", text: "A", role: "data" },
    { name: "B", text: "B", role: "data" },
    { name: "COM", text: "COM", role: out ? "source-" : "power-" },
  ];
}

/** One supervised point: its screw and the shared COM beside it, closed through the 1 kΩ resistor at the device. */
export function boschPoint(n: number, first = false): Terminal[] {
  const loop = `Point ${n}`;
  return [
    { name: `P${n}`, text: String(n), role: "signal", zone: { loop, end: "hi", eolOhms: BOSCH_EOL_OHMS }, ...(first ? {} : { blockStart: true }) },
    { name: `P${n} COM`, text: "COM", role: "signal", zone: { loop, end: "lo", eolOhms: BOSCH_EOL_OHMS } },
  ];
}

/** The B9512G board in its B8103 enclosure (16 x 16 x 3.5 in, data sheet). */
export const B9512G: PartSpec = {
  id: "BP", kind: "other", label: "Alarm Panel", nameLines: ["Control Panel, 599 Points", "(Bosch B9512G)"],
  keyText: "Bosch, G Series Control Panel, 599 Points, in B8103 Enclosure, B9512G", productId: "Bosch B9512G",
  mountRole: "box",
  size: { w: 16, h: 16, d: 3.5 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [
    { name: "ETH", text: "ETHERNET", jack: "rj45", role: "data" },
    { name: "AC1", text: "16.5 VAC", strip: "Class 2 Transformer", role: "power+" },
    { name: "AC2", text: "16.5 VAC", role: "power-" },
    { name: "BAT+", text: "BATTERY +", lead: "Red", role: "power+", blockStart: true },
    { name: "BAT-", text: "BATTERY −", lead: "Black", role: "power-" },
    { name: "AUX+", text: "+AUX POWER", role: "source+", blockStart: true },
    { name: "AUX-", text: "COMMON", role: "source-" },
    { name: "OUT A", text: "OUTPUT A", role: "source+", blockStart: true },
    { name: "OUT A-", text: "COMMON", role: "source-" },
    ...sdi2(true),
    ...boschPoint(1), ...boschPoint(2),
  ],
};
const pick = (part: PartSpec, names: readonly string[]): PartSpec => ({ ...part, terminals: part.terminals.filter((t) => names.includes(t.name)) });
export const b9512gWith = (names: readonly string[], remote = false): PartSpec =>
  remote ? { ...pick(B9512G, names), role: "remote", keyed: false, nameLines: ["Control Panel", "(Bosch B9512G, in the closet)"] } : pick(B9512G, names);

/** D1640: 16.5 VAC, 40 VA plug-in transformer (data sheet). Size not published. */
export const D1640: PartSpec = {
  id: "XF", kind: "powerSupply", label: "Transformer", nameLines: ["Plug-In Transformer", "16.5 VAC, 40 VA (Bosch D1640)"],
  keyText: "Bosch, Plug-In Transformer, 16.5 VAC 40 VA, D1640", productId: "Bosch D1640",
  size: { w: 2.5, h: 3.5, d: 2.5 }, mount: { heightIn: 18, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "1", text: "16.5 VAC", role: "source+" },
    { name: "2", text: "16.5 VAC", role: "source-" },
    { name: "Plug", text: "120 VAC PLUG", jack: "cord", role: "mains" },
  ],
};

/** D126: 12 V 7 Ah sealed lead-acid battery in the enclosure (data sheet). */
export const D126: PartSpec = {
  id: "BATT", kind: "powerSupply", label: "Battery", nameLines: ["Battery", "12 VDC, 7 Ah (Bosch D126)"],
  keyText: "Bosch, Battery, 12 VDC 7 Ah, Sealed Lead-Acid, D126", productId: "Bosch D126",
  size: { w: 6, h: 2.6, d: 3.7 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [{ name: "+", text: "+ (Red)", role: "source+" }, { name: "-", text: "− (Black)", role: "source-" }],
};

/** B208 octo-input module on SDI2, 35 mA, in a B8103 beside the panel or its own enclosure (B208 manual). */
export const B208: PartSpec = {
  id: "BE", kind: "other", label: "Zone Expander", nameLines: ["Octo-Input Module, 8 Points", "(Bosch B208)"],
  keyText: "Bosch, Octo-Input Module on SDI2, B208", productId: "Bosch B208", drawMa: 35,
  mountRole: "box",
  size: { w: 2.5, h: 3.8, d: 0.6 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [...sdi2(false), ...boschPoint(1), ...boschPoint(2)],
};
export const b208With = (names: readonly string[], remote = false): PartSpec =>
  remote ? { ...pick(B208, names), role: "remote", keyed: false, nameLines: ["Octo-Input Module (or Panel)", "(Bosch B208 or B9512G Point)"] } : pick(B208, names);

/** B942 touch screen keypad on SDI2: R Y G B, 200 mA standby, 300 mA alarm, 6.2 x 4.7 x 0.6 in (B942 manual). */
export const B942: PartSpec = {
  id: "KP", kind: "other", label: "Keypad", nameLines: ["Touch Screen Keypad", "(Bosch B942)"],
  keyText: "Bosch, Touch Screen Keypad, B942", productId: "Bosch B942", drawMa: 300,
  size: { w: 6.2, h: 4.7, d: 0.6 }, mount: { heightIn: 54, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  terminals: [
    { name: "PWR", text: "R", strip: "SDI2", role: "power+" },
    { name: "A", text: "Y", role: "data" },
    { name: "B", text: "G", role: "data" },
    { name: "COM", text: "B", role: "power-" },
  ],
};
