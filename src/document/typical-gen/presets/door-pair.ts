import type { PartSpec, TypicalSpec } from "../types.ts";
import { DOOR_A1, junctionBox, SUPPLY_PAIR } from "./door-a1.ts";
import { GALAXY_DOOR, GALAXY_LEGEND, GALAXY_READER } from "./door-galaxy.ts";
import { doorContact } from "./hardware-devices.ts";
import { MORTISE_LOCK_REX, powerTransfer } from "./hardware-locks.ts";

const lands = (part: string, ...terms: string[]) => terms.map((terminal) => ({ part, terminal }));

/** Galaxy's 10-pin hinge strip on each leaf, named as Galaxy writes it. */
const hinge = (id: string, leaf: "active" | "inactive", extra: Partial<PartSpec>): PartSpec => ({
  ...powerTransfer(id, 10, leaf),
  label: "Electrified Power Transfer Hinge",
  keyText: "Electrified Power Transfer Hinge (by others)",
  byOthers: false,
  mount: { heightIn: 42, ref: "floor" },
  ...extra,
});

/**
 * Door Type B3 as Galaxy SEC-L03 (page 127) draws it: a pair of 3'-6" leaves,
 * no astragal, card reader, a door contact on each leaf, electrified trim with
 * a built-in REX switch on the active leaf, an exit device with its REX switch
 * on the inactive leaf, a 10-pin power transfer hinge on each. The REX pair
 * (L2) passes a GRI 6644-1 resistor assembly in the junction box and is split
 * there to both leaves; the door contacts are in series behind a second
 * assembly on L3. Words, positions and line breaks measured on Galaxy's page.
 */
export const DOOR_PAIR_EXIT: TypicalSpec = {
  code: "B3",
  title: "Door Type B3 Layout and Wiring",
  titleAt: 98.6,
  context: { ...GALAXY_DOOR, opening: "pair", widthIn: 84, wallIn: 24, astragal: false },
  parts: [
    { ...doorContact("DC", "active"), keyText: "Door Contact", elevation: { fromCenterIn: -12, conduit: false, linkTo: "DC2" } },
    { ...GALAXY_READER, elevation: { fromCenterIn: -54.1, lane: 4.5 } },
    {
      ...MORTISE_LOCK_REX,
      label: "Electrified Trim w/ Built-in REX Switch",
      nameLines: ["Electrified Trim w/", "Built-in REX Switch"],
      keyText: "Electrified Trim with REX Switch\n(by others)",
      byOthers: false,
      leaf: "active",
      elevation: { fromCenterIn: -7.4 },
    },
    {
      id: "EX2",
      kind: "exitDevice",
      label: "Exit Device w/REX Switch",
      nameLines: ["Exit Device w/REX", "Switch"],
      keyText: "Exit Device with REX Switch (by others)",
      productId: "Exit device with REX switch (by others)",
      size: { w: 33, h: 3, d: 3 },
      mount: { heightIn: 42, ref: "floor" },
      slot: "latchEdge",
      face: "exit",
      leaf: "inactive",
      elevation: { fromCenterIn: 7.7, bar: false },
      terminals: [{ name: "RX NO", lead: "White", role: "relayNO" }, { name: "RX C", lead: "Black", role: "relayC" }, { name: "RX NC", lead: "Red", role: "relayNC" }],
      internals: [{ kind: "contactNO", terminals: ["RX NO", "RX C"] }, { kind: "contactNC", terminals: ["RX NC", "RX C"] }],
      compactContacts: true,
    },
    hinge("PT", "active", {}),
    { ...doorContact("DC2", "inactive"), keyAs: "DC", elevation: { fromCenterIn: 12 } },
    hinge("PT2", "inactive", { keyAs: "PT", elevation: { lane: 2.25 } }),
    { ...junctionBox(), byOthers: false },
  ],
  cables: [
    {
      id: "L1", code: "L1", label: "CR-310-Ryyzz", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR, fanShift: -4.5, columnShift: -3.4,
      conductors: [
        { color: "Black", to: lands("CR", "Ground") },
        { color: "Red", to: lands("CR", "+VDC") },
        { color: "White", to: lands("CR", "Data 1/Clk") },
        { color: "Green", to: lands("CR", "Data 0") },
      ],
    },
    {
      id: "L4", code: "L4", label: "LU-310-Ryyzz", home: "To Lock Power Supply", homeRoles: SUPPLY_PAIR, via: ["PT"], columnShift: -0.3,
      conductors: [
        { color: "Red", to: lands("LK", "Lock +") },
        { color: "Black", to: lands("LK", "Lock -") },
      ],
    },
    {
      id: "L2", code: "L2", label: "REX-310-Ryyzz", home: "To Access Control Panel", homeRoles: SUPPLY_PAIR, via: ["PT"], columnShift: -6.8, boxTickSide: "left",
      assembly: { dots: 54, box: 75.37, out: [131.6, 126], outDots: false },
      // Galaxy draws a two-conductor REX (Red/Black). Isaiah's rule: four conductors; the built-in REX
      // switches take no power, so White/Green carry REX and Red/Black are spare, marked as Galaxy marks spares.
      spareLabel: "Spare",
      // White/Green where Galaxy draws its REX pair, so the assembly, hinge and L4 stay at Galaxy's x.
      boxConductors: ["White", "Green", "Red", "Black"],
      boxCenter: ["White", "Green"],
      conductors: [
        { color: "White", to: lands("LK", "REX NO") },
        { color: "Green", to: lands("LK", "REX C") },
        { color: "Red", to: [], spare: true },
        { color: "Black", to: [], spare: true },
      ],
    },
    {
      id: "L2b", code: "L2", inBox: true, via: ["PT2"], boxTickSide: "left", tickSide: "right",
      // Four conductors like the upper L2 (Isaiah's REX rule): the exit device's switch takes no power, so
      // Red/Black are cut in the box over Galaxy's "Spare"; White/Green stay on the hinge pins.
      spareLabel: "Spare",
      boxConductors: ["White", "Green", "Red", "Black"],
      boxCenter: ["White", "Green"],
      conductors: [
        { color: "White", to: lands("EX2", "RX NO") },
        { color: "Green", to: lands("EX2", "RX C") },
        { color: "Red", to: [], spare: true },
        { color: "Black", to: [], spare: true },
      ],
    },
    {
      id: "L3", code: "L3", label: "DC-310-Ryyzz", home: "To Access Control Panel", tickSide: "left",
      columnOver: lands("DC", "NO", "C"),
      assembly: { tag: 166.4, fan: 173.3, dots: 213.8, box: 235.2, out: 285.8 },
      conductors: [
        { color: "Red", to: lands("DC", "NO") },
        { color: "Black", to: lands("DC2", "C") },
      ],
    },
  ],
  boxSplices: [
    { y: 126, ends: [{ cable: "L2", color: "Green" }, { cable: "L2b", color: "Green", dot: false }] },
    { y: 131.6, ends: [{ cable: "L2", color: "White" }, { cable: "L2b", color: "White", dot: false }] },
  ],
  // The contacts in series, joined on the splice row with Galaxy's one dot.
  jumpers: [{ a: { part: "DC", terminal: "C" }, b: { part: "DC2", terminal: "NO" }, atSplice: true, dots: [true, false] }],
  deviceOrder: ["CR", "LK", "EX2", "DC", "DC2"],
  layout: {
    deviceGaps: [9, 38.25, 51.75, 9],
    jbPad: [-2.25, -27],
    jbLeft: 45.5,
    stripNameGap: 2.2,
    stripClear: 0,
    columnGap: 10,
    converge: 151.9,
    convergeWords: 9.6,
    legendLeft: 12.75,
    legendFont: "calibri",
    keysAt: [257.1, 71.4],
    keysWidth: 74.4,
    keysRow: [9, 4.5],
    labelH: 40.5,
    notesAt: [34, 166.5],
    notesWidth: 228,
    notesHyphenate: true,
  },
  labelLegend: GALAXY_LEGEND,
  notes: DOOR_A1.notes,
};
