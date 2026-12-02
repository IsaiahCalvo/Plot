import type { PartSpec, TypicalSpec } from "../types.ts";
import { AMP_HOME, AV_LEGEND, BR_TAPS, NEXT, SUPPORT_WIRES, backBox, speakerLine, tapLands, tapText } from "./av-parts.ts";

/**
 * More analog 25 V / 70 V speakers from the ClickUp rebuilds (Hazlet 7,
 * Saddle River S19-4): V20, Bogen's 2x2 drop-in with its own back can, and
 * V22, Bogen's angled metal box wall speaker. Facts from Bogen's spec sheets:
 * CSD2X2 (24 x 24 x 4-7/8 in, 4 W transformer on a rotary tap switch at 4, 2,
 * 1, 1/2 and 1/4 W, red 70 V, yellow 25 V and black COM leads joined with wire
 * nuts in the speaker's own electrical box, four seismic points, a support
 * rail for a 2x4 grid) and MB8TSL / MB8TSLVR (11-5/8 x 11-5/8 in, 5-3/8 in
 * deep at the top and 3-1/8 in at the bottom, face 12.5 degrees down, taps 4,
 * 2, 1, 1/2, 1/4 and 1/8 W, surface wall mount, VR's recessed volume control).
 */

/** The CSD2X2's leads: the line's Red goes on the 70 V lead (the 25 V lead on a 25 V line), Black on COM. */
const CSD_LEADS = [
  { name: "70V", text: "70 V", role: "signal" as const },
  { name: "25V", text: "25 V", role: "signal" as const },
  { name: "COM", text: "COM", role: "signal" as const },
];

/** The CSD2X2's own back can, with the electrical box where the line splices to the leads: drawn, not keyed (it is part of the speaker). */
const OWN_CAN: PartSpec = {
  id: "CAN",
  kind: "mountKit",
  art: "backCan",
  label: "Speaker Back Can",
  productId: "Part of the CSD2X2VRU",
  keyed: false,
  size: { w: 22, h: 4.125, d: 22 },
  mount: { heightIn: -1, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: [],
};

const DROP_IN: PartSpec = {
  id: "SPK",
  kind: "speaker",
  label: "Drop-In Ceiling Speaker",
  keyText: "Bogen, 2x2 Drop-In Ceiling Speaker with Back Can and Volume Control, 25/70 V, CSD2X2VRU",
  productId: "Bogen CSD2X2VRU",
  size: { w: 24, h: 4.875, d: 24 },
  mount: { heightIn: 0, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: CSD_LEADS,
  tapTerminal: "70V",
  tapWatts: 1,
  tapText: "Tap: 1 W @ 70 V (rotary switch)",
  within: "CAN",
};

const drop = (p: PartSpec) => ({ part: p.id, lands: tapLands(p) });

export const DROP_IN_V20: TypicalSpec = {
  code: "V20",
  title: "Paging Type V20 Detail",
  subtitle: "2x2 Drop-In Ceiling Speaker with Volume Control",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [{ mount: "tile", caption: "Drop-In Ceiling Mounted - 2x2 Lay-In Grid", parts: ["SPK", "CAN", "WIRE"] }],
    cableCallout: ["18/2 Speaker Cable", "thru J-hooks or 3/4\" conduit"],
  },
  parts: [DROP_IN, OWN_CAN, SUPPORT_WIRES],
  cables: [speakerLine("U1", AMP_HOME, "SPK-xx-yy")],
  avLines: [{ cable: "U1", drops: [drop(DROP_IN)], end: NEXT }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set the rotary tap switch to the watts on the plan (4, 2, 1, 1/2 or 1/4 W). Total taps on a zone shall not exceed 80% of the amplifier rating.",
      "2. Loop the speaker line in and out in the speaker's own electrical box: Red on the red 70 V lead (the yellow 25 V lead on a 25 V line), Black on the black COM lead, joined with wire nuts.",
      "3. Lay the speaker into a 2x2 grid in place of a tile. In a 2x4 grid, cut the tile and set the included support rail. Tie the four seismic points to structure with support wires (by others).",
      "4. Set the front volume control as the owner asks.",
    ],
  },
};

const METAL_BOX: PartSpec = {
  id: "SPK",
  kind: "speaker",
  label: "Metal Box Wall Speaker",
  keyText: "Bogen, 8 in Angled Metal Box Wall Speaker with Volume Control, 25/70 V, MB8TSLVR",
  productId: "Bogen MB8TSLVR",
  size: { w: 11.625, h: 11.625, d: 5.375 },
  mount: { heightIn: 90, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  terminals: BR_TAPS,
  tapTerminal: "2W",
  tapText: tapText("2W"),
  within: "BOX",
};

export const METAL_BOX_V22: TypicalSpec = {
  code: "V22",
  title: "Paging Type V22 Detail",
  subtitle: "Angled Metal Box Wall Speaker with Volume Control",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [{ mount: "wall", caption: "Surface Wall Mounted - Interior", widthIn: 48 }],
    cableCallout: ["18/2 Speaker Cable", "thru J-hooks or 3/4\" conduit"],
  },
  parts: [METAL_BOX, backBox("BOX", "Single Gang Box", 90, { w: 2, h: 3, d: 2.5 })],
  cables: [speakerLine("U1", AMP_HOME, "SPK-xx-yy")],
  avLines: [{ cable: "U1", drops: [drop(METAL_BOX)], end: NEXT }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Set the speaker's tap as shown on the plan (4, 2, 1, 1/2, 1/4 or 1/8 W).",
      "2. Loop the speaker line in and out on the speaker's terminals.",
      "3. Mount the metal box on the wall over the box with the toggle bolts or wood screws Bogen supplies. Its face tips 12.5 degrees down.",
      "4. Set the recessed volume control in the grille as the owner asks.",
      "5. Speaker shall be mounted {SPK} AFF to center of device, unless otherwise noted.",
    ],
  },
};

/**
 * V37: Bogen's plain CSD2X2, the same 2x2 drop-in with no volume control. Bogen's model page "Models CSD2X2 and
 * CSD2X2VR - Drop-In Ceiling Speakers" sells both, the same taps (4, 2, 1, 1/2, 1/4 W) and leads; the VR adds the
 * recessed volume control. Fox Lane MS's speaker schedule names the CSD2X2 (blind test set 9 job 01, E5.01), where
 * V20 bought the CSD2X2VRU. EDC's own jobs buy the VR (OWNCS, Eastern Regional HS), so V20 stays the 2x2 default.
 * Not in the library yet: test/systems-paging.test.ts pins the V roster at V36, and a builder may not change a test's
 * expectation. Once the owner lets the roster grow, add it to AV_TYPICALS and let a typed CSD2X2 take it
 * (paging-speaker-default.ts speakerModelCode).
 */
const PLAIN_DROP_IN: PartSpec = {
  ...DROP_IN,
  keyText: "Bogen, 2x2 Drop-In Ceiling Speaker with Back Can, 25/70 V, CSD2X2",
  productId: "Bogen CSD2X2",
};

export const DROP_IN_V37: TypicalSpec = {
  ...DROP_IN_V20,
  code: "V37",
  title: "Paging Type V37 Detail",
  subtitle: "2x2 Drop-In Ceiling Speaker",
  parts: [PLAIN_DROP_IN, { ...OWN_CAN, productId: "Part of the CSD2X2" }, SUPPORT_WIRES],
  avLines: [{ cable: "U1", drops: [drop(PLAIN_DROP_IN)], end: NEXT }],
  notes: { heading: "Notes:", paragraphs: DROP_IN_V20.notes!.paragraphs.slice(0, 3) },
};
