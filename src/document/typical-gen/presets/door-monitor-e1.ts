import type { TypicalSpec } from "../types.ts";
import { DOOR_CONTACT, junctionBox } from "./door-a1.ts";
import { VERKADA_DOOR_CONTACT, VK_L3 } from "./door-verkada-parts.ts";

/**
 * Door Type E1: a door-ajar (monitor-only) point. No reader and no lock: the door's contact
 * home runs on L3 to one input of a Mercury MR16IN input monitor module in the access control
 * panel, which reports door held or forced open to the access software (South Amboy, gap 5).
 *
 * The MR16IN takes 16 inputs, each supervised or not; a supervised input takes two 1K, 1%
 * end-of-line resistors (Mercury MR16IN installation manual: "Inputs 1 to 16 may be configured
 * to use or not use End Of Line (EOL) resistors", wiring figure "1K,1%"). Several doors' contacts
 * in series on one input make one point, as EDC's South Amboy scope does (up to six doors).
 */
export const DOOR_MONITOR_E1: TypicalSpec = {
  code: "E1",
  title: "Door Type E1 Layout and Wiring",
  context: { kind: "door", widthIn: 36, heightIn: 84, frameIn: 3, hingeSide: "right", ceilingIn: 108, conduit: "3/4” Conduit" },
  parts: [
    { ...DOOR_CONTACT, mount: { heightIn: -0.3, ref: "frameTop" }, elevation: { fromLatchIn: 9 } },
    junctionBox(),
  ],
  cables: [
    {
      id: "L3", code: "L3", label: "DC-D-xx-yy", home: "To Input Monitor Module (MR16IN)",
      conductors: [
        { color: "Red", to: [{ part: "DC", terminal: "NO" }] },
        { color: "Black", to: [{ part: "DC", terminal: "C" }] },
      ],
    },
  ],
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Device Number"],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Monitor only: no card reader and no electric lock. The door contact reports door open, held open and forced open to the access control system.",
      "The contact lands on one input of the panel's input monitor module (Mercury MR16IN), supervised with two 1K, 1% end-of-line resistors at the contact.",
      "Doors that share one point wire their contacts in series on the one input; any door open opens the point.",
      "Fire Alarm Condition: No lock; a fire alarm changes nothing at this door.",
    ],
  },
};

/**
 * Door Type E2: E1 on a Verkada panel (Our Lady Star of the Sea, hub job 138 gap 1: "DPI only + 18/4" points took a
 * door port and a door license each). The contact lands on one of the controller's general inputs, AUX IN1 or AUX IN2
 * and the GND beside it (AC42 install guide AUX block: IN GND IN GND), set up in Command as an AUX input, normally
 * closed. No reader and no lock, so no door port and no door license.
 */
export const DOOR_MONITOR_E2: TypicalSpec = {
  ...DOOR_MONITOR_E1,
  code: "E2",
  title: "Door Type E2 Layout and Wiring",
  parts: [
    { ...VERKADA_DOOR_CONTACT, mount: { heightIn: -0.3, ref: "frameTop" }, elevation: { fromLatchIn: 9 } },
    junctionBox(),
  ],
  cables: [{ ...VK_L3, home: "To Access Control Panel", homeTerminals: { Red: "AUX IN", Black: "GND (AUX IN)" } }],
  notes: {
    heading: "Door Operation",
    paragraphs: [
      "Monitor only: no card reader and no electric lock. The door contact reports door open and held open to Verkada Command.",
      "L3: Red to a free AUX IN on the Verkada controller, Black to the GND beside it. Add the input in Command as an AUX input, normally closed, named for the door. It takes no door port and no door license.",
      "Doors that share one point wire their contacts in series on the one input; any door open opens the point.",
      "Fire Alarm Condition: No lock; a fire alarm changes nothing at this door.",
    ],
  },
};
