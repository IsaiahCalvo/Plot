import type { PartSpec, Terminal } from "../types.ts";
import { GRI_4460A } from "./verkada-alarm-parts.ts";

/**
 * DSC PowerSeries Neo wired intrusion alarm parts (KAL-612 fixes 120). Blind test set 7 job 02's engineer's set names
 * the burglar alarm "DSC - 128 Zone Panel, P/N HS2128E" with an "HS2LCD" keypad (SE-300 p12), zone expander modules in
 * each closet, each "Zone Expander 9-16" printing RED BLK YEL GRN, Z1 to Z8, COM, + and −, TAM and VAUX, 5.6k EOL on
 * every zone, "Terminate unused zones with 5.6K EOL resistor" (SE-705A p25), and a Bosch ISC-PDL1-W18G motion sensor
 * on its own zone (same page). Facts, pages and sources: docs/reference/products/dsc.md.
 * - HS2016/32/64/128 Installation Guide v1.13 (DSC 29010298R003): terminals p2, Corbus pp2-3, AUX 700 mA and Bell
 *   700 mA at 10.4-12.5 VDC p3-5, PGM1/3/4 50 mA and PGM2 300 mA p4, 16.5 VAC 40 VA PTD1640U p4, 8 zones on board and
 *   15 HSM2108 at most p6, 16 keypads p9, a module at most 1,000 ft of wire from the panel p3, unused Bell 1 kΩ.
 * - HSM2108 Installation Manual: Corbus RED BLK YEL GRN, Z1-Z8, COM, TAM, VAUX (100 mA), 30 mA, 5.6 kΩ EOL.
 * - HS2LCD Installation Guide v1.3 (29010298R001): R B Y G P/Z, 55 to 105 mA, 168 x 122 x 20 mm.
 */

/** DSC's end-of-line resistor: 5.6 kΩ, single or double (HSM2108 manual; SE-705A p25). */
export const DSC_EOL_OHMS = 5600;

/** Corbus: RED and BLK carry 12 VDC, YEL and GRN the data (install guide p2). */
export const CORBUS = ["RED", "BLK", "YEL", "GRN"] as const;
function corbus(strip: string, out: boolean, first = false): Terminal[] {
  return [
    { name: "RED", text: "RED", strip, role: out ? "source+" : "power+", ...(first ? {} : { blockStart: true }) },
    { name: "BLK", text: "BLK", role: out ? "source-" : "power-" },
    { name: "YEL", text: "YEL", role: "signal" },
    { name: "GRN", text: "GRN", role: "signal" },
  ];
}

/** One zone's two screws as DSC prints them, "Z1" and its shared "COM", supervised through the 5.6 kΩ resistor. */
export function dscZone(n: number, first = false): Terminal[] {
  const loop = `Zone ${n}`;
  return [
    { name: `Z${n}`, text: `Z${n}`, role: "signal", zone: { loop, end: "hi", eolOhms: DSC_EOL_OHMS }, ...(first ? {} : { blockStart: true }) },
    { name: `Z${n} COM`, text: "COM", role: "signal", zone: { loop, end: "lo", eolOhms: DSC_EOL_OHMS } },
  ];
}

const AUX: Terminal[] = [
  { name: "AUX+", text: "AUX+", role: "source+", blockStart: true },
  { name: "AUX-", text: "AUX−", role: "source-" },
];

/**
 * HS2128 in its PC5003C cabinet (248 x 298 x 76 mm, HSM2108 manual's enclosure list): 8 zones on board, Corbus, AUX,
 * Bell, the 16.5 VAC input and the battery screws (install guide p2).
 */
export const HS2128: PartSpec = {
  id: "BP", kind: "other", label: "Alarm Panel", nameLines: ["Alarm Panel, 128 Zones", "(DSC HS2128)"],
  keyText: "DSC, PowerSeries Neo 128-Zone Alarm Panel in PC5003C Cabinet, HS2128", productId: "DSC HS2128",
  mountRole: "box",
  size: { w: 11.73, h: 9.76, d: 2.99 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [
    { name: "AC1", text: "AC", strip: "16.5 VAC", role: "power+" },
    { name: "AC2", text: "AC", role: "power-" },
    { name: "BAT+", text: "BAT+", lead: "Red", role: "power+", blockStart: true },
    { name: "BAT-", text: "BAT−", lead: "Black", role: "power-" },
    { name: "BELL+", text: "BELL+", role: "source+", blockStart: true },
    { name: "BELL-", text: "BELL−", role: "source-" },
    ...corbus("Corbus", true),
    ...AUX,
    ...dscZone(1), ...dscZone(2),
  ],
};
const pick = (part: PartSpec, names: readonly string[]): PartSpec => ({ ...part, terminals: part.terminals.filter((t) => names.includes(t.name)) });
export const hs2128With = (names: readonly string[], remote = false): PartSpec =>
  remote ? { ...pick(HS2128, names), role: "remote", keyed: false, nameLines: ["Alarm Panel", "(DSC HS2128, in the closet)"] } : pick(HS2128, names);

/** PTD1640U: 16.5 VAC, 40 VA plug-in transformer, 120 VAC primary (install guide p4, p10). Size not published. */
export const PTD1640U: PartSpec = {
  id: "XF", kind: "powerSupply", label: "Transformer", nameLines: ["Plug-In Transformer", "16.5 VAC, 40 VA (DSC PTD1640U)"],
  keyText: "DSC, Plug-In Transformer, 16.5 VAC 40 VA, PTD1640U", productId: "DSC PTD1640U",
  size: { w: 2.5, h: 3.5, d: 2.5 }, mount: { heightIn: 18, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "1", text: "16.5 VAC", role: "source+" },
    { name: "2", text: "16.5 VAC", role: "source-" },
    { name: "Plug", text: "120 VAC PLUG", jack: "cord", role: "mains" },
  ],
};

/** A 12 V 7 Ah sealed lead-acid battery in the cabinet (install guide p4, p11: 12 V sealed lead-acid or gel). */
export const DSC_BATTERY: PartSpec = {
  id: "BATT", kind: "powerSupply", label: "Battery", nameLines: ["Battery", "12 VDC, 7 Ah"],
  keyText: "Battery, 12 VDC, 7 Ah, Sealed Lead-Acid", productId: "Battery 12V 7Ah",
  size: { w: 6, h: 2.6, d: 3.7 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [{ name: "+", text: "+ (Red)", role: "source+" }, { name: "-", text: "− (Black)", role: "source-" }],
};

/** HSM2108 8-zone expander on Corbus, in its own PC5003C cabinet: 30 mA, VAUX 100 mA (HSM2108 manual). */
export const HSM2108: PartSpec = {
  id: "BE", kind: "other", label: "Zone Expander", nameLines: ["Zone Expander, 8 Zones", "(DSC HSM2108)"],
  keyText: "DSC, 8-Zone Expander Module in PC5003C Cabinet, HSM2108", productId: "DSC HSM2108", drawMa: 30,
  mountRole: "box",
  size: { w: 11.73, h: 9.76, d: 2.99 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [
    ...corbus("Corbus", false, true),
    { name: "VAUX", text: "VAUX", role: "source+", blockStart: true },
    // The board's COM screws are the return for VAUX devices (HSM2108 manual: "negative to BLK or any COM terminal").
    { name: "VAUX COM", text: "COM", role: "source-" },
    ...dscZone(1), ...dscZone(2),
  ],
};
export const hsm2108With = (names: readonly string[], remote = false): PartSpec =>
  remote ? { ...pick(HSM2108, names), role: "remote", keyed: false, nameLines: ["Zone Expander (or Panel)", "(DSC HSM2108 or HS2128 Zone)"] } : pick(HSM2108, names);

/** HS2LCD full message keypad: 168 x 122 x 20 mm, 105 mA at most on Corbus, R B Y G and P/Z (install guide v1.3). */
export const HS2LCD: PartSpec = {
  id: "KP", kind: "other", label: "Keypad", nameLines: ["Keypad, Full Message LCD", "(DSC HS2LCD)"],
  keyText: "DSC, PowerSeries Neo Full Message LCD Keypad, HS2LCD", productId: "DSC HS2LCD", drawMa: 105,
  size: { w: 6.61, h: 4.8, d: 0.79 }, mount: { heightIn: 54, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  terminals: [
    { name: "RED", text: "R", strip: "Corbus", role: "power+" },
    { name: "BLK", text: "B", role: "power-" },
    { name: "YEL", text: "Y", role: "signal" },
    { name: "GRN", text: "G", role: "signal" },
  ],
};

/**
 * Bosch ISC-PDL1-W18G Professional Series TriTech: 5.25 x 2.75 x 2.25 in, 9 to 15 VDC, 13 mA standby, under 25 mA;
 * solid-state NC alarm relay, 125 mA at 25 VDC; NC tamper (Bosch data sheet p3). Its screws as the engineer's detail
 * prints them: − + AL ... T T (SE-705A p25).
 */
export const PDL1_W18G: PartSpec = {
  id: "MS", kind: "rex", label: "Motion Sensor", nameLines: ["Motion Sensor, TriTech", "(Bosch ISC-PDL1-W18G)"],
  keyText: "Bosch, Professional Series TriTech Motion Detector, 18 m x 25 m, ISC-PDL1-W18G", productId: "Bosch ISC-PDL1-W18G", drawMa: 25,
  size: { w: 2.75, h: 5.25, d: 2.25 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: [
    { name: "-", text: "−", role: "power-" },
    { name: "+", text: "+", role: "power+" },
    { name: "AL 1", text: "AL", role: "relayC", contact: "Alarm", blockStart: true },
    { name: "AL 2", text: "AL", role: "relayNC", contact: "Alarm" },
  ],
  internals: [{ kind: "contactNC", terminals: ["AL 1", "AL 2"], caption: "Alarm" }],
};

/** DSC SD-15W 15 W dual tone siren: 12 VDC, up to 404 mA, 90 dB at 3 m, 4.3 x 4.3 x 2.2 in; red lead warble, black power (alarmgrid.com SD-15WULF listing). */
export const SD15W: PartSpec = {
  id: "SS", kind: "other", label: "Siren", nameLines: ["Siren, 15 W", "(DSC SD-15W)"],
  keyText: "DSC, 15 W Dual Tone Siren, Surface Mount, SD-15W", productId: "DSC SD-15W", drawMa: 404,
  size: { w: 4.3, h: 4.3, d: 2.2 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: [
    { name: "Red", text: "Red (warble)", kind: "plain", role: "power+" },
    { name: "Black", text: "Black", kind: "plain", role: "power-" },
  ],
};

/** The door contact on a DSC zone: GRI's 4460A, as Type I6. */
export const DSC_CONTACT: PartSpec = GRI_4460A;

/**
 * HSM2204 power supply and four high-current output module on Corbus, in its own PC5003C cabinet (KAL-612 fixes 126;
 * blind test set 7 job 02 round 4, rank 10: Plot's note asked for one and Plot had no part). DSC's "Installation
 * Instructions, Power Supply/Four High-Current Output Modules" v1.1 (HSM2300 and HSM2204): 16.5 VAC 40 VA transformer
 * (PTD1640U), 40 mA board draw, AUX+ 10.8 to 12.5 VDC "not to exceed 1000 mA", a 12 VDC 4, 7 or 14 Ah battery, the
 * PC5003C among its cabinets; each output switches its load's negative to O1 to O4, the positive on AUX; O1 is
 * "supervised in the same manner as the Bell Output" and takes a 1000 Ω EOLR-1 with a siren or no load. DSC's product
 * page: "rated at 500mA @ 12vDC per PGM", "up to 1 Amp @ 12 VDC" in all.
 */
export const HSM2204_AUX_MA = 1000;
export const HSM2204_OUTPUT_MA = 500;
export const HSM2204_OUTPUTS = 4;
export const HSM2204: PartSpec = {
  id: "OM", kind: "powerSupply", label: "Output Module", nameLines: ["Output Module, 4 High-Current Outputs", "(DSC HSM2204)"],
  keyText: "DSC, PowerSeries Neo Power Supply and 4 High-Current Output Module in PC5003C Cabinet, HSM2204", productId: "DSC HSM2204", drawMa: 40,
  mountRole: "box",
  size: { w: 11.73, h: 9.76, d: 2.99 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [
    ...corbus("Corbus", false, true),
    { name: "AUX+", text: "AUX+", strip: "Outputs", role: "source+", blockStart: true },
    { name: "O1", text: "O1", role: "source-" },
    { name: "AUX+ 2", text: "AUX+", role: "source+", blockStart: true },
    { name: "O2", text: "O2", role: "source-" },
    { name: "AC1", text: "AC", strip: "16.5 VAC", role: "power+", blockStart: true },
    { name: "AC2", text: "AC", role: "power-" },
    { name: "BAT+", text: "BAT+", lead: "Red", role: "power+", blockStart: true },
    { name: "BAT-", text: "BAT−", lead: "Black", role: "power-" },
  ],
};
