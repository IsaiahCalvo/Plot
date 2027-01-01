import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { ELECTRIC_STRIKE } from "./hardware-locks.ts";
import { IC_A1, IC_E2, IC_L4 } from "./door-verkada-intercom.ts";
import { VERKADA_DOOR_CONTACT, VERKADA_READER, verkadaDs160 } from "./door-verkada-parts.ts";

/**
 * A14: a door whose controller is a Verkada TD52, the video intercom Verkada sold before the TD53 (Kent
 * Place's eight, Nov 10 content check). The TD52 has no reader of its own: it powers one Verkada reader
 * on its RS-485 port, so the door keeps its AD34 (Kent Place's order buys an AD34 for each intercom door).
 * Every fact is from Verkada's TD52 install guide V2.0 (20231010), read 2026-11-10:
 *
 * - p.3: 9.4 x 5 x 1.7 in; 2 dry inputs; 1 dry relay, 30 VDC at 1 A; 1 RS-485 port, 12 V at 250 mA;
 *   11.5 W on 802.3af, 25.5 W on 802.3at; flush mount plate in the box.
 * - p.4: "PoE+ required for full functionality, including extended temperature range and RS-485 support."
 * - p.11: the I/O block, pins 1 to 10: NO COM NC (Output), GND B A 12V (RS-485), GND IN 1 IN 2 (Input).
 * - p.15: reader Red 12V+, Black ground, White A, Green B; "12V power should not be used to power other
 *   peripheral devices"; as a single door controller "the DPI should be connected to IN 1, while the REX
 *   should be connected to IN 2", each with GND.
 * - p.16: the dry form C relay switches an access power controller; fail secure on NO.
 * Verkada's help page "Configure a Video Intercom as a 1-Door AC" says the door needs no door license
 * of its own. Verkada publishes no mounting height: the top sits at 48 in, as A9's.
 */
export const VERKADA_TD52: PartSpec = {
  id: "IC",
  kind: "intercom",
  label: "Video Intercom",
  keyText: "Video Intercom, Verkada TD52, on its flush mount plate",
  productId: "Verkada TD52",
  size: { w: 5, h: 9.4, d: 1.7 },
  // With a reader on its RS-485 port it needs PoE+ (p.4): 802.3at, 25.5 W (p.3).
  poe: { class: 4, watts: 25.5 },
  mount: { heightIn: 43.3, ref: "floor" },
  slot: "wallLatch",
  face: "entry",
  operable: true,
  priority: 10,
  dimension: true,
  terminalBlocks: true,
  terminals: [
    { name: "PoE", text: "RJ45", jack: "rj45", role: "data" },
    { name: "NO", role: "relayNO", contact: "Output" },
    { name: "COM", role: "relayC", contact: "Output" },
    { name: "NC", role: "relayNC", contact: "Output" },
    { name: "GND (RS-485)", text: "GND", role: "source-" },
    { name: "B", role: "signal" },
    { name: "A", role: "signal" },
    { name: "12V", role: "source+" },
    { name: "GND (Input)", text: "GND", role: "ground" },
    { name: "IN 1", role: "signal" },
    { name: "IN 2", role: "signal" },
  ],
};

const TO_INTERCOM = "To Video Intercom";

/** The AD34 under the intercom, clear of it; its height is in the notes, since two dimensions on one jamb print over each other. */
const READER: PartSpec = { ...VERKADA_READER, priority: 9, mount: { heightIn: 34, ref: "floor" }, dimension: false };

/** Reader cable L1 to the intercom's RS-485 port (p.15): White A, Green B, Red 12V, Black GND. */
const TD52_L1: CableSpec = {
  id: "L1", code: "L1", label: "CR-D-xx-yy", home: TO_INTERCOM, homePart: "IC", homeRoles: SUPPLY_PAIR,
  homeTerminals: { White: "A", Green: "B", Red: "12V", Black: "GND (RS-485)" },
  homeRatings: { Red: { port: "RS-485 port", mA: 250, volts: "12" } },
  conductors: [
    { color: "White", to: [{ part: "CR", terminal: "RS485-A" }] },
    { color: "Green", to: [{ part: "CR", terminal: "RS485-B" }] },
    { color: "Red", to: [{ part: "CR", terminal: "+12V" }] },
    { color: "Black", to: [{ part: "CR", terminal: "GND" }] },
  ],
};

const TD52_L3: CableSpec = {
  id: "L3", code: "L3", label: "DC-D-xx-yy", home: TO_INTERCOM, homePart: "IC",
  homeTerminals: { Red: "IN 1", Black: "GND (Input)" },
  conductors: [
    { color: "Red", to: [{ part: "DC", terminal: "C" }] },
    { color: "Black", to: [{ part: "DC", terminal: "NC" }] },
  ],
};

const TD52_L2: CableSpec = {
  id: "L2", code: "L2", label: "REX-D-xx-yy", home: TO_INTERCOM, homePart: "IC",
  homeTerminals: { White: "IN 2", Green: "GND (Input)" },
  conductors: [
    { color: "White", to: [{ part: "REX", terminal: "Relay 1 NO" }] },
    { color: "Green", to: [{ part: "REX", terminal: "Relay 1 C" }] },
    { color: "Red", to: [], spare: true },
    { color: "Black", to: [], spare: true },
  ],
};

/** E1: the intercom's relay NO and COM to the lock power supply's trigger input (p.16). */
const TD52_E1: CableSpec = {
  id: "E1", code: "E1", label: "IC-D-xx-yy", home: "To Lock Power Supply",
  homeTerminals: { Red: "IN", Black: "GND" },
  conductors: [
    { color: "Red", to: [{ part: "IC", terminal: "NO" }] },
    { color: "Black", to: [{ part: "IC", terminal: "COM" }] },
  ],
};

const A14_CABLES: CableSpec[] = [TD52_E1, IC_A1, TD52_L1, TD52_L2, IC_E2, IC_L4, TD52_L3];

export const DOOR_VERKADA_TD52: TypicalSpec = {
  code: "A14",
  title: "Door Type A14 Layout and Wiring",
  context: DOOR_CTX,
  parts: [
    VERKADA_DOOR_CONTACT,
    VERKADA_TD52,
    READER,
    { ...verkadaDs160("REX"), dipSwitch: [1, 3, 7], dipNote: "DIP 1, 3, 7 ON: LED on, fail safe, 0.5 sec, high sensitivity" },
    { ...ELECTRIC_STRIKE, keyText: "Electric Strike, fail-secure" },
    junctionBox(),
  ],
  cables: A14_CABLES,
  deviceOrder: ["IC", "CR", "REX", "ES", "DC"],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Tap a card on the Verkada reader, or answer the call in Command or the Verkada app. The intercom's relay then switches the lock power supply, which releases the electric strike.",
      "Egress: Free egress at all times by mechanical hardware. The REX motion sensor tells the intercom's IN 2 that someone is leaving, so the door does not report a forced open.",
      "Fire Alarm Condition: The fail-secure strike stays locked from the entry side. You can still exit freely.",
      "Set up the intercom as the door's own access controller (TD52 install guide pp.15-16). It takes no port on an access control panel, and nothing runs to one.",
      "Intercom Terminations (TD52 install guide pp.11, 15, 16):",
      "L1: White A, Green B, Red 12V, Black GND on the RS-485 pins. The 12 V output is for the one reader only (250 mA).",
      "L3: Red IN 1 (the door contact must be on IN 1), Black GND.",
      "L2: White IN 2 (the REX must be on IN 2), Green GND. Red and Black are spare: cut them back and tape them in the junction box.",
      "E1: Red NO, Black COM, to the lock power supply's trigger input IN and GND.",
      "E2: Red and Black bring 12 VDC from the lock power supply's AUX output to the motion sensor.",
      "L4: Red NO, Black COM on the lock power supply's output (fail secure).",
      "Lock Power Supply: Mount it on the secure side. The intercom's relay is dry (30 VDC at 1 A), so it cannot power the strike itself.",
      'Video Intercom: Verkada TD52 on PoE+ (A1, 802.3at): the reader on its RS-485 port needs PoE+ (TD52 install guide p.4). 9.4 x 5 x 1.7 in (p.3). Keep the top of the intercom no higher than 48" above the floor, so the call button stays within ADA reach.',
      'Card Reader: Under the intercom, 34" above the floor to its center.',
      "Mount the intercom on its flush mount plate, or on Verkada's surface or angle mount box (bought apart).",
      "Reader Cable Shield: Use shielded cable for L1. Verkada recommends you land the reader's drain wire on earth ground at the reader end (TD52 install guide p.15).",
    ],
  },
  circuitExceptions: [
    {
      key: "exposed:IC",
      why: "As A9 (ruled 2026-10-02): the intercom is the door's own controller, so its relay triggers the lock power supply, as Verkada's TD52 install guide p.16 wires it. The supply sits on the secure side.",
    },
  ],
};
