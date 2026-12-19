import type { Face, PartSpec } from "../types.ts";
import { DOOR_CONTACT } from "./door-a1.ts";

/**
 * Door devices that are not locks: sensors, buttons, operators, turnstile
 * I/O, power. Terminal words are the ones the product (or Schneider's set,
 * where the product's own sheet was not found) prints; sources in
 * docs/reference/typicals/component-primer.md.
 */

/** A door contact on a given leaf (a pair has one per leaf). */
export function doorContact(id = "DC", leaf?: "active" | "inactive"): PartSpec {
  return { ...DOOR_CONTACT, id, leaf, keyText: leaf ? `Door Contact (${leaf} leaf)` : undefined };
}

/**
 * Request-to-exit PIR, Bosch DS160. Terminal words as SE-011 SEC-L03 and
 * SEC-L07 print the strip; functions from the DS160/DS161 installation
 * manual: R = sequential-logic / sounder control input (NC), D = door contact
 * monitor input (NC), T = tamper (NC), two form C relays latched 0.5-64 s,
 * 12-30 VAC/VDC. Relay 1 to the panel's REX input, relay 2 can break maglock power.
 */
export function rexMotion(id = "REX"): PartSpec {
  const relay = (n: 1 | 2) => [
    { name: `Relay ${n} NC`, text: "Normal Closed (NC)", blockStart: n === 1, role: "relayNC" as const, contact: `Relay ${n}` },
    { name: `Relay ${n} C`, text: "COMMON (C)", role: "relayC" as const, contact: `Relay ${n}` },
    { name: `Relay ${n} NO`, text: "Normal Open (NO)", role: "relayNO" as const, contact: `Relay ${n}` },
  ];
  return {
    id,
    kind: "rex",
    label: "Request-to-Exit Motion Detector",
    keyText: "Request-to-exit Motion Sensor",
    productId: "Bosch DS160",
    size: { w: 6.7, h: 1.8, d: 1.7 },
    mount: { heightIn: 4, ref: "frameTop" },
    slot: "overDoor",
    face: "exit",
    showAllTerminals: true,
    terminalBlocks: true,
    terminals: [
      { name: "Power -", text: "12-30VAC/VDC (-)", role: "power-" },
      { name: "Power +", text: "12-30VAC/VDC (+)", role: "power+" },
      { name: "R", text: "R Terminal", role: "signal" },
      { name: "D", text: "D Terminal", role: "signal" },
      { name: "Tamper 1", text: "Tamper Contact (T)", role: "signal" },
      { name: "Tamper 2", text: "Tamper Contact (T)", role: "signal" },
      ...relay(1),
      ...relay(2),
    ],
  };
}

/**
 * Request-to-exit push button. `Z` (default): the pneumatic button SE-011
 * SEC-L03 and Columbia SEC-L04 draw, form Z (a separate NO and NC contact,
 * double break): White/White NO, Red/Red NC. `C`: a form C button as Galaxy
 * SEC-L05 draws it: White NO, Black C, Red NC.
 */
export function rexPushButton(id = "PB", form: "Z" | "C" = "Z", face: Exclude<Face, "both"> = "exit"): PartSpec {
  const base = {
    id,
    kind: "pushButton",
    label: form === "Z" ? "Pneumatic Push Button" : "Push Button",
    keyText: form === "Z" ? "Request-to-exit Push Button" : "Push Button",
    productId: form === "Z" ? "Pneumatic time-delay push button, form Z" : "Push button, form C",
    size: { w: 2.75, h: 4.5, d: 1.5 },
    mount: { heightIn: 42, ref: "floor" },
    slot: "wallLatch",
    face,
    operable: true,
  } as const satisfies Partial<PartSpec>;
  if (form === "C") {
    return {
      ...base,
      terminals: [{ name: "NO", lead: "White", role: "relayNO" }, { name: "C", lead: "Black", role: "relayC" }, { name: "NC", lead: "Red", role: "relayNC" }],
      internals: [{ kind: "contactNO", terminals: ["NO", "C"] }, { kind: "contactNC", terminals: ["NC", "C"] }],
    };
  }
  return {
    ...base,
    // Two lines (Isaiah, 2026-10-01); SE-011 B4 breaks it over three.
    nameLines: ["Pneumatic Push Button", "(Form Z Contact)"],
    terminals: [
      { name: "NO 1", lead: "White", role: "relayNO" },
      { name: "NO 2", lead: "White", role: "relayNO" },
      { name: "NC 1", lead: "Red", role: "relayNC" },
      { name: "NC 2", lead: "Red", role: "relayNC" },
    ],
    internals: [{ kind: "contactNO", terminals: ["NO 1", "NO 2"] }, { kind: "contactNC", terminals: ["NC 1", "NC 2"] }],
  };
}

/**
 * Alarm Controls TS-14: pneumatic time-delay request-to-exit station, single gang, 1.5 in green mushroom, one NO pair
 * (Blue leads) and one NC pair (Red leads), 2 to 60 s with no power, 2 A at 28 VDC (TS-14 datasheet and installation
 * instructions). The form Z button B4, B5 and B8 wire: the NC pair breaks the maglock, the NO pair tells REX.
 */
export const ALARM_CONTROLS_TS14: PartSpec = (() => {
  const base = rexPushButton("PB", "Z");
  return {
    ...base,
    keyText: "Alarm Controls, Pneumatic Time Delay Request-to-exit Station, Form Z, TS-14",
    productId: "Alarm Controls TS-14",
    terminals: base.terminals.map((t) => ({ ...t, lead: t.name.startsWith("NO") ? "Blue" : "Red" })),
  };
})();

/** ADA push-plate actuator for a door operator: terminals as Galaxy SEC-L08 prints them. */
export function adaActuator(id: string, face: Exclude<Face, "both">): PartSpec {
  return {
    id,
    kind: "actuator",
    label: face === "entry" ? "Actuator (Entry)" : "Actuator (Exit)",
    keyText: "ADA Wall Actuator",
    productId: "ADA push plate actuator, 4-1/2 in square (by others)",
    byOthers: true,
    size: { w: 4.5, h: 4.5, d: 1 },
    mount: { heightIn: 36, ref: "floor" },
    slot: "wallLatch",
    face,
    operable: true,
    terminals: [
      { name: "Power 1", text: "12-24 VAC/VDC", role: "power~" },
      { name: "Power 2", text: "12-24 VAC/VDC", role: "power~" },
      { name: "COM", role: "relayC" },
      { name: "N.O.", role: "relayNO" },
      { name: "N.C.", role: "relayNC" },
    ],
  };
}

/**
 * Acoustic glass-break detector, Honeywell FG-1625T: terminals V+, V-, NC,
 * EOL, C, NO, TMPR; form C alarm relay 100 mA at 25 VDC; 6-18 VDC, 22 mA max.
 * At least 6.5 ft (78 in) off the floor, within 25 ft of the glass.
 */
export function glassBreak(id = "GB"): PartSpec {
  return {
    id,
    kind: "glassBreak",
    label: "Glass Break Detector",
    productId: "Honeywell FG-1625T",
    size: { w: 3.4, h: 3.4, d: 1.1 },
    mount: { heightIn: 90, ref: "floor" },
    slot: "wallHinge",
    face: "exit",
    terminals: [{ name: "V+", role: "power+" }, { name: "V-", role: "power-" }, { name: "NC", role: "relayNC" }, { name: "EOL", role: "signal" }, { name: "C", role: "relayC" }, { name: "NO", role: "relayNO" }, { name: "TMPR", role: "signal" }],
  };
}
