import type { PartSpec, Terminal } from "../types.ts";

/**
 * NAPCO Gemini C-Series burglary parts (KAL-612 fixes 161). The Anchorage School District's engineers specify a NAPCO
 * Gemini C-Series panel for every intrusion job they drew in blind test sets 9 and 10 (set 9 job 03 Begich E401 p12;
 * set 10 job 03 Ravenwood E505; set 10 job 04 Ptarmigan E401): GEMC-BURG256KT panel with its built-in dialer, GEMC-NL-MOD
 * network module, GEMC-BK1 keypads, GEMC-FK1 fire keypad, F8ZCPIM fire alarm input module, RM3008 relay module to the DDC
 * and single-point zone modules on the BSLC bus. Facts and sources: docs/reference/products/napco-intrusion.md.
 * - GEMC-255 data sheet WI1886: 255 zones, 7 burglary areas, 15 keypads, integral dual-line communicator (two RJ-45 TELCO
 *   jacks), RJ-25 jacks for the NL-MOD, 12 V aux 750 mA and remote bus 750 mA (1.4 A combined standby), GEMC-PS24V4A
 *   supply on 120 VAC (dedicated 15 A branch circuit), enclosure GEMC-HSKIT1416 14.25 x 16 x 6 in.
 * - GEMC commercial spec A593B: burglary kits with a 4 A 24 V supply, the isolated 4-wire burg bus (GEMC-BM) for keypads,
 *   EZM8s (31 at most) and RM3008s (11 at most); GEMC-BSLC takes two 126-point loops.
 * - GEMC-BSLC WI1648: SLC OUT (class B), 126 points a module, two modules a panel; 22 AWG up to 750 ft at 42 devices.
 * - GEMC-BSLC-1PT WI1718: terminals 1 zone input, 2 ground, 3 and 4 the SLC loop (not polarized); 2.2 kΩ EOL; 2 mA from
 *   the loop (the BSLC module's own supply, not the 12 V aux, so no drawMa); loop under 300 Ω; factory ID code.
 * - GEMC-BK1 spec sheet: 110 mA (120 mA with its 4-zone EZM), 5-7/8 x 4-3/8 x 1 in, 22 AWG 1,000 ft divided by keypads.
 * - Gemini C-Series installation instructions vol. 3: RM3008 22 mA + 12 mA a relay, contacts 2 A at 30 V; burg bus runs
 *   750 ft of 22 AWG, 1,000 ft of 18 AWG.
 */

/** NAPCO's end-of-line resistor: 2.2 kΩ (GEMC-BSLC-1PT WI1718 Fig. 4; GEMC-BK1 spec sheet). */
export const NAPCO_EOL_OHMS = 2200;
/** Zones a Gemini C-Series GEMC-255 board takes in all (data sheet WI1886). */
export const NAPCO_PANEL_ZONES = 255;
/** Points one GEMC-BSLC module's loop takes, and the modules a panel takes (GEMC-BSLC WI1648). */
export const NAPCO_SLC_POINTS = 126;
export const NAPCO_SLC_MODULES = 2;
/** GEMC-EZM8 modules on the burg bus (GEMC commercial spec A593B system diagram). */
export const NAPCO_EXPANDERS = 31;
/** 12 V aux and remote bus power together, standby (GEMC-255 data sheet WI1886: 1.4 A combined). */
export const NAPCO_AUX_MA = 1400;
/**
 * The most 24 V standby current each battery set carries for 24 hours with NAPCO's 10% de-rating (GEMC-NAC installation
 * instructions, "Maximum Available Standby Current Calculations": two 12 V 7 Ah 254 mA, four 505 mA). The GEMC-HSKIT1416
 * kit enclosure holds two pairs (same instructions; A593B "supports 16Ah at 24V"), so a panel takes 2 or 4 batteries.
 */
export const NAPCO_BATTERY_SETS: readonly { readonly batteries: number; readonly standbyMa: number }[] = [{ batteries: 2, standbyMa: 254 }, { batteries: 4, standbyMa: 505 }];

/** The 4-wire burg bus as Plot draws it: + and − (RED, BLK), and the data pair (GRN, YEL; error E23-00 checks 11/12). */
export const BURG_BUS = ["RED", "BLK", "GRN", "YEL"] as const;
function burgBus(out: boolean, strip = "Burg Bus"): Terminal[] {
  return [
    { name: "RED", text: "RED (+)", strip, role: out ? "source+" : "power+" },
    { name: "BLK", text: "BLK (−)", role: out ? "source-" : "power-" },
    { name: "GRN", text: "GRN", role: "data" },
    { name: "YEL", text: "YEL", role: "data" },
  ];
}

/** The BSLC loop's two screws on the panel's GEMC-BSLC module (SLC OUT, class B). */
export const SLC = ["SLC+", "SLC-"] as const;

/** The GEMC-255 board with its burglary kit parts, in its GEMC-HSKIT1416 enclosure. */
export const GEMC_PANEL: PartSpec = {
  id: "BP", kind: "other", label: "Alarm Panel", nameLines: ["Burglary Control Panel, 255 Zones", "(NAPCO GEMC-BURG256KT)"],
  keyText: "NAPCO, Gemini C-Series Burglary Control Panel Kit, 255 Zones, BSLC and Burg Bus Modules, 24 V 4 A Supply, Built-In Dual-Line Dialer, GEMC-BURG256KT",
  productId: "NAPCO GEMC-BURG256KT", mountRole: "box",
  size: { w: 14.25, h: 16, d: 6 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [
    { name: "L", text: "120 VAC L", lead: "BLACK", strip: "Power Supply (GEMC-PS24V4A)", role: "mains" },
    { name: "N", text: "N", lead: "WHITE", role: "mains" },
    { name: "G", text: "GND", lead: "GREEN", role: "ground" },
    { name: "BAT+", text: "BATTERY +", lead: "Red", role: "power+", blockStart: true },
    { name: "BAT-", text: "BATTERY −", lead: "Black", role: "power-" },
    { name: "LINE1", text: "TELCO LINE 1", jack: "rj11", role: "data", blockStart: true },
    // The same line's tip and ring, wired to a StarLink communicator's panel terminals (I57; StarLink data sheet A737).
    { name: "TIP", text: "TELCO TIP", strip: "Telephone Line", role: "data", blockStart: true },
    { name: "RING", text: "TELCO RING", role: "data" },
    { name: "AUX+", text: "AUX +12 V", role: "source+", blockStart: true },
    { name: "AUX-", text: "AUX −", role: "source-" },
    { name: "SLC+", text: "SLC OUT +", strip: "BSLC Module", role: "data", blockStart: true },
    { name: "SLC-", text: "SLC OUT −", role: "data" },
    ...burgBus(true),
  ],
};
const pick = (part: PartSpec, names: readonly string[]): PartSpec => ({ ...part, terminals: part.terminals.filter((t) => names.includes(t.name)) });
export const gemcWith = (names: readonly string[], remote = false): PartSpec =>
  remote ? { ...pick(GEMC_PANEL, names), role: "remote", keyed: false, nameLines: ["Burglary Control Panel", "(NAPCO GEMC, in the closet)"] } : pick(GEMC_PANEL, names);

/** GEMC-NL-MOD internet reporting module, on the panel's RJ-25 serial jack (data sheet WI1886). */
export const GEMC_NL_MOD: PartSpec = {
  id: "NL", kind: "other", label: "Network Module", nameLines: ["Internet Reporting Module", "(NAPCO GEMC-NL-MOD)"],
  keyText: "NAPCO, Gemini C-Series Internet Reporting Module, GEMC-NL-MOD", productId: "NAPCO GEMC-NL-MOD",
  size: { w: 4, h: 3, d: 1 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [{ name: "ETH", text: "ETHERNET", jack: "rj45", role: "data" }],
};

/**
 * Two 12 V sealed lead-acid batteries in series for the panel's 24 V (the kit enclosure holds up to 16 Ah). NAPCO sells
 * no battery of its own; its supplies charge "sealed lead acid or gel type" 12 V 7, 7.5 or 8 Ah batteries in pairs
 * (GEMC-PS24V4A-R data sheet; GEMC-NAC installation instructions). Plot buys the Altronix BT126 (12 V 7 Ah) it buys for
 * every other board supply (panel-layout/catalog.ts BATTERY_7AH), not a maker TBD (KAL-612 fixes 167 item 3).
 */
export const GEMC_BATTERY: PartSpec = {
  id: "BATT", kind: "powerSupply", label: "Battery", nameLines: ["Batteries, 2 in Series", "12 VDC, 7 Ah Each"],
  keyText: "Altronix, Battery, 12 VDC 7 Ah, Sealed Lead-Acid, 2 in Series for 24 VDC, BT126", productId: "Altronix BT126", qty: 2,
  size: { w: 6, h: 2.6, d: 3.7 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [{ name: "+", text: "+ (Red)", role: "source+" }, { name: "-", text: "− (Black)", role: "source-" }],
};

/** GEMC-BK1 LCD burglary keypad on the burg bus: 110 mA, 5-7/8 x 4-3/8 x 1 in (spec sheet). */
export const GEMC_BK1: PartSpec = {
  id: "KP", kind: "other", label: "Keypad", nameLines: ["LCD Burglary Keypad", "(NAPCO GEMC-BK1)"],
  keyText: "NAPCO, Gemini C-Series LCD Burglary Keypad, 4-Zone Expander Built In, GEMC-BK1", productId: "NAPCO GEMC-BK1", drawMa: 110,
  size: { w: 5.875, h: 4.375, d: 1 }, mount: { heightIn: 54, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  terminals: burgBus(false),
};

/** GEMC-EZM8 8-zone expansion module on the burg bus: 60 mA (installation instructions vol. 3). */
export const GEMC_EZM8: PartSpec = {
  id: "BE", kind: "other", label: "Zone Expander", nameLines: ["Zone Expansion Module, 8 Zones", "(NAPCO GEMC-EZM8)"],
  keyText: "NAPCO, Gemini C-Series 8-Zone Expansion Module, GEMC-EZM8", productId: "NAPCO GEMC-EZM8", drawMa: 60,
  mountRole: "box",
  size: { w: 4.5, h: 6, d: 1.25 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: burgBus(false),
};

/** GEMC-BSLC-1PT single-point zone module at the device: 1 zone input, 2 ground, 3 and 4 the SLC loop (WI1718). */
export const GEMC_1PT: PartSpec = {
  id: "SP", kind: "other", label: "Single-Point Module", nameLines: ["Single-Point Zone Module", "(NAPCO GEMC-BSLC-1PT)"],
  keyText: "NAPCO, Gemini C-Series Addressable SLC Single-Point Input Module, GEMC-BSLC-1PT", productId: "NAPCO GEMC-BSLC-1PT",
  size: { w: 1.75, h: 2.5, d: 1 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: [
    { name: "3", text: "3 SLC", strip: "SLC Loop", role: "data" },
    { name: "4", text: "4 SLC", role: "data" },
    { name: "1", text: "1 ZONE", strip: "Zone", role: "signal", blockStart: true, zone: { loop: "Zone", end: "hi", eolOhms: NAPCO_EOL_OHMS } },
    { name: "2", text: "2 GND", role: "signal", zone: { loop: "Zone", end: "lo", eolOhms: NAPCO_EOL_OHMS } },
  ],
};
