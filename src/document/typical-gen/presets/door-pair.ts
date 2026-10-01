import type { CableSpec, TypicalSpec } from "../types.ts";
import { CARD_READER, DOOR_A1, junctionBox } from "./door-a1.ts";
import { DOOR_CTX } from "./door-separate.ts";
import { doorContact } from "./hardware-devices.ts";
import { exitDevice, powerTransfer } from "./hardware-locks.ts";

/**
 * Door Type B3 after Galaxy SEC-L03: a pair of doors (3'-0" leaves, 6'-0"
 * opening) under a flat astragal, card reader, a door contact on each leaf,
 * an exit device on each leaf, each leaf's wires crossing at its own hinge
 * edge, junction box. Galaxy puts electrified trim on one leaf; Plot's EDC
 * version retracts the active leaf's latch electrically (Von Duprin QEL)
 * and takes the RX switch of both bars.
 *
 * The two contacts are in series (SE-011 SEC-L02 B1 links them the same way),
 * so the panel sees "closed" only when both leaves are shut. Each bar's RX
 * goes to its own REX input (Verkada AC42 and Mercury boards give a door two).
 */

const rex = (id: string, part: string, via: string): CableSpec => ({
  id, code: "L2", label: "REX-D-xx-yy", home: "To Access Control Panel", via: [via],
  conductors: [
    { color: "White", to: [{ part, terminal: "RX NO" }] },
    { color: "Green", to: [{ part, terminal: "RX C" }] },
    { color: "Red", to: [], spare: true },
    { color: "Black", to: [], spare: true },
  ],
});

export const DOOR_PAIR_EXIT: TypicalSpec = {
  code: "B3",
  title: "Door Type B3 Layout and Wiring",
  context: { ...DOOR_CTX, opening: "pair", widthIn: 72 },
  parts: [
    doorContact("DC", "active"),
    doorContact("DC2", "inactive"),
    { ...CARD_READER },
    exitDevice({ id: "EX", qel: true, leaf: "active" }),
    exitDevice({ id: "EX2", leaf: "inactive" }),
    powerTransfer("PT", 8, "active"),
    powerTransfer("PT2", 2, "inactive"),
    junctionBox(),
  ],
  cables: [
    DOOR_A1.cables[0]!,
    {
      id: "L3", code: "L3", label: "DC-D-xx-yy", home: "To Access Control Panel",
      conductors: [
        { color: "Red", to: [{ part: "DC", terminal: "NO" }] },
        { color: "Black", to: [{ part: "DC2", terminal: "C" }] },
      ],
    },
    {
      id: "L4", code: "L4", label: "LU-D-xx-yy", home: "To Exit Device Power Supply", via: ["PT"],
      conductors: [
        { color: "Red", to: [{ part: "EX", terminal: "QEL 1" }] },
        { color: "Black", to: [{ part: "EX", terminal: "QEL 2" }] },
      ],
    },
    rex("L2", "EX", "PT"),
    rex("L2B", "EX2", "PT2"),
  ],
  jumpers: [{ a: { part: "DC", terminal: "C" }, b: { part: "DC2", terminal: "NO" } }],
  // Galaxy's order: reader, the two leaves' hardware, then the contacts.
  deviceOrder: ["CR", "EX", "EX2", "DC", "DC2"],
  labelLegend: DOOR_A1.labelLegend,
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Ingress: Valid card read retracts the active leaf's exit device latch and allows ingress.",
      "Egress: Free egress at all times. Request-to-exit switch in each exit device provides request-to-exit signal to security system.",
      "Fire Alarm Condition: Exit devices give free egress at all times; latch retraction drops on fire alarm and the door stays latched from the entry side.",
    ],
  },
};
