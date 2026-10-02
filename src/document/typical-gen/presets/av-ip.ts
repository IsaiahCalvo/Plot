import type { PartSpec, TypicalSpec } from "../types.ts";
import { AV_LEGEND, BACK_CAN, RJ45, SUPPORT_RAILS, SUPPORT_WIRES, TILE_BRIDGE, backBox, cat6 } from "./av-parts.ts";

/**
 * Bogen Nyquist IP paging: V7 IP ceiling speaker (PoE, its own amplifier, no
 * 70 V line) and V8 call switch (NQ-E7020) on the CAN bus of a Nyquist wall
 * speaker. Each PoE home run lands on a Telecom Outlet in the device's box
 * and a CAT6 patch cord runs to the device (SE-011 N1). Terminal words are
 * Bogen's (bogen.md).
 */

const NQ_CEILING: PartSpec = {
  id: "SPK",
  kind: "speaker",
  label: "IP Ceiling Speaker",
  keyText: "Bogen Nyquist, IP Ceiling Speaker with Talkback, NQ-S1810CT-T1",
  productId: "Bogen NQ-S1810CT-T1",
  size: { w: 13, h: 3.25, d: 13 },
  mount: { heightIn: 0, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: [RJ45],
  within: "JB",
};

/** The box above the ceiling that holds the telecom outlet (SEC-O01 N1's "Junction Box"); not drawn in the sections. */
const JB: PartSpec = {
  id: "JB", kind: "mountKit", label: "Junction Box", productId: "Junction box (by others)", byOthers: true, keyed: false, role: "remote",
  size: { w: 4, h: 2.125, d: 4 }, mount: { heightIn: -6, ref: "ceiling" }, slot: "ceiling", face: "both", terminals: [],
};

export const IP_SPEAKER_V7: TypicalSpec = {
  code: "V7",
  title: "Paging Type V7 Detail",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [
      { mount: "tile", caption: "Recessed Ceiling Mounted - Lay-In Tile", parts: ["SPK", "CAN", "TB", "WIRE"] },
      { mount: "hardLid", caption: "Recessed Ceiling Mounted - Gypsum Board", parts: ["SPK", "CAN", "RAIL", "WIRE"] },
    ],
    cableCallout: ["CAT6 Cable", "thru J-hooks or 3/4\" conduit"],
  },
  parts: [NQ_CEILING, BACK_CAN, TILE_BRIDGE, SUPPORT_RAILS, SUPPORT_WIRES, JB],
  cables: [cat6("A1", "To PoE Switch (By Others)", "SPK-xx-yy", "SPK")],
  avLines: [{ cable: "A1", drops: [{ part: "SPK", lands: ["ETHERNET"] }], outlet: true }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set the speaker's zone in the Nyquist server. No 70 V line and no tap.",
      "2. Hang the back can from structure on its own support wires (by others), independent of the ceiling.",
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
  // The network jack, then the pluggable CAN block as the Nyquist module prints it (NQ-S1810CT-T1 guide, Figure 3: "CAN 2.0  5V CANH CANL GND").
  // The module's 5V and GND feed the call switches on the bus.
  terminals: [RJ45, { name: "5V", role: "source+" }, { name: "CANH", role: "signal" }, { name: "CANL", role: "signal" }, { name: "GND", role: "source-" }],
  within: "SBOX",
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
  // Back screw terminals as Bogen prints them (NQ-E7020 Application Manual, 740-00075B: "four screw-terminal connections (GND, CL, CH, 5V)").
  terminals: [{ name: "GND", role: "power-" }, { name: "CL", role: "signal" }, { name: "CH", role: "signal" }, { name: "5V", role: "power+" }],
  within: "CBOX",
};

export const CALL_SWITCH_V8: TypicalSpec = {
  code: "V8",
  title: "Paging Type V8 Detail",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "wall", caption: "Recessed Wall Mounted - Interior", widthIn: 60 }], cableCallout: ["CAT6 Cable", "thru J-hooks or 3/4\" conduit"] },
  parts: [
    NQ_WALL,
    CALL_SWITCH,
    backBox("SBOX", "4\" Square Box", 90),
    backBox("CBOX", "Single Gang Box", 44, { w: 2, h: 3, d: 2.5 }),
  ],
  cables: [
    cat6("A1", "To PoE Switch (By Others)", "SPK-xx-yy", "SPK"),
    {
      id: "U2", code: "U2", label: "CS-xx-yy",
      conductors: [
        { color: "Blue", to: [] },
        { color: "White/Blue", to: [] },
        { color: "Orange", to: [] },
        { color: "White/Orange", to: [] },
      ],
    },
  ],
  avLines: [
    { cable: "A1", drops: [{ part: "SPK", lands: ["ETHERNET"] }], outlet: true },
    { cable: "U2", from: { part: "SPK", lands: ["CANH", "CANL", "5V", "GND"] }, drops: [{ part: "CS", lands: ["CH", "CL", "5V", "GND"] }] },
  ],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. CANH to CH and CANL to CL on one twisted pair; 5V and GND on another. 24 AWG solid copper.",
      "2. Termination switch ON at the last call switch on the bus, OFF at the others.",
      "3. Speaker shall be mounted {SPK} and call switch {CS} AFF to center of device, unless otherwise noted.",
    ],
  },
};
