import type { PartSpec, TypicalSpec } from "../types.ts";
import { AV_LEGEND, BACK_CAN, SUPPORT_RAILS, TILE_BRIDGE, backBox, cat6 } from "./av-parts.ts";

/**
 * Bogen Nyquist IP paging: S7 IP ceiling speaker (PoE, its own amplifier, no
 * 70 V line) and S8 call switch (NQ-E7020) on the CAN bus of a Nyquist wall
 * speaker. Terminal words are Bogen's (bogen.md).
 */

const NQ_CEILING: PartSpec = {
  id: "SPK",
  kind: "speaker",
  label: "IP Ceiling Speaker",
  keyText: "Bogen Nyquist, IP Ceiling Speaker with Talkback, NQ-S1810CT-G3",
  productId: "Bogen NQ-S1810CT-G3",
  size: { w: 13, h: 3.25, d: 13 },
  mount: { heightIn: 0, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: [],
  internals: [{ kind: "jack", terminals: [] }],
};

export const IP_SPEAKER_S7: TypicalSpec = {
  code: "S7",
  title: "Speaker Type S7 IP Ceiling Speaker Detail",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [
      { mount: "tile", caption: "Lay-In Tile Ceiling", parts: ["SPK", "CAN", "TB"] },
      { mount: "hardLid", caption: "Hard-Lid (Gypsum Board) Ceiling", parts: ["SPK", "CAN", "RAIL"] },
    ],
    cableCallout: ["CAT6 Cable", "thru J-hooks"],
  },
  parts: [NQ_CEILING, BACK_CAN, TILE_BRIDGE, SUPPORT_RAILS],
  cables: [cat6("A1", "To PoE Switch (By Others)", "SPK-xx-yy", "SPK")],
  avLines: [{ cable: "A1", drops: [{ part: "SPK", lands: [] }] }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "One CAT6 to a PoE 802.3af Class 3 switch port: the speaker has its own 10 W amplifier, so no 70 V line and no tap to set.",
      "Back can RE84 with the TB8 tile bridge in a lay-in ceiling; in a hard lid, the RE84 on support rails. Hang the can from the structure on its own wire (by others).",
      "The Nyquist server (C4000 or E7000) pages, rings bells and runs talkback; set the speaker's zone there.",
    ],
  },
};

const NQ_WALL: PartSpec = {
  id: "SPK",
  kind: "speaker",
  label: "IP Wall Speaker",
  keyText: "Bogen Nyquist, IP Wall Baffle Speaker with Talkback, NQ-S1810WT-G3",
  productId: "Bogen NQ-S1810WT-G3",
  size: { w: 9.2, h: 10, d: 5.2 },
  mount: { heightIn: 90, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  // The pluggable CAN block (bogen.md). Order on the drawing, not a pin order.
  terminals: [{ name: "CAN_H" }, { name: "CAN_L" }, { name: "5V" }, { name: "GND" }],
  internals: [{ kind: "jack", terminals: [] }],
};

const CALL_SWITCH: PartSpec = {
  id: "CS",
  kind: "callSwitch",
  label: "Call Switch",
  keyText: "Bogen Nyquist, Digital Call Switch, NQ-E7020",
  productId: "Bogen NQ-E7020",
  size: { w: 1.54, h: 4.2, d: 1.15 },
  mount: { heightIn: 44, ref: "floor" },
  slot: "wall",
  face: "both",
  operable: true,
  dimension: true,
  boxNote: "Termination ON (last switch on the bus)",
  // Back screw terminals as Bogen prints them.
  terminals: [{ name: "GND" }, { name: "CL" }, { name: "CH" }, { name: "5V" }],
};

export const CALL_SWITCH_S8: TypicalSpec = {
  code: "S8",
  title: "Paging Type S8 Call Switch Detail",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "wall", caption: "Classroom Wall", widthIn: 60 }], cableCallout: ["CAT6 Cable", "to ceiling"] },
  parts: [
    NQ_WALL,
    CALL_SWITCH,
    backBox("SBOX", "4 in Square Box", 90),
    backBox("CBOX", "Single-Gang Box", 44, { w: 2, h: 3, d: 2.5 }),
  ],
  cables: [
    cat6("A1", "To PoE Switch (By Others)", "SPK-xx-yy", "SPK"),
    {
      id: "P2", code: "P2",
      conductors: [
        { color: "Blue", to: [{ part: "SPK", terminal: "CAN_H" }, { part: "CS", terminal: "CH" }] },
        { color: "White/Blue", to: [{ part: "SPK", terminal: "CAN_L" }, { part: "CS", terminal: "CL" }] },
        { color: "Orange", to: [{ part: "SPK", terminal: "5V" }, { part: "CS", terminal: "5V" }] },
        { color: "White/Orange", to: [{ part: "SPK", terminal: "GND" }, { part: "CS", terminal: "GND" }] },
      ],
    },
  ],
  avLines: [
    { cable: "A1", drops: [{ part: "SPK", lands: [] }] },
    { cable: "P2", from: { part: "SPK", lands: ["CAN_H", "CAN_L", "5V", "GND"] }, drops: [{ part: "CS", lands: ["CH", "CL", "5V", "GND"] }] },
  ],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "CAN_H to CH and CAN_L to CL on one twisted pair of the Cat5e (P2); 5V and GND on another pair. 24 AWG solid copper, never copper-clad aluminum; length per Bogen's voltage drop chart.",
      "Termination: the last call switch on the bus has its termination switch ON (Bogen's end-of-line; no resistor to fit). Switches between have it OFF.",
      "Call switch: top of the plate 48 in AFF max (ADA 308); 44 in to center shown. Speaker: 5.2 in deep, bottom at or above 80 in AFF in a corridor (ADA 307.2).",
      "The speaker takes PoE 802.3af Class 3 and powers the call switch (5 VDC, 15 mA) over the CAN bus.",
    ],
  },
};
