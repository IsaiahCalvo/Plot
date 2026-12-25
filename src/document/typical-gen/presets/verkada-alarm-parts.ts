import type { PartSpec, Terminal } from "../types.ts";

/**
 * Verkada wired intrusion alarm parts (Davion rebuild, 2026-11-02). Terminal
 * words, sizes, ratings and pages: docs/reference/products/verkada-alarms.md.
 * - BP52 install guide V1.4 pp. 5-7, 15-16, 18, 20-22; BP52 datasheet p. 3.
 * - BE32 install guide pp. 4, 6-9, 13; BE32 datasheet p. 3.
 * - BK22 install guide pp. 6, 8-9; BK22 datasheet p. 3.
 * - BR11 instructions pp. 1-2. BZ32 install guide pp. 5, 7, 12.
 * Every zone is Zn, COM, + and − (12 VDC aux); every RS-485 port +, −, A, B
 * (36 VDC on the panel's and the expander's outputs).
 */

/** Verkada ships 1 kΩ end-of-line resistors with the BP52 (32) and the BE32 (8); guide p. 15: 1 kΩ to 4.7 kΩ single EOL. */
export const EOL_OHMS = 1000;

/** One zone's four screws, as the board prints them: "Z5", "COM", "+", "−". */
export function zoneTerminals(n: number, first = false): Terminal[] {
  const loop = `Zone ${n}`;
  return [
    { name: `Z${n}`, text: `Z${n}`, role: "signal", zone: { loop, end: "hi", eolOhms: EOL_OHMS }, ...(first ? {} : { blockStart: true }) },
    { name: `Z${n} COM`, text: "COM", role: "signal", zone: { loop, end: "lo", eolOhms: EOL_OHMS } },
    { name: `Z${n} +`, text: "+", role: "source+" },
    { name: `Z${n} -`, text: "−", role: "source-" },
  ];
}

/** An RS-485 port's four screws: + and − carry 36 VDC out (or in, on a device), A and B the bus. */
export function rs485(prefix: string, strip: string, out: boolean, first = false): Terminal[] {
  return [
    { name: `${prefix} +`, text: "+", strip, role: out ? "source+" : "power+", ...(first ? {} : { blockStart: true }) },
    { name: `${prefix} -`, text: "−", role: out ? "source-" : "power-" },
    { name: `${prefix} A`, text: "A", role: "signal" },
    { name: `${prefix} B`, text: "B", role: "signal" },
  ];
}

const pick = (part: PartSpec, names: readonly string[]): PartSpec => ({ ...part, terminals: part.terminals.filter((t) => names.includes(t.name)) });

/** BP52 32-zone alarm panel: 21.93 x 12.72 x 4.58 in, 100-240 VAC, 175 W (guide p. 6). */
export const BP52: PartSpec = {
  id: "BP", kind: "other", label: "Alarm Panel", nameLines: ["Alarm Panel, 32 Zones", "(Verkada BP52-HW-NA)"],
  keyText: "Verkada, 32-Zone Alarm Panel with Enclosure, BP52-HW-NA", productId: "Verkada BP52",
  // Its own enclosure, hung on its wall mount plate (guide p. 9): the back box spec fact.
  mountRole: "box",
  size: { w: 12.72, h: 21.93, d: 4.58 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [
    { name: "WAN", text: "WAN (RJ45)", jack: "rj45", role: "data" },
    { name: "AC", text: "AC Power Input", jack: "cord", role: "mains" },
    // Zones before the RS-485 ports, so the fire alarm's E2 (Type I1) leaves left of the expander bus and does not cross it.
    ...zoneTerminals(1), ...zoneTerminals(2),
    ...rs485("RS485-1", "RS-485 1", true), ...rs485("RS485-2", "RS-485 2", true), ...rs485("RS485-3", "RS-485 3", true), ...rs485("RS485-4", "RS-485 4", true),
  ],
};
export const bp52With = (names: readonly string[], remote = false): PartSpec =>
  remote ? { ...pick(BP52, names), role: "remote", keyed: false, label: "Alarm Panel", nameLines: ["Alarm Panel", "(Verkada BP52, in the closet)"] } : pick(BP52, names);

/**
 * BP42 compact wired panel (Verkada BP42 product page, read 2026-11-14): 10 wired zones, 4 RS-485 outputs with
 * 36 VDC aux, 2 relay outputs, a VLink sub-GHz transceiver (wireless sensors pair with it, no WH52), 1x PoE+ out,
 * 100-240 VAC at 90 W max, 12.6 x 12.6 x 4.7 in with its enclosure, 75 Wh LiFePO4 battery.
 */
export const BP42: PartSpec = {
  ...BP52,
  nameLines: ["Alarm Panel, 10 Zones", "(Verkada BP42-HW-NA)"],
  keyText: "Verkada, 10-Zone Alarm Panel with Enclosure and VLink Wireless, BP42-HW-NA", productId: "Verkada BP42",
  // Two zones and four RS-485 ports drawn, as the BP52 (same screws, fewer zones).
  size: { w: 12.6, h: 12.6, d: 4.7 },
};

/** No `within`: the AV views draw nothing inside a part (a nested part put NaN in the drawing). ACC-VBX-200WH: slides into the BP52's battery slot and clicks home; no wires (guide p. 21). Size not published. */
export const VBX_BATTERY: PartSpec = {
  id: "BAT", kind: "mountKit", label: "Backup Battery", nameLines: ["Backup Battery", "(Slides into the BP52)"], keyText: "Verkada, 200 Wh Backup Battery (in the panel), ACC-VBX-200WH", productId: "Verkada ACC-VBX-200WH",
  size: { w: 4, h: 3, d: 2 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

/** ACC-CEL-LTE-2: mounts in the BP52's door on magnets and a security screw, on Verkada's USB cable (guide p. 20). Size not published. */
export const LTE_2: PartSpec = {
  id: "LTE", kind: "mountKit", label: "Cellular Communicator", nameLines: ["Cellular Communicator", "(In the BP52 Door, USB)"], keyText: "Verkada, Cellular Backup Communicator (in the panel door), ACC-CEL-LTE-2", productId: "Verkada ACC-CEL-LTE-2",
  size: { w: 4, h: 3, d: 1 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

/** BE32 8-zone expander: 6.04 x 6.04 x 1.98 in, 10-36 VDC from the RS-485 input, 45 W max (guide p. 6): 1250 mA at 36 V. */
export const BE32: PartSpec = {
  id: "BE", kind: "other", label: "Alarm Expander", nameLines: ["Alarm Expander, 8 Zones", "(Verkada BE32-HW)"],
  keyText: "Verkada, 8-Zone Alarm Expander, BE32-HW", productId: "Verkada BE32", drawMa: 1250,
  // Its mount plate goes on the wall, a 4 in square box, or a single or double gang box (guide p. 5).
  mountRole: "box",
  size: { w: 6.04, h: 6.04, d: 1.98 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", dimension: true,
  terminals: [...rs485("IN", "RS-485 IN", false, true), ...rs485("OUT", "RS-485 OUT", true), ...zoneTerminals(1), ...zoneTerminals(2)],
};
export const be32With = (names: readonly string[], remote = false): PartSpec =>
  remote ? { ...pick(BE32, names), role: "remote", keyed: false, nameLines: ["Alarm Expander (or Panel)", "(Verkada BE32 or BP52 Zone)"] } : pick(BE32, names);

/** BK22 touchscreen keypad: 7.2 x 5.3 x 1.1 in, landscape only; 11.8 W on RS-485, 0.33 A at 36 V (guide pp. 6, 9). */
export const BK22: PartSpec = {
  id: "KP", kind: "other", label: "Keypad", nameLines: ["Touchscreen Keypad", "(Verkada BK22-HW)"],
  keyText: "Verkada, 7 in Touchscreen Alarm Keypad, BK22-HW", productId: "Verkada BK22", drawMa: 330,
  // Wall, 4 in square box, or single or double gang box (guide p. 5).
  mountRole: "box",
  size: { w: 7.2, h: 5.3, d: 1.1 }, mount: { heightIn: 44, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  terminals: rs485("RS485", "RS485", false, true),
};

/** BR11 wired PIR: 3.70 x 1.97 x 1.65 in (94 x 50 x 42 mm), 8-16 VDC, 15 mA at 12 V; alarm relay opens on alarm (pp. 1-2). */
export const BR11: PartSpec = {
  id: "MS", kind: "rex", label: "Motion Sensor", nameLines: ["Motion Sensor", "(Verkada BR11)"],
  keyText: "Verkada, Wired PIR Motion Sensor, Surface Mount, BR11", productId: "Verkada BR11", drawMa: 15,
  size: { w: 1.97, h: 3.7, d: 1.65 }, mount: { heightIn: 90.5, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: [
    { name: "ALARM 1", text: "ALARM", role: "relayC", contact: "Alarm" },
    { name: "ALARM 2", text: "ALARM", role: "relayNC", contact: "Alarm" },
    { name: "-", text: "POWER (−)", role: "power-", blockStart: true },
    { name: "+", text: "POWER (+)", role: "power+" },
  ],
  internals: [{ kind: "contactNC", terminals: ["ALARM 1", "ALARM 2"], caption: "Alarm" }],
};

/**
 * QM11-W wireless wall motion sensor (dual technology): 4.7 x 2.3 x 2.0 in; up to 15 m, 85° view; two AA L91 lithium
 * batteries (included), about 5 years; up to 2,000 ft open field to its VLink hub; corner, angle or wall mount; 32 to
 * 122 °F (Q series sensors datasheet). Job 48 gap 3.
 */
export const QM11_W: PartSpec = {
  id: "MS", kind: "rex", label: "Wireless Motion Sensor", nameLines: ["Wireless Motion Sensor", "(Verkada QM11-W-HW)"],
  keyText: "Verkada, Wireless Wall Motion Sensor, Battery (2 AA), QM11-W-HW", productId: "Verkada QM11-W",
  size: { w: 2.3, h: 4.7, d: 2.0 }, mount: { heightIn: 90, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: [],
};

/**
 * QM11-R BSP wired wall motion sensor (dual technology PIR + X-band): 4.72 x 2.25 x 2.03 in; 12-36 VDC, 0.3 W max;
 * 2 BSP ports, daisy-chained on Verkada's 2-wire BSP run from a BSP-capable panel or expander, or a QX61 adapter on
 * a BP/BE; up to 50 ft at 85°; mount 8.2-9.8 ft up (QM11-R install guide V1.0 2026-07-06, pp. 5, 7, 12-13). The
 * terminal block prints only "BSP"; its screws carry the bus in and out (+, −, +, −, p. 13 drawing); the names here
 * are Plot's, not printed. Midland Park, hub job 110 gap 4.
 */
export const QM11_R: PartSpec = {
  id: "MS", kind: "rex", label: "Motion Sensor", nameLines: ["Motion Sensor", "(Verkada QM11-R)"],
  keyText: "Verkada, BSP Wired Wall Motion Sensor, Dual Technology, QM11-R-HW", productId: "Verkada QM11-R", drawMa: 25,
  size: { w: 2.25, h: 4.72, d: 2.03 }, mount: { heightIn: 108, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: [
    { name: "BSP IN+", text: "+", strip: "BSP", role: "signal" },
    { name: "BSP IN-", text: "−", role: "signal" },
    { name: "BSP OUT+", text: "+", role: "signal" },
    { name: "BSP OUT-", text: "−", role: "signal" },
  ],
};

/** BZ32 siren strobe: 7.7 in round, 1.9 in deep; 10-36 VDC, 12 W max, 0.58 A at 36 V (guide p. 5); smart wired on RS-485 (p. 12). */
export const BZ32: PartSpec = {
  id: "SS", kind: "siren", label: "Siren Strobe", nameLines: ["Siren Strobe", "(Verkada BZ32)"],
  keyText: "Verkada, Siren Strobe, 105 dB, Surface Mount, BZ32", productId: "Verkada BZ32", drawMa: 580,
  size: { w: 7.7, h: 7.7, d: 1.9 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: rs485("RS485", "RS485", false, true),
};

/** GRI 4460A: surface aluminum switch set, closed loop (closed while the magnet is beside it), 1.5 x 5/8 in, 18 in leads. */
export const GRI_4460A: PartSpec = {
  id: "DPC", kind: "doorContact", label: "Door Contact", nameLines: ["Door Position Contact", "(GRI 4460A)"],
  keyText: "GRI, Door Position Contact, Surface Mount, Aluminum, Closed Loop, 4460A", productId: "GRI 4460A",
  size: { w: 1.5, h: 0.625, d: 0.43 }, mount: { heightIn: 84.5, ref: "floor" }, slot: "wall", face: "both",
  boxNote: "Door closed",
  terminals: [
    { name: "A", text: "Lead", kind: "plain", role: "relayC", contact: "Door" },
    { name: "B", text: "Lead", kind: "plain", role: "relayNC", contact: "Door" },
  ],
  internals: [{ kind: "contactNC", terminals: ["A", "B"] }],
};

/**
 * Verkada BR13: wired recessed door contact, normally closed (closed while the magnet is beside it), two wires,
 * 30 VDC 0.5 A max, -40 to 60 C (Verkada BR13 product page, as SecurityInformed lists it; sold in a 5-pack,
 * BR13-HW). Size and gap are not published; drawn at a common 3/4 in recessed contact's size.
 */
export const BR13: PartSpec = {
  ...GRI_4460A,
  nameLines: ["Door Position Contact", "(Verkada BR13)"],
  keyText: "Verkada, Wired Recessed Door Contact, Normally Closed, BR13-HW", productId: "Verkada BR13",
  size: { w: 0.75, h: 0.75, d: 1 },
};

/** The fire alarm panel's common alarm relay, a dry contact by the fire alarm contractor (EDC's EDC-FPI line). */
export const FACP: PartSpec = {
  id: "FACP", kind: "other", label: "Fire Alarm Control Panel", nameLines: ["Fire Alarm Control Panel", "Common Alarm Relay"],
  productId: "Fire alarm control panel", byOthers: true, role: "remote", keyed: false,
  size: { w: 14, h: 18, d: 4 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "C", text: "ALARM C", role: "relayC", contact: "Alarm" },
    { name: "NO", text: "ALARM NO", role: "relayNO", contact: "Alarm", blockStart: true },
  ],
};

export const RECEPTACLE: PartSpec = {
  id: "REC", kind: "other", label: "Duplex Receptacle", keyText: "Duplex Receptacle, 120 VAC, Unswitched, Dedicated Circuit", productId: "Duplex receptacle", byOthers: true,
  size: { w: 2.75, h: 4.5, d: 0.5 }, mount: { heightIn: 18, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

/**
 * WH52 wireless hub: 6.1 in round, 2.6 in deep, 2 lb; PoE 802.3af, 14 W at most (4.4 W standby), a
 * rechargeable battery for up to 12 hours; pairs with up to 160 Verkada wireless sensors; wall or
 * ceiling on its mount plate (B&H WH52-HW listing; Verkada wireless alarms help page).
 */
export const WH52: PartSpec = {
  id: "WH", kind: "other", label: "Wireless Hub", nameLines: ["Wireless Alarm Hub", "(Verkada WH52-HW)"],
  keyText: "Verkada, Wireless Alarm Hub, PoE (802.3af), WH52-HW", productId: "Verkada WH52",
  size: { w: 6.1, h: 6.1, d: 2.6 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: [{ name: "ETHERNET", text: "RJ45 (PoE)", jack: "rj45", role: "data" }],
  within: "BOX",
};

/**
 * BR33 wireless panic button: 81 x 36 x 24 mm (3.19 x 1.42 x 0.94 in), 49 g, one CR123A battery for up
 * to 5 years, 300 ft line of sight to its hub; on its mount plate with a T10 security screw, or VHB
 * tape, above, beside or below a surface (BR33 install guide pp. 3, 5-6; Verkada wireless alarms help page).
 */
export const BR33: PartSpec = {
  id: "DB", kind: "pushButton", label: "Wireless Panic Button", nameLines: ["Wireless Panic Button", "(Verkada BR33-HW)"],
  keyText: "Verkada, Wireless Panic Button, Battery (CR123A), BR33-HW", productId: "Verkada BR33",
  // Its own mount plate is the box: no back box and no wires (install guide p. 5).
  mountRole: "box",
  size: { w: 3.19, h: 1.42, d: 0.94 }, mount: { heightIn: 27, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  terminals: [],
};

/**
 * BP32 wireless alarm panel: 7.5 x 7.5 x 1.8 in (13.5 in tall with its two antennas), 2.8 lb; PoE+ 802.3at
 * (802.3af runs it with no RS-485 output), 3.1 W standby, 24.5 W max; a 57.6 Wh LiFePO4 battery (about 30 h);
 * built-in VLink hub for up to 160 wireless sensors; built-in LTE with a Verkada SIM; one RS-485 output at
 * 36 VDC, 167 mA; wall or ceiling on its mount plate (BP32 datasheet).
 */
export const BP32: PartSpec = {
  id: "BP", kind: "other", label: "Wireless Alarm Panel", nameLines: ["Wireless Alarm Panel", "(Verkada BP32-HW-NA)"],
  keyText: "Verkada, Wireless Alarm Panel, PoE+ (802.3at), Built-In LTE and Battery, BP32-HW-NA", productId: "Verkada BP32",
  size: { w: 7.5, h: 7.5, d: 1.8 }, mount: { heightIn: 72, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: [{ name: "ETHERNET", text: "RJ45 (PoE+)", jack: "rj45", role: "data" }],
  within: "BOX",
};

/** The BK22 on its own CAT6: PoE 802.3af, 13 W at most, with live camera feeds and talk that RS-485 cannot carry; its VLink hub pairs up to 160 sensors (BK22 datasheet). */
export const BK22_POE: PartSpec = {
  ...BK22,
  keyText: "Verkada, 7 in Touchscreen Alarm Keypad, PoE (802.3af), BK22-HW",
  drawMa: 0,
  terminals: [{ name: "ETHERNET", text: "RJ45 (PoE)", jack: "rj45", role: "data" }],
  mountRole: undefined,
  within: "BOX",
};

/**
 * QC11-W wireless door and window sensor: 4.4 x 1.5 x 1.0 in, magnet 2.8 x 0.6 x 0.5 in; two AA L91
 * lithium batteries (included), about 5 years; up to 2,000 ft open field; a magnet gap of 2.4 in (1.5 in
 * on a metal door); screws or tape (Q series sensors datasheet).
 */
export const QC11_W: PartSpec = {
  id: "DPC", kind: "doorContact", label: "Wireless Door Sensor", nameLines: ["Wireless Door Sensor", "(Verkada QC11-W-HW)"],
  keyText: "Verkada, Wireless Door and Window Sensor, Battery (2 AA), QC11-W-HW", productId: "Verkada QC11-W",
  mountRole: "box",
  size: { w: 1.5, h: 4.4, d: 1.0 }, mount: { heightIn: 84, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  boxNote: "Door closed",
  terminals: [],
};
