import type { DoorContext, TypicalSpec } from "../types.ts";
import { CARD_READER_SE011, DOOR_A1, DOOR_CONTACT, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { rexMotion } from "./hardware-devices.ts";

const lands = (part: string, ...terms: string[]) => terms.map((terminal) => ({ part, terminal }));

/**
 * Door Type G1 as SE-011 SEC-L07 (page 87) draws it: storefront glass door,
 * card reader, door contact, electric strike (by others), REX motion
 * sensor, junction box. One approved difference: the strike gets A1's lock
 * home run (L4), where Schneider's leads only rise to an open peak.
 * Elevations, words and spacing measured on Schneider's page; the Door
 * Operation text is A1's, word for word, as Schneider wrote it.
 */
export const DOOR_STRIKE_MOTION: TypicalSpec = {
  code: "G1",
  title: "Door Type G1 Layout and Wiring",
  titleAt: 115.1,
  context: {
    ...(DOOR_A1.context as DoorContext),
    hingeSide: "left",
    glass: true,
    trim: { entry: "pull", exit: "bar" },
    callout: { one: { below: 11.3, dx: 4.84 } },
    homeRunFrom: "side",
    homeRunLength: 39.37,
    captionDrop: 13.3,
    // SE-011 draws G1's junction box 1.1 pt left of the door's middle, on both faces.
    jbDx: -1.1,
  },
  parts: [
    { ...DOOR_CONTACT, keyText: "Door Contact", mount: { heightIn: -0.75, ref: "frameTop" }, elevation: { fromCenterIn: -9, lane: 4.5 } },
    { ...CARD_READER_SE011, elevation: { fromCenterIn: 33, lane: 4.5, dim: { dx: 16.88, floor: [-5, 13.25], gap: 0.25 } } },
    {
      id: "ES",
      kind: "strike",
      label: "Electric Lock",
      keyText: "Electric Strike (by others)",
      productId: "Electric strike (by others)",
      size: { w: 1.4, h: 9, d: 1.5 },
      mount: { heightIn: -0.75, ref: "frameTop" },
      slot: "latchJamb",
      face: "exit",
      elevation: { fromCenterIn: -18.2, conduit: false },
      terminals: [
        { name: "+", lead: "Red", role: "power+" },
        { name: "-", lead: "Black", role: "power-" },
      ],
      internals: [{ kind: "coil", terminals: ["+", "-"] }],
    },
    {
      ...rexMotion("REX"),
      keyText: "Motion Sensor",
      dipSwitch: [1, 3, 7],
      // Bosch DS160 guide F01U252567-01 §4.1-4.5: REX signal only, Schneider's own setting.
      dipNote: "DIP 1, 3, 7 ON: LED on, fail safe, 0.5 sec, high sensitivity",
      mount: { heightIn: -0.75, ref: "frameTop" },
      elevation: { fromCenterIn: 0.3, conduit: false },
    },
    junctionBox(),
  ],
  cables: [
    DOOR_A1.cables[0]!,
    {
      id: "L2", code: "L2", label: "REX-D-xx-yy", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR,
      // SE-011: the column over the power pins plus a pitch; Green and White fan to the next slots, then slant into relay 1.
      columnOver: lands("REX", "Power -", "Power +"),
      columnShift: 6.75,
      tagDx: -0.73,
      // SE-011 G1: this box is 41.63 pt, longer than the other three, to fit "REX-D-xx-yy".
      labelH: 41.63,
      fanSlots: true,
      conductors: [
        { color: "Black", to: lands("REX", "Power -") },
        { color: "Red", to: lands("REX", "Power +") },
        { color: "Green", to: lands("REX", "Relay 1 C") },
        { color: "White", to: lands("REX", "Relay 1 NO") },
      ],
    },
    {
      // Approved difference (Isaiah, 2026-10-01): SE-011's G1 leaves the strike's
      // leads ending in a peak, so nothing powers it. Plot gives it A1's lock
      // home run, as SE-011 SEC-L01 draws it: L4, LU-D-xx-yy, to the lock power supply.
      id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply", homeRoles: SUPPLY_PAIR,
      conductors: [
        { color: "Red", to: lands("ES", "+") },
        { color: "Black", to: lands("ES", "-") },
      ],
    },
    DOOR_A1.cables[1]!,
  ],
  deviceOrder: ["CR", "REX", "ES", "DC"],
  layout: { deviceGaps: [9.65, 6.19, 16.24], jbPad: [-7.47, 0], jbLeft: 35, legendLeft: 18.4, legendAbove: 0.91, jbLabelGap: 5.65, keysAt: [213.2, 63.5], notesAt: [28.4, 166.5], notesWidth: 330, notesHeadingFont: "arial" },
  labelLegend: DOOR_A1.labelLegend,
  notes: DOOR_A1.notes,
};
