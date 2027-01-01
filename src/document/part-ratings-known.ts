import * as PANELS from "./panel-layout/catalog.ts";
import { supplyVolts, type Board, type Supply } from "./panel-layout/catalog.ts";
import type { PartOutput, PartRatings } from "./part-ratings.ts";
import { CAMERAS } from "./typical-gen/camera-catalog.ts";
import type { PartSpec } from "./typical-gen/types.ts";
import { GEAR } from "./wall-fields/catalog.ts";

/**
 * What Plot already knows about the products built into it (KAL-1009), so
 * nobody types it: volts, current, PoE and outputs, by the part's product.
 *
 * It is looked up when a part is read, never written into the part, so jobs
 * made before this get it too. A value the user gave always wins. The
 * numbers come from the catalogs Plot plans panels and closets with, and
 * from the makers' sheets named below. A product or a value that is not here
 * stays "not known".
 */

export interface KnownSpecs {
  /** The most it draws, mA. */
  readonly drawMa?: number;
  /** What it draws at each voltage, mA, where the sheet gives both. */
  readonly drawAt?: Readonly<Record<number, number>>;
  readonly poe?: { readonly class: number; readonly watts: number };
  readonly ratings?: PartRatings;
}

const DC = "DC" as const;
const AC = "AC" as const;
const EITHER = "AC or DC" as const;

const load = (sheet: string, inputVolts: string, inputKind: PartRatings["inputKind"], drawMa?: number, more: PartRatings = {}): KnownSpecs => ({ ...(drawMa ? { drawMa } : {}), ratings: { inputVolts, inputKind, sheet, ...more } });
/** A 12 or 24 VDC part and its current at each. */
const dual = (sheet: string, at12: number, at24: number): KnownSpecs => ({ ...load(sheet, "12 or 24", DC, at12), drawAt: { 12: at12, 24: at24 } });
/** A plug-in supply or a transformer: what goes in, what comes out. */
const gives = (sheet: string, volts: string, kind: PartRatings["inputKind"], mA?: number, input: PartRatings = { inputVolts: "120", inputKind: AC }): KnownSpecs => ({ ratings: { ...input, sheet, outputs: [{ name: "Output", volts, kind, ...(mA ? { mA } : {}) }] } });
const amp = (sheet: string, inputVolts: string, zones: number, outputW: number, drawMa?: number): KnownSpecs => load(sheet, inputVolts, AC, drawMa, { zones, outputW });

/** A paging speaker: the watts its selector or tap terminals give on a 70 V line, and on a 25 V line where the sheet lists them. */
const speaker = (sheet: string, taps70: string, taps25?: string): KnownSpecs => ({ ratings: { class: "speaker", taps70, ...(taps25 ? { taps25 } : {}), sheet } });

const HES_1006 = dual("HES 1006 catalog page", 450, 250);
const HES_9500 = dual("HES catalog AADSS1058482", 450, 250);
const M62 = dual("Securitron M62 instructions 500-10420", 250, 150);
const SIX_TAPS = "4, 2, 1, 1/2, 1/4, 1/8";
const FIVE_TAPS = "4, 2, 1, 1/2, 1/4";
const T725 = speaker("Bogen's T725 transformer tap table", SIX_TAPS, SIX_TAPS);
const CSD2X2 = speaker("Bogen CSD2X2 spec sheet", FIVE_TAPS, FIVE_TAPS);
const MB8TSL = speaker("Bogen MB8TSL/MB8TSLVR spec sheet", SIX_TAPS, SIX_TAPS);
const SAP = "Sapling spec sheet";
/** What a 40 VA transformer gives at 16.5 V, mA. */
const VA40 = 2424;

/** Products by maker and model, as the part's product names them. One line each, with the maker's sheet. */
const BY_HAND: Readonly<Record<string, KnownSpecs>> = {
  // Readers and door gear
  "Verkada AD34": load("Verkada AD34 data sheet", "12", DC, 250),
  "Verkada AD64": load("Verkada AD64 product page", "12", DC, 250),
  "Schlage MT11": load("Schlage Multi-Technology cut sheet", "5 to 16", DC, 170),
  "HID Signo 40": load("HID Signo installation guide", "12", DC, 250),
  "HID Signo 40 (40KTKS-00-000000)": load("HID Signo installation guide", "12", DC, 250),
  "Lenel LNL-CK": load("Lenel LNL-CK data sheet", "12", DC, 175),
  "Bosch DS160": load("Bosch DS160 guide F01U252567, p. 8", "12 to 30", EITHER, 65),
  "Bosch DS161": load("Bosch DS161 data sheet", "12 to 30", EITHER, 39),
  "HID RPK40": load("HID multiCLASS SE data sheet, peak draw", "5 to 16", DC, 130),
  "ADI 0E-RXD": { ...load("ADI 0E-RXD manual", "12 or 24", EITHER, 20), drawAt: { 12: 16, 24: 20 } },
  "Schlage SCAN 2B": load("Schlage SCAN II data sheet 003908", "12 or 24", EITHER, 35),
  "HES 9400": HES_9500,
  "HES 9500": HES_9500,
  "HES 9500-630": HES_9500,
  "HES 9600": HES_9500,
  "HES 1006": HES_1006,
  "HES 1006-630": HES_1006,
  "Securitron M62": M62,
  "Securitron M62D": M62,
  "Securitron M62 (by others)": M62,
  "Locknetics MG600DT": dual("Locknetics MG Series data sheet 113789", 500, 260),
  "Schlage M420P": dual("Schlage M420 data sheet", 750, 380),
  "Schlage ND80EU-RX": load("Schlage ND-Series Electrified data sheet", "12 or 24", DC, 240),
  "Schlage L9092EU-RX": load("Allegion: electrical requirements for the Schlage L9000 lock", "12 or 24", DC, 400),
  "Von Duprin M996L-R/V": dual("Von Duprin M996L catalog page, inrush", 1120, 590),
  "Von Duprin 6000 Series": dual("Von Duprin 6000 Series data sheet", 600, 330),
  "Von Duprin QEL98/99 with RX-LC (by others)": load("Von Duprin QEL data sheet", "24", DC, 1000),
  "Camden CX-33": load("Camden CX-33 spec sheet 4465", "12 to 24", EITHER, 320),
  "ButterflyMX 8-inch Surface Video Intercom": load("ButterflyMX install guide", "24", DC),
  // Wireless lock hubs
  "Schlage PIM400-485": load("Schlage PIM400 data sheet 104447", "9.5 to 26", DC, 250),
  "Verkada ACCX-HUB-PIM": load("Schlage PIM400 data sheet 104447", "9.5 to 26", DC, 250),
  "Schlage GWE": dual("Schlage GWE data sheet 110842", 330, 100),
  "Verkada ACCX-HUB-GWE": dual("Schlage GWE data sheet 110842", 330, 100),
  "Assa Abloy AH30": load("ASSA ABLOY AH30 data sheet", "8 to 24", DC),
  // Its sheet gives "5 to 750 mA" over 10 to 36 V and nothing for a hub fed by a reader port, so the draw stays not known (panel-layout/budget.ts).
  "Verkada WH32": load("Verkada WH32 data sheet", "10 to 36", DC),
  // Intercoms and controllers on network power
  "Verkada AC12": { poe: { class: 4, watts: 30 } },
  "Verkada TD52": { ratings: { sheet: "Verkada TD52 data sheet", outputs: [{ name: "Reader port", volts: "12", kind: DC, mA: 250 }] } },
  // Its 12 V output gives 100 mA on PoE and 700 mA on PoE+ or DC, so the current stays not known.
  "AXIS A8207-VE Mk II": { ratings: { sheet: "AXIS A8207-VE Mk II data sheet", outputs: [{ name: "Power output", volts: "12 or 24", kind: DC }] } },
  "AXIS A9801": load("AXIS A9801 data sheet", "11 to 13", DC, 750),
  // Alarm
  "Verkada BP52": load("Verkada BP52 data sheet", "100 to 240", AC, undefined, { inputW: 175, outputs: [{ name: "RS-485 output", count: 4, volts: "36", kind: DC, mA: 1500 }, { name: "Zone power, zones 1 to 16", volts: "12", kind: DC, mA: 950 }, { name: "Zone power, zones 17 to 32", volts: "12", kind: DC, mA: 950 }] }),
  "Verkada BK22": load("Verkada BK22 install guide", "10 to 36", DC),
  "Verkada BE32": load("Verkada BE32 install guide", "10 to 36", DC, undefined, { outputs: [{ name: "Zone power", count: 8, volts: "12", kind: DC }, { name: "Relay output", volts: "12 or 24", kind: DC }, { name: "RS-485 output", volts: "36", kind: DC }] }),
  "Verkada BR11": load("Verkada BR11 instructions", "8 to 16", DC, 15),
  "Verkada BZ32": load("Verkada BZ32 install guide", "10 to 36", DC),
  "DSC HS2128": load("DSC HS2128 install guide", "16.5", AC, undefined, { outputs: [{ name: "AUX output", volts: "12", kind: DC, mA: 700 }, { name: "Bell output", volts: "12", kind: DC, mA: 700 }] }),
  "DSC HSM2108": load("DSC PowerSeries Neo module sheet", "12", DC, 40),
  "DSC HS2LCD": load("DSC HS2LCD instructions", "12", DC, 105),
  "DSC HSM2204": load("DSC PowerSeries Neo module sheet", "12", DC, 40, { outputs: [{ name: "AUX output", volts: "12", kind: DC, mA: 1000 }, { name: "PGM output", count: 4, volts: "12", kind: DC, mA: 500 }] }),
  "DSC SD-15W": load("DSC SD-15W listing", "12", DC, 404),
  "DSC PTD1640U": gives("DSC PowerSeries Neo module sheet, 40 VA", "16.5", AC, VA40),
  "Bosch B9512G": load("Bosch B9512G quick guide", "16.5", AC, undefined, { outputs: [{ name: "AUX output", volts: "12", kind: DC, mA: 1400 }] }),
  "Bosch B208": load("Bosch B208 data sheet", "12", DC, 35),
  "Bosch B308": load("Bosch B308 data sheet", "12", DC, 150),
  "Bosch B942": load("Bosch B942 manual", "12", DC, 300),
  "Bosch ISC-PDL1-W18G": load("Bosch ISC-PDL1-W18G data sheet", "9 to 15", DC, 25),
  "Bosch DS1101i": load("Bosch DS1101i data sheet", "6 to 15", DC, 23),
  "Bosch D1640": gives("Bosch D1640 data sheet, 40 VA", "16.5", AC, VA40),
  "Bosch D126": { ratings: { sheet: "Bosch D126 data sheet", outputs: [{ name: "Battery", volts: "12", kind: DC }] } },
  "NAPCO SLE-LTEV-CB": load("NAPCO StarLink data sheet A737", "11 to 15", DC, 71),
  "NAPCO GEMC-BURG256KT": load("NAPCO WI1886", "120", AC),
  "NAPCO GEMC-EZM8": load("NAPCO GEMC-EZM8 instructions", "7.5 to 12.5", DC, 60),
  "NAPCO GEMC-BK1": load("NAPCO GEMC instructions, volume 3", "7.5 to 12.5", DC, 120),
  "NAPCO GEMC-RM3008": load("NAPCO GEMC-RM3008 instructions", "11.8 to 12.6", DC, 118),
  "Honeywell VISTA-21iP": load("Honeywell VISTA-21iP guide 800-25358", "16.5", AC, undefined, { outputs: [{ name: "AUX output", volts: "12", kind: DC, mA: 600 }, { name: "Alarm output", volts: "12", kind: DC }] }),
  "Honeywell 1361-GT": gives("Honeywell 1361-GT listing, 40 VA", "16.5", AC, VA40),
  "Honeywell 467": { ratings: { sheet: "Honeywell VISTA-21iP guide 800-25358", outputs: [{ name: "Battery", volts: "12", kind: DC }] } },
  "Honeywell 6160": load("Honeywell 6160 guide", "12", DC, 150),
  "Honeywell 702": load("Honeywell 702 instructions, at 12 V", "6 or 12", DC, 1200),
  "Honeywell IS3035": load("Honeywell IS3000 data sheet", "9 to 15", DC, 13),
  "Honeywell FG-1625": load("Honeywell FG-1625 guide 5-051-736", "6 to 18", DC, 25),
  "Honeywell FG-1625T": load("Honeywell FG-1625/1625T data sheet", "6 to 18", DC, 22),
  // Altronix parts drawn on their own
  "Altronix AL400ULXB2": load("Altronix AL400ULXB2 guide", "115", AC, 3500, { class: "powerSupply", outputs: [{ name: "DC output", volts: "12 or 24", kind: DC, mA: 4000 }] }),
  "Altronix ACM8": load("Altronix ACM8 guide", "12 or 24", DC, undefined, { outputs: [{ name: "Output", count: 8, volts: "12 or 24", kind: DC, mA: 2500 }] }),
  "Altronix BT126": { ratings: { sheet: "Altronix BT126 data sheet", outputs: [{ name: "Battery", volts: "12", kind: DC }] } },
  // Speakers and horns (KAL-1035). A 25 V list left out is one no sheet we have gives.
  "Bogen SPT15A": speaker("Bogen SPT15A data sheet 54-7612-05D", "15, 7.5, 3.8, 1.8, 0.9", "15, 7.5, 1.8, 0.94, 0.48"),
  "Bogen BDT30A": speaker("Bogen BDT30A spec sheet", "30, 15, 7.5, 3.7, 1.8", "15, 7.5, 3.7, 1.8"),
  "Bogen S86T725PG8WBR": T725,
  "Bogen S86T725PG8WVR": T725,
  "Bogen WBS8T725BR": T725,
  "Bogen CSD2X2": CSD2X2,
  "Bogen CSD2X2VR": CSD2X2,
  "Bogen CSD2X2VRU": CSD2X2,
  "Bogen MB8TSL": MB8TSL,
  "Bogen MB8TSLVR": MB8TSL,
  "Bogen A6T": speaker("Bogen A2T/A4T/A6T spec sheet", "32, 16, 8"),
  "Bogen A2T": speaker("Bogen A2T/A4T/A6T spec sheet", "16, 8, 4"),
  "Bogen S5T": speaker("Bogen S5/S5T owner's guide", "32, 16, 8, 4, 2, 1"),
  "JBL Control 126WT": speaker("JBL Control 126WT spec sheet", "30, 15, 7.5, 3.7"),
  "AtlasIED SHS-3T2": speaker("AtlasIED SHS-3T2 spec sheet", "4, 2, 1, 1/2"),
  // Paging and sound
  "Bogen NQ-E7020": load("Bogen NQ-E7020 manual", "5", DC, 15),
  "Bogen NQ-A4060-G2": amp("Bogen NQ-A G2 spec sheet 740-00153C", "85 to 265", 4, 240, 4000),
  "Bogen NQ-GA10P": { ratings: { sheet: "Bogen NQ-GA10P spec sheet 750-00020", zones: 1, outputW: 10 } },
  "Bogen TPU60B": amp("Bogen TPU manual 54-5900-01E", "120", 1, 60, 1500),
  "Bogen TPU-100B": amp("Bogen TPU manual 54-5900-01E", "120", 1, 100, 2000),
  "Bogen TPU600-G2": amp("Bogen TPU600-G2 guide 740-00127D", "100 to 240", 1, 600, 6000),
  "Bogen UTI1": load("Bogen UTI1 spec sheet", "120", AC, 500, { outputs: [{ name: "AUX output", volts: "24", kind: DC, mA: 1000 }] }),
  "Bogen VAR1": load("Bogen VAR1 spec sheet", "12 to 24", DC, 100),
  "Bogen PRS40C": gives("Bogen power supplies spec sheet", "12", DC, 300, { inputVolts: "120", inputKind: AC, inputW: 8 }),
  "Viking DNA-510": load("Viking DNA-510 manual", "13.8", AC),
  "Viking K-202-DVA": load("Viking K-202-DVA manual", "12", DC, 500),
  "QSC CX-Q 2K4": amp("QSC CX-Q current draw sheet, at 1/8 power", "100 to 240", 4, 3000, 4100),
  "QSC Core 8 Flex": load("QSC Core 8 Flex spec sheet", "100 to 240", AC),
  "QSC, Room Mixer / DSP, MP-M40": load("QSC MP-M data sheet", "100 to 240", AC),
  "QSC, Room Amplifier, MP-A20V": load("QSC MP-A spec sheet", "100 to 240", AC),
  "Alesis MultiMix 12R": load("Alesis MultiMix 12R manual", "120", AC, undefined, { inputW: 40 }),
  "Crown CDi 4|600": amp("Crown CDi DriveCore manual, at 1/8 power", "100 to 240", 4, 2400, 4500),
  "Shure SLXD4D": load("Shure SLX-D guide", "15", DC, 600),
  "Shure SLXD24D/SM58": load("Shure SLX-D guide", "15", DC, 600),
  "Shure SCM800": load("Shure SCM800 spec sheet", "120", AC, 200),
  "RDL TX-TPR2A": load("RDL TX-TPR2A product page", "24", DC, 30),
  "RDL PS-24AS": gives("RDL PS-24AS product page", "24", DC, 500, { inputVolts: "100 to 240", inputKind: AC }),
  "WilsonPro Enterprise 1300": load("WilsonPro Enterprise 1300 guide", "110 to 240", AC, undefined, { inputW: 30 }),
  "TP-Link TL-SG1016PE": { ratings: { sheet: "TP-Link's TL-SG1016PE page", ports: 16, poeBudgetW: 110, inputW: 131.42 } },
  "TP-Link, Gigabit SFP Media Converter, MC220L": load("TP-Link MC220L product page", "9", DC, undefined, { inputW: 1.7 }),
  "APC AP9562": load("APC AP9562 guide", "100 to 120", AC),
  // Clocks
  "Sapling SMA-3S0-1004-1": load(`${SAP}, SMA 3000 V7.7`, "120", AC, 200),
  "Sapling SMA-1SR-0000-1": load(`${SAP}, Wireless Repeater V4.2`, "120", AC),
  "Sapling SBL-31S-404-1R": load(`${SAP}, SBL 3000 V4.9`, "115", AC, 45),
  "American Time 9 VDC adapter": gives("American Time EverAlert guide", "9", DC),
  "Edwards 5530M-24N5": load("Edwards 5530M data sheet", "120", AC, 360),
};

/** What a switch sets aside for each PoE class it names (802.3af, at, bt): the figure a PoE budget counts. */
const CLASS_W = [15.4, 4, 7, 15.4, 30, 45, 60, 75, 90];

/** "802.3af Class 0, 11.5 W", "PoE Class 3", "802.3bt Type 3 (51 W)": the class it names, and its watts if it gives them. */
export function poeIn(words: string): KnownSpecs["poe"] {
  if (/^(?:from|PoE,)|at the main unit/i.test(words)) return undefined;
  const named = /class\s*(\d)/i.exec(words);
  const cls = named ? Number(named[1]) : /^802\.3bt|poe\+\+/i.test(words) ? 6 : /^802\.3at|poe\+/i.test(words) ? 4 : /802\.3af/i.test(words) ? 3 : undefined;
  if (cls === undefined || cls > 8) return undefined;
  const watts = /(\d+(?:\.\d+)?)\s*W\b/.exec(words);
  return { class: cls, watts: watts ? Number(watts[1]) : CLASS_W[cls]! };
}

const PLOTS = "Plot's product list";

function boardSpecs(board: Board): KnownSpecs {
  const verkada = board.maker === "Verkada";
  const outputs: PartOutput[] = [
    ...(board.readerMa ? [{ name: "Reader port", ...(board.doors > 1 ? { count: board.doors } : {}), volts: "12", kind: DC, mA: board.readerMa }] : []),
    ...(board.auxMa ? [{ name: "AUX output", ...(board.auxOutputs ? { count: board.auxOutputs } : {}), volts: "12", kind: DC, mA: board.auxMa }] : []),
    ...(board.wetLockMa ? [{ name: "Lock output", ...(board.doors > 1 ? { count: board.doors } : {}), ...(verkada ? { volts: "12 or 24" } : {}), kind: DC, mA: board.wetLockMa }] : []),
  ];
  const input: PartRatings = board.inputAmps ? { inputVolts: "120", inputKind: AC } : board.selfMa24 ? { inputVolts: "12 or 24", inputKind: DC } : board.selfMa ? { inputVolts: "12", inputKind: DC } : {};
  const drawMa = board.inputAmps ? board.inputAmps * 1000 : board.selfMa;
  const poe = board.inputWords ? poeIn(board.inputWords) : undefined;
  return {
    ...(drawMa ? { drawMa } : {}),
    ...(board.selfMa && board.selfMa24 ? { drawAt: { 12: board.selfMa, 24: board.selfMa24 } } : {}),
    ...(poe ? { poe } : {}),
    ratings: { class: "accessPanel", ...input, ...(board.doors ? { doors: board.doors } : {}), ...(outputs.length ? { outputs } : {}), sheet: PLOTS },
  };
}

function supplySpecs(supply: Supply, others: readonly Supply[]): KnownSpecs {
  // One model can be listed once for each voltage its switch sets.
  const volts = [...new Set(others.flatMap((s) => supplyVolts(s)?.split(" or ") ?? []))].sort((a, b) => Number(a) - Number(b)).join(" or ");
  return {
    ...(supply.inputAmps ? { drawMa: Math.round(supply.inputAmps * 1000) } : {}),
    ratings: {
      class: "powerSupply",
      ...(supply.inputAmps ? { inputVolts: "120", inputKind: AC } : {}),
      outputs: [{ name: supply.outputWord, ...(supply.outputs > 1 ? { count: supply.outputs } : {}), ...(volts ? { volts } : {}), kind: DC, mA: Math.round(Math.min(supply.outputAmps, supply.amps) * 1000) }],
      outputMa: Math.round(supply.amps * 1000),
      sheet: PLOTS,
    },
  };
}

/**
 * Switches whose PoE budget depends on the power supplies fitted, so a bare part number has none (KAL-1014). Cisco
 * Catalyst 9300 data sheet, "Available PoE" (nb-06-cat9300-ser-data-sheet, read 2026-12-27): C9300-48P 437 W on the one
 * 715 W supply it ships with, 1152 W on two; C9300-24P 445 W and 720 W. Cisco IE 4010 data sheet (datasheet-c78-737279,
 * read 2026-12-27): IE-4010-4S24P 180 W on one 250 W supply, 385 W on two.
 */
export type SupplyPoe = { readonly part: string; readonly supplyW: number; readonly one: number; readonly two: number };
const SUPPLY_POE: readonly SupplyPoe[] = [
  { part: "C9300-48P", supplyW: 715, one: 437, two: 1152 },
  { part: "C9300-24P", supplyW: 715, one: 445, two: 720 },
  { part: "IE-4010-4S24P", supplyW: 250, one: 180, two: 385 },
];

/** The row of a switch named in the words. An order suffix ("C9300-48P-E") is the same switch. */
export const supplyPoeOf = (words: string): SupplyPoe | undefined =>
  SUPPLY_POE.find((row) => new RegExp(`(?:^|[^A-Z0-9-])${row.part}(?:-[AEM])?(?![A-Z0-9-])`, "i").test(words));

/** How many of the row's own supplies the words name: "Dual 715 W AC Supplies", "one 715W". Undefined: they don't say. */
export function suppliesSaid(row: SupplyPoe, words: string): 1 | 2 | undefined {
  const said = (count: string): boolean => new RegExp(`\\b(?:${count})\\s*${row.supplyW}\\s*W`, "i").test(words);
  return said("dual|two|2\\s?x") ? 2 : said("single|one|1\\s?x") ? 1 : undefined;
}

/** The PoE watts in a switch's words ("370W Switch"), never its power supplies' ("Dual 715 W AC Supplies"). */
export function poeSaid(words: string): number | undefined {
  const hit = /(?<![\d.])(?<!\b(?:dual|two|2\s?x)\s*)(\d+(?:\.\d+)?)\s*W\b(?!\s*(?:AC\b|DC\b|(?:power\s+)?suppl|PSU))/i.exec(words);
  return hit ? Number(hit[1]) : undefined;
}

function gearSpecs(gear: (typeof GEAR)[string]): KnownSpecs | undefined {
  const words = gear.description;
  const sum = (hit: RegExpExecArray | null): number | undefined => (hit ? Number(hit[1]) : undefined);
  const input: PartRatings = gear.amps ? { inputVolts: "120", inputKind: AC } : {};
  const base = { ...(gear.amps ? { drawMa: Math.round(gear.amps * 1000) } : {}) };
  const units = gear.units ? { rackUnits: gear.units } : {};
  if (gear.kind === "networkSwitch") {
    // "PoE Switch, 48P" counts its PoE ports, so it is the port count only where the maker's words give the same number.
    const ports = sum(/(\d+)P$/.exec(gear.label));
    const budget = supplyPoeOf(gear.partNumber) ? undefined : poeSaid(words);
    return { ...base, ratings: { class: "networkSwitch", ...input, ...units, ...(ports && new RegExp(`\\b${ports}(?:G\\b|[- ]Port)`, "i").test(words) ? { ports } : {}), ...(budget ? { poeBudgetW: budget } : {}), sheet: PLOTS } };
  }
  if (gear.kind === "nvr") {
    const storageTb = sum(/(\d+(?:\.\d+)?) TB usable/i.exec(words)) ?? sum(/(\d+(?:\.\d+)?) TB/i.exec(words));
    return { ...base, ratings: { class: "nvr", ...input, ...units, ...(storageTb ? { storageTb } : {}), sheet: PLOTS } };
  }
  return gear.kind === "ups" && gear.amps ? { ...base, ratings: { ...input, sheet: PLOTS } } : undefined;
}

/** "HPE Aruba JL675A", "hpe aruba, jl675a": one spelling. */
const keyOf = (product: string): string => product.toLowerCase().replace(/[^a-z0-9.|/()+-]+/g, " ").trim();

let table: Map<string, KnownSpecs> | null = null;

function known(): Map<string, KnownSpecs> {
  if (table) return table;
  const made = new Map<string, KnownSpecs>();
  const add = (maker: string, model: string, specs: KnownSpecs | undefined): void => {
    if (specs && maker && model) made.set(keyOf(`${maker} ${model}`), specs);
  };
  for (const camera of Object.values(CAMERAS)) {
    const poe = camera.form && camera.power ? poeIn(camera.power) : undefined;
    if (poe) add(camera.maker, camera.model, { poe });
  }
  for (const gear of Object.values(GEAR)) add(gear.maker, gear.partNumber, gearSpecs(gear));
  const panels: readonly unknown[] = Object.values(PANELS);
  const has = (one: unknown, ...keys: string[]): boolean => typeof one === "object" && one !== null && keys.every((key) => key in one);
  const supplies = panels.filter((one): one is Supply => has(one, "maker", "model", "amps", "outputs", "outputAmps"));
  for (const board of panels.filter((one): one is Board => has(one, "maker", "model", "doors", "readerMa"))) for (const model of [board.model, board.orderAs ?? ""]) add(board.maker, model, boardSpecs(board));
  for (const supply of supplies) add(supply.maker, supply.model, supplySpecs(supply, supplies.filter((s) => s.maker === supply.maker && s.model === supply.model)));
  for (const [product, specs] of Object.entries(BY_HAND)) made.set(keyOf(product), specs);
  table = made;
  return made;
}

/** What Plot knows about the part's product, or undefined. */
export const knownSpecs = (part: Pick<PartSpec, "productId">): KnownSpecs | undefined => (part.productId ? known().get(keyOf(part.productId)) : undefined);

/** The part with its blanks filled from what Plot knows. A value the part has always wins. The same part back when nothing is added. */
export function withKnown(part: PartSpec): PartSpec {
  const specs = knownSpecs(part);
  if (!specs) return part;
  const { sheet, outputs, ...values } = specs.ratings ?? {};
  const own = part.ratings ?? {};
  // An output that names a terminal or a voltage of the user's own replaces the whole list: rows are not mixed.
  const added: PartRatings = { ...Object.fromEntries(Object.entries(values).filter(([key]) => own[key as keyof PartRatings] === undefined)), ...(outputs && !own.outputs ? { outputs } : {}) };
  // Typed volts bring their own kind of power, so Plot's kind never sits beside them.
  if (own.inputVolts) delete added.inputKind;
  const drawMa = part.drawMa === undefined && own.inputW === undefined && !part.poe ? specs.drawMa : undefined;
  const poe = part.poe ? undefined : specs.poe;
  if (!Object.keys(added).length && !drawMa && !poe) return part;
  return { ...part, ...(drawMa ? { drawMa } : {}), ...(poe ? { poe } : {}), ratings: { ...added, ...own } };
}

/** Where the values Plot filled in come from: the sheet's name, or "" when it filled none. */
export function knownSheet(part: PartSpec): string {
  return withKnown(part) === part ? "" : (knownSpecs(part)?.ratings?.sheet ?? PLOTS);
}

/** The current it draws at a voltage, where the maker gives one for each and the user typed none. */
export function knownDraw(part: PartSpec, volts: number | undefined): number | undefined {
  const at = knownSpecs(part)?.drawAt;
  if (!at || volts === undefined) return undefined;
  const near = Object.keys(at).map(Number).find((v) => Math.abs(v - volts) <= v * 0.15 + 1e-9);
  return near === undefined ? undefined : at[near];
}
