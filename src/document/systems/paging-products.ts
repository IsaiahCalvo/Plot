import type { SystemProduct } from "./products.ts";

/**
 * Paging and intercom parts: docs/reference/paging-design.md (4a, 4b, 5f)
 * and paging-demo-wall.md. EDC's default is a Nyquist C4000 head end on the
 * school's existing 70 V speaker wire. An amplifier's `rating` is watts per
 * channel at the mode Plot uses (bridged 70 V on the NQ-A G2 amps).
 */
export const PAGING_PRODUCTS: readonly SystemProduct[] = [
  { id: "nq-sysctrl", system: "paging", maker: "Bogen", model: "NQ-SYSCTRL", description: "Nyquist System Controller", poeW: 0, source: "paging-design.md 4a (EDC quotes)" },
  { id: "nq-c4000-b1", system: "paging", maker: "Bogen", model: "NQ-C4000-B1", description: "Nyquist C4000 Software Bundle, 3 Zones", rating: 3, source: "paging-design.md 4a" },
  { id: "nq-c4000-b2", system: "paging", maker: "Bogen", model: "NQ-C4000-B2", description: "Nyquist C4000 Software Bundle, 9 Zones", rating: 9, source: "paging-design.md 4a" },
  { id: "nq-c4000-b3", system: "paging", maker: "Bogen", model: "NQ-C4000-B3", description: "Nyquist C4000 Software Bundle, 24 Zones", rating: 24, source: "paging-design.md 4a" },
  // Bogen's C4000 bundle sheet (750-00031E): every bundle comes with 10 concurrent call licenses, and "This license
  // expansion pack increases the Concurrent Call License (CCL) limit of any system by 10 calls". EDC sells one on an add-on
  // to the owner's system in place of a controller (Hawthorne, blind test set 3 job 04: proposal p.3, LENSNQ4CCLX).
  { id: "nq-c4000cclx", system: "paging", maker: "Bogen", model: "NQ-C4000CCLX", edcPart: "LENSNQ4CCLX", aliases: ["LENSNQ4CCLX"], description: "Nyquist C4000 Concurrent Call License Expansion, adds 10 calls", source: "Bogen C4000 Software Bundles 750-00031E; Hawthorne proposal Rev 2.0 p.3" },
  // EDC's Bluetooth music input on Hawthorne (proposal p.3: "W29-US Bluetooth Music Streaming adapter", $50) beside an NQ-P0100,
  // whose spec sheet (750-00019) says it "is designed to bring external audio into the Nyquist system". The W29-US is Esinkin's
  // Bluetooth 4.0 audio receiver with a 3.5 mm out, on its own AC adapter.
  { id: "w29-us", system: "paging", maker: "Esinkin", model: "W29-US", aliases: ["W29"], description: "Bluetooth Music Streaming Adapter (3.5 mm out), into the NQ-P0100", source: "Hawthorne proposal Rev 2.0 p.3; Esinkin W29-US listing (Bluetooth 4.0, 3.5 mm jack)" },
  // EDC's Nyquist calculator (C4000 sheet, March 2025) sells these with each controller's bundle: "NQ-C4000PBXI ... PBX Integration
  // Services (Tech Support assist w/SIP, FXO, FXS integrations)" and "NQ-C4SWUP3YRB1..B4 3-Year Extended System Software Updates".
  // Eastern Regional HS buys both (blind test set 2, job 05); New Hanover (hub job 107), Lavallette (131) and Amity's quote buy the
  // PBX service; Linwood (112) and Lavallette buy the updates.
  { id: "nq-c4000pbxi", system: "paging", maker: "Bogen", model: "NQ-C4000PBXI", description: "Nyquist C4000 PBX Integration Service (SIP, FXO and FXS phone tie-in support)", source: "EDC Nyquist calculator, C4000 sheet (March 2025)" },
  { id: "nq-c4swup3yrb1", system: "paging", maker: "Bogen", model: "NQ-C4SWUP3YRB1", description: "Nyquist C4000 3-Year Extended Software Updates, Bundle-1", source: "EDC Nyquist calculator, C4000 sheet (March 2025)" },
  { id: "nq-c4swup3yrb2", system: "paging", maker: "Bogen", model: "NQ-C4SWUP3YRB2", description: "Nyquist C4000 3-Year Extended Software Updates, Bundle-2", source: "EDC Nyquist calculator, C4000 sheet (March 2025)" },
  { id: "nq-c4swup3yrb3", system: "paging", maker: "Bogen", model: "NQ-C4SWUP3YRB3", description: "Nyquist C4000 3-Year Extended Software Updates, Bundle-3", source: "EDC Nyquist calculator, C4000 sheet (March 2025)" },
  { id: "nq-e7010", system: "paging", maker: "Bogen", model: "NQ-E7010", description: "Nyquist I/O Controller (8 Contact Inputs, 8 Outputs)", poeW: 15.4, source: "paging-demo-wall.md 2d" },
  { id: "nq-t1100", system: "paging", maker: "Bogen", model: "NQ-T1100", description: "Nyquist Admin Phone", poeW: 15.4, source: "paging-design.md 4a" },
  // Amity's paging quote (2025-05-27) sells LENSNQPHONB, "NQ-T1000 Nyquist VoIP Phone - LCD Display". Bogen's NQ-T1000 sheet
  // (750-00028A): 802.3af Class 2, 1.8 to 2.3 W, LAN and PC RJ45 ports, desk or wall. The budget is Class 2's 6.49 W.
  { id: "nq-t1000", system: "paging", maker: "Bogen", model: "NQ-T1000", edcPart: "LENSNQPHONB", aliases: ["LENSNQPHONB"], description: "Nyquist VoIP Staff Phone, LCD Display", poeW: 6.49, source: "Bogen NQ-T1000 spec sheet 750-00028A; Amity paging quote 2025-05-27" },
  // Bogen's NQ-ZPMS-G2 information sheet (bogen.com, 2026-01): "Zone Paging Microphone Station", a flexible gooseneck mic, 116
  // programmable keys, a desk stand at 40 or 50 degrees, "PoE or PoE+". EDC's OWNCS design puts one in the main office (blind test
  // set 2, job 08, Nyquist PA p.7, M-1-02). Bogen gives no class, so Plot budgets PoE+.
  { id: "nq-zpms-g2", system: "paging", maker: "Bogen", model: "NQ-ZPMS-G2", aliases: ["NQ-ZPMS"], description: "Nyquist Zone Paging Microphone Station, Gooseneck Mic", poeW: 30, estimate: "NQ-ZPMS-G2 runs on PoE or PoE+ and Bogen prints no class: Plot budgets PoE+, 30 W at the switch", source: "Bogen NQ-ZPMS-G2 information sheet (2026-01); OWNCS Nyquist PA p.7" },
  { id: "nq-p0100", system: "paging", maker: "Bogen", model: "NQ-P0100", description: "Nyquist 4-Channel Matrix Mixer Preamp", source: "paging-design.md 4a" },
  { id: "nq-a4060", system: "paging", maker: "Bogen", model: "NQ-A4060-G2", description: "Nyquist Amplifier, 2 x 120 W at 70 V (Bridged)", rating: 120, channels: 2, unbridged: 4, source: "Bogen NQ-A G2 spec sheet 740-00153C" },
  { id: "nq-a4120", system: "paging", maker: "Bogen", model: "NQ-A4120-G2", description: "Nyquist Amplifier, 2 x 240 W at 70 V (Bridged)", rating: 240, channels: 2, unbridged: 4, source: "Bogen NQ-A G2 spec sheet 740-00153C" },
  { id: "nq-a4300", system: "paging", maker: "Bogen", model: "NQ-A4300-G2", description: "Nyquist Amplifier, 2 x 600 W at 70 V (Bridged)", rating: 600, channels: 2, unbridged: 4, estimate: "NQ-A4300-G2 600 W per bridged channel is read from the model name", source: "paging-design.md 1a" },
  // Bogen's 2-channel NQ-A G2 spec sheet 740-00152D: "Power Output 1-Ch. Bridged Mode 120W / 240W / 600W @ 70V/25V/8 ohms",
  // 2-channel mode 60 / 120 / 300 W @ 25V/4 ohms. EDC buys an NQ-A2060-G2 for one zone on its own amplifier (Hawthorne Christian
  // proposal Rev 2.0 p3). Plot runs them bridged, one line, as it runs the NQ-A2120-G2.
  { id: "nq-a2060", system: "paging", maker: "Bogen", model: "NQ-A2060-G2", edcPart: "LENSNQA2060", aliases: ["LENSNQA2060"], description: "Nyquist Amplifier, 1 x 120 W at 70 V (Bridged)", rating: 120, channels: 1, source: "Bogen NQ-A2060-G2 / A2120-G2 / A2300-G2 spec sheet 740-00152D" },
  { id: "nq-a2300", system: "paging", maker: "Bogen", model: "NQ-A2300-G2", description: "Nyquist Amplifier, 1 x 600 W at 70 V (Bridged)", rating: 600, channels: 1, source: "Bogen NQ-A2060-G2 / A2120-G2 / A2300-G2 spec sheet 740-00152D" },
  { id: "nq-a2120", system: "paging", maker: "Bogen", model: "NQ-A2120-G2", description: "Nyquist Amplifier, 1 x 240 W at 70 V (Bridged)", rating: 240, channels: 1, estimate: "NQ-A2120-G2 at 70 V is its two 120 W channels bridged into one 240 W line, as the NQ-A4060-G2 bridges", source: "Bogen NQ-A2120-G2 listing (70 V 1 ch x 240 W, 25 V 2 ch x 120 W)" },
  { id: "nq-ga20p2", system: "paging", maker: "Bogen", model: "NQ-GA20P2", description: "Nyquist PoE+ Amplifier, 20 W (70 V with NQ-GAXMR1)", rating: 20, channels: 1, source: "Bogen NQ-GA20P2 listing (20 W Class D, PoE+, NQ-GAXMR1 for 70/25 V)" },
  { id: "nq-ga40p3", system: "paging", maker: "Bogen", model: "NQ-GA40P3", description: "Nyquist PoE++ Amplifier, 40 W (70 V with NQ-GAXMR1)", rating: 40, channels: 1, source: "Bogen NQ-GA40P3 listing (40 W, PoE++)" },
  { id: "tpu600g2", system: "paging", maker: "Bogen", model: "TPU600-G2", description: "Telephone Paging Amplifier, 600 W, 70/25 V", rating: 600, channels: 1, source: "Bogen TPU600-G2 spec sheet (600 W RMS, 8 ohm/25 V/70 V, 8.00 x 3.43 x 13.48 in, 6.2 lb)" },
  { id: "tpu100b", system: "paging", maker: "Bogen", model: "TPU-100B", description: "Paging Amplifier, 100 W (Legacy)", rating: 100, channels: 1, source: "paging-demo-wall.md 1" },
  { id: "tpu60b", system: "paging", maker: "Bogen", model: "TPU60B", description: "Paging Amplifier, 60 W (Legacy)", rating: 60, channels: 1, source: "Bogen TPU manual" },
  { id: "nq-e7030", system: "paging", maker: "Bogen", model: "NQ-E7030", description: "Nyquist Analog Station Bridge, 24 Stations, 120 W, 25 V", rating: 120, source: "Bogen NQ-E7030 spec sheet (40 W a port, 120 W a bridge)" },
  { id: "algo8373", system: "paging", maker: "Algo", model: "8373", description: "IP Zone Paging Adapter, 3 Zones, 500 W at 70 V", rating: 500, poeW: 15.4, source: "Algo 8373 guide" },
  { id: "algo8301", system: "paging", maker: "Algo", model: "8301", description: "IP Paging Adapter and Scheduler", poeW: 15.4, source: "Algo 8301 sheet (Class 0)" },
  { id: "ddu250", system: "paging", maker: "Bogen", model: "DDU250", description: "Desk Paging Microphone", source: "paging-design.md 4a" },
  { id: "ht813", system: "paging", maker: "Grandstream", model: "HT813", description: "ATA, 1 FXS + 1 FXO (Phone System Tie-In)", source: "paging-design.md 4a" },
  { id: "sg1016pe", system: "paging", maker: "TP-Link", model: "TL-SG1016PE", description: "16-Port Switch, 8 PoE+ Ports", rating: 110, estimate: "TL-SG1016PE PoE budget 110 W is from TP-Link's listing; confirm on the job's switch", source: "paging-design.md 4a" },
  { id: "nq-s1810ct", system: "paging", maker: "Bogen", model: "NQ-S1810CT-T1", description: "Nyquist IP Ceiling Speaker (PoE Class 3)", poeW: 13, source: "paging-design.md 2c (Class 3, 13 W budget)" },
  // Bogen's NQ-S1810WBC spec sheet (2024-08): "PoE Class 3 - IEEE 802.3af compliant"; Eastern Regional HS buys 211 (blind test set 2, job 05).
  { id: "nq-s1810wbc", system: "paging", maker: "Bogen", model: "NQ-S1810WBC", description: "Nyquist IP Wall Baffle Speaker with LED Clock and Flasher (PoE Class 3)", poeW: 13, source: "Bogen NQ-S1810WBC spec sheet (Class 3, 802.3af)" },
  { id: "nq-e7020", system: "paging", maker: "Bogen", model: "NQ-E7020-G2", description: "Nyquist Digital Call Switch (CAN Bus)", source: "Bogen NQ-E7020 manual" },
  { id: "ca15c", system: "paging", maker: "Bogen", model: "CA15C", description: "Analog Call-In Switch", source: "paging-design.md 0.6" },
  { id: "s86t725", system: "paging", maker: "Bogen", model: "S86T725PG8WBR", description: "8 in Ceiling Speaker, 25/70 V Transformer", source: "bogen.md tap table" },
  { id: "spt15a", system: "paging", maker: "Bogen", model: "SPT15A", outdoor: true, description: "Reentrant Horn, 15 W, 25/70 V", source: "Bogen SPT15A tap sheet; the data sheet sells it for indoor or outdoor use, and EDC hangs it outside (Fort Lee gap 6)" },
  { id: "bdt30a", system: "paging", maker: "Bogen", model: "BDT30A", outdoor: true, description: "Bi-Directional Reentrant Horn, 30 W, 25/70 V", source: "Bogen BDT30A spec sheet (taps 30/15/7.5/3.7/1.8 W at 70 V); Bogen's BDT30A page: \"Weatherproof design\", for construction sites and recreational areas" },
  { id: "csd2x2vru", system: "paging", maker: "Bogen", model: "CSD2X2VRU", description: "2' x 2' Drop-In Ceiling Speaker with Volume Control, 25/70 V", source: "Bogen CSD2X2 spec sheet (taps 4/2/1/0.5/0.25 W)" },
  // Bogen's own model page "Models CSD2X2 and CSD2X2VR - Drop-In Ceiling Speakers": 4/2/1/0.5/0.25 W taps, recessed volume
  // control on the VR. EDC buys it at Eastern Regional HS (blind test set 2, job 05: System Surveyor parts list "BOG-CSD2X2VR", 184).
  { id: "csd2x2vr", system: "paging", maker: "Bogen", model: "CSD2X2VR", aliases: ["BOG-CSD2X2VR"], description: "2' x 2' Drop-In Ceiling Speaker with Volume Control, 25/70 V", source: "Bogen CSD2X2/CSD2X2VR model page (taps 4/2/1/0.5/0.25 W)" },
  { id: "mb8tslvr", system: "paging", maker: "Bogen", model: "MB8TSLVR", description: "8 in Angled Metal Box Wall Speaker with Volume Control, 25/70 V", source: "Bogen MB8TSL/MB8TSLVR spec sheet (taps 4/2/1/0.5/0.25/0.125 W)" },
  { id: "control126wt", system: "paging", maker: "JBL", model: "Control 126WT", aliases: ["C126WT", "126WT"], description: "6.5 in In-Wall Speaker, 70/100 V", source: "JBL Control 126WT spec sheet (taps 30/15/7.5/3.7 W at 70 V)" },
  { id: "shs3t2", system: "paging", maker: "AtlasIED", model: "SHS-3T2", description: "Strategically Hidden Speaker, 70/100 V (Pair)", source: "AtlasIED SHS-3T2 spec sheet (taps 4/2/1/0.5 W at 70 V)" },
  { id: "a6t", system: "paging", maker: "Bogen", model: "A6T", aliases: ["A6TBLK", "A6TWHT"], outdoor: true, description: "6.5 in All-Weather Cabinet Speaker, 70 V", source: "Bogen A2T/A4T/A6T spec sheet (A6T taps 32/16/8 W, IP-rated cabinet)" },
  { id: "a2t", system: "paging", maker: "Bogen", model: "A2T", aliases: ["A2TBLK", "A2TWHT"], outdoor: true, description: "5.25 in All-Weather Cabinet Speaker, 70 V", source: "Bogen A2T/A4T/A6T spec sheet (A2T taps 16/8/4 W, IP-rated cabinet)" },
  { id: "s5t", system: "paging", maker: "Bogen", model: "S5T", aliases: ["S5TW", "S5TB"], description: "5.25 in Foreground Speaker on Wall Bracket, 70 V", source: "Bogen (NEAR) S5/S5T owner's guide (taps 32/16/8/4/2/1 W at 70 V)" },
  // EDC's LENSSPKR2 is this Bogen speaker: NWR7's System Surveyor Elements list (SO 118541, 2025-11-06) prints all 24 rows
  // "LENSSPKR2 - Off-White Flush mount 25V/70V Ceiling Speaker with Volume Control", Bogen, BOG-S86T725PG8WVR; Amity's
  // paging quote (2025-05-27) sells LENSSPKR2 as "Indoor Ceiling Speaker w/ Vol Control (Off-White)". Bogen's grille sheet
  // (54-7777-08A): W off-white, VR recessed volume control, no screw strip (that is BR); taps 4 to 1/8 W at 25 or 70 V.
  { id: "lensspkr2", system: "paging", maker: "Bogen", model: "S86T725PG8WVR", edcPart: "LENSSPKR2", aliases: ["LENSSPKR2", "BOG-S86T725PG8WVR"], description: "8 in Ceiling Speaker with Recessed Volume Control, 25/70 V, Off-White", source: "NWR7 Elements list (SO 118541); Bogen ceiling speaker grille sheet 54-7777-08A" },
  // EDC's own stock part: the LENS Paging Calculator's "Angled Metal Wall Speaker with Volume Control (EDC Preferred Speaker)"
  // (Specialty Steel quote-paging.xlsm). The calculator names no maker, taps or size. NWR7's meeting notes (ClickUp, 2025-06-11)
  // agree: "Wall Speakers ... Model Type: LENSSPKR8", beside LENSSPKR12 for "Outdoor Horns"; neither names a maker part.
  { id: "lensspkr8", system: "paging", maker: "Eastern DataComm", model: "LENSSPKR8", description: "Angled Metal Wall Speaker with Volume Control", source: "EDC LENS Paging Calculator, Speakers & Horns (Specialty Steel quote, 2026-11-10)" },
  { id: "algo8180", system: "paging", maker: "Algo", model: "8180", description: "PoE IP Speaker and Audio Alerter", poeW: 12.95, source: "Algo 8180 guide (802.3af Class 0)" },
];

/**
 * Bogen's wire loss chart for 70 V lines (System Design Guide; bogen.com "Wire Loss Chart", cablcht.pdf): the longest
 * run in feet, amplifier to last speaker, by total watts on the run, at 10% of the power lost in the wire. 25 V lines
 * allow 1/8 of these. Bogen's chart stops at 16 AWG. The 14 AWG row is its 16 AWG row times 1.6, the ratio of 14 to
 * 16 AWG in Biamp's constant voltage cable table (5,052 ft against 3,150 ft at 50 W; support.biamp.com, "Constant-voltage
 * speaker systems"), which is the copper area ratio (2.08 against 1.31 mm²).
 */
/**
 * Rack units a Nyquist amplifier takes: 2 for the NQ-A4060/A4120/A4300-G2 (spec sheet 740-00153C, 1/2 rack width x
 * 2RU) and the NQ-A2300-G2, 1 for the NQ-A2060-G2 and NQ-A2120-G2 (740-00152D, 1/2 rack width x 1RU).
 */
const NQ_AMP_UNITS: Readonly<Record<string, number>> = { "NQ-A2060-G2": 1, "NQ-A2120-G2": 1 };
export function nqAmpUnits(model: string): number {
  return NQ_AMP_UNITS[model.trim().toUpperCase()] ?? 2;
}

export const BOGEN_LOSS_WATTS = [5, 10, 15, 30, 50, 100, 200] as const;
export const BOGEN_LOSS_FEET: Readonly<Record<number, readonly number[]>> = {
  14: [16000, 11200, 7360, 3680, 2240, 1120, 560],
  16: [10000, 7000, 4600, 2300, 1400, 700, 350],
  18: [9000, 4500, 2800, 1400, 830, 415, 205],
  20: [5500, 2700, 1800, 900, 540, 270, 135],
  22: [3400, 1700, 1100, 550, 330, 115, 60],
  24: [2100, 1000, 700, 350, 210, 105, 50],
};

/**
 * Longest run Bogen's chart allows for `watts` on `gauge` AWG at `lineV` (70 or 25). Each row is feet x watts = one
 * constant for its gauge (16 AWG: 7,000 x 10 = 2,300 x 30 = 700 x 100 = 70,000; 14 AWG 112,000), as the wire's loss
 * is: the share of power lost grows with the run and the load together. So a load between two columns reads that
 * constant over its own watts, from the next column up, never more than the column below allows: 24 W on 18 AWG is
 * 1,400 x 30 / 24 = 1,750 ft, not the 30 W column's 1,400 (KAL-612 fixes 157). Below the first column the chart's
 * 5 W feet stand. Whole feet: the Zone Schedule
 * printed 104.59183673469387 for 391 W on 18 AWG (Specialty Steel gap 7).
 */
export function maxRunFt(watts: number, gauge: number, lineV: 70 | 25 = 70): number | null {
  const row = BOGEN_LOSS_FEET[gauge];
  if (!row) return null;
  const found = BOGEN_LOSS_WATTS.findIndex((w) => watts <= w);
  const i = found < 0 ? row.length - 1 : found;
  const constant = row[i]! * BOGEN_LOSS_WATTS[i]!;
  const feet = i === 0 ? row[0]! : Math.floor(Math.min(row[i - 1]!, constant / watts));
  return lineV === 25 ? Math.floor(feet / 8) : feet;
}
