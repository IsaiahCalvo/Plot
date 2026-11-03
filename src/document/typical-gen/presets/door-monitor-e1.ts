import type { TypicalSpec } from "../types.ts";
import { DOOR_CONTACT, junctionBox } from "./door-a1.ts";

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
