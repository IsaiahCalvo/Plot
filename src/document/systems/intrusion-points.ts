import { deviceField, findBlock, slcRunValue, typedCableFeet, type Device } from "../device.ts";
import { homeClosetOf, runRoute } from "../set-schedules/where.ts";
import type { SetScheduleHost } from "../set-schedules/table.ts";
import { rawRunAllowanceFt } from "../cable-allowances.ts";
import { finding, seriesPrefix, typicalCodeOf, typicalOfDevice, type SystemFinding, type SystemHost } from "./host.ts";
import { deviceHome, type HomeHost } from "../closet-homes.ts";
import { HSM2204_AUX_MA, HSM2204_OUTPUT_MA, HSM2204_OUTPUTS } from "../typical-gen/presets/dsc-alarm-parts.ts";
import { BOSCH_EXPANDERS, BOSCH_PANEL_POINTS } from "../typical-gen/presets/bosch-alarm-parts.ts";
import { floorLabel } from "../floor-label.ts";
import { NAPCO_EXPANDERS, NAPCO_PANEL_ZONES, NAPCO_SLC_MODULES, NAPCO_SLC_POINTS } from "../typical-gen/presets/napco-alarm-parts.ts";
import { loopLegFeet } from "./paging-zones.ts";
import { isExisting, isWork } from "../device-status.ts";

/**
 * What each Device is in a Verkada wired intrusion alarm (Davion, 2026-11-02),
 * and where it lands: the zone or RS-485 port the Intrusion Zone Schedule,
 * the wall layout and the checks all read. Facts and pages:
 * docs/reference/products/verkada-alarms.md.
 * - BP52 panel: 32 zones, 4 RS-485 ports (install guide pp. 15-16).
 * - BE32 expander: 8 zones, rides RS-485, at most 4 on one chain (datasheet p. 3).
 * - Contacts and motions take a zone; keypads, strobes and expanders take a port.
 * Plot lands a zone on a board in the closet the Device's own cable runs to,
 * as any field Device homes (nearest on its Sheet first), then on the nearest
 * board of its own panel on the same Sheet with a zone free, an expander
 * before the panel (Types I4 and I6 land on an expander), then any of that
 * panel's boards on the floor, then any of them. A typed Panel ("BE-1-02")
 * picks the board.
 */
export type IntrusionRole = "bp" | "be" | "kp" | "ms" | "ss" | "dpc" | "wh" | "db" | "wds" | "wms" | "om" | "pb" | "gb" | "mp" | "ks" | "sp";

/**
 * The roles that take a zone or point of their own (KAL-612 fixes 141 added glass breaks, monitor points, key switches and
 * single-point modules to the contacts, motions and panic buttons).
 */
export const ZONE_ROLES: ReadonlySet<IntrusionRole> = new Set(["ms", "dpc", "pb", "gb", "mp", "ks", "sp"]);
/** Library codes whose role wins over the Block's tag prefix: a glass break on an MS Block is still a glass break. */
// A fire alarm input module (I41 Bosch B208, I42 DSC HSM2108; KAL-612 fixes 155) is a module on the bus, its points held by
// the fire alarm panel's relays.
// NAPCO's points (I46 to I51, KAL-612 fixes 161) each ride a single-point module on the BSLC loop; I52 is its fire alarm input.
const OWN_ROLE: Readonly<Record<string, IntrusionRole>> = {
  I34: "gb", I35: "gb", I36: "mp", I37: "mp", I38: "sp", I39: "ks", I40: "ks", I41: "be", I42: "be",
  I46: "ms", I47: "dpc", I48: "gb", I49: "mp", I50: "pb", I51: "ks", I52: "be",
  // A new powered detector on its own single-point module (KAL-612 fixes 162).
  I55: "sp", I56: "sp",
};

const BY_PREFIX: Readonly<Record<string, IntrusionRole>> = { BP: "bp", BE: "be", KP: "kp", MS: "ms", SS: "ss", DPC: "dpc", WH: "wh", DB: "db", WDS: "wds", GB: "gb", MP: "mp", KS: "ks", SP: "sp" };
// A wired panic button (I10 LENS LD2 on a Verkada zone, I14 on a Verkada AX11 input, I32 on a DSC zone, I31 on a Bosch
// point) is a zone point like a contact: "pb" (KAL-612 fixes 128; blind test set 8 jobs 02 and 03).
const BY_CODE: Readonly<Record<string, IntrusionRole>> = {
  I1: "bp", I2: "be", I3: "kp", I4: "ms", I5: "ss", I6: "dpc", I7: "wh", I8: "db", I10: "pb", I11: "wds", I12: "bp", I13: "kp", I14: "pb", I15: "wms",
  I18: "bp", I19: "be", I20: "kp", I21: "ms", I22: "ss", I23: "dpc", I24: "om", I32: "pb", I33: "dpc",
  I26: "bp", I27: "be", I28: "kp", I29: "ms", I30: "dpc", I31: "pb",
  I43: "bp", I44: "be", I45: "kp", I53: "om", I54: "om",
  ...OWN_ROLE,
};

/**
 * DSC PowerSeries Neo (Types I18 to I23, KAL-612 fixes 120; docs/reference/products/dsc.md): the HS2128 has 8 zones on
 * its board and takes up to 15 HSM2108 expanders (8 zones each) and 16 keypads, all on its one Corbus, so no port or
 * chain limit; sirens ride its Bell output (700 mA). Its zones keep no fire alarm tie-in.
 */
const DSC_CODES = new Set(["I18", "I19", "I20", "I21", "I22", "I23", "I24", "I32", "I33", "I35", "I37", "I40", "I42"]);
const DSC_WORDS = /\bDSC\b|\bHS2(?:016|032|064|128)\b|\bHSM2108\b|\bHS2LCD\b|PowerSeries/i;
export const DSC_PANEL_ZONES = 8;
export const DSC_EXPANDERS_PER_PANEL = 15;
export const DSC_BELL_MA = 700;

/**
 * A DSC HSM2204 output module (Type I24, or a Typical buying an HSM2204): it rides Corbus and runs sirens past the
 * Bell output's 700 mA. Read before the Block's tag, so it may sit on the BE Block beside the zone expanders.
 */
export function isDscOutputModule(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  if (typicalOfDevice(host, device)?.kind !== "alarm") return false;
  return typicalLibraryCode(host, device) === "I24" || typicalSays(host, device, /\bHSM2204\b/i);
}

/**
 * A relay output module that reports the alarm to the building controls (KAL-612 fixes 161): Type I53 (Bosch B308 on
 * SDI2) or I54 (NAPCO GEMC-RM3008 on the burg bus), or a Typical buying one. It rides the panel's bus as an output
 * module ("om") and takes no zone; its Block stands at the building controls (DDC) panel.
 */
/** The relay module's library code, or its Typical's words when it is no library copy: tells a B308 from an RM3008. */
function relayWord(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): string {
  const code = typicalLibraryCode(host, device);
  if (code === "I53" || code === "I54") return code;
  return typicalSays(host, device, /\bB308\b/i) ? "B308" : typicalSays(host, device, /\bRM3008\b/i) ? "RM3008" : "";
}

export function isRelayOutputModule(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  if (typicalOfDevice(host, device)?.kind !== "alarm") return false;
  const code = typicalLibraryCode(host, device);
  return code === "I53" || code === "I54" || typicalSays(host, device, /\bB308\b|\bRM3008\b/i);
}

/**
 * Bosch G Series (Types I26 to I31, KAL-612 fixes 128; docs/reference/products/bosch-intrusion.md): a B9512G has 8
 * points on its board and takes up to 59 B208 modules (8 points each, address x 10 + 1 to 8) and 32 keypads on SDI2;
 * sirens ride its Output A (1 A at 12 VDC). No point is kept for a fire alarm tie-in.
 */
const BOSCH_CODES = new Set(["I26", "I27", "I28", "I29", "I30", "I31", "I34", "I36", "I38", "I39", "I41", "I53", "I55", "I56"]);
const BOSCH_WORDS = /\bB(?:9512|8512|6512|5512|4512)G?(?:-E)?\b|\bB208\b|\bB942\b/i;

/** A Bosch alarm Device: a Type I26 to I31, or a Model or Typical part naming a Bosch G or B Series panel or module. */
export function isBoschAlarm(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  return BOSCH_CODES.has(typicalLibraryCode(host, device)) || BOSCH_WORDS.test(deviceField(device, "model")) || typicalSays(host, device, BOSCH_WORDS);
}

/**
 * NAPCO Gemini C-Series (Types I43 to I52, KAL-612 fixes 161; docs/reference/products/napco-intrusion.md): a GEMC panel's
 * points ride single-point modules on its BSLC loops (126 a GEMC-BSLC, two a panel, 255 zones in all), its keypads and
 * GEMC-EZM8 expanders (31) its burg bus. Blind test set 10 jobs 03 and 04, set 9 job 03.
 */
const NAPCO_CODES = new Set(["I43", "I44", "I45", "I46", "I47", "I48", "I49", "I50", "I51", "I52", "I54", "I57"]);
/** The NAPCO points that carry their own single-point module (GEMC-BSLC-1PT) on the BSLC loop. */
const NAPCO_SLC_CODES = new Set(["I46", "I47", "I48", "I49", "I50", "I51"]);
const NAPCO_WORDS = /\bGEMC-|\bNAPCO\b|\bGemini\b/i;

/** A NAPCO alarm Device: a Type I43 to I52, or a Model or Typical part naming a NAPCO Gemini panel or module. */
export function isNapcoAlarm(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  return NAPCO_CODES.has(typicalLibraryCode(host, device)) || NAPCO_WORDS.test(deviceField(device, "model")) || typicalSays(host, device, NAPCO_WORDS);
}

/** A NAPCO point on its own single-point module (I46 to I51): it takes a zone on the panel's BSLC loop, not a board's. */
function isNapcoSlcPoint(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  return NAPCO_SLC_CODES.has(typicalLibraryCode(host, device)) || typicalSays(host, device, /\bGEMC-BSLC-1PT\b/i);
}

/** The wired panel line a head, board or point is on: DSC, Bosch or NAPCO, whose boards Plot adds as zones fill; else null. */
export function isWiredHead(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): "dsc" | "bosch" | "napco" | null {
  // NAPCO first: its motion and glass break are Bosch's parts, but only its own panel and modules match these words.
  if (isNapcoAlarm(host, device)) return "napco";
  // Bosch first: a DSC job's motion is Bosch's ISC-PDL1-W18G, but only Bosch's own panel and modules match these words.
  if (isBoschAlarm(host, device)) return "bosch";
  return isDscAlarm(host, device) ? "dsc" : null;
}

/** B208 modules a Bosch panel takes, by its Model (B208 manual: 59 on a B9512G, 9 on a B8512G). */
function boschExpanders(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): number {
  const words = `${deviceField(device, "model")} ${(typicalOfDevice(host, device)?.parts ?? []).map((part) => part.partNumber).join(" ")}`;
  const model = /\bB(9512|8512|6512|5512|4512)/i.exec(words)?.[1];
  return BOSCH_EXPANDERS[`B${model ?? "9512"}${model === "9512" || model === "8512" || !model ? "G" : ""}`] ?? 59;
}

/** A DSC alarm Device: a Type I18 to I23, or a Model or Typical part naming DSC's panel line. */
export function isDscAlarm(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  if (BOSCH_CODES.has(typicalLibraryCode(host, device)) || NAPCO_CODES.has(typicalLibraryCode(host, device))) return false;
  return DSC_CODES.has(typicalLibraryCode(host, device)) || DSC_WORDS.test(deviceField(device, "model")) || typicalSays(host, device, DSC_WORDS);
}

/** The library code of a Device's Typical (a job may hold library I18 under another code), else its own code. */
function typicalLibraryCode(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): string {
  const typical = typicalOfDevice(host, device);
  const lib = /^lib-alarm-(i\d+)$/.exec(typical?.library?.id ?? "");
  return lib ? lib[1]!.toUpperCase() : typicalCodeOf(host, device);
}

/** The fire alarm panel's relays the input module's first points hold: alarm, trouble, waterflow, supervisory (I41, I42). */
export const FIRE_INPUT_POINTS = 4;

/**
 * A fire alarm input module (I41, I42; KAL-612 fixes 155): a module beside the fire alarm panel whose points hold that
 * panel's relays, so no other point lands on it (blind test set 9 job 03, answer E401 p12 note 2: "Provide fire alarm
 * input module").
 */
export function isFireInputModule(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  if (typicalOfDevice(host, device)?.kind !== "alarm") return false;
  const code = typicalLibraryCode(host, device);
  // I52: NAPCO's F8ZCPIM plugs into the panel itself (blind test set 10 job 04, E401 note 1).
  return code === "I41" || code === "I42" || code === "I52";
}

/** The role a library alarm Typical gives its Device, by its library code (I36: a monitor point). */
export function libraryAlarmRole(code: string): IntrusionRole | undefined {
  return BY_CODE[code.trim().toUpperCase()];
}

/** The panel line a library alarm Typical belongs to, by its code: Bosch (I26 to I31, I34...), DSC (I18 to I24...), else null. */
export function libraryAlarmFamily(code: string): "bosch" | "dsc" | "napco" | null {
  const key = code.trim().toUpperCase();
  return BOSCH_CODES.has(key) ? "bosch" : DSC_CODES.has(key) ? "dsc" : NAPCO_CODES.has(key) ? "napco" : null;
}

export const INTRUSION_ROLE_WORDS: Readonly<Record<IntrusionRole, string>> = {
  bp: "Alarm Panel (BP52)", be: "Alarm Expander (BE32)", kp: "Keypad (BK22)", ms: "Motion Sensor (BR11)",
  ss: "Siren Strobe (BZ32)", dpc: "Door Contact (GRI 4460A)", wh: "Wireless Hub (WH52)", db: "Wireless Panic Button (BR33)",
  wds: "Wireless Door Sensor (QC11-W)", wms: "Wireless Motion Sensor (QM11-W)", om: "Output Module (DSC HSM2204)",
  pb: "Wired Panic Button", gb: "Glass Break Detector", mp: "Monitor Point (Fire Alarm or Building Alarm)", ks: "Arming Key Switch",
  sp: "Single-Point Module",
};

/** The same roles in DSC's words (Types I18 to I23). */
export const DSC_ROLE_WORDS: Readonly<Partial<Record<IntrusionRole, string>>> = {
  bp: "Alarm Panel (DSC HS2128)", be: "Zone Expander (DSC HSM2108)", kp: "Keypad (DSC HS2LCD)", ms: "Motion Sensor",
  ss: "Siren", dpc: "Door Contact (GRI 4460A)", om: "Output Module (DSC HSM2204)", pb: "Wired Panic Button",
  gb: "Glass Break Detector", mp: "Monitor Point (Fire Alarm or Building Alarm)", ks: "Arming Key Switch",
};

/** The same roles in Bosch's words (Types I26 to I31). */
export const BOSCH_ROLE_WORDS: Readonly<Partial<Record<IntrusionRole, string>>> = {
  bp: "Control Panel (Bosch B9512G)", be: "Octo-Input Module (Bosch B208)", kp: "Keypad (Bosch B942)", ms: "Motion Sensor",
  ss: "Siren", dpc: "Door Contact (GRI 4460A)", pb: "Wired Panic Button",
  gb: "Glass Break Detector", mp: "Monitor Point (Fire Alarm or Building Alarm)", ks: "Arming Key Switch", sp: "Single-Point Module (Bosch D9127U)",
  om: "Relay Output Module (Bosch B308) to the Building Controls: 1 Armed, 2 Alarm, 3 Spare",
};

/** The same roles in NAPCO's words (Types I43 to I52). */
export const NAPCO_ROLE_WORDS: Readonly<Partial<Record<IntrusionRole, string>>> = {
  bp: "Control Panel (NAPCO GEMC-BURG256KT)", be: "Zone Expander (NAPCO GEMC-EZM8)", kp: "Keypad (NAPCO GEMC-BK1)", ms: "Motion Sensor",
  ss: "Siren", dpc: "Door Contact (GRI 4460A)", pb: "Wired Panic Button",
  gb: "Glass Break Detector", mp: "Monitor Point (Fire Alarm or Building Alarm)", ks: "Arming Key Switch",
  om: "Relay Output Module (NAPCO GEMC-RM3008) to the Building Controls: 1 Armed, 2 Alarm, 3 Spare",
};

/** Battery devices that pair with a VLink hub over the air: no cable, no zone. */
export function isWirelessRole(role: IntrusionRole): boolean {
  return role === "db" || role === "wds" || role === "wms";
}

/**
 * A BP32: the wireless panel on PoE+ (Type I12, or a Model naming it). It has no wired zones and its one
 * RS-485 output gives 167 mA, so it is a VLink hub for wireless sensors, not a board zones land on (BP32 datasheet).
 */
export function isWirelessPanel(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  return typicalCodeOf(host, device) === "I12" || /\bBP32/i.test(deviceField(device, "model")) || typicalSays(host, device, /\bBP32/i);
}

/**
 * A BP42: the compact wired panel, 10 zones, four RS-485 outputs, and a VLink sub-GHz transceiver of its own, so
 * wireless sensors pair with it and no WH52 is needed (Verkada BP42 product page, read 2026-11-14; Washington Twp
 * gap 5, Daybright gap 3).
 */
export function isBp42(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  return /\bBP42/i.test(deviceField(device, "model")) || typicalSays(host, device, /\bBP42/i);
}

/** Zones on a wired panel's own board: a BP42 10, a BP52 32, a DSC HS2128 8. */
export function panelZones(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): number {
  // A NAPCO GEMC board has no burglary zones of its own: they come on its BSLC loops, keypads and EZM8s.
  if (isNapcoAlarm(host, device)) return 0;
  if (isBoschAlarm(host, device)) return BOSCH_PANEL_POINTS;
  if (isDscAlarm(host, device)) return DSC_PANEL_ZONES;
  return isBp42(host, device) ? BP42_ZONES : ZONES_ON.bp;
}

/** Whether a Device's Typical buys a part these words fit: a job's copy of a library Typical may carry another number. */
function typicalSays(host: Pick<SystemHost, "stencil" | "typicals">, device: Device, words: RegExp): boolean {
  return (typicalOfDevice(host, device)?.parts ?? []).some((part) => words.test(`${part.partNumber} ${part.description}`));
}

/** A BK22 on its own CAT6 (Type I13): it joins the panel over the network, not an RS-485 port, and is a VLink hub too (BK22 datasheet). */
export function isPoeKeypad(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  return typicalCodeOf(host, device) === "I13" || /\bPoE\b/i.test(deviceField(device, "model")) || typicalSays(host, device, /BK22.*\bPoE\b|\bPoE\b.*BK22/i);
}

/** Zones each board has: BP52 32, BE32 8. */
export const ZONES_ON: Readonly<Record<"bp" | "be", number>> = { bp: 32, be: 8 };
/** BP42 wired zones (Verkada BP42 product page: "10 Wired zones"). */
export const BP42_ZONES = 10;
/** Panel zones Type I1 keeps for the fire alarm tie-in: Z1. */
export const FIRE_ZONES = 1;
/** Wireless devices one WH52 pairs (B&H WH52-HW listing, Verkada wireless alarms help page). */
export const SENSORS_PER_HUB = 160;
/** Expanders on one RS-485 chain (BE32 datasheet p. 3). */
export const EXPANDERS_PER_CHAIN = 4;

export function intrusionRole(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): IntrusionRole | null {
  if (isDscOutputModule(host, device) || isRelayOutputModule(host, device)) return "om";
  const own = typicalOfDevice(host, device)?.kind === "alarm" ? OWN_ROLE[typicalLibraryCode(host, device)] : undefined;
  if (own) return own;
  const category = findBlock(host.stencil, device.blockId)?.categoryId ?? "";
  if (category === "intrusion" || category === "intrusion-ip") {
    const role = BY_PREFIX[seriesPrefix(host, device).toUpperCase()];
    // A motion sensor on the MS Block with a wireless Typical pairs with a hub: it wants no wired zone (job 48 gap 1).
    if (role === "ms" && isWirelessMotion(host, device)) return "wms";
    // A wired panic Typical on the DB Block takes a zone, not a hub (blind test set 8 job 02 bug B5: I14 on DB read
    // "No wireless hub").
    if (role === "db" && isWiredPanic(host, device)) return "pb";
    if (role) return role;
  }
  if (typicalOfDevice(host, device)?.kind !== "alarm") return null;
  const lib = typicalLibraryCode(host, device);
  return BY_CODE[typicalCodeOf(host, device)] ?? (DSC_CODES.has(lib) || BOSCH_CODES.has(lib) || lib === "I10" || lib === "I14" ? BY_CODE[lib] : undefined) ?? (typicalSays(host, device, /QC11-W/i) ? "wds" : isWirelessMotion(host, device) ? "wms" : null);
}

/** A panic Typical with a cable of its own (I10, I14, I32, I31, or a copy of one): wired, so it takes a zone. */
function isWiredPanic(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  const lib = typicalLibraryCode(host, device);
  if (BY_CODE[lib] === "pb") return true;
  const typical = typicalOfDevice(host, device);
  return typical?.kind === "alarm" && !!typical.wiring && typical.wiring.cables.some((cable) => cable.code) && lib !== "I8";
}

/** A wired panic button on a Verkada AX11 input (Type I14): it lands on the AX11, not a zone. */
function isAxPanic(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  return typicalLibraryCode(host, device) === "I14" || typicalSays(host, device, /\bAX11\b/i);
}

/** A battery motion sensor: Type I15, a QM11-W on its Typical or Model, or a motion Typical that says wireless and buys no cable. */
function isWirelessMotion(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  if (typicalCodeOf(host, device) === "I15" || /QM11-W/i.test(deviceField(device, "model")) || typicalSays(host, device, /QM11-W/i)) return true;
  const typical = typicalOfDevice(host, device);
  return !!typical?.wiring && typical.wiring.cables.length === 0 && typicalSays(host, device, /wireless.*motion|motion.*wireless/i);
}

export type IntrusionPoint = {
  readonly device: Device;
  readonly role: IntrusionRole;
  /** The zone number on its panel (panel zones 1-32, then each of that panel's expanders 8, in tag order); 0 for a port or the panel. */
  readonly zone: number;
  /** The board it lands on, by tag; "" for a panel. */
  readonly board: string;
  /** The input on that board: "Z3", "RS-485 2"; "" for a panel or when none is free. */
  readonly input: string;
  /** True when Plot picked the board (no typed Panel). */
  readonly auto: boolean;
  /** The alarm panel this point belongs to, by tag ("" when the job has none). */
  readonly panel: string;
  /**
   * Where its own cable runs from the panel side: a zone to its board, an
   * RS-485 Device to the one before it on its chain (an expander's OUT) or to
   * the panel's port. Null for a panel, a hub, or a point that landed nowhere.
   */
  readonly from: { readonly device: Device; readonly terminal: string; readonly panel: boolean } | null;
  /** A fire alarm input module's first point number: its first four points hold the fire alarm panel's relays. */
  readonly firePoints?: number;
};

const byTag = (a: Device, b: Device) => a.name.localeCompare(b.name, undefined, { numeric: true });
const byFloorTag = (a: Device, b: Device) => a.buildingFloor - b.buildingFloor || byTag(a, b);

type Board = { device: Device; role: "bp" | "be"; panel: string; first: number; used: number; zones?: number; closet?: string | null };

/** An expander Plot adds as a DSC or Bosch panel's zones fill: a stand-in Device (id "virtual:BE-1-02") in a closet. */
export type AddedExpander = {
  readonly device: Device;
  readonly panel: string;
  /** The closet it hangs in (closet-homes.ts id): the one its first zone's cable runs to, else the panel's; null with no closet. */
  readonly closet: string | null;
  readonly family: "dsc" | "bosch" | "napco";
  /** The bus it rides back to the panel: "Corbus", "SDI2" or NAPCO's "Burg bus". */
  readonly bus: string;
  /** A Bosch B299 POPEX module for single-point modules (POPITs), not a B208. */
  readonly popex?: true;
};

/** A B299 a Bosch panel's POPITs need: beside the panel (device null) or added in another closet. */
export type PopexModule = {
  readonly panel: string;
  readonly device: Device | null;
  readonly closet: string | null;
  /** Its POPITs' data loops added up, and the most the B299 takes in all for that wire size. */
  readonly feet: number;
  readonly limitFt: number;
  readonly points: readonly Device[];
  /** Every loop on it had a length to add up. */
  readonly measured: boolean;
};

/**
 * Where a single-point module's data loop runs from (KAL-612 fixes 162 item 1): the POPIT before it on its B299's loop,
 * or null for the first on a loop, which runs back to the B299 in the closet. Its feet are that leg, or its home run.
 */
export type PopitLink = {
  readonly prev: Device | null;
  readonly feet: number | null;
  readonly board: string;
  /** "BSLC" for a NAPCO GEMC-BSLC-1PT on its panel's BSLC loop; absent for a Bosch POPIT on its B299's POPIT bus. */
  readonly bus?: "BSLC";
};

/**
 * One NAPCO GEMC-BSLC loop (KAL-612 fixes 167 item 1): its single-point modules and each run that leaves the panel's
 * closet, with its legs added up, and the most NAPCO allows on one run for that many modules on that wire size.
 */
export type SlcLoop = {
  readonly panel: string;
  readonly loop: number;
  readonly modules: number;
  readonly awg: number;
  readonly limitFt: number;
  readonly runs: readonly { readonly feet: number; readonly points: readonly Device[]; readonly awg: number; readonly limitFt: number }[];
};

export type IntrusionPlan = {
  readonly points: IntrusionPoint[];
  readonly added: readonly AddedExpander[];
  readonly popexes?: readonly PopexModule[];
  /** Each POPIT's (or NAPCO single-point module's) place on its loop, by Device id. */
  readonly popitLinks?: ReadonlyMap<string, PopitLink>;
  /** Each NAPCO panel's BSLC loops. */
  readonly slcLoops?: readonly SlcLoop[];
};

type WiredFamily = "dsc" | "bosch" | "napco";
const BUS: Readonly<Record<WiredFamily, string>> = { dsc: "Corbus", bosch: "SDI2", napco: "Burg bus" };
/** The part an added expander is: its Model, and the library Typical a job copy of it carries. */
const ADDED_MODEL: Readonly<Record<WiredFamily, { model: string; lib: string }>> = { dsc: { model: "DSC HSM2108", lib: "lib-alarm-i19" }, bosch: { model: "Bosch B208", lib: "lib-alarm-i27" }, napco: { model: "NAPCO GEMC-EZM8", lib: "lib-alarm-i44" } };

/** Expanders a DSC or Bosch panel takes. */
function expanderLimit(host: Pick<SystemHost, "stencil" | "typicals">, head: Device, family: WiredFamily): number {
  return family === "dsc" ? DSC_EXPANDERS_PER_PANEL : family === "napco" ? NAPCO_EXPANDERS : boschExpanders(host, head);
}

/** The first zone number of a panel's nth expander (0-based): DSC numbers on from the panel's own 8; Bosch by address. */
function expanderFirst(host: Pick<SystemHost, "stencil" | "typicals">, head: Device | undefined, n: number): number {
  if (head && isBoschAlarm(host, head)) return (n + 1) * 10 + 1;
  return (head ? panelZones(host, head) : ZONES_ON.bp) + n * ZONES_ON.be + 1;
}

/** The panel's RS-485 ports in the order expanders take them: 1 and 3 first (Type I1 draws the first chain on 1), then 2 and 4. */
export const EXPANDER_PORTS = [1, 3, 2, 4] as const;
/** Expanders one BP52 can take: four ports, four to a chain. */
export const EXPANDERS_PER_PANEL = EXPANDER_PORTS.length * EXPANDERS_PER_CHAIN;

/**
 * Every intrusion Device with its zone or port, panels first, then expanders,
 * then the field in floor and tag order. A job with two panels (Mountainside:
 * two schools, one BP52 each) gives each panel its own expanders, keypads,
 * strobes and zones, numbered from 1 on each panel. A Device's panel: the
 * one its Panel field names (or the panel of the expander it names), else
 * the nearest panel or expander on its Sheet, else the first panel on its
 * floor, else the first panel.
 */
export function intrusionPoints(host: Pick<SystemHost, "stencil" | "typicals" | "devices">): IntrusionPoint[] {
  return intrusionPlan(host).points;
}

/**
 * The points, and the expanders Plot adds (KAL-612 fixes 128). A zone with no free board on a DSC or Bosch panel gets a
 * new HSM2108 or B208, as EDC's designers hang zone expanders in the closets as the zones need them (blind test set 7
 * job 02 SE-705A p25: ZE#1 to ZE#6 in one enclosure beside the HS2128; blind test set 8 job 03: 11 points read "No free
 * zone" until two BE Blocks were placed by hand). It hangs in the closet the zone's cable runs to, up to the panel's
 * limit (15 HSM2108s, 59 B208s on a B9512G). A Verkada BP52 keeps its "add a BE32" finding: its expanders sit out in the
 * building near their zones, where the designer puts them.
 */
export function intrusionPlan(host: Pick<SystemHost, "stencil" | "typicals" | "devices">): IntrusionPlan {
  const added: AddedExpander[] = [];
  const popexes: PopexModule[] = [];
  const all = host.devices.flatMap((device) => {
    const role = intrusionRole(host, device);
    return role ? [{ device, role }] : [];
  });
  const panels = all.filter((x) => x.role === "bp").map((x) => x.device).sort(byTag);
  const expanders = all.filter((x) => x.role === "be").map((x) => x.device).sort(byTag);
  const out: IntrusionPoint[] = panels.map((device) => ({ device, role: "bp", zone: 0, board: "", input: "", auto: false, panel: device.name, from: null }));
  const byName = new Map(panels.map((p) => [p.name, p]));
  // Expanders: each to its panel, then over that panel's ports, four to a chain.
  const expanderPanel = new Map<string, string>();
  for (const device of expanders) expanderPanel.set(device.id, typedBoard(device, panels) ?? nearestPanel(device, panels) ?? "");
  const boards: Board[] = [];
  // chains.get(panel)[port] lists what rides that port, in chain order.
  const chains = new Map<string, Map<number, Device[]>>();
  const chainOf = (panel: string, port: number): Device[] => {
    const ports = chains.get(panel) ?? new Map<number, Device[]>();
    chains.set(panel, ports);
    const list = ports.get(port) ?? [];
    ports.set(port, list);
    return list;
  };
  const counts = new Map<string, number>();
  const boardPanelOnly = new Map<string, string>();
  // NAPCO's fire alarm input (I52) plugs into its panel: no burg bus address. Its four zones are numbered with the
  // BSLC points, below.
  const napcoFire: { device: Device; panel: string; at: number }[] = [];
  for (const device of expanders) {
    const panel = expanderPanel.get(device.id) ?? "";
    const fireHead = byName.get(panel);
    if (fireHead && isNapcoAlarm(host, fireHead) && isFireInputModule(host, device)) {
      napcoFire.push({ device, panel, at: out.length });
      out.push({ device, role: "be", zone: 0, board: panel, input: "F8ZCPIM", auto: !typedBoard(device, panels), panel, from: { device: fireHead, terminal: "F8ZCPIM", panel: true } });
      continue;
    }
    const n = counts.get(panel) ?? 0;
    counts.set(panel, n + 1);
    const head = byName.get(panel);
    // A fire alarm input module's points are the fire alarm panel's: it takes an address, but no other point lands on it.
    const fire = isFireInputModule(host, device);
    const first = expanderFirst(host, head, n);
    boards.push({ device, role: "be", panel, first, used: fire ? ZONES_ON.be : 0 });
    const typed = typedBoard(device, panels);
    const family = head ? isWiredHead(host, head) : null;
    if (head && family) {
      // A DSC expander rides the panel's one Corbus, wired back to its RED BLK YEL GRN; 15 at most. A Bosch B208 rides
      // SDI2 (PWR A B COM); 59 at most on a B9512G.
      const room = n < expanderLimit(host, head, family);
      const bus = BUS[family];
      out.push({ device, role: "be", zone: 0, board: panel, input: room ? bus : "", auto: !typed, panel, from: room ? { device: head, terminal: bus, panel: true } : null, ...(fire && room ? { firePoints: first } : {}) });
      continue;
    }
    const port = n < EXPANDERS_PER_PANEL ? EXPANDER_PORTS[Math.floor(n / EXPANDERS_PER_CHAIN)]! : 0;
    if (!panel || !port) {
      // Past sixteen expanders the panel has no chain left: say so, never stack a fifth on a chain.
      out.push({ device, role: "be", zone: 0, board: panel, input: "", auto: !typed, panel, from: null });
      continue;
    }
    const chain = chainOf(panel, port);
    const before = chain.at(-1);
    chain.push(device);
    out.push({ device, role: "be", zone: 0, board: panel, input: `RS-485 ${port}`, auto: !typed, panel, from: hop(before, byName.get(panel)!, port) });
  }
  // Zone 1 of each panel is the fire alarm tie-in Type I1 draws (the FACP's common alarm relay): no
  // contact or motion takes it (Mountainside gap 17).
  // A BP32 has no wired zones: contacts and motions find a BE32, or no zone.
  for (const device of panels) if (!isWirelessPanel(host, device)) boards.push({ device, role: "bp", panel: device.name, first: 1, used: isWiredHead(host, device) ? 0 : FIRE_ZONES, zones: panelZones(host, device) });
  for (const device of panels) if (isWirelessPanel(host, device)) boardPanelOnly.set(device.name.toUpperCase(), device.name);
  const boardPanel = new Map([...boards.map((b): [string, string] => [b.device.name.toUpperCase(), b.panel]), ...boardPanelOnly]);
  const panelOf = (device: Device): string => {
    const typed = deviceField(device, "panel").trim().toUpperCase();
    if (typed) {
      const named = [...boardPanel.keys()].find((name) => typed.startsWith(name));
      if (named) return boardPanel.get(named)!;
    }
    const near = nearest(boards, device);
    if (near) return near.panel;
    return panels.find((p) => p.buildingFloor === device.buildingFloor)?.name ?? panels[0]?.name ?? "";
  };
  // DSC output modules (Type I24): each on its panel's Corbus, a typed panel first, else the nearest DSC panel.
  const dscPanels = panels.filter((p) => isDscAlarm(host, p));
  const modules = new Map<string, { device: Device; used: number; outputs: number }[]>();
  for (const { device } of all.filter((x) => x.role === "om").sort((a, b) => byTag(a.device, b.device))) {
    const typed = typedBoard(device, panels);
    // A relay output module takes the nearest panel of any line; a DSC output module only a DSC panel.
    const panel = typed ?? nearestPanel(device, isRelayOutputModule(host, device) ? panels : dscPanels) ?? "";
    const head = byName.get(panel);
    // A relay output module to the building controls (I53, I54) rides its own maker's bus: B308 on SDI2, RM3008 on the
    // burg bus. It drives no siren. With no bus it names no panel, so the missing-panel check (#658) still reads it.
    const relay = isRelayOutputModule(host, device);
    const family = head ? isWiredHead(host, head) : null;
    const bus = relay ? (family === "bosch" && /B308|I53/.test(relayWord(host, device)) ? "SDI2" : family === "napco" && /RM3008|I54/.test(relayWord(host, device)) ? "Burg bus" : "") : head && isDscAlarm(host, head) ? "Corbus" : "";
    out.push({ device, role: "om", zone: 0, board: bus ? panel : "", input: bus, auto: !typed, panel: bus ? panel : "", from: bus && head ? { device: head, terminal: bus, panel: true } : null });
    if (bus === "Corbus") modules.set(panel, [...(modules.get(panel) ?? []), { device, used: 0, outputs: 0 }]);
  }
  const bellMa = new Map<string, number>();
  const field = all.filter((x) => x.role !== "bp" && x.role !== "be" && x.role !== "om").sort((a, b) => byFloorTag(a.device, b.device));
  const closetOf = homeClosets(host);
  const closetNameOf = (device: Device): string => ("sections" in host ? deviceHome(host as HomeHost, device)?.closet.name ?? "" : "");
  const closetFloorOf = (device: Device): number | null => ("sections" in host ? deviceHome(host as HomeHost, device)?.closet.buildingFloor ?? null : null);
  const taken = new Set(host.devices.map((d) => d.name.toUpperCase()));
  const pickFamily = (board: Board): WiredFamily | null => { const head = byName.get(board.panel); return head ? isWiredHead(host, head) : null; };
  // A DSC or Bosch panel with no free zone left for a point gets one more expander, in the point's closet.
  const addExpander = (device: Device, panel: string, home: string | null): Board | undefined => {
    const head = byName.get(panel);
    const family = head ? isWiredHead(host, head) : null;
    if (!head || !family) return undefined;
    const n = counts.get(panel) ?? 0;
    if (n >= expanderLimit(host, head, family)) return undefined;
    counts.set(panel, n + 1);
    let k = 1;
    // Tagged by the floor of the closet it hangs in, as a Block placed there would be: a floor 1 point homed to a
    // floor 2 closet gave "BE-1-04" in IDF 1 on floor 2 (blind test set 9 job 03 bug 1).
    const floor = floorLabel(home ? closetFloorOf(device) ?? device.buildingFloor : device.buildingFloor);
    while (taken.has(`BE-${floor}-${String(k).padStart(2, "0")}`.toUpperCase())) k += 1;
    const tag = `BE-${floor}-${String(k).padStart(2, "0")}`;
    taken.add(tag.toUpperCase());
    const own = host.typicals.find((typical) => typical.library?.id === ADDED_MODEL[family].lib);
    const closet = home ?? closetOf(head);
    // It hangs in that closet and runs the bus cable its Typical names, not the cable of the point that filled the panel.
    const room = closetNameOf(home ? device : head);
    const fields: Record<string, string> = { model: ADDED_MODEL[family].model, ...(room ? { location: room } : {}) };
    // It carries its closet, so its own home is that closet wherever its stand-in spot is (blind test set 9 job 03 bug 4:
    // points on B03 landing on a module whose first point is on B04 read "BE-2-07, IDF 2" with no length).
    const stand = { ...device, id: `virtual:${tag}`, name: tag, blockId: "block-be", seriesId: "series-be", description: "", fields, cable: null, typical: own ? { kind: "ref", typicalId: own.id } : null, ...(closet ? { homeClosetId: closet } : {}) } as Device;
    const board: Board = { device: stand, role: "be", panel, first: expanderFirst(host, head, n), used: 0, closet };
    boards.push(board);
    added.push({ device: stand, panel, closet, family, bus: BUS[family] });
    out.push({ device: stand, role: "be", zone: 0, board: panel, input: BUS[family], auto: true, panel, from: { device: head, terminal: BUS[family], panel: true } });
    return board;
  };
  const busTurn = new Map<string, number>();
  const slcPoints = new Map<string, Device[]>();
  const popits = new Map<string, Device[]>();
  const popitLinks = new Map<string, PopitLink>();
  const slcLoops: SlcLoop[] = [];
  // VLink hubs a wireless sensor pairs with: a WH52, a BP32 panel, a BK22 on PoE (BP32 and BK22 datasheets: 160 sensors each).
  const hubs = all
    .filter((x) => x.role === "wh" || (x.role === "bp" && (isWirelessPanel(host, x.device) || isBp42(host, x.device))) || (x.role === "kp" && isPoeKeypad(host, x.device)))
    .sort((a, b) => byTag(a.device, b.device));
  for (const { device, role } of field) {
    if (role === "wh") {
      out.push({ device, role, zone: 0, board: "", input: "Network", auto: false, panel: panelOf(device), from: null });
      continue;
    }
    if (role === "kp" && isPoeKeypad(host, device)) {
      out.push({ device, role, zone: 0, board: "", input: "Network", auto: false, panel: panelOf(device), from: null });
      continue;
    }
    if (isWirelessRole(role)) {
      // A wireless panic button or door sensor pairs with a VLink hub (no cable, no zone): a typed hub, else the
      // nearest on its Sheet, else the first on its floor, else the first (Cape May gap 8, Clifton gap 6).
      const typed = deviceField(device, "panel").trim().toUpperCase();
      const hub = hubs.find((h) => typed && typed.startsWith(h.device.name.toUpperCase())) ?? nearest(hubs, device) ?? hubs.find((h) => h.device.buildingFloor === device.buildingFloor) ?? hubs[0];
      out.push({ device, role, zone: 0, board: hub?.device.name ?? "", input: hub ? "Wireless" : "", auto: !typed, panel: hub ? panelOf(hub.device) : panelOf(device), from: null });
      continue;
    }
    const panel = panelOf(device);
    const dscHead = byName.get(panel);
    if (role === "ss" && dscHead && isDscAlarm(host, dscHead)) {
      // DSC: a siren on the Bell output while it has room (700 mA; the first siren always), then on an output of one of
      // the panel's HSM2204 modules (500 mA an output, 1,000 mA a module), else on the Bell output past its load, which
      // alarmChecks notes (HS2128 install guide p5; HSM2204 instructions v1.1).
      const ma = sirenMa(host, device);
      const onBell = bellMa.get(panel) ?? 0;
      const module = onBell > 0 && onBell + ma > DSC_BELL_MA && ma <= HSM2204_OUTPUT_MA
        ? (modules.get(panel) ?? []).find((m) => m.outputs < HSM2204_OUTPUTS && m.used + ma <= HSM2204_AUX_MA)
        : undefined;
      const auto = !typedBoard(device, panels);
      if (module) {
        module.used += ma;
        module.outputs += 1;
        const terminal = `O${module.outputs}`;
        out.push({ device, role, zone: 0, board: module.device.name, input: terminal, auto, panel, from: { device: module.device, terminal, panel: false } });
        continue;
      }
      bellMa.set(panel, onBell + ma);
      out.push({ device, role, zone: 0, board: panel, input: "Bell", auto, panel, from: { device: dscHead, terminal: "BELL", panel: true } });
      continue;
    }
    if (role === "ss" && dscHead && isBoschAlarm(host, dscHead)) {
      // Bosch: a siren on the panel's Output A, 1 A at 12 VDC (B9512G quick installation guide step 6).
      out.push({ device, role, zone: 0, board: panel, input: "Output A", auto: !typedBoard(device, panels), panel, from: { device: dscHead, terminal: "OUTPUT A", panel: true } });
      continue;
    }
    if (role === "ss" && dscHead && isNapcoAlarm(host, dscHead)) {
      // NAPCO: a GEMC panel has no burglary bell output of its own; a siren switches on a GEMC-RM3008 relay (NAPCO tech
      // note 850: arming and other outputs need a relay module).
      out.push({ device, role, zone: 0, board: panel, input: "RM3008 relay", auto: !typedBoard(device, panels), panel, from: null });
      continue;
    }
    if (ZONE_ROLES.has(role) && dscHead && isNapcoAlarm(host, dscHead) && isNapcoSlcPoint(host, device)) {
      // A NAPCO point on its own single-point module rides the panel's BSLC loop, numbered below once every EZM8 is known.
      slcPoints.set(panel, [...(slcPoints.get(panel) ?? []), device]);
      continue;
    }
    if (role === "kp" && dscHead && isWiredHead(host, dscHead)) {
      // DSC: a keypad on Corbus; Bosch: on SDI2; wired back to the panel.
      const bus = BUS[isWiredHead(host, dscHead)!];
      out.push({ device, role, zone: 0, board: panel, input: bus, auto: !typedBoard(device, panels), panel, from: { device: dscHead, terminal: bus, panel: true } });
      continue;
    }
    if (role === "pb" && isAxPanic(host, device)) {
      // A panic button on a Verkada AX11 input (Type I14) takes no zone: Command reads it as an AUX input.
      out.push({ device, role, zone: 0, board: "AX11", input: "Input", auto: false, panel, from: null });
      continue;
    }
    if (role === "kp" || role === "ss") {
      // Keypads and strobes share RS-485 2 and 4 of their own panel (Types I3 and I5 draw port 2).
      const typed = typedBoard(device, panels);
      const turn = busTurn.get(panel) ?? 0;
      busTurn.set(panel, turn + 1);
      const port = turn % 2 === 0 ? 2 : 4;
      const head = byName.get(panel);
      if (!head) {
        out.push({ device, role, zone: 0, board: "", input: "", auto: true, panel: "", from: null });
        continue;
      }
      // A keypad or strobe has one set of RS-485 screws, no OUT: its own run goes back to the panel's
      // port, doubled on the port's screws with the chain's first expander when they share one.
      chainOf(panel, port).push(device);
      out.push({ device, role, zone: 0, board: panel, input: `RS-485 ${port}`, auto: !typed, panel, from: hop(undefined, head, port) });
      continue;
    }
    if (role === "sp") {
      // A Bosch single-point module (POPIT, Type I38) rides a B299's POPIT bus, not a B208 point. Numbered once every
      // B208 is known, below, so no point number is used twice.
      const head = byName.get(panel);
      if (!head || !isBoschAlarm(host, head)) {
        out.push({ device, role, zone: 0, board: "", input: "", auto: true, panel, from: null });
        continue;
      }
      popits.set(panel, [...(popits.get(panel) ?? []), device]);
      continue;
    }
    const typed = deviceField(device, "panel").trim().toUpperCase();
    const free = (b: Board) => b.used < (b.zones ?? ZONES_ON[b.role]);
    const own = boards.filter((b) => b.panel === panel && free(b));
    // A board in the closet this Device's cable runs to comes first, as for any field Device (KAL-612 fixes 114):
    // Community School 35's first floor has no closet and homes to the MDF in the basement, where three expanders hang,
    // but its motion sensors took zones on the second floor's expanders in IDF 3 by tag order, runs up to 537 ft
    // (blind test set 7 job 02, risers p9 to p11 put each floor's motion sensors on its own closet's expanders).
    const home = closetOf(device);
    const inCloset = home ? boards.filter((b) => free(b) && (b.closet !== undefined ? b.closet : closetOf(b.device)) === home) : [];
    // A DSC or Bosch panel takes a new module in the point's own closet before a free point in another closet, so its
    // cable runs to the closet it homes to: 39 of 114 points on blind test set 9 job 03 landed on the panel or a module
    // in another closet and measured there (job check: "shows no home run"). EDC hangs modules in each closet as its
    // points need them (blind test set 7 job 02 SE-705A p25; set 8 job 03).
    const wiredHead = byName.get(panel);
    const ownCloset = home && wiredHead && isWiredHead(host, wiredHead) ? () => addExpander(device, panel, home) : () => undefined;
    let pick = boards.find((b) => typed && typed.startsWith(b.device.name.toUpperCase()) && free(b))
      ?? nearest(inCloset, device)
      ?? inCloset[0]
      ?? (typed ? undefined : ownCloset())
      ?? nearest(own, device)
      ?? own.find((b) => b.device.buildingFloor === device.buildingFloor)
      ?? own[0];
    if (!pick) pick = addExpander(device, panel, home);
    if (!pick) {
      out.push({ device, role, zone: 0, board: "", input: "", auto: true, panel, from: null });
      continue;
    }
    pick.used += 1;
    // Bosch prints a point's number on the board ("1" to "8"); DSC "Z1" to "Z8".
    const input = pickFamily(pick) === "bosch" ? `P${pick.used}` : `Z${pick.used}`;
    out.push({ device, role, zone: pick.first + pick.used - 1, board: pick.device.name, input, auto: !typed, panel: pick.panel, from: { device: pick.device, terminal: input, panel: pick.role === "bp" } });
  }
  // NAPCO BSLC points: each takes the next zone number its panel's EZM8s do not hold, on loop 1 for the first 126 and
  // loop 2 (a second GEMC-BSLC) after that, 255 zones in all (GEMC-BSLC WI1648; GEMC-255 data sheet WI1886).
  const napcoPanels = new Set([...slcPoints.keys(), ...napcoFire.map((one) => one.panel)]);
  for (const panel of napcoPanels) {
    const head = byName.get(panel)!;
    const held = new Set<number>();
    for (const b of boards) if (b.panel === panel && b.role === "be") for (let k = 0; k < ZONES_ON.be; k += 1) held.add(b.first + k);
    let next = 1;
    const take = (): number | null => {
      while (held.has(next)) next += 1;
      if (next > NAPCO_PANEL_ZONES) return null;
      held.add(next);
      return next;
    };
    for (const fire of napcoFire.filter((one) => one.panel === panel)) {
      const first = take();
      for (let k = 1; k < 4; k += 1) take();
      if (first !== null) out[fire.at] = { ...out[fire.at]!, firePoints: first };
    }
    const onLoop = new Map<number, Device[]>();
    (slcPoints.get(panel) ?? []).forEach((device, i) => {
      const zone = i < NAPCO_SLC_POINTS * NAPCO_SLC_MODULES ? take() : null;
      if (zone === null) {
        out.push({ device, role: intrusionRole(host, device)!, zone: 0, board: "", input: "", auto: true, panel, from: null });
        return;
      }
      const loop = i < NAPCO_SLC_POINTS ? 1 : 2;
      onLoop.set(loop, [...(onLoop.get(loop) ?? []), device]);
      out.push({ device, role: intrusionRole(host, device)!, zone, board: head.name, input: `BSLC ${loop}`, auto: !typedBoard(device, panels), panel, from: { device: head, terminal: "BSLC", panel: true } });
    });
    // Only new work runs new cable: a point left existing keeps its old wire, so it is no leg of the loop.
    for (const [loop, members] of onLoop) slcLoops.push(chainSlcLoop(host, head, loop, members.filter(isWork), closetOf, popitLinks));
  }
  for (const [panel, list] of popits) {
    const head = byName.get(panel)!;
    // Every number the board and the panel's B208s hold (address x 10 + 1 to 8, all eight whether used or not).
    const held = new Set<number>([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const b of boards) if (b.panel === panel && b.role === "be") for (let k = 0; k < 8; k += 1) held.add(b.first + k);
    const panelCloset = closetOf(head);
    // A B299 in the panel's own closet sits beside it on its SDI2: the POPIT lands on the panel's POPIT bus, as before.
    // One in another closet is a module Plot adds there (a stand-in Device, "virtual:BE-2-12"), with its own SDI2 run.
    // Null when the panel's B208s hold every number of that address: no B299 goes there.
    const placePopex = (device: Device, home: string | null, address: number): Popex | null => {
      const free = popexNumbers(address).filter((n) => !held.has(n));
      if (free.length === 0) return null;
      if (home === panelCloset) return { device: null, closet: panelCloset, free, feet: 0, members: [] };
      const floor = floorLabel(closetFloorOf(device) ?? device.buildingFloor);
      let k = 1;
      while (taken.has(`BE-${floor}-${String(k).padStart(2, "0")}`.toUpperCase())) k += 1;
      const tag = `BE-${floor}-${String(k).padStart(2, "0")}`;
      taken.add(tag.toUpperCase());
      const room = closetNameOf(device);
      const fields: Record<string, string> = { model: POPEX_MODEL, ...(room ? { location: room } : {}) };
      const stand = { ...device, id: `virtual:${tag}`, name: tag, blockId: "block-be", seriesId: "series-be", description: "", fields, cable: null, typical: null, ...(home ? { homeClosetId: home } : {}) } as Device;
      added.push({ device: stand, panel, closet: home, family: "bosch", bus: "SDI2", popex: true });
      out.push({ device: stand, role: "be", zone: 0, board: panel, input: "SDI2", auto: true, panel, from: { device: head, terminal: "SDI2", panel: true } });
      return { device: stand, closet: home, free, feet: 0, members: [] };
    };
    const feetOf = popitFeetOf(host);
    const limit = popitLoopLimitFt(host, list[0]!);
    const placed: Popex[] = [];
    let address = 0;
    // A B299 hangs in the closet its POPITs' loops run to, as I38's operation says ("the B299 in the closet"). Its POPITs
    // ride its data loop one after the other, nearest first, as the engineer's riser draws the single point modules on one
    // multi-drop bus "TO ADDITIONAL DEVICES" (blind test set 10 job 04, answer E401 A1; set 9 job 03, E401 p12), not a
    // home run each: 42 POPITs ran 42 home runs and 10,190 ft, so Plot bought 6 B299s where one does (KAL-612 fixes 162
    // item 1). A B299 takes POPITs while it has a free number and its loops stay inside the B299's length for all its
    // loops combined (B299 installation guide 3.4: 1,800 ft of 22 AWG). Past that the loop starts again on another B299
    // in the closet, six on a B9512G (addresses 0 to 5, B299 guide 2.1); with none left a POPIT takes any B299 with a
    // number free.
    // A loop keeps to one cable: a new powered detector's 22/4 (I55, I56) carries its power with the data, so a 22/2 loop
    // to an old device's POPIT (I38) is not spliced onto it. Both still share the closet's B299s.
    const homes = new Map<string, { home: string | null; members: Device[] }>();
    for (const device of list) {
      const home = closetOf(device) ?? closetOf(head);
      const code = typicalOfDevice(host, device)?.wiring?.cables.find((cable) => cable.code)?.code ?? "";
      const key = `${home ?? ""}|${code}`;
      const group = homes.get(key) ?? { home, members: [] };
      group.members.push(device);
      homes.set(key, group);
    }
    // A B299 with a number left for one more POPIT.
    const room = (b: Popex) => b.members.length < b.free.length;
    const links = new Map<string, { prev: Device | null; feet: number | null }>();
    for (const { home, members } of homes.values()) {
      let box: Popex | undefined;
      for (const step of popitChain(host, members, feetOf)) {
        const device = step.device;
        const own = feetOf(device);
        let prev = step.prev;
        let feet = step.feet;
        if (!box || !prev || !room(box) || box.feet + (feet ?? 0) > limit) {
          // The first POPIT on a loop: its data loop runs back to the B299 in the closet.
          prev = null;
          feet = own;
          box = placed.find((b) => b.closet === home && room(b) && b.feet + (feet ?? 0) <= limit);
          while (!box && address < popexLimit(host, head)) {
            const next = placePopex(device, home, address);
            address += 1;
            if (next) placed.push((box = next));
          }
          box ??= placed.find((b) => b.closet === home && room(b)) ?? placed.find(room);
        }
        if (!box) {
          out.push({ device, role: "sp", zone: 0, board: "", input: "", auto: true, panel, from: null });
          popitLinks.set(device.id, { prev: null, feet: own, board: "" });
          continue;
        }
        box.feet += feet ?? 0;
        box.members.push(device);
        if (feet === null) box.unmeasured = true;
        links.set(device.id, { prev, feet });
      }
    }
    // Each B299's points are numbered in tag order, whatever order its loop passes them in.
    for (const box of placed) {
      const on = box.device ?? head;
      [...box.members].sort(byTag).forEach((device, i) => {
        out.push({ device, role: "sp", zone: box.free[i]!, board: on.name, input: "POPIT bus", auto: !typedBoard(device, panels), panel, from: { device: on, terminal: "POPIT bus", panel: !box.device } });
        popitLinks.set(device.id, { ...links.get(device.id)!, board: on.name });
      });
    }
    for (const b of placed) popexes.push({ panel, device: b.device, closet: b.closet, feet: b.feet, limitFt: limit, points: b.members, measured: !b.unmeasured });
  }
  return { points: out, added, popexes, popitLinks, slcLoops };
}

/**
 * NAPCO's most on one BSLC run, by wire size and modules on the loop (NAPCO tech FAQ 460, "Burglary SLC": 22 AWG 126
 * devices at 250 ft, 84 at 500 ft, 42 at 750 ft; 18 AWG 625, 1,250 and 2,000 ft; 16 or 14 AWG 1,000, 2,000 and 3,000 ft).
 */
export const NAPCO_SLC_RUN_FT: Readonly<Record<number, readonly [number, number, number]>> = { 22: [750, 500, 250], 18: [2000, 1250, 625], 16: [3000, 2000, 1000], 14: [3000, 2000, 1000] };

/** The most feet one BSLC run takes with this many modules on its loop, on this wire size (22 AWG when it names none). */
export function napcoSlcRunFt(awg: number, modules: number): number {
  const row = NAPCO_SLC_RUN_FT[awg] ?? NAPCO_SLC_RUN_FT[awg > 22 ? 22 : 18]!;
  return modules <= 42 ? row[0] : modules <= 84 ? row[1] : row[2];
}

/**
 * One NAPCO BSLC loop's single-point modules, chained (KAL-612 fixes 167 item 1). The engineer's riser draws every
 * GEMC-BSLC-1PT on one multi-drop BSLC pair, module to module, "TO ADDITIONAL DEVICES" (blind test set 10 job 04, answer
 * E401 A1, notes 4 and 5; set 9 job 03, E401 p12), not a home run each: Ptarmigan ran 72 home runs, 17,265 ft. The
 * modules ride the loop nearest first, as Bosch's POPITs do; a module nearer the closet than to the last one starts
 * another run from the panel's SLC OUT, which NAPCO allows ("per loop home run", FAQ 460). A detector's 22/4 (I46, I48)
 * carries its 12 V with the loop, so it keeps to its own run, apart from a contact's 22/2 (I47, I49 to I51).
 */
function chainSlcLoop(host: Pick<SystemHost, "stencil" | "typicals">, head: Device, loop: number, members: readonly Device[], closetOf: (device: Device) => string | null, links: Map<string, PopitLink>): SlcLoop {
  const feetOf = popitFeetOf(host);
  const groups = new Map<string, Device[]>();
  for (const device of members) {
    const code = typicalOfDevice(host, device)?.wiring?.cables.find((cable) => cable.code)?.code ?? "";
    // A run typed on the module (`--slcRun 2`) starts its own chain from the panel (KAL-612 fix 169).
    const key = `${closetOf(device) ?? closetOf(head) ?? ""}|${code}|${slcRunValue(deviceField(device, "slcRun"))}`;
    groups.set(key, [...(groups.get(key) ?? []), device]);
  }
  const runs: { feet: number; points: Device[]; awg: number; limitFt: number }[] = [];
  // The thinnest wire on the loop sets its length (a higher AWG number is a thinner wire), and each run's own thinnest
  // wire sets that run's: FAQ 460 gives a length "per loop home run" by its wire size. Heavier cable typed on one run's
  // Devices clears that run (blind test set 10 job 04 round 3 gap 4: the check read only the Typical's G1).
  let awg = 0;
  for (const group of groups.values()) {
    let run: { feet: number; points: Device[]; awg: number; limitFt: number } | undefined;
    for (const step of popitChain(host, group, feetOf)) {
      if (!step.prev || !run) runs.push((run = { feet: 0, points: [], awg: 0, limitFt: 0 }));
      run.feet += step.feet ?? 0;
      run.points.push(step.device);
      run.awg = Math.max(run.awg, loopAwg(host, step.device));
      links.set(step.device.id, { prev: step.prev, feet: step.feet, board: head.name, bus: "BSLC" });
    }
  }
  for (const run of runs) {
    run.awg ||= 22;
    run.limitFt = napcoSlcRunFt(run.awg, members.length);
    awg = Math.max(awg, run.awg);
  }
  awg ||= 22;
  return { panel: head.name, loop, modules: members.length, awg, limitFt: napcoSlcRunFt(awg, members.length), runs };
}

type Popex = { device: Device | null; closet: string | null; free: number[]; feet: number; members: Device[]; unmeasured?: boolean };

/** B299 POPEX modules a B9512G takes: addresses 0 to 5 (B299 installation guide 2.1). */
export const POPEX_PER_PANEL = 6;
/** B299s a Bosch panel takes, by its Model: one on a B8512G (address 0, points 9 to 99), six on a B9512G (B299 guide 2.1). */
function popexLimit(host: Pick<SystemHost, "stencil" | "typicals">, head: Device): number {
  return boschExpanders(host, head) <= 9 ? 1 : POPEX_PER_PANEL;
}

/** The Model an added B299 carries. */
export const POPEX_MODEL = "Bosch B299";

/** A B299: its Model or its Typical names one. */
export function isPopexModule(device: Device): boolean {
  return /\bB299\b/i.test(deviceField(device, "model"));
}

/** The point numbers a B299 at this address takes: address 0 is points 9 to 99, then 100 a module (B299 guide 2.1). */
export function popexNumbers(address: number): number[] {
  const first = address === 0 ? 9 : address * 100;
  const last = address * 100 + 99;
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/**
 * The combined length of all data loops one B299 takes, by the loop cable's wire size (B299 installation guide 3.4,
 * "Maximum length of all data expansion loops combined"). I38's loop is 22/2 (G1): 1,800 ft.
 */
export const POPIT_LOOP_FT: Readonly<Record<number, number>> = { 22: 1800, 20: 2890, 18: 4600, 16: 7320, 14: 11650 };

/** The loop limit for a POPIT's data loop cable: its Cable Type's wire size, 22 AWG when it names none. */
export function popitLoopLimitFt(host: object, device: Device): number {
  return POPIT_LOOP_FT[loopAwg(host, device)] ?? POPIT_LOOP_FT[22]!;
}

/**
 * The wire size of a single-point module's loop cable: the cable typed on the Device (`device set --cable E2`), else its
 * Typical's first coded cable, by its Cable Type; 22 AWG when it names none.
 */
function loopAwg(host: object, device: Device): number {
  const types = (host as { cableTypes?: readonly { id?: string; code: string; description?: string; name?: string }[] }).cableTypes ?? [];
  const own = device.cable?.kind === "list" ? device.cable.items.map((item) => types.find((one) => one.id === item.cableTypeId)?.code).find(Boolean) : undefined;
  const cables = typicalOfDevice(host as Pick<SystemHost, "stencil" | "typicals">, device)?.wiring?.cables ?? [];
  const code = own ?? cables.find((cable) => cable.code)?.code ?? "G1";
  const type = types.find((one) => one.code.trim().toUpperCase() === code.toUpperCase());
  return Number(/(\d{2})\s*AWG/i.exec(`${type?.name ?? ""} ${type?.description ?? ""}`)?.[1] ?? 22);
}

/**
 * A POPIT's data loop in feet, as the Cable Schedule measures it back to its closet: a typed length, else the route to
 * the closet it homes to. Null on a bare host or with nothing to measure on.
 */
function popitFeetOf(host: object): (device: Device) => number | null {
  if (!("sections" in host) || !Array.isArray((host as { sections?: unknown }).sections)) return () => null;
  const sched = host as SetScheduleHost;
  return (device) => {
    const typed = typedCableFeet(deviceField(device, "cableLength"));
    if (typed !== null) return typed;
    const closet = homeClosetOf(sched, device);
    if (!closet) return null;
    return runRoute(sched, device, null, closet, rawRunAllowanceFt(sched as never, deviceField(device, "mountHeight"))).feet;
  };
}

const pointCache = new WeakMap<readonly Device[], { typicals: unknown; stencil: unknown; sections: unknown; byId: Map<string, IntrusionPoint> }>();

/**
 * The DSC output module (Type I24) a siren lands on, or null when it lands on the panel's Bell output or is no siren.
 * Schedules point those rows to the module's detail instead of I22 so the installer wires AUX+ and O1/O2, never BELL+/BELL−.
 */
export function sirenOutputModule(host: Pick<SystemHost, "stencil" | "typicals" | "devices"> & { readonly sections?: unknown }, device: Device): Device | null {
  if (intrusionRole(host, device) !== "ss") return null;
  if (!host.devices.some((one) => isDscOutputModule(host, one))) return null;
  let hit = pointCache.get(host.devices);
  if (!hit || hit.typicals !== host.typicals || hit.stencil !== host.stencil || hit.sections !== host.sections) {
    hit = { typicals: host.typicals, stencil: host.stencil, sections: host.sections, byId: new Map(intrusionPoints(host).map((p) => [p.device.id, p])) };
    pointCache.set(host.devices, hit);
  }
  const point = hit.byId.get(device.id);
  return point?.role === "ss" && point.from && !point.from.panel && isDscOutputModule(host, point.from.device) ? point.from.device : null;
}

/**
 * A closet's POPITs in the order their data loop passes them (KAL-612 fixes 162 item 1): the one nearest the closet
 * first, then each time the nearest one left on the same plan, as paging chains its speakers. A POPIT nearer the closet
 * than to the loop's last one starts a loop of its own from the B299 (the B299 guide counts "all data expansion loops
 * combined", 3.4), as does one on another plan or with nothing to measure on. A typed length is that POPIT's leg.
 */
function popitChain(host: object, members: readonly Device[], feetOf: (device: Device) => number | null): { device: Device; prev: Device | null; feet: number | null }[] {
  const left = [...members].sort(byTag);
  const out: { device: Device; prev: Device | null; feet: number | null }[] = [];
  const home = new Map(left.map((device) => [device.id, feetOf(device)] as const));
  const typed = (device: Device) => typedCableFeet(deviceField(device, "cableLength"));
  const leg = (from: Device, to: Device): number | null => ("sections" in host ? loopLegFeet(host as never, from, to) : null);
  let at: Device | null = null;
  while (left.length > 0) {
    let pick = -1;
    let best = Infinity;
    if (at) {
      for (let i = 0; i < left.length; i += 1) {
        const feet = leg(at, left[i]!);
        if (feet !== null && feet < best && feet <= (home.get(left[i]!.id) ?? Infinity)) [pick, best] = [i, feet];
      }
    }
    if (pick >= 0) {
      const device = left.splice(pick, 1)[0]!;
      out.push({ device, prev: at, feet: typed(device) ?? best });
      at = device;
      continue;
    }
    let start = 0;
    for (let i = 1; i < left.length; i += 1) if ((home.get(left[i]!.id) ?? Infinity) < (home.get(left[start]!.id) ?? Infinity)) start = i;
    const device = left.splice(start, 1)[0]!;
    out.push({ device, prev: null, feet: home.get(device.id) ?? null });
    at = device;
  }
  return out;
}

/**
 * The closet each Device's cable runs to (closet-homes.ts), by id; null for every Device when the host carries no
 * Sheets (a bare test host), so the zones land as before.
 */
function homeClosets(host: object): (device: Device) => string | null {
  if (!("sections" in host) || !Array.isArray((host as { sections?: unknown }).sections)) return () => null;
  const known = new Map<string, string | null>();
  return (device) => {
    if (!known.has(device.id)) known.set(device.id, deviceHome(host as HomeHost, device)?.closet.id ?? null);
    return known.get(device.id)!;
  };
}

/** The Device a bus run comes from: the expander before it on the chain (its RS-485 OUT), else the panel's port. */
function hop(before: Device | undefined, panel: Device, port: number): IntrusionPoint["from"] {
  return before ? { device: before, terminal: "RS-485 OUT", panel: false } : { device: panel, terminal: `RS-485 ${port}`, panel: true };
}

/** The panel nearest the Device on its Sheet, else the first on its floor, else the first; null with no panel. */
function nearestPanel(device: Device, panels: readonly Device[]): string | null {
  const boards = panels.map((p): Board => ({ device: p, role: "bp", panel: p.name, first: 1, used: 0 }));
  return nearest(boards, device)?.panel ?? panels.find((p) => p.buildingFloor === device.buildingFloor)?.name ?? panels[0]?.name ?? null;
}

/**
 * A NAPCO point left existing on a new panel's BSLC loop: it keeps its old detector or contact and wire, but the panel
 * reads it only through a new GEMC-BSLC-1PT (KAL-612 fixes 167 item 2). Ravenwood ES (set 10 job 03) E505 note 7:
 * "provide single-point module for door contacts and connect to SLC"; Ptarmigan ES (set 10 job 04) E401 note 5: "each
 * non-addressable device shall be connected to a single point zone module". Ravenwood's 79 kept points bought none.
 */
export function keptSlcPoints(host: Pick<SystemHost, "stencil" | "typicals" | "devices">, plan: IntrusionPlan = intrusionPlan(host)): Device[] {
  const panels = new Map(host.devices.filter((device) => intrusionRole(host, device) === "bp").map((device) => [device.name, device]));
  return plan.points.filter((p) => /^BSLC \d/.test(p.input) && !isWork(p.device) && isExisting(p.device) && isWork(panels.get(p.panel) ?? { status: "existing" })).map((p) => p.device);
}

/** What is wrong with the job's alarm panels: more expanders than a panel's chains take, zones with no free board. */
export function alarmChecks(host: Pick<SystemHost, "stencil" | "typicals" | "devices">): SystemFinding[] {
  const plan = intrusionPlan(host);
  const points = plan.points;
  const out: SystemFinding[] = [];
  const panels = [...new Set(points.filter((p) => p.role === "be").map((p) => p.panel))];
  for (const panel of panels) {
    const over = points.filter((p) => p.role === "be" && p.panel === panel && !p.input);
    if (over.length === 0) continue;
    const count = points.filter((p) => p.role === "be" && p.panel === panel).length;
    const head = points.find((p) => p.role === "bp" && p.device.name === panel)?.device;
    const dsc = !!head && isDscAlarm(host, head);
    const bosch = !!head && isBoschAlarm(host, head);
    const text = !panel
      ? `No alarm panel: ${over.map((p) => p.device.name).join(", ")} have no BP52 to chain to. Place a BP52 (Type I1).`
      : bosch
        ? `${panel} has ${count} expanders, and this Bosch panel takes ${expanderLimit(host, head!, "bosch")} on SDI2. ${over.map((p) => p.device.name).join(", ")} land on no panel. Add a panel, or type another panel in their Panel field.`
      : dsc
        ? `${panel} has ${count} expanders, and a DSC HS2128 takes ${DSC_EXPANDERS_PER_PANEL} on its Corbus. ${over.map((p) => p.device.name).join(", ")} land on no panel. Add a panel, or type another panel in their Panel field.`
        : `${panel} has ${count} expanders, and a BP52 takes ${EXPANDERS_PER_PANEL} (4 RS-485 ports, ${EXPANDERS_PER_CHAIN} to a chain). ${over.map((p) => p.device.name).join(", ")} land on no chain. Add a panel, or type another panel in their Panel field.`;
    out.push(finding("alarm", "fail", `chains-${panel}`, text, over.map((p) => p.device)));
  }
  const lost = points.filter((p) => ZONE_ROLES.has(p.role) && !p.board);
  const dscJob = points.some((p) => p.role === "bp" && isDscAlarm(host, p.device));
  const boschJob = points.some((p) => p.role === "bp" && (isBoschAlarm(host, p.device) || isNapcoAlarm(host, p.device)));
  // A B299's POPIT data loops all together stay within the B299 guide's length for their wire size (3.4: 1,800 ft of
  // 22 AWG). Plot splits a closet's loops over more B299s; past six B299s a panel has none left, so say so (blind test set
  // 9 job 03: 27 loops, 4,610 ft, on one B299, and job check said nothing).
  const popexes = plan.popexes ?? [];
  const ft = (n: number) => `${n.toLocaleString("en-US")} ft`;
  for (const one of popexes) {
    if (one.feet <= one.limitFt) continue;
    const where = one.device ? `The B299 in ${deviceField(one.device, "location") || "its closet"} (${one.device.name})` : `The B299 beside ${one.panel}`;
    out.push(finding("alarm", "warn", `popit-loops-${one.device?.name ?? one.panel}`, `${where} has ${ft(one.feet)} of POPIT data loops, and a B299 takes ${ft(one.limitFt)} in all on this loop cable. ${one.panel} has no B299 left to share them. Home some single-point modules to another closet, or use heavier loop cable (18 AWG takes ${ft(POPIT_LOOP_FT[18]!)}).`, one.points));
  }
  const split = new Map<string, PopexModule[]>();
  for (const one of popexes) split.set(`${one.panel}\u0000${one.closet ?? ""}`, [...(split.get(`${one.panel}\u0000${one.closet ?? ""}`) ?? []), one]);
  for (const list of split.values()) {
    if (list.length < 2) continue;
    const first = list[0]!;
    const where = first.device ? deviceField(first.device, "location") || "One closet" : `${first.panel}'s closet`;
    const feet = list.reduce((sum, one) => sum + one.feet, 0);
    out.push(finding("alarm", "info", `popit-split-${first.panel}-${first.closet ?? ""}`, `${where}'s POPIT data loops run ${ft(feet)}, more than one B299 takes (${ft(first.limitFt)} in all). Plot adds ${list.length} B299s there and splits the loops between them.`, list.flatMap((one) => one.points)));
  }
  // A NAPCO BSLC run stays within NAPCO's length for its wire size and the modules on its loop (tech FAQ 460): 22 AWG
  // takes 750 ft with up to 42 modules, 500 ft with 84, 250 ft with 126 (KAL-612 fixes 167 item 1).
  for (const loop of plan.slcLoops ?? []) {
    const long = loop.runs.filter((run) => run.feet > run.limitFt);
    if (long.length === 0) continue;
    const worst = long.reduce((a, b) => (b.feet > a.feet ? b : a));
    const heavier = worst.awg > 18 ? ` On 18 AWG it takes ${ft(napcoSlcRunFt(18, loop.modules))}.` : "";
    out.push(finding("alarm", "info", `slc-run-${loop.panel}-${loop.loop}`, `${loop.panel} BSLC ${loop.loop} has ${loop.modules} single-point modules, and ${long.length === 1 ? "one run is" : `${long.length} runs are`} longer than NAPCO allows: ${ft(worst.feet)} where ${worst.awg} AWG takes ${ft(worst.limitFt)} a run.${heavier} Set heavier cable on ${long.length === 1 ? "that run's" : "those runs'"} modules, or split ${long.length === 1 ? "it" : "them"}: give some modules another BSLC Run number.`, long.flatMap((run) => run.points)));
  }
  if (lost.length > 0) out.push(finding("alarm", "fail", "no-zone", `No free zone: ${lost.map((p) => p.device.name).join(", ")} ${lost.length === 1 ? "lands" : "land"} on no alarm board. ${boschJob || dscJob ? "The panel has all the expanders it takes. Add a panel, or type another panel in their Panel field." : `Add a BE32 expander near ${lost.length === 1 ? "it" : "them"}.`}`, lost.map((p) => p.device)));
  // A DSC output module (Type I24) rides Corbus on a DSC panel: without one, the BOM buys an HSM2204 the schedule cannot connect.
  const looseModules = points.filter((p) => p.role === "om" && !p.board);
  if (looseModules.length > 0) {
    const names = looseModules.map((p) => p.device.name).join(", ");
    const one = looseModules.length === 1;
    const text = dscJob
      ? `${names} ${one ? "needs" : "need"} a DSC HS2128 panel (Type I18) on Corbus. Point ${one ? "its" : "their"} Panel field at a DSC panel, or change ${one ? "its" : "their"} Typical.`
      : `No DSC alarm panel: ${names} ${one ? "needs" : "need"} a DSC HS2128 panel (Type I18) on Corbus. Place a DSC panel, or change ${one ? "its" : "their"} Typical.`;
    out.push(finding("alarm", "fail", "no-dsc-panel", text, looseModules.map((p) => p.device)));
  }
  // A DSC Bell output gives 700 mA (HS2128 install guide p5): sirens past that need an HSM2204 output module (Type I24,
  // KAL-612 fixes 126). A note, not a fault: the siren is Plot's pick when the set names none.
  for (const head of points.filter((p) => p.role === "bp" && isDscAlarm(host, p.device))) {
    const sirens = points.filter((p) => p.role === "ss" && p.panel === head.device.name && p.input === "Bell");
    const ma = sirens.reduce((sum, p) => sum + sirenMa(host, p.device), 0);
    if (ma <= DSC_BELL_MA) continue;
    // What the Bell output carries, the sirens past it two to a module (HSM2204: 1,000 mA, 500 mA an output).
    let fit = 0;
    for (let sum = 0; fit < sirens.length && (fit === 0 || sum + sirenMa(host, sirens[fit]!.device) <= DSC_BELL_MA); fit += 1) sum += sirenMa(host, sirens[fit]!.device);
    const each = Math.max(1, Math.min(HSM2204_OUTPUTS, Math.floor(HSM2204_AUX_MA / Math.max(1, ...sirens.map((p) => sirenMa(host, p.device))))));
    const more = Math.ceil((sirens.length - fit) / each);
    const add = more === 1 ? "an HSM2204 output module (Type I24) on its Corbus" : `${more} HSM2204 output modules (Type I24) on its Corbus`;
    out.push(finding("alarm", "info", `bell-${head.device.name}`, `${head.device.name}'s Bell output gives ${DSC_BELL_MA} mA, and its ${sirens.length} sirens draw ${ma} mA. Add ${add}: ${more === 1 ? "it runs" : "each runs"} ${each} more siren${each === 1 ? "" : "s"}, and Plot moves the rest onto ${more === 1 ? "it" : "them"}.`, sirens.map((p) => p.device)));
  }
  const unpaired = points.filter((p) => isWirelessRole(p.role) && !p.board);
  if (unpaired.length > 0) out.push(finding("alarm", "fail", "no-hub", `No wireless hub: ${unpaired.map((p) => p.device.name).join(", ")} ${unpaired.length === 1 ? "pairs" : "pair"} with nothing. Place a WH52 (Type I7) within 300 ft.`, unpaired.map((p) => p.device)));
  const hubNames = new Set(points.filter((p) => isWirelessRole(p.role) && p.board).map((p) => p.board));
  for (const hub of points.filter((p) => hubNames.has(p.device.name))) {
    const paired = points.filter((p) => isWirelessRole(p.role) && p.board === hub.device.name);
    if (paired.length > SENSORS_PER_HUB) out.push(finding("alarm", "fail", `hub-${hub.device.name}`, `${hub.device.name} pairs ${paired.length} wireless devices, and a hub takes ${SENSORS_PER_HUB}. Add a hub.`, paired.map((p) => p.device)));
  }
  return out;
}

/** A siren's draw from its Typical's wiring (the DSC SD-15W: 404 mA), else 404 mA. */
function sirenMa(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): number {
  const parts = typicalOfDevice(host, device)?.wiring?.parts ?? [];
  return parts.find((part) => part.id === "SS")?.drawMa ?? 404;
}

/** The free board closest to the Device on its own Sheet (an expander wins a tie with the panel beside it). */
function nearest<B extends { readonly device: Device }>(free: readonly B[], device: Device): B | undefined {
  const at = device.placement;
  if (at.kind !== "placed") return undefined;
  let best: B | undefined;
  let far = Infinity;
  for (const b of free) {
    const p = b.device.placement;
    if (p.kind !== "placed" || p.sheetId !== at.sheetId) continue;
    const d = Math.hypot(p.xIn - at.xIn, p.yIn - at.yIn);
    if (d < far - 0.01) { best = b; far = d; }
  }
  return best;
}

/** A typed Panel that names one of the job's alarm panels. */
function typedBoard(device: Device, panels: readonly Device[]): string | null {
  const typed = deviceField(device, "panel").trim().toUpperCase();
  return panels.find((p) => typed && typed.startsWith(p.name.toUpperCase()))?.name ?? null;
}

/**
 * Whether an alarm expander hangs in its closet (on the wall layout, inside the riser's closet box) or out
 * in the building near its zones (Mountainside gaps 13, 16: BE32s in corridor ceilings). Its Location says:
 * blank, or one naming the closet ("MDF", "IDF 2", the closet's room), keeps it in the closet.
 */
export function expanderInCloset(device: Device, closet: { readonly name: string; readonly room?: string }): boolean {
  const where = deviceField(device, "location").trim().toLowerCase();
  if (!where) return true;
  // The closet's name as a word ("MDF", "in IDF 2"), or its room exactly: "Corridor near West Offices" is not the West Office closet.
  // A wall layout's closet prints as "MDF (104F)", its name with its room: the name alone is the word to find, so a
  // B208 at "MDF (Data 104F)" hangs in the MDF (blind test set 8 job 02 bug B2: it left the MDF's gear list and G02).
  const printed = /^(.*\S)\s*\(([^()]*)\)$/.exec(closet.name.trim());
  const name = (printed?.[1] ?? closet.name).trim().toLowerCase();
  const room = (closet.room ?? printed?.[2] ?? "").trim().toLowerCase();
  const word = name.length > 1 && new RegExp(`(^|[^a-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`).test(where);
  // A room number at the end of the Location is that room: "Communications Room 203" is closet room 203, so the panel
  // there hangs on its wall with the B520 the power check buys for it (KAL-612 fixes 155; blind test set 9 job 03).
  const numbered = /\d/.test(room) && where.endsWith(` ${room}`);
  return word || numbered || (room.length > 0 && (where === room || where.startsWith(`${room},`)));
}
