import type { PartSpec } from "../types.ts";

/**
 * Intrusion parts for KAL-612 fixes 141 (blind test set 9 jobs 02 and 03: glass breaks, fire alarm and building alarm
 * inputs, arming key switches, single-point modules, the cellular path and the panel's power). Facts and sources:
 * docs/reference/products/bosch-intrusion.md, section "Added for fixes 141".
 * - Bosch DS1101i data sheet: 6 to 15 VDC, 23 mA at 12 VDC, Form C reed relay 125 mA at 28 VDC, NC cover tamper on its
 *   own terminals, 25 ft coverage, ceiling or the wall opposite or beside the window, 0.83 in high, 3.4 in round.
 * - Bosch D9127 POPIT data sheet: 0.8 mA, screw terminals for the data expansion loop and the supervised sensor loop,
 *   33 kΩ EOL at the far end of the loop, 3.2 x 1.5 x 0.9 in, fits a standard outlet box, twisted pair; sensor loop
 *   under 100 Ω. B299 installation guide: POPIT bus on its own strip, SDI2 R Y G B, 35 mA plus its POPITs, 6 on a
 *   B9512G, address 0 is points 9 to 99.
 * - Securitron KP1 catalog: momentary tubular keyswitch, SPDT 7 A, 12/24 VDC bi-color LED (40 mA), stainless plate.
 * - Bosch B444 data sheet: Verizon LTE plug-in communicator, direct insertion on a B9512G, 40 mA standby, 150 mA alarm,
 *   magnetic omni antenna on an 8.2 ft lead.
 * - DSC TL880LE/TL880LT data sheet and product page: LTE and Internet dual-path communicator on the panel's PC-Link,
 *   150 mA, 5.875 x 4.5 in, HS2128 v1.1 and up.
 * - Bosch B520 data sheet: 2.0 A of SDI2 out and AUX power together, 18 VAC 50 VA TR1850 transformer, one or two 12 V
 *   7 to 18 Ah batteries, 15 mA from SDI2, up to 8 modules on a B9512G, 4.5 x 6.94 x 1.15 in.
 */

/** DS1101i acoustic glass break: power on + and −, its alarm relay's N.C. and C on the point. */
export const DS1101I: PartSpec = {
  id: "GB", kind: "rex", label: "Glass Break Detector", nameLines: ["Glass Break Detector, Acoustic", "(Bosch DS1101i)"],
  keyText: "Bosch, Acoustic Glass Break Detector, 25 ft, DS1101i", productId: "Bosch DS1101i", drawMa: 23,
  size: { w: 3.4, h: 3.4, d: 0.83 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: [
    { name: "-", text: "−", role: "power-" },
    { name: "+", text: "+", role: "power+" },
    { name: "C", text: "C", role: "relayC", contact: "Alarm", blockStart: true },
    { name: "NC", text: "NC", role: "relayNC", contact: "Alarm" },
  ],
  internals: [{ kind: "contactNC", terminals: ["C", "NC"], caption: "Alarm" }],
};

/**
 * A dry relay contact another trade owns and the alarm watches: the fire alarm panel's alarm, trouble, flow or
 * supervisory relay, or a building control system's alarm output (boiler, generator, freeze). By others.
 */
export const MONITORED_RELAY: PartSpec = {
  id: "MP", kind: "other", label: "Monitored Relay", nameLines: ["Monitored Dry Contact (by others)", "Fire Alarm or Building Control Relay"],
  keyText: "Dry Relay Contact, Normally Open, by Others", productId: "Monitored relay", byOthers: true,
  size: { w: 4, h: 4, d: 2 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "C", text: "C", role: "relayC", contact: "Alarm" },
    { name: "NO", text: "NO", role: "relayNO", contact: "Alarm", blockStart: true },
  ],
};

/** Securitron KP1 momentary keyswitch on a single gang box; its LED is left off the point. */
export const KP1: PartSpec = {
  id: "KS", kind: "pushButton", label: "Key Switch", nameLines: ["Key Switch, Momentary", "(Securitron KP1)"],
  keyText: "Securitron, Tubular Key Switch, Momentary, SPDT, Bi-Color LED, Stainless Plate, KP1", productId: "Securitron KP1",
  size: { w: 2.75, h: 4.5, d: 1.75 }, mount: { heightIn: 48, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  drawMa: 0,
  terminals: [
    { name: "C", text: "C", role: "relayC", contact: "Key" },
    { name: "NO", text: "NO", role: "relayNO", contact: "Key", blockStart: true },
    { name: "NC", text: "NC", role: "relayNC", contact: "Key" },
  ],
  internals: [{ kind: "contactNO", terminals: ["C", "NO"], caption: "Key" }],
};

/** D9127U POPIT: one point at the device on the B299's POPIT bus. */
export const D9127U: PartSpec = {
  id: "SP", kind: "other", label: "Single-Point Module", nameLines: ["Single-Point Module (POPIT)", "(Bosch D9127U)"],
  keyText: "Bosch, POPIT Single-Point Module, No Tamper, D9127U", productId: "Bosch D9127U", drawMa: 1,
  size: { w: 1.5, h: 3.2, d: 0.9 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: [
    { name: "DATA+", text: "DATA +", strip: "POPIT Bus", role: "data" },
    { name: "DATA-", text: "DATA −", role: "data" },
    { name: "LOOP1", text: "LOOP", strip: "Sensor Loop", role: "signal", blockStart: true, zone: { loop: "POPIT point", end: "hi", eolOhms: 33000 } },
    { name: "LOOP2", text: "LOOP", role: "signal", zone: { loop: "POPIT point", end: "lo", eolOhms: 33000 } },
  ],
};

/** The B299 POPEX module in the closet, drawn where the POPIT bus starts. */
export const B299_REMOTE: PartSpec = {
  id: "PX", kind: "other", label: "POPEX Module", nameLines: ["POPEX Module", "(Bosch B299, in the closet)"],
  productId: "Bosch B299", role: "remote", keyed: false,
  size: { w: 4, h: 3, d: 1 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "DATA+", text: "POPIT +", strip: "POPIT Bus", role: "data" },
    { name: "DATA-", text: "POPIT −", role: "data" },
  ],
};

/** An existing, non-addressable contact or detector kept on the POPIT's sensor loop. */
export const KEPT_SENSOR: PartSpec = {
  id: "DEV", kind: "doorContact", label: "Existing Sensor", nameLines: ["Existing Contact or Detector", "(kept, dry contact)"],
  productId: "Existing sensor", byOthers: true, role: "remote", keyed: false,
  size: { w: 1, h: 2, d: 1 }, mount: { heightIn: 84, ref: "floor" }, slot: "wall", face: "both",
  terminals: [
    { name: "A", text: "Lead", kind: "plain", role: "relayC", contact: "Alarm" },
    { name: "B", text: "Lead", kind: "plain", role: "relayNC", contact: "Alarm" },
  ],
  internals: [{ kind: "contactNC", terminals: ["A", "B"] }],
};

/** B444 plug-in LTE communicator (Verizon), in the panel's cellular slot: no wires of its own. */
export const B444: PartSpec = {
  id: "CELL", kind: "other", label: "Cellular Communicator", nameLines: ["Cellular Communicator, LTE", "(Bosch B444)"],
  keyText: "Bosch, Conettix Plug-In Cellular Communicator, LTE (Verizon), B444", productId: "Bosch B444", drawMa: 150,
  size: { w: 3, h: 2.5, d: 0.75 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

/** TL880LE LTE and Internet dual-path communicator on the HS2128's PC-Link. */
export const TL880LE: PartSpec = {
  id: "CELL", kind: "other", label: "Dual-Path Communicator", nameLines: ["Dual-Path Communicator, LTE and Internet", "(DSC TL880LE)"],
  keyText: "DSC, PowerSeries Neo LTE and Internet Dual-Path Communicator, TL880LE", productId: "DSC TL880LE", drawMa: 150,
  size: { w: 5.875, h: 4.5, d: 1 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

/** What each auxiliary power supply adds, and what it is bought with (B520 data sheet; HSM2300 instructions v1.1). */
// NAPCO's GEMC-12V2APS-R (KAL-612 fixes 161; GEMC commercial spec A593B): a 12 VDC supply for the burg bus, remote
// supervised, "powered by supplied 16.5V, 50VA plug-in transformer", two 12 V 7 Ah batteries; NAPCO lists "12V regulated 2A
// or 1.75A" versions, so Plot counts 1.75 A. Its transformer comes in its box (null: no row of its own).
export const AUX_SUPPLY: Readonly<Record<"bosch" | "dsc" | "napco", { readonly maker: string; readonly part: string; readonly description: string; readonly ma: number; readonly draw: number; readonly transformer: { readonly part: string; readonly description: string } | null; readonly battery: { readonly part: string; readonly description: string } | null }>> = {
  bosch: { maker: "Bosch", part: "B520", description: "Auxiliary Power Supply Module on SDI2, 2 A, in B8103 Enclosure", ma: 2000, draw: 15, transformer: { part: "TR1850", description: "Plug-In Transformer, 18 VAC 50 VA, for the B520" }, battery: { part: "D126", description: "Battery, 12 VDC 7 Ah, Sealed Lead-Acid, for the B520" } },
  napco: { maker: "NAPCO", part: "GEMC-12V2APS-R", description: "Burg Bus Power Supply, 12 VDC 1.75 A, Remote Supervised, Transformer Included, Two 12 V 7 Ah Batteries", ma: 1750, draw: 0, transformer: null, battery: null },
  dsc: { maker: "DSC", part: "HSM2300", description: "Power Supply Module on Corbus, 1 A, in PC5003C Cabinet", ma: 1000, draw: 35, transformer: { part: "PTD1640U", description: "Plug-In Transformer, 16.5 VAC 40 VA, for the HSM2300" }, battery: { part: "BD7-12", description: "Battery, 12 VDC 7 Ah, Sealed Lead-Acid, for the HSM2300" } },
};
