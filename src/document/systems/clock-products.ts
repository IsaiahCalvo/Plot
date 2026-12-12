import type { SystemProduct } from "./products.ts";

/**
 * Clock parts: docs/reference/clock-design.md 2. EDC's default is a Sapling
 * SMA 3000 master with the 900 MHz transmitter and Sapling SAL 16 in battery
 * clocks; PoE clocks and the 2-wire converter are the options. `poeW` is the
 * class figure the switch must hold, never the typical draw.
 */
export const CLOCK_PRODUCTS: readonly SystemProduct[] = [
  { id: "sma3000", system: "clock", maker: "Sapling", model: "SMA-3S0-1004-1", description: "Master Clock, Wall Mount, 900 MHz Transmitter, 4 Relays", rating: 8, source: "Sapling SMA 3000 spec V7.7 (120 VAC 0.2 A; relays 115 VAC 8 A)" },
  { id: "sma3000r", system: "clock", maker: "Sapling", model: "SMA-3R0-1004-1", description: "Master Clock, Rack Mount, Remote Antenna on 25 ft Cable", source: "Sapling SMA 2000 / 3000 sheets" },
  { id: "rpt", system: "clock", maker: "Sapling", model: "SMA-1SR-0000-1", description: "Wireless Repeater, 120 VAC", source: "Sapling Wireless Repeater spec V4.2" },
  { id: "nrpt", system: "clock", maker: "Sapling", model: "SMA 1000 Network Repeater", description: "Network Repeater, LAN Input, 120 VAC", source: "Sapling Network Repeater spec V3.1; SMA 1000 Network Repeater manual V5.1" },
  { id: "sal16", system: "clock", maker: "Sapling", model: "SAL-4BS-16R-0", description: "Wireless Analog Clock, 16 in, Battery (2 D Cells)", source: "Sapling SAL spec V5.2" },
  { id: "sal12", system: "clock", maker: "Sapling", model: "SAL-4BS-12R-0", description: "Wireless Analog Clock, 12 in, Battery", source: "Sapling SAL spec V5.2" },
  { id: "sah12", system: "clock", maker: "Sapling", model: "SAH-1BD-12R-0", description: "Double Mount Housing for Two 12 in Clocks", source: "Sapling SAL spec V5.2" },
  { id: "sag1200", system: "clock", maker: "Sapling", model: "SAG-1200", description: "Wire Guard for Analog Clocks", source: "Sapling Wire Guard spec V6.6" },
  { id: "sdg2017", system: "clock", maker: "Sapling", model: "SDG-2017", description: "Wire Guard for Digital Clocks", source: "Sapling Wire Guard spec V6.6" },
  { id: "sbl3100", system: "clock", maker: "Sapling", model: "SBL-31S-404-1R", description: "Wireless Digital Clock, 4 in Red, 120 VAC", source: "Sapling SBL 3000 spec V4.9" },
  { id: "sap12", system: "clock", maker: "Sapling", model: "SAP-4BS-12R-0", description: "IP Analog Clock, 12 in, PoE Class 1", poeW: 4, source: "Sapling SAP spec V6.0 (70 mA at 48 V)" },
  { id: "sbp25", system: "clock", maker: "Sapling", model: "SBP 3100, 2.5 in", description: "IP Digital Clock, 2.5 in, PoE Class 2", poeW: 7, source: "Sapling SBP spec V2.0" },
  { id: "sbp4", system: "clock", maker: "Sapling", model: "SBP 3100, 4 in", description: "IP Digital Clock, 4 in, PoE Class 3", poeW: 15.4, source: "Sapling SBP spec V2.0" },
  { id: "scb", system: "clock", maker: "Sapling", model: "SCB-100-000-1A", description: "2-Wire Converter Box, 3 Runs, 5.5 A at ±24 VDC", rating: 5.5, source: "Sapling Converter Box spec V2.4" },
  // EDC's bell controller: the sale names Sapling but no model (Amity paging quote 2025-05-27; bell-controller.ts).
  { id: "lensbellwm", system: "clock", maker: "Sapling", model: "LENSBELLWM", description: "Wall Mount Bell Controller", source: "Amity paging quote 2025-05-27 (\"ASAPLING Wall Mount Bell Controller\"); EDC's Amity PAGING Bethany p3" },
  // Primex's Bluetooth and Wi-Fi clocks, for a job whose engineer asks for them (clock-primex.ts; blind test set 9 job 02).
  { id: "pbrg", system: "clock", maker: "Primex", model: "141-000001", description: "Sync Bluetooth Bridge, PoE (802.3af), One per Floor", poeW: 15.4, source: "Primex Specifications: Bluetooth Bridge; Primex Bluetooth FAQ (one bridge per floor, 200-250 clocks)" },
  { id: "pbt12", system: "clock", maker: "Primex", model: "142-DC110W01", description: "Sync Bluetooth Analog Clock, 12 in, White, Battery", source: "Primex Bluetooth clock collection; Primex Bluetooth FAQ (about 5 year battery)" },
  { id: "pwf12", system: "clock", maker: "Primex", model: "Wi-Fi Analog Clock", description: "Sync Wi-Fi Analog Clock, 12.5 in, Battery", source: "Primex Wi-Fi clock collection (no part number printed)" },
  { id: "sam12", system: "clock", maker: "Sapling", model: "SAM 12 in (2-Wire)", description: "Wired Analog Clock, 2-Wire Digital", steadyA: 0.05, estimate: "SAM clock draw is not published here; Plot counts 0.05 A until Sapling's calculator gives the real figure", source: "Sapling SAM spec V4.5" },
];

/** Plot's clock heights (clock-design.md 3), inches above the floor. */
export const CLOCK_HEIGHTS = {
  /** Classroom, office, library: to the center. */
  classroomCenterIn: 96,
  /** Gym and multipurpose room: to the center, with a wire guard. */
  gymCenterIn: 120,
  /** Two-sided pole clock: its lowest edge, Plot's default (ADA 307.2 needs 80 in). */
  poleBottomIn: 84,
  /** ADA 307.2: anything sticking out more than 4 in over a walkway stays 80 in or more off the floor. */
  adaBottomIn: 80,
} as const;

/** Default indoor reach of one Sapling 900 MHz hop, feet (an estimate; Sapling publishes none). */
export const CLOCK_REACH_FT = 150;
