import type { DoorContext, PartSpec } from "../types.ts";
import { DOOR_A1 } from "./door-a1.ts";

/**
 * What Galaxy (310 Hudson, Schneider's Core and Shell set) draws the same on
 * every door it reproduces: the 8-pin reader block, its cable label rule and
 * legend, and its conduit callouts.
 */

/**
 * Galaxy's card reader (SEC-L03, SEC-L05): eight pigtails, each named under
 * its circle with its connector pin in a strip along the box bottom, as
 * Galaxy prints them (Beeper P1-1 Yellow ... Data 0 P2-3 Green).
 */
export const GALAXY_READER: PartSpec = {
  id: "CR",
  kind: "cardReader",
  label: "Card Reader",
  productId: "Card reader, 8-pin pigtail (Galaxy)",
  size: { w: 1.9, h: 4.8, d: 0.9 },
  mount: { heightIn: 42, ref: "floor" },
  slot: "wallLatch",
  face: "entry",
  operable: true,
  priority: 10,
  dimension: true,
  showAllTerminals: true,
  pinRow: true,
  boxLayout: { w: 56.25, pins: [4.5, 11.25, 18, 24.75, 31.5, 38.25, 45, 51.75] },
  terminals: [
    { name: "Beeper", pin: "P1-1", lead: "Yellow", role: "signal" },
    { name: "Grn LED", pin: "P1-2", lead: "Orange", role: "signal" },
    { name: "Ground", pin: "P1-3", lead: "Black", role: "power-" },
    { name: "+VDC", pin: "P1-4", lead: "Red", role: "power+" },
    { name: "Red LED", pin: "P1-6", lead: "Brown", role: "signal" },
    { name: "Tamper", pin: "P2-5", lead: "Violet", role: "signal" },
    { name: "Data 1/Clk", pin: "P2-4", lead: "White", role: "signal" },
    { name: "Data 0", pin: "P2-3", lead: "Green", role: "signal" },
  ],
};

/** Galaxy's label rule: yy access control board, zz port. */
export const GALAXY_LEGEND = ["Cable Label:", "yy-access control board", "zz-port number"];

/** Galaxy's door elevations: SE-011's 72 pt leaf, callouts in Calibri, the conduit sizes per view, a 1" home run. */
export const GALAXY_DOOR: DoorContext = {
  ...(DOOR_A1.context as DoorContext),
  conduitByFace: { entry: "3/4” Conduit", exit: "1/2” Conduit" },
  calloutFont: "calibri",
  callout: { one: { side: "left" }, many: { below: 4.5, above: 9, dx: 5.62, stub: 7.88, text: 8.82 }, home: { text: "1” Conduit", at: 18 } },
  homeRunLength: 36,
};
