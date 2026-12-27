import type { TypicalKind } from "./typicals.ts";

/** Which Typicals fit a Device Category, by Plot's own ids for the Category. */
export const CATEGORY_KINDS: Readonly<Record<string, readonly TypicalKind[]>> = {
  doors: ["door"],
  cameras: ["camera"],
  intercoms: ["intercom"],
  paging: ["av"],
  data: ["network"],
  waps: ["network"],
  switches: ["network"],
  lens: ["lens"],
  "lens-ip": ["lens"],
  clocks: ["clock"],
  "clocks-ip": ["clock"],
  intrusion: ["alarm"],
  "intrusion-ip": ["alarm"],
  buttons: ["misc"],
  motions: ["misc"],
};
