import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { CARD_READER_OSDP, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { DOOR_STRIKE } from "./door-strike.ts";
import { ELECTRIC_STRIKE } from "./hardware-locks.ts";

/**
 * Doors on an AXIS A1210 Network Door Controller that hangs over its own door (A64, A65). The design is the Worcester
 * Public Schools NCC bid (8734-M7, blind test set 11 job 01): spec p.6 "The door controller must be mounted inside the
 * building, directly above the door it controls"; "Door contacts ... wired to a Normally Closed (NC) input on the
 * controller"; "Electric strikes ... wired to the controller as Fail Secure"; "An output from the Video Station must be
 * wired to an input on the door controller through the AXIS A9801 Security Relay"; the reader on "ALPHA 1295C (22 AWG)
 * 5-conductor ... with an overall shield"; Addendum 1 p.10-11 buys HID Signo Reader 40 (40KTKS-00-000000), the A1210
 * Powered by Genetec (Sy-A1210G), AXIS A8207-VE Mk II (02026-001) and AXIS A9801 (5801-141). No REX device is bought.
 *
 * Axis facts: AXIS A1210 datasheet (459934): reader 12 V DC max 500 mA; lock 12/24 V by jumper, max 900 mA at 12 V on
 * PoE Class 4; "One supervised input for REX and door position sensor"; two configurable I/O; up to 2 OSDP readers
 * multi-drop. AXIS A12 electrical wiring drawings (519201): READER A / D0, B / D1, +12V, GND; DOOR IN DPS, REX; I/O 1,
 * I/O 2; RELAY NC COM NO with the lock's 12 V fail-secure set by jumper; "OSDP termination must be set on the last
 * reader in the chain". AXIS A9801 datasheet (509290) and installation guide (110607): placed "on the secure side of
 * the door", powered from the door station's 12 V DC output, input 11 to 13 V, relay max 30 V DC 1.2 A, wire 16 to 20
 * AWG, "max 15 m (49.2 ft)". AXIS A8207-VE Mk II electrical drawing (sch 1911): OSDP reader A- and B+, relays powered
 * by PoE+, I/O ports.
 */

/** The A1210's own words for each landing (catalog AXIS_PORT). */
export const AXIS_READER_HOME = { White: "Reader A", Green: "Reader B", Red: "Reader +12V", Black: "Reader GND" } as const;
const AXIS_PANEL = "To Access Control Panel";

/** HID Signo 40, the reader the NCC bid buys (Addendum 1 p.10), wired OSDP on four leads. */
export const AXIS_SIGNO_40: PartSpec = {
  ...CARD_READER_OSDP,
  keyText: "Card Reader, HID Signo 40, OSDP",
  productId: "HID Signo 40 (40KTKS-00-000000)",
  // A1210 datasheet: reader 12 V DC, max 500 mA; a Signo draws far less, so the port's own rating is the limit.
  drawMa: 250,
};

/** The fail-secure strike, wet on the A1210's relay (12 V by jumper, A12 drawings). */
const STRIKE: PartSpec = { ...ELECTRIC_STRIKE, keyText: "Electric Strike, fail-secure, 12 VDC" };

/** L1: OSDP reader to the A1210's READER block, shielded (NCC spec p.6: ALPHA 1295C, 22 AWG, overall shield). */
export const AXIS_L1: CableSpec = {
  id: "L1", code: "L1", label: "CR-D-xx-yy", home: AXIS_PANEL, homeRoles: SUPPLY_PAIR, homeTerminals: { ...AXIS_READER_HOME },
  homeRatings: { Red: { port: "reader output (A1210: 12 V DC, max 500 mA)", mA: 500, volts: "12" } },
  conductors: [
    { color: "White", to: [{ part: "CR", terminal: "RS-485:A" }] },
    { color: "Green", to: [{ part: "CR", terminal: "RS-485:B" }] },
    { color: "Red", to: [{ part: "CR", terminal: "Power +" }] },
    { color: "Black", to: [{ part: "CR", terminal: "Power -" }] },
  ],
};

/** L3: the door contact, closed while the door is shut, on DOOR IN DPS and its GND (NCC spec p.6: "Normally Closed (NC) input"). */
export const AXIS_L3: CableSpec = {
  id: "L3", code: "L3", label: "DC-D-xx-yy", home: AXIS_PANEL, homeTerminals: { Red: "DPS", Black: "GND (DPS)" },
  conductors: [
    { color: "Red", to: [{ part: "DC", terminal: "C" }] },
    { color: "Black", to: [{ part: "DC", terminal: "NC" }] },
  ],
};

/** L4: the strike on the relay, fail secure on NO and COM, powered by the A1210 (lock 12 V jumper; 900 mA at 12 V on PoE). */
export const AXIS_L4: CableSpec = {
  id: "L4", code: "L4", label: "LU-D-xx-yy", home: AXIS_PANEL, homeRoles: SUPPLY_PAIR, homeTerminals: { Red: "Relay NO", Black: "Relay COM" },
  homeRatings: { Red: { port: "lock output (A1210: 12 V DC, max 900 mA on PoE)", mA: 900, volts: "12" } },
  conductors: [
    { color: "Red", to: [{ part: "ES", terminal: "+" }] },
    { color: "Black", to: [{ part: "ES", terminal: "-" }] },
  ],
};

const DOOR_CONTACT: PartSpec = DOOR_STRIKE.parts.find((part) => part.id === "DC")!;

const A64_CABLES = [AXIS_L1, AXIS_L3, AXIS_L4];

/** One line naming every landing at the A1210, from the cables' `homeTerminals`. */
export function axisTerminations(cables: readonly CableSpec[]): string {
  const runs = cables.filter((cable) => cable.homeTerminals).map((cable) => `${cable.code} ${cable.conductors.filter((k) => cable.homeTerminals![k.color]).map((k) => `${k.color} ${cable.homeTerminals![k.color]}`).join(", ")}`);
  return `AXIS A1210 Terminations: ${runs.join(". ")}.`;
}

const MOUNT_NOTE = "Controller: Mount the AXIS A1210 inside, on the secure side, directly above the door it controls, and run its own CAT6 home to the closet switch on PoE+ (802.3at Class 4). Set the lock jumper to 12 V fail-secure.";
const SHIELD = "Reader Cable: Use 22 AWG shielded cable for L1. Land the shield at the controller only. Set OSDP termination on the last reader on the bus.";

/** A64: reader, door contact and fail-secure strike, all on the A1210 at the door. No REX (the NCC bid buys none). */
export const DOOR_AXIS_STRIKE: TypicalSpec = {
  code: "A64",
  title: "Door Type A64 Layout and Wiring",
  // An outside door: the bid mounts each controller "inside the building, directly above the door it controls" and the
  // door station "on the exterior of the building" (spec p.6). Labor reads the side from here (KAL-612 fix 183).
  context: { ...DOOR_CTX, exterior: true },
  parts: [DOOR_CONTACT, AXIS_SIGNO_40, STRIKE, junctionBox()],
  cables: A64_CABLES,
  deviceOrder: ["CR", "ES", "DC"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Tap a valid card on the reader. The A1210 closes its relay and powers the electric strike.",
      "Egress: Free egress at all times by mechanical hardware. No request-to-exit device.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
      axisTerminations(A64_CABLES),
      MOUNT_NOTE,
      SHIELD,
      "No REX: Turn off door-forced-open alarms for this door in the access control software, or every free exit reads as forced open.",
    ],
  },
};

/**
 * AXIS A8207-VE Mk II network video door station, on the exterior wall at its door (NCC spec p.6: "on the exterior of the
 * building ... 1-1.6 m from the ground"). On PoE+ (its electrical drawing powers its relays "by PoE (12V)" from a PoE+
 * switch); its I/O output drives the A9801, which it powers from its own 12 V. Size: Axis prints no size on its product
 * page; this is the face size as drawn (`check` in the report).
 */
export const AXIS_A8207: PartSpec = {
  id: "IC",
  kind: "intercom",
  label: "Video Door Station",
  keyText: "Network Video Door Station, AXIS A8207-VE Mk II, surface mount",
  productId: "AXIS A8207-VE Mk II",
  size: { w: 4.6, h: 13.4, d: 2.6 },
  poe: { class: 4, watts: 25.5 },
  mount: { heightIn: 48, ref: "floor" },
  slot: "wallLatch",
  face: "entry",
  operable: true,
  priority: 9,
  dimension: true,
  terminalBlocks: true,
  terminals: [
    { name: "PoE", text: "LAN", jack: "rj45", role: "data" },
    // Its 12 V DC output, powered from PoE+: a source for the A9801 (A9801 guide: powered by the door station).
    { name: "12V", text: "12V", role: "source+" },
    { name: "GND", text: "GND", role: "source-" },
    { name: "I/O 1", text: "I/O 1", role: "signal" },
    { name: "A-", text: "A-", role: "signal" },
    { name: "B+", text: "B+", role: "signal" },
  ],
};

/** AXIS A9801 Security Relay, on the secure side over the door beside the A1210 (A9801 guide: "secure side of the door"). */
export const AXIS_A9801: PartSpec = {
  id: "SR",
  kind: "other",
  label: "Security Relay",
  keyText: "Security Relay, AXIS A9801, secure side",
  productId: "AXIS A9801",
  size: { w: 1.9, h: 1.8, d: 1.2 },
  mount: { heightIn: 8, ref: "frameTop" },
  slot: "overDoor",
  face: "exit",
  terminals: [
    { name: "12V", text: "+12V", role: "power+" },
    { name: "GND", text: "GND", role: "power-" },
    { name: "I/O", text: "I/O", role: "signal" },
    { name: "Relay NO", text: "NO", role: "relayNO", contact: "Relay" },
    { name: "Relay COM", text: "COM", role: "relayC", contact: "Relay" },
  ],
};

const STATION_POE: CableSpec = { id: "A1", code: "A1", label: "IC-xx-yy", home: "To PoE Switch", plugTo: "IC", conductors: [], homePoeW: 30 };

/**
 * D1: the station's 12 V and I/O output to the A9801, 18 AWG (A9801: 16 to 20 AWG, at most 15 m), a few feet at the door
 * as TD52's L1 runs to its intercom (door-verkada-td52.ts): it lands on the station, not in a closet.
 */
const STATION_TO_RELAY: CableSpec = {
  id: "D1", code: "D1", label: "IC-P-xx-yy", home: "To Video Intercom", homePart: "IC",
  homeTerminals: { Red: "12V", Black: "GND", White: "I/O 1" },
  conductors: [
    { color: "Red", to: [{ part: "SR", terminal: "12V" }] },
    { color: "Black", to: [{ part: "SR", terminal: "GND" }] },
    { color: "White", to: [{ part: "SR", terminal: "I/O" }] },
    { color: "Green", to: [], spare: true },
  ],
};

/** E2: the A9801's relay contact to the A1210's I/O 1 input (NCC spec p.6: "to an input on the door controller through the AXIS A9801"). */
const RELAY_TO_CONTROLLER: CableSpec = {
  id: "E2", code: "E2", label: "IC-D-xx-yy", home: "To Access Control Panel (Input)", homeTerminals: { Red: "I/O 1", Black: "GND (I/O 1)" },
  conductors: [
    { color: "Red", to: [{ part: "SR", terminal: "Relay NO" }] },
    { color: "Black", to: [{ part: "SR", terminal: "Relay COM" }] },
  ],
};

/** G4: the station's built-in reader on the A1210's OSDP bus beside the Signo (NCC spec p.6: "The built-in card reader must be wired to the ... door controller"; A1210: 2 OSDP readers multi-drop). */
const STATION_READER: CableSpec = {
  id: "G4", code: "G4", label: "IC-R-xx-yy", home: AXIS_PANEL, homeTerminals: { White: "Reader A", Green: "Reader B", Black: "Reader GND" },
  conductors: [
    { color: "White", to: [{ part: "IC", terminal: "A-" }] },
    { color: "Green", to: [{ part: "IC", terminal: "B+" }] },
    { color: "Black", to: [{ part: "IC", terminal: "GND" }] },
    { color: "Red", to: [], spare: true },
  ],
};

const A65_CABLES = [AXIS_L1, AXIS_L3, AXIS_L4, STATION_POE, STATION_TO_RELAY, RELAY_TO_CONTROLLER, STATION_READER];

/**
 * A65: A64 with the AXIS A8207-VE Mk II door station. Staff answer the call and release the door: the station's I/O 1
 * drives the A9801 on the secure side, and the A9801's relay closes the A1210's I/O 1 input, so the controller (not the
 * station) powers the strike and logs the release. The station's built-in reader is a second OSDP reader on the A1210.
 * Swap the station for another maker's (typical swap-part) and its dry release still lands on I/O 1.
 */
export const DOOR_AXIS_STATION: TypicalSpec = {
  ...DOOR_AXIS_STRIKE,
  code: "A65",
  title: "Door Type A65 Layout and Wiring",
  parts: [DOOR_CONTACT, { ...AXIS_SIGNO_40, priority: 10 }, AXIS_A8207, STRIKE, AXIS_A9801, junctionBox()],
  cables: A65_CABLES,
  deviceOrder: ["IC", "CR", "ES", "SR", "DC"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Tap a valid card on the reader or the door station. Or a visitor calls from the door station, and staff answer and press its door release: the station drives the A9801 security relay on the secure side, the relay closes the A1210's I/O 1 input, and the A1210 powers the strike. An unanswered call leaves the door locked.",
      "Egress: Free egress at all times by mechanical hardware. No request-to-exit device.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
      axisTerminations(A65_CABLES),
      MOUNT_NOTE,
      "Security Relay: Mount the AXIS A9801 on the secure side, beside the A1210. Power it from the station's 12 V output on D1, 16 to 20 AWG, 15 m (49 ft) at most. Set I/O 1 on the A1210 to unlock this door in the access control software.",
      SHIELD,
    ],
  },
};
