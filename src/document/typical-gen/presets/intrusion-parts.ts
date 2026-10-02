import type { PartSpec, Terminal } from "../types.ts";

/**
 * Honeywell (Resideo) VISTA-21iP intrusion parts for M6. Terminal numbers,
 * words and current from Honeywell's own sheets (sources and pages:
 * docs/ui/build-v3/typical-gen/intrusion-cellular.md):
 * - VISTA-21iPLTE Quick Installation Guide 800-25360V1A p. 2 (wiring diagram)
 *   and Installation and Setup Guide 800-25358V1A pp. 5-8, 17-18, 77.
 * - 6160 data sheet (wire colors, size, current), 6150/6160 guide K3590.
 * - IS3000/DT8000 data sheet p. 2 (IS3035), FG-1625 guide 5-051-736-00 p. 1,
 *   702 guide (lead colors, size).
 */

const zone = (loop: string, end: "hi" | "lo", eolOhms = 2000): Terminal["zone"] => ({ loop, end, eolOhms });

/** VISTA-21iP board: the screws M6 wires, numbered as the board prints them (quick guide p. 2). */
export const VISTA_21IP: PartSpec = {
  id: "PNL",
  kind: "other",
  label: "Alarm Control Panel",
  keyText: "Honeywell, Control Panel with IP Communicator, VISTA-21iP (VISTA-21iPLTE with LTE)",
  productId: "Honeywell VISTA-21iP",
  stencil: { model: "honeywell/VISTA-21iP", view: "front" },
  size: { w: 12.5, h: 14.5, d: 3 },
  mount: { heightIn: 60, ref: "floor" },
  slot: "backboard",
  face: "both",
  dimension: true,
  terminals: [
    { name: "1", text: "1 AC", role: "power~" },
    { name: "2", text: "2 AC", role: "power~" },
    { name: "3", text: "3 BELL +", role: "source+", zone: zone("Bell", "hi", 820) },
    { name: "4", text: "4 GND (−)", role: "source-", zone: zone("Bell", "lo", 820) },
    { name: "5", text: "5 AUX +", role: "source+" },
    { name: "6", text: "6 DATA IN", role: "signal" },
    { name: "7", text: "7 DATA OUT", role: "signal" },
    { name: "10", text: "10 Z2 LO", role: "signal", zone: zone("Zone 2", "lo"), blockStart: true },
    { name: "11", text: "11 Z2 HI", role: "signal", zone: zone("Zone 2", "hi") },
    { name: "12", text: "12 Z3 HI", role: "signal", zone: zone("Zone 3", "hi") },
    { name: "13", text: "13 Z3 LO", role: "signal", zone: zone("Zone 3", "lo") },
    { name: "15", text: "15 Z5 HI", role: "signal", zone: zone("Zone 5", "hi") },
    { name: "16", text: "16 Z5 LO", role: "signal", zone: zone("Zone 5", "lo") },
    { name: "BAT+", text: "BATTERY", lead: "Red", role: "power+", blockStart: true },
    { name: "BAT-", text: "BATTERY", lead: "Black", role: "power-" },
    { name: "IP", text: "RJ45 (IP)", jack: "rj45", role: "data" },
  ],
};

/** LTE-21V cell communicator: snaps onto the board, address 03, two antennas on the cabinet top (guide pp. 17-18). */
export const LTE_21V: PartSpec = {
  id: "LTE", kind: "other", label: "LTE Communicator", keyText: "Honeywell, LTE Communicator Module (on the board), LTE-21V", productId: "Honeywell LTE-21V",
  size: { w: 4, h: 3, d: 1 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", role: "inEnclosure", within: "PNL", terminals: [],
};

/** 12 V 4 Ah battery in the cabinet, on the board's red and black flying leads (guide p. 5). */
export const BATTERY: PartSpec = {
  id: "BATT", kind: "powerSupply", label: "Battery", keyText: "Honeywell, 12 VDC 4 Ah Sealed Lead-Acid Battery (in the cabinet), 467", productId: "Honeywell 467",
  stencil: { model: "honeywell/467", view: "front" },
  size: { w: 3.54, h: 4.17, d: 2.76 }, mount: { heightIn: 55, ref: "floor" }, slot: "floor", face: "entry",
  terminals: [{ name: "+", text: "+ (Red)", role: "source+" }, { name: "-", text: "− (Black)", role: "source-" }],
};

/** 1361-GT plug-in transformer, 16.5 VAC 40 VA, on an unswitched outlet (guide pp. 2, 5). Size not published. */
export const XFMR_1361: PartSpec = {
  id: "XF", kind: "powerSupply", label: "Transformer", keyText: "Honeywell, Plug-In Transformer, 16.5 VAC 40 VA, 1361-GT", productId: "Honeywell 1361-GT",
  size: { w: 2.5, h: 3.4, d: 2.9 }, mount: { heightIn: 18, ref: "floor" }, slot: "floor", face: "exit",
  terminals: [
    { name: "1", text: "16.5 VAC", role: "source+" },
    { name: "2", text: "16.5 VAC", role: "source-" },
    { name: "Plug", text: "120 VAC PLUG", jack: "cord", role: "mains" },
  ],
};

export const RECEPTACLE: PartSpec = {
  id: "REC", kind: "other", label: "Duplex Receptacle", keyText: "Duplex Receptacle, 120 VAC, Unswitched", productId: "Duplex receptacle", byOthers: true,
  size: { w: 2.75, h: 4.5, d: 0.5 }, mount: { heightIn: 18, ref: "floor" }, slot: "floor", face: "entry", terminals: [],
};

/** 6160 keypad: wire colors from the data sheet, 40 mA standby, 160 mA activated. */
export const KEYPAD_6160: PartSpec = {
  id: "KP", kind: "other", label: "Keypad", keyText: "Honeywell, Alpha Display Keypad, 6160", productId: "Honeywell 6160",
  stencil: { model: "honeywell/6160", view: "front" }, drawMa: 160,
  size: { w: 7.375, h: 5.3125, d: 1.1875 }, mount: { heightIn: 48, ref: "floor" }, slot: "wallLatch", face: "both", operable: true, dimension: true,
  terminals: [
    { name: "G", text: "G DATA IN", role: "signal" },
    { name: "-", text: "− AUX", role: "power-" },
    { name: "+", text: "+ AUX", role: "power+" },
    { name: "Y", text: "Y DATA OUT", role: "signal" },
  ],
};
