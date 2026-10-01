import type { PartSpec, TypicalSpec } from "../types.ts";
import { AMP_HOME, AV_LEGEND, BACK_CAN, NEXT, backBox, ceilingSpeaker, speakerLine, tapLands } from "./av-parts.ts";

/**
 * V9 volume control on a 70 V line (Bogen AT35A, wired as Bogen's Speaker
 * Line Attenuator drawing: the 70V RED lead on the line, COM BLACK on the
 * common, GREEN out to the speakers' taps, spliced in the box) and V10 the
 * paging head-end in its rack: the MVP130BG SIP interface's FXS/FXO modular
 * cord onto the TPU60B's TEL screws (Bogen's "Typical Amplifier Wiring from
 * MVP130BG"), the TPU's 70 V out to the zone, and the UTI1 as the alert
 * relay: an alert contact on its tone trigger (TN, C), its AUX contact out to
 * the siren (V4). Bogen's "UTI1 to MVP130BG" drawing runs the other way (the
 * UTI1's PAGE ONLY output into the MVP130BG, analog paging out to IP), so it
 * is not the path from a SIP phone system to an amplifier.
 */

const ATTEN: PartSpec = {
  id: "AT",
  kind: "attenuator",
  label: "Volume Control",
  keyText: "Bogen, 35 W Speaker Line Attenuator, AT35A",
  productId: "Bogen AT35A",
  size: { w: 4.56, h: 4.5, d: 2 },
  // Elyon's Rock Center volume controls: 48" AFF to center (RCH A2, A3, A6, A9).
  mount: { heightIn: 48, ref: "floor" },
  slot: "wall",
  face: "both",
  operable: true,
  dimension: true,
  // Flying leads, words as Bogen's attenuator drawing prints them.
  terminals: [{ name: "70V", text: "70V", lead: "RED" }, { name: "COM", text: "COM", lead: "BLACK" }, { name: "OUT", text: "", lead: "GREEN" }],
  within: "BOX",
};

const SPK1 = { ...ceilingSpeaker("SPK1", "1W"), label: "Ceiling Speaker (Type V1)", keyed: false, role: "remote" as const };
const SPK2 = ceilingSpeaker("SPK2", "1W", true);

export { HEAD_END_V10 } from "./av-head-end.ts";

export const ATTENUATOR_V9: TypicalSpec = {
  code: "V9",
  title: "Paging Type V9 Detail",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "wall", caption: "Recessed Wall Mounted - Interior", widthIn: 48 }], cableCallout: ["16/2 Speaker Cables (2)", "thru J-hooks or 3/4\" conduit"] },
  parts: [ATTEN, backBox("BOX", "Double Gang Box", 48, { w: 4, h: 4, d: 2.5 }), SPK1, SPK2, { ...BACK_CAN, keyed: false, role: "remote" }],
  cables: [speakerLine("U1", AMP_HOME, "VC-xx-yy"), speakerLine("U1A", undefined, "SPK-xx-yy")],
  avLines: [
    { cable: "U1", drops: [{ part: "AT", lands: ["70V", "COM"] }] },
    { cable: "U1A", from: { part: "AT", lands: ["OUT", "COM"] }, drops: [SPK1, SPK2].map((p) => ({ part: p.id, lands: tapLands(p) })), end: NEXT },
  ],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Total taps of the speakers after the volume control shall not exceed 35 W.",
      "2. Splice the leads in the box. The speakers after the volume control stay in parallel.",
      "3. Volume control shall be mounted {AT} AFF to center of device, unless otherwise noted.",
    ],
  },
};

