import type { TypicalSpec } from "../types.ts";
import { CARD_READER, DOOR_A1, junctionBox } from "./door-a1.ts";

/**
 * A strike door: card reader, supervised door contact (series and parallel
 * end-of-line resistors at the contact), REX motion sensor over the door,
 * electric strike in the latch jamb, junction box. No power transfer hinge,
 * because nothing is wired into the leaf. Not a Schneider page; it proves the
 * generator handles the other common door and resistors.
 */
export const DOOR_STRIKE: TypicalSpec = {
  code: "A5",
  title: "Door Type A5 Layout and Wiring",
  context: DOOR_A1.context,
  parts: [
    {
      id: "DC",
      kind: "doorContact",
      label: "Door Contact",
      productId: "Recessed door contact (placeholder)",
      size: { w: 1, h: 1, d: 1 },
      mount: { heightIn: 1, ref: "frameTop" },
      slot: "frameHead",
      face: "exit",
      boxNote: "When the door is closed",
      terminals: [
        { name: "C", lead: "Red" },
        { name: "NC", lead: "Brown" },
      ],
      internals: [{ kind: "contactNC", terminals: ["C", "NC"] }],
    },
    CARD_READER,
    {
      id: "REX",
      kind: "rex",
      label: "REX Motion Sensor",
      productId: "PIR request-to-exit sensor (placeholder)",
      size: { w: 6.5, h: 1.8, d: 1.6 },
      mount: { heightIn: 4, ref: "frameTop" },
      slot: "overDoor",
      face: "exit",
      terminals: [
        { name: "NC", pin: "1" },
        { name: "C", pin: "2" },
        { name: "+12VDC", pin: "3" },
        { name: "GND", pin: "4" },
      ],
    },
    {
      id: "ES",
      kind: "strike",
      label: "Electric Strike",
      productId: "Electric strike, fail-secure (by others)",
      byOthers: true,
      size: { w: 1.4, h: 9, d: 1.5 },
      mount: { heightIn: 40, ref: "floor" },
      slot: "latchJamb",
      face: "exit",
      terminals: [
        { name: "+", lead: "Red" },
        { name: "-", lead: "Black" },
      ],
      internals: [{ kind: "coil", terminals: ["+", "-"], caption: "Strike" }],
    },
    junctionBox(),
  ],
  cables: [
    DOOR_A1.cables[0]!,
    {
      id: "L3", code: "L3", label: "DC-D-xx-yy", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: [{ part: "DC", terminal: "C" }], resistor: { ohms: 1000, mode: "series" } },
        { color: "Black", to: [{ part: "DC", terminal: "NC" }], resistor: { ohms: 1000, mode: "parallel", across: "C" } },
      ],
    },
    {
      id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Lock Power Supply",
      conductors: [
        { color: "Red", to: [{ part: "ES", terminal: "+" }] },
        { color: "Black", to: [{ part: "ES", terminal: "-" }] },
      ],
    },
    {
      id: "L2", code: "L2", label: "REX-D-xx-yy", home: "To Access Control Panel",
      conductors: [
        { color: "White", to: [{ part: "REX", terminal: "NC" }] },
        { color: "Green", to: [{ part: "REX", terminal: "C" }] },
        { color: "Red", to: [{ part: "REX", terminal: "+12VDC" }] },
        { color: "Black", to: [{ part: "REX", terminal: "GND" }] },
      ],
    },
  ],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read releases electric strike and allows ingress.",
      "Egress: Free egress at all times by mechanical hardware. REX motion sensor shunts the door contact.",
      "Fire Alarm Condition: Fail-secure strike stays locked from the entry side; free egress is kept.",
    ],
  },
};
