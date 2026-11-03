import type { PartSpec, TypicalSpec } from "../types.ts";
import { AMP_HOME, AV_LEGEND, NEXT, RJ45, SUPPORT_WIRES, backBox, cat6, speakerLine } from "./av-parts.ts";

/**
 * Paging Typicals the ClickUp rebuilds had to make by hand (2026-11-03):
 * V19 Bogen BDT30A bi-directional horn (Specialty Steel gap 9), V20 Bogen
 * CSD2X2VRU 2' x 2' drop-in ceiling speaker (Fort Lee gap 2), V21 Algo 8180
 * PoE IP speaker (CPC High Point gap 1). Sizes, taps and leads are the makers'
 * own spec sheets.
 */

/**
 * Bogen BDT30A spec sheet: two 9-5/8" horns back to back, 12-1/8" deep, 7 lb, weatherproof; rotary selector
 * 30 / 15 / 7.5 / 3.7 / 1.8 W at 70 V (15 / 7.5 / 3.7 / 1.8 W at 25 V); screw terminals under the TCSPT1 cover.
 */
const BDT30A: PartSpec = {
  id: "HRN",
  kind: "horn",
  label: "Bi-Directional Horn",
  keyText: "Bogen, Bi-Directional Reentrant Horn, 30 W, 25/70 V, BDT30A",
  productId: "Bogen BDT30A",
  size: { w: 9.625, h: 9.625, d: 12.125 },
  mount: { heightIn: 144, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  // The sheet names no screws, so they read as the SPT15A's do.
  terminals: [{ name: "1", role: "signal" }, { name: "2", role: "signal" }],
  tapWatts: 30,
  tapText: "Tap: 30 W @ 70 V",
  within: "TCS",
};

export const BIDIRECTIONAL_HORN_V19: TypicalSpec = {
  code: "V19",
  title: "Paging Type V19 Detail",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [{ mount: "outdoor", caption: "Wall or Column Mounted - Interior or Exterior", widthIn: 48, parts: ["HRN", "TCS"] }],
    cableCallout: ["18/2 Speaker Cable", "thru J-hooks or 3/4\" conduit"],
  },
  parts: [
    BDT30A,
    { ...backBox("TCS", "Bogen TCSPT1 Terminal Cover", 144, { w: 3, h: 3, d: 2 }), art: "terminalCover", byOthers: false, productId: "Bogen TCSPT1", mountRole: "box" },
  ],
  cables: [speakerLine("U1", AMP_HOME, "HRN-xx-yy")],
  avLines: [{ cable: "U1", drops: [{ part: "HRN", lands: ["1", "2"] }], end: NEXT }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set the horn's selector to the watts on the plan: 30, 15, 7.5, 3.7 or 1.8 W on a 70 V line.",
      "2. Aim the two horns down the aisle. Use the BC1 beam clamp on an I-beam or the bracket's banding slots on a column.",
      "3. Exterior or wet areas: 3/4\" conduit and fittings rated for wet locations, into the TCSPT1 terminal cover.",
      "4. Loop the speaker line in and out on the horn's terminals.",
      "5. Horn shall be mounted {HRN} AFF to center of device, unless otherwise noted.",
    ],
  },
};

/**
 * Bogen CSD2X2VRU spec sheet: 24" x 24" x 4-7/8" H, 12 lb, bright white with a recessed volume control. Rotary
 * switch 4 / 2 / 1 / 0.5 / 0.25 W; leads Red 70 V, Yellow 25 V, Black COM, joined with wire nuts in its own box.
 * Drops into a 2' x 2' grid with no tile cut and no rail; four seismic tabs.
 */
const CSD2X2: PartSpec = {
  id: "SPK",
  kind: "speaker",
  label: "2' x 2' Drop-In Speaker",
  keyText: "Bogen, 2' x 2' Drop-In Ceiling Speaker with Volume Control, 25/70 V, CSD2X2VRU",
  productId: "Bogen CSD2X2VRU",
  size: { w: 24, h: 4.875, d: 24 },
  mount: { heightIn: 0, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: [{ name: "25V", role: "signal" }, { name: "70V", role: "signal" }, { name: "COM", role: "signal" }],
  tapTerminal: "70V",
  tapWatts: 1,
  tapText: "Tap: 1 W @ 70 V",
  within: "JB",
};

/** The CSD2X2's own electrical box on its back, where the line meets its leads under wire nuts; not drawn in the sections. */
const OWN_BOX: PartSpec = {
  id: "JB", kind: "mountKit", label: "Junction Box", productId: "Speaker's own electrical box (part of the CSD2X2VRU)", keyed: false, role: "remote", mountRole: "box",
  size: { w: 4, h: 2.125, d: 4 }, mount: { heightIn: -3, ref: "ceiling" }, slot: "ceiling", face: "both", terminals: [],
};

export const DROP_IN_SPEAKER_V20: TypicalSpec = {
  code: "V20",
  title: "Paging Type V20 Detail",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [{ mount: "tile", caption: "2' x 2' Drop-In - Lay-In Tile Ceiling", parts: ["SPK", "WIRE"] }],
    cableCallout: ["18/2 Speaker Cable", "thru J-hooks or 3/4\" conduit"],
  },
  parts: [CSD2X2, SUPPORT_WIRES, OWN_BOX],
  cables: [speakerLine("U1", AMP_HOME, "SPK-xx-yy")],
  avLines: [{ cable: "U1", drops: [{ part: "SPK", lands: ["70V", "COM"] }], end: NEXT }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set the speaker's rotary switch to the watts on the plan (4, 2, 1, 0.5 or 0.25 W). Use the Red (70 V) and Black (COM) leads; cap the Yellow (25 V) lead.",
      "2. Drops into a 2' x 2' grid in place of a tile, no cut. In a 2' x 4' grid, cut the tile and set the supplied rail.",
      "3. Tie the four seismic tabs to structure on their own support wires (by others).",
      "4. Loop the speaker line in and out with wire nuts in the speaker's own box.",
    ],
  },
};

/**
 * Algo 8180 guide: one RJ45 (802.3af PoE, Class 0, 12.95 W max), a dry contact relay on terminals 5 and 6, and an
 * 8 W auxiliary speaker output; hangs on its own wall bracket. 7" H x 4" W x 2.6" D.
 */
const ALGO_8180: PartSpec = {
  id: "SPK",
  kind: "speaker",
  label: "IP Speaker",
  keyText: "Algo, PoE IP Speaker and Audio Alerter, 8180",
  productId: "Algo 8180",
  size: { w: 4, h: 7, d: 2.6 },
  mount: { heightIn: 96, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  poe: { class: 0, watts: 12.95 },
  terminals: [RJ45],
  within: "BOX",
};

export const IP_SPEAKER_V21: TypicalSpec = {
  code: "V21",
  title: "Paging Type V21 Detail",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [{ mount: "wall", caption: "Wall Mounted - Interior", widthIn: 48, parts: ["SPK", "BOX"] }],
    cableCallout: ["CAT6 Cable", "thru J-hooks or 3/4\" conduit"],
  },
  parts: [ALGO_8180, backBox("BOX", "Single Gang Box", 96, { w: 2.25, h: 4, d: 2.125 })],
  cables: [cat6("A1", "To PoE Switch", "IPS-xx-yy", "SPK")],
  avLines: [{ cable: "A1", drops: [{ part: "SPK", lands: ["ETHERNET"] }], outlet: true }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. 802.3af PoE (Class 0, 12.95 W). No 70 V line and no tap; set the page group in the speaker's web page.",
      "2. Hang the speaker on its wall bracket over the box.",
      "3. Speaker shall be mounted {SPK} AFF to center of device, unless otherwise noted.",
    ],
  },
};
