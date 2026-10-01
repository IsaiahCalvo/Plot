import type { PartSpec, TypicalSpec } from "../types.ts";
import { AMP_HOME, AV_LEGEND, BACK_CAN, NEXT, SUPPORT_RAILS, T725_TAPS, TILE_BRIDGE, backBox, ceilingSpeaker, speakerLine, tapLands } from "./av-parts.ts";

/**
 * Analog 25 V / 70 V speakers: S1 ceiling speaker (lay-in tile and hard lid),
 * S2 wall baffle, S3 horn (indoor and outdoor). Each wiring diagram draws the
 * line the way Bogen draws a parallel run: one cable, a drop to every
 * speaker, the hot on the speaker's tap and the common on COM.
 */

const SPK = ceilingSpeaker("SPK", 1);
const SPK2 = ceilingSpeaker("SPK2", 2, true);
const SPK3 = ceilingSpeaker("SPK3", 0.5, true);
const at = (p: PartSpec, i: number) => ({ part: p.id, terminal: tapLands(p)[i]! });

export const SPEAKER_S1: TypicalSpec = {
  code: "S1",
  title: "Speaker Type S1 Ceiling Speaker Detail",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [
      { mount: "tile", caption: "Lay-In Tile Ceiling", parts: ["SPK", "CAN", "TB"] },
      { mount: "hardLid", caption: "Hard-Lid (Gypsum Board) Ceiling", parts: ["SPK", "CAN", "RAIL"] },
    ],
    cableCallout: ["16/2 Speaker Cable", "thru J-hooks"],
  },
  parts: [SPK, BACK_CAN, TILE_BRIDGE, SUPPORT_RAILS, SPK2, SPK3],
  cables: [speakerLine("P1", AMP_HOME, "SPK-xx-yy", [SPK, SPK2, SPK3].map((p) => at(p, 0)), [SPK, SPK2, SPK3].map((p) => at(p, 1)))],
  avLines: [{ cable: "P1", drops: [SPK, SPK2, SPK3].map((p) => ({ part: p.id, lands: tapLands(p) })), end: NEXT }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "Speakers connect in parallel across the 70 V line: Red to the tap, Black to COM, at every speaker. Never wire speakers in series (Bogen, Series/Parallel Speaker Wiring).",
      "Set each speaker's tap to the watts on the plan (Bogen T725: 4, 2, 1, 1/2, 1/4 or 1/8 W). The same taps serve a 25 V line.",
      "Add up the taps on each zone: keep the total at or under 80% of the amplifier's rated watts, and keep each run inside Bogen's wire loss chart for its length and gauge.",
      "Hang the back can from the structure on its own support wire (by others); the tile and grid do not carry the speaker.",
      "Keep polarity the same at every speaker. Do not ground speaker lines (Bogen).",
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
  terminals: T725_TAPS,
  showAllTerminals: true,
  tapWatts: 2,
};

export const SPEAKER_S2: TypicalSpec = {
  code: "S2",
  title: "Speaker Type S2 Wall Speaker Detail",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [{ mount: "wall", caption: "Wall Mounted - Interior", widthIn: 48 }],
    cableCallout: ["16/2 Speaker Cable", "in wall to ceiling"],
  },
  parts: [WALL_SPK, backBox("BOX", "Single-Gang Box", 90, { w: 2, h: 3, d: 2.5 })],
  cables: [speakerLine("P1", AMP_HOME, "SPK-xx-yy", [at(WALL_SPK, 0)], [at(WALL_SPK, 1)])],
  avLines: [{ cable: "P1", drops: [{ part: "SPK", lands: tapLands(WALL_SPK) }], end: NEXT }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "The baffle sticks out 5 1/4 in, so in a corridor its bottom stays at or above 80 in AFF (ADA 307.2). Aim every baffle in a hall the same way; about one every 20 ft (Bogen).",
      "Parallel on the 70 V line: Red to the tap set on the plan, Black to COM. Pass the line on to the next speaker; never in series.",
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
  terminals: [{ name: "+" }, { name: "-", text: "−" }],
  tapWatts: 7.5,
};

export const HORN_S3: TypicalSpec = {
  code: "S3",
  title: "Speaker Type S3 Horn Detail",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [
      { mount: "wall", caption: "Indoor - Wall Mounted", widthIn: 48, parts: ["HRN", "BOX"] },
      { mount: "outdoor", caption: "Outdoor - Exterior Wall", widthIn: 48, parts: ["HRN", "WPB"] },
    ],
    cableCallout: ["16/2 Speaker Cable", "in 3/4\" conduit"],
  },
  parts: [
    HORN,
    { ...backBox("BOX", "4 in Square Box", 92), keyText: "4 in Square Box with Bogen HSES10 Mounting Strap" },
    { ...backBox("WPB", "Weatherproof Box", 92, { w: 4.5, h: 4.5, d: 2.5 }, "weatherBox"), keyText: "Weatherproof Box with Bogen TCSPT1 Terminal Cover" },
  ],
  cables: [speakerLine("P1", AMP_HOME, "HRN-xx-yy", [{ part: "HRN", terminal: "+" }], [{ part: "HRN", terminal: "-" }])],
  avLines: [{ cable: "P1", drops: [{ part: "HRN", lands: ["+", "-"] }], end: NEXT }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "Set the rotary selector to the watts on the plan (SPT15A at 70 V: 15, 7.5, 3.8, 1.8 or 0.9 W; at 25 V: 15, 7.5, 1.8, 0.94 or 0.46 W). Do not use the settings Bogen marks with an asterisk.",
      "The horn sticks out 9 1/4 in: its bottom stays at or above 80 in AFF wherever people walk under it (ADA 307.2).",
      "Outdoors: the SPT15A is weatherproof and all metal; land the conduit on the TCSPT1 terminal cover and leave a drip loop.",
      "Parallel on the 70 V line, the same as every speaker on the zone.",
    ],
  },
};
