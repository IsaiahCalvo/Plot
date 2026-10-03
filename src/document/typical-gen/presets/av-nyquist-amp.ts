import type { PartSpec, TypicalSpec } from "../types.ts";
import { NQ_RACK, nqAmp } from "./av-nyquist-parts.ts";

/**
 * V18: a Nyquist amplifier as its own Device (the AMP Block), for an
 * amplifier that sits away from the V17 head end: an IDF closer to its
 * zones, or a second amplifier past V17's two zones. The same Bogen
 * NQ-A4060-G2 V17 uses (2 x 120 W at 70 V bridged, 2U, RJ45, line cord;
 * spec sheet 740-00153C, docs/reference/paging-design.md 4a), in its own 10U
 * wall cabinet, on the school's network by CAT6 (A1), each channel on one
 * existing 70 V zone (U1, Type V11). Ruling 2026-10-03 in
 * docs/spec/v2/typicals-decisions.md.
 */

const AMP: PartSpec = {
  ...nqAmp(false),
  keyText: "Bogen, Nyquist Amplifier, 2 x 120 W at 70 V, 120 VAC, NQ-A4060-G2",
  terminals: nqAmp(false).terminals.map((t) => (t.name === "AC" ? { ...t, text: "Line Cord, 120 VAC" } : t)),
  mount: { heightIn: 54, ref: "floor" },
};

const RACK_LAYOUT = [
  [{ words: "1U Vent Panel", w: 19, h: 1.75 }],
  [{ part: "AMP", words: "NQ-A4060-G2", w: 19, h: 3.5 }],
  [{ words: "1U Vent Panel", w: 19, h: 1.75 }],
  [{ words: "Space for a Second Amplifier", w: 19, h: 3.5 }],
];

const zone = (n: 1 | 2) => ({ id: `Z${n}`, code: "U1", label: `ZN-yy-0${n}`, home: `To Zone ${n} Speakers (Type V11)`, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] });

export const NQ_AMP_V18: TypicalSpec = {
  code: "V18",
  title: "Paging Type V18 Detail",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "cabinet", caption: "Amplifier Wall Cabinet (10U) - Front Elevation, Door Removed", widthIn: 60, parts: ["RACK"], layout: RACK_LAYOUT }] },
  deviceOrder: ["AMP"],
  parts: [AMP, NQ_RACK],
  cables: [
    { id: "NET", code: "A1", label: "AMP-yy-zz", home: "To Paging Switch in Head End Cabinet (Type V17)", plugTo: "AMP", conductors: [] },
    zone(1),
    zone(2),
    { id: "AC", code: "", home: "To 120 VAC Receptacle or UPS (By Others)", plugTo: "AMP:AC", conductors: [] },
  ],
  avLines: [
    { cable: "NET", drops: [{ part: "AMP", lands: ["ETH"] }] },
    { cable: "Z1", from: { part: "AMP", lands: ["CH1+", "CH1-"] }, drops: [] },
    { cable: "Z2", from: { part: "AMP", lands: ["CH2+", "CH2-"] }, drops: [] },
    { cable: "AC", drops: [{ part: "AMP", lands: ["AC"] }] },
  ],
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Port or Zone Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. The Nyquist system controller (Type V17) finds the amplifier on the network; one CAT6 (A1) to the TL-SG1016PE switch in the head end cabinet carries its audio and control.",
      "2. Bridged: one channel per existing 70 V zone, CH 1 and CH 2. Keep each zone's speaker taps at 80% of 120 W or less (96 W).",
      "3. Keep 1U of open space above and below the amplifier for air.",
      "4. Plug the line cord into a UPS receptacle. Keep 70 V lines out of any cable or sheath with phone or data pairs.",
    ],
  },
};
