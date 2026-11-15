import type { PartSpec } from "../types.ts";
import { DOOR_CONTACT } from "./door-a1.ts";
import { AIPHONE_IX_DV } from "./door-aiphone.ts";
import { arubaAp } from "./net-parts.ts";
import { READER_ONLY } from "./reader-only.ts";
import { verkadaDs160 } from "./door-verkada-parts.ts";
import { backBox } from "./av-parts.ts";

/**
 * Library parts the ClickUp rebuilds of Nov 14 drew the wrong product for (OneKey Omega, hub job 85; Gaming Labs, job 90).
 * A Typical takes one by `plot typical swap-part <job> <code> <part> --part <id>`; the cables move to its terminals of
 * the same role. Sizes and ratings are the makers' published numbers; anything not published is said so.
 */

/** Verkada AD34 as library Typical A13 draws it: White RS485-A, Green RS485-B, Red +12V, Black GND (OSDP). */
export const VERKADA_AD34: PartSpec = READER_ONLY.parts.find((part) => part.kind === "cardReader")!;

/**
 * Verkada AD64 reader with keypad (verkada.com AD64 page, read 2026-11-14): 5.2 x 3.2 x 0.9 in, single gang, 12 V at
 * 250 mA max, RS-485 OSDP v2 to a Verkada controller. Leads Red +12V IN, Black Ground, White RS485-A, Green RS485-B,
 * Silver drain: the AD34's.
 */
export const VERKADA_AD64: PartSpec = {
  ...VERKADA_AD34,
  label: "Card Reader with Keypad",
  keyText: "Card Reader with Keypad, Verkada AD64, single gang",
  productId: "Verkada AD64",
  size: { w: 3.2, h: 5.2, d: 0.9 },
  drawMa: 250,
};

/**
 * Schlage MT11 multiTech mullion reader (commercial.schlage.com MT11 page, read 2026-11-14): 5.91 x 1.72 x 0.81 in,
 * 5 to 16 VDC, Wiegand, clock and data or OSDP over RS-485 on a five-conductor shielded cable. Drawn as an OSDP reader
 * on the AD34's four leads (the colours are Schlage's pigtail's as the AD34 prints them; check the reader's label).
 * Current draw is not published on that page: 250 mA stands in.
 */
export const SCHLAGE_MT11: PartSpec = {
  ...VERKADA_AD34,
  label: "Card Reader, Mullion",
  keyText: "Multi-Technology Mullion Card Reader, Schlage MT11",
  productId: "Schlage MT11",
  size: { w: 1.72, h: 5.91, d: 0.81 },
  drawMa: 250,
};

/**
 * GRI 4400A industrial wide gap door switch set (GRI 4400 series data sheet, ADI copy, read 2026-11-14): aluminum,
 * surface, 2.5 in gap, SPST normally open, closed loop, 36 in armored cable. Lead colours are not published: Red and
 * Black stand in. Drawn at the commercial housing's 2.6 x 0.875 in.
 */
export const GRI_4400A: PartSpec = {
  ...DOOR_CONTACT,
  label: "Door Contact, Wide Gap",
  keyText: "Industrial Wide Gap Door Switch, Aluminum, Surface, GRI 4400A",
  productId: "GRI 4400A",
  size: { w: 2.6, h: 0.875, d: 0.6 },
  terminals: [
    { name: "NO", lead: "Red", role: "relayNO" },
    { name: "C", lead: "Black", role: "relayC" },
  ],
  internals: [{ kind: "contactNO", terminals: ["NO", "C"] }],
};

/**
 * Aiphone IX-SSA audio door station (IX-SSA data sheet, read 2026-11-14): 10-7/16 H x 5-7/8 W in, flush, weather
 * resistant, PoE 802.3af class 0 at 3.36 W, two programmable contact outputs. The sheet names no terminals and gives
 * no depth: the IX-DV's COM1 NO1 NC1 words and 1.5 in stand in.
 */
export const AIPHONE_IX_SSA: PartSpec = {
  ...AIPHONE_IX_DV,
  label: "Audio Door Station",
  keyText: "IX Series Audio Door Station, Aiphone IX-SSA, flush, weather resistant",
  productId: "Aiphone IX-SSA",
  size: { w: 5.875, h: 10.44, d: 1.5 },
  poe: { class: 0, watts: 3.36 },
};

/**
 * Aiphone IX-RS-W audio room substation with privacy handset (IX-RS-W data sheet, read 2026-11-14): 7-9/16 H x
 * 3-9/16 W x 2-5/8 D in, surface, PoE 802.3af class 0 at 4.32 W, one contact output and one trigger input (no terminal
 * names published: drawn with its LAN jack only).
 */
export const AIPHONE_IX_RS_W: PartSpec = {
  ...AIPHONE_IX_DV,
  label: "Audio Room Station",
  keyText: "IX Series Audio Room Substation with Handset, Aiphone IX-RS-W, surface",
  productId: "Aiphone IX-RS-W",
  size: { w: 3.56, h: 7.56, d: 2.63 },
  poe: { class: 0, watts: 4.32 },
  // A room station on the apartment wall, its centre at a desk phone's 48 in.
  mount: { heightIn: 48, ref: "floor" },
  terminals: [{ name: "PoE", text: "LAN", jack: "rj45", role: "data" }],
};

/**
 * UniFi U7 Long-Range Wi-Fi 7 access point (techspecs.ui.com U7-LR, read 2026-11-14): Ø6.9 x 1.7 in, PoE 42.5 to 57 V,
 * 14 W max, ceiling or wall on its plastic plate. One RJ45 (PoE in).
 */
export const UNIFI_U7_LR: PartSpec = {
  ...arubaAp(),
  keyText: "Ubiquiti UniFi, Wi-Fi 7 Long-Range Access Point, U7-LR",
  productId: "Ubiquiti U7-LR",
  size: { w: 6.9, h: 1.7, d: 6.9 },
  terminals: [{ name: "E0", text: "PoE In", jack: "rj45", role: "data" }],
  internals: [{ kind: "jack", terminals: ["E0"] }],
  art: undefined,
};

/**
 * UniFi U6-Pro Wi-Fi 6 access point (techspecs.ui.com U6-Pro, read 2026-11-15): Ø7.8 x 1.4 in (197 x 35 mm), 580 g,
 * PoE 44-57 V, 13 W max, one GbE RJ45. Lacey Twp (hub job 76 gap 3): W1 drew an Aruba AP-635 for the design's four U6-Pros.
 */
export const UNIFI_U6_PRO: PartSpec = {
  ...UNIFI_U7_LR,
  keyText: "Ubiquiti UniFi, Wi-Fi 6 Access Point, U6-Pro",
  productId: "Ubiquiti U6-Pro",
  size: { w: 7.8, h: 1.4, d: 7.8 },
};

/**
 * Brivo Smart Readers, tri-technology (mobile, 13.56 MHz, 125 kHz) V2 line (Brivo Smart Readers data sheet,
 * resources.brivo.com, read 2026-11-15): 100-190 mA at 5-24 VDC, OSDP or Wiegand. Mullion B-BSPM-V2-B 142.2 x 46.1 x
 * 28.3 mm; single gang B-BSPS-V2-B 142.2 x 84.9 x 28 mm. Lead colours are not published (pigtail B-V2-READER-PIGTAIL):
 * drawn on the AD34's four OSDP leads (Bethlehem Twp, hub job 128 gap 2, where the reader was typed by hand).
 */
export const BRIVO_BSPS: PartSpec = {
  ...VERKADA_AD34,
  label: "Card Reader",
  keyText: "Brivo, Smart Reader, Tri-Technology (Mobile, 13.56 MHz, 125 kHz), OSDP, Single Gang, B-BSPS-V2-B",
  productId: "Brivo B-BSPS-V2-B",
  size: { w: 3.34, h: 5.6, d: 1.1 },
  drawMa: 190,
};

export const BRIVO_BSPM: PartSpec = {
  ...BRIVO_BSPS,
  label: "Card Reader, Mullion",
  keyText: "Brivo, Smart Reader, Tri-Technology (Mobile, 13.56 MHz, 125 kHz), OSDP, Mullion, B-BSPM-V2-B",
  productId: "Brivo B-BSPM-V2-B",
  size: { w: 1.81, h: 5.6, d: 1.11 },
};

/**
 * Bosch DS150i request-to-exit PIR (DS150i data sheet, read 2026-11-15): 1.5 x 6.25 x 1.5 in, 12 or 24 VAC/VDC,
 * 26 mA at 12 VDC, two form C relays, latch up to 60 s, no sounder. Terminal words are not on the data sheet: drawn
 * on the DS160's strip, the line it replaces (Precision Textiles, hub job 91 gap 7: the drawing kept the DS160).
 */
export const BOSCH_DS150I: PartSpec = {
  ...verkadaDs160(),
  keyText: "Request-to-exit Motion Sensor, Bosch DS150i",
  productId: "Bosch DS150i",
  size: { w: 6.25, h: 1.5, d: 1.5 },
  drawMa: 26,
};

/**
 * Aiphone SBX-IDVF surface mount box (SBX-IDVF data sheet, read 2026-11-15): 18-gauge stainless steel, 10-7/16 x
 * 5-15/16 x 3-5/16 in, for the IX-DVF and IX-SSA (OneKey Omega, hub job 85: the station's back box had no part).
 * Swapped onto a station Typical's box, EDC buys it.
 */
export const AIPHONE_SBX_IDVF: PartSpec = {
  ...backBox("BOX", "Surface Mount Box", 60, { w: 5.94, h: 10.44, d: 3.31 }),
  keyText: "Aiphone, Stainless Steel Surface Mount Box for IX-DVF / IX-SSA, SBX-IDVF",
  productId: "Aiphone SBX-IDVF",
  byOthers: false,
  keyed: true,
};
