import type { PartSpec } from "../types.ts";

/**
 * The M6 field devices, each closing its zone at rest (VISTA-21iP guide p. 8:
 * closed-circuit devices in series on the zone's HI side, the 2000 ohm EOL
 * resistor in series after the last device).
 */

/** Recessed steel-door contact, closed loop, two leads (Interlogix 1078C). Closed while the door is shut. */
export const DOOR_CONTACT_1078C: PartSpec = {
  id: "DC", kind: "doorContact", label: "Door Contact", keyText: "Interlogix, Recessed Door Contact, 3/4\", Closed Loop, 1078C", productId: "Interlogix 1078C",
  stencil: { model: "misc/1078C", view: "front" },
  size: { w: 0.875, h: 0.875, d: 1.125 }, mount: { heightIn: 84.5, ref: "floor" }, slot: "frameHead", face: "both",
  boxNote: "Door closed",
  terminals: [
    { name: "A", text: "Lead", kind: "plain", role: "relayC", contact: "Door" },
    { name: "B", text: "Lead", kind: "plain", role: "relayNC", contact: "Door" },
  ],
  internals: [{ kind: "contactNC", terminals: ["A", "B"] }],
};

/**
 * Honeywell IS3035 PIR: 9-15 VDC, 13 mA max; alarm relay energized form A
 * (closed while powered and quiet, opens on alarm); data sheet p. 2.
 * Terminals 1 (+), 2 (−), 3 and 4 (alarm), as Alarm Grid's IS3035 wiring
 * guide numbers them. The cover and wall tamper is not wired here.
 */
export const MOTION_IS3035: PartSpec = {
  id: "MD", kind: "rex", label: "Motion Detector", keyText: "Honeywell, PIR Motion Detector, IS3035", productId: "Honeywell IS3035",
  stencil: { model: "honeywell/IS3035", view: "front" }, drawMa: 13,
  size: { w: 2.24, h: 3.86, d: 1.71 }, mount: { heightIn: 90, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  terminals: [
    { name: "1", text: "1 +12V", role: "power+" },
    { name: "2", text: "2 GND", role: "power-" },
    { name: "3", text: "3 ALARM", role: "relayC", contact: "Alarm", blockStart: true },
    { name: "4", text: "4 ALARM", role: "relayNC", contact: "Alarm" },
  ],
  internals: [{ kind: "contactNC", terminals: ["3", "4"], caption: "Alarm" }],
};

/**
 * Honeywell FG-1625 glass break: V+, V−, NC, EOL, C, NO (guide 5-051-736-00
 * p. 1, "Normally Closed Loop/With EOL Resistor": the loop on C and EOL, the
 * resistor between NC and EOL). 6-18 VDC; at least 6.5 ft off the floor,
 * within 25 ft of the glass, opposite it (p. 2).
 */
export const GLASS_BREAK_FG1625: PartSpec = {
  id: "GB", kind: "glassBreak", label: "Glass Break Detector", keyText: "Honeywell, Acoustic Glass Break Detector, FG-1625", productId: "Honeywell FG-1625",
  stencil: { model: "misc/FG-1625", view: "front" }, drawMa: 25,
  size: { w: 2.4, h: 3.875, d: 0.875 }, mount: { heightIn: 90, ref: "floor" }, slot: "wallHinge", face: "both", dimension: true,
  terminals: [
    { name: "V+", role: "power+" },
    { name: "V-", text: "V−", role: "power-" },
    { name: "NC", role: "relayNC", contact: "Alarm", blockStart: true },
    { name: "EOL", role: "signal" },
    { name: "C", role: "relayC", contact: "Alarm" },
    { name: "NO", role: "relayNO", contact: "Alarm" },
  ],
};

/**
 * Honeywell 702 siren on the bell output: White −, Yellow steady, Red
 * warble (702 guide); 1.2 A at 12 VDC. The 820 ohm bell supervision
 * resistor goes across the last sounder (VISTA guide p. 6, Figure 5).
 */
export const SIREN_702: PartSpec = {
  id: "SR", kind: "siren", label: "Siren", keyText: "Honeywell, Electronic Siren, 6-12 VDC, 702", productId: "Honeywell 702",
  stencil: { model: "honeywell/702", view: "front" },
  size: { w: 8, h: 5.75, d: 9.25 }, mount: { heightIn: 96, ref: "floor" }, slot: "overDoor", face: "both", dimension: true,
  terminals: [
    { name: "Yellow", text: "STEADY +", lead: "Yellow", role: "power+" },
    { name: "Red", text: "WARBLE +", lead: "Red", role: "signal" },
    { name: "White", text: "−", lead: "White", role: "power-" },
  ],
};
