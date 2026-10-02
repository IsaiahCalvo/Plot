import type { PartSpec, TypicalSpec } from "../types.ts";
import { AMP_HOME, AV_LEGEND, BACK_CAN, NEXT, BR_TAPS, SUPPORT_RAILS, SUPPORT_WIRES, TILE_BRIDGE, backBox, ceilingSpeaker, speakerLine, tapLands, tapText } from "./av-parts.ts";

/**
 * Analog 25 V / 70 V speakers: V1 ceiling speaker (lay-in tile and hard lid),
 * V2 wall baffle, V3 horn (indoor and outdoor). Each wiring diagram loops the
 * line in and out on every speaker's own screws, inside its back can or box,
 * the way Bogen's parallel drawing does: Red on the tap, Black on COM.
 */

const SPK = ceilingSpeaker("SPK", "1W");
const SPK2 = ceilingSpeaker("SPK2", "2W", true);
const SPK3 = ceilingSpeaker("SPK3", "1/2W", true);
const drops = (ps: PartSpec[]) => ps.map((p) => ({ part: p.id, lands: tapLands(p) }));

export const SPEAKER_V1: TypicalSpec = {
  code: "V1",
  title: "Paging Type V1 Detail",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [
      { mount: "tile", caption: "Recessed Ceiling Mounted - Lay-In Tile", parts: ["SPK", "CAN", "TB", "WIRE"] },
      { mount: "hardLid", caption: "Recessed Ceiling Mounted - Gypsum Board", parts: ["SPK", "CAN", "RAIL", "WIRE"] },
    ],
    cableCallout: ["16/2 Speaker Cable", "thru J-hooks or 3/4\" conduit"],
  },
  parts: [SPK, BACK_CAN, TILE_BRIDGE, SUPPORT_RAILS, SUPPORT_WIRES, SPK2, SPK3],
  cables: [speakerLine("U1", AMP_HOME, "SPK-xx-yy")],
  avLines: [{ cable: "U1", drops: drops([SPK, SPK2, SPK3]), end: NEXT }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set each speaker's tap as shown on the plan. Total taps on a zone shall not exceed 80% of the amplifier rating.",
      "2. Loop the speaker line in and out on each speaker's terminals.",
      "3. Hang the back can from structure on its own support wires (by others), independent of the ceiling.",
    ],
  },
};

const WALL_SPK: PartSpec = {
  id: "SPK",
  kind: "speaker",
  label: "Wall Baffle Speaker",
  keyText: "Bogen, 8 in Wall Baffle Speaker, 25/70 V, WBS8T725BR",
  productId: "Bogen WBS8T725BR",
  size: { w: 9.5, h: 9.5, d: 5.25 },
  mount: { heightIn: 90, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  // Bogen's A&E specification for the WBS8T725BR: terminals labeled for 4, 2, 1, 1/2, 1/4 and 1/8 watt.
  terminals: BR_TAPS,
  tapTerminal: "2W",
  tapText: tapText("2W"),
  within: "BOX",
};

export const SPEAKER_V2: TypicalSpec = {
  code: "V2",
  title: "Paging Type V2 Detail",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [{ mount: "wall", caption: "Recessed Wall Mounted - Interior", widthIn: 48 }],
    cableCallout: ["16/2 Speaker Cable", "thru J-hooks or 3/4\" conduit"],
  },
  parts: [WALL_SPK, backBox("BOX", "Single Gang Box", 90, { w: 2, h: 3, d: 2.5 })],
  cables: [speakerLine("U1", AMP_HOME, "SPK-xx-yy")],
  avLines: [{ cable: "U1", drops: drops([WALL_SPK]), end: NEXT }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set the speaker's tap as shown on the plan.",
      "2. Loop the speaker line in and out on the speaker's terminals.",
      "3. Speaker shall be mounted {SPK} AFF to center of device, unless otherwise noted.",
    ],
  },
};

const HORN: PartSpec = {
  id: "HRN",
  kind: "horn",
  label: "Horn Speaker",
  keyText: "Bogen, Reentrant Horn, 15 W, 25/70 V, SPT15A",
  productId: "Bogen SPT15A",
  size: { w: 9, h: 9, d: 9.25 },
  mount: { heightIn: 92, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  // The two screws on the SPT15A's terminal plate, as Bogen's tap sheet prints them.
  terminals: [{ name: "1", role: "signal" }, { name: "2", role: "signal" }],
  tapWatts: 7.5,
  tapText: "Tap: Position 4 (7.5 W @ 70 V)",
  within: "BOX",
};

export const HORN_V3: TypicalSpec = {
  code: "V3",
  title: "Paging Type V3 Detail",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [
      { mount: "wall", caption: "Recessed Wall Mounted - Interior", widthIn: 48, parts: ["HRN", "BOX"] },
      { mount: "outdoor", caption: "Concrete Surface Wall Mounted - Exterior", widthIn: 48, parts: ["HRN", "TCS"] },
    ],
    cableCallout: ["16/2 Speaker Cable", "thru J-hooks or 3/4\" conduit"],
  },
  parts: [
    HORN,
    { ...backBox("BOX", "4\" Square Box", 92), productId: "4 in square box with Bogen HSES10 strap" },
    // Exterior: Bogen's TCSPT1 is the horn's own terminal cover and conduit entry, so no box; the conduit lands on it.
    { ...backBox("TCS", "Bogen TCSPT1 Terminal Cover", 92, { w: 3, h: 3, d: 2 }), art: "terminalCover", byOthers: false, productId: "Bogen TCSPT1" },
  ],
  cables: [speakerLine("U1", AMP_HOME, "HRN-xx-yy")],
  avLines: [{ cable: "U1", drops: [{ part: "HRN", lands: ["1", "2"] }], end: NEXT }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set the horn's selector to the position on the plan. On a 70 V line use positions 1 to 5 only; positions 6 and 7 are for a 25 V line.",
      "2. Exterior: 3/4\" conduit and fittings rated for wet locations, into the TCSPT1 terminal cover.",
      "3. Loop the speaker line in and out on the horn's terminals.",
      "4. Horn shall be mounted {HRN} AFF to center of device, unless otherwise noted.",
    ],
  },
};
