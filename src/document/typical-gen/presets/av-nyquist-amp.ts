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

const zone = (n: 1 | 2) => ({ id: `Z${n}`, code: "U1", label: `ZN-yy-0${n}`, home: `To Zone ${n} Speakers`, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] });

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

/**
 * V18 with its four outputs drawn, for an amplifier whose Zone field lists three or four zones (blind test 2, job 08
 * bug 1: `closet amps` put three and four 25 V zones on one NQ-A4060-G2, and the two-line V18 left two zones with no
 * line). Bogen's NQ-A G2 install manual, step 5: the outputs are "A +/−, B +/−, C +/− and D +/−"; a 25 V zone lands on
 * one output, and a bridged 70 V zone lands across A+ and B− (or C+ and D−). EDC's OWNCS riser lands its zones so
 * (Nyquist PA Rev G, p.6: "AMP 1 A+/A-" to "D+/D-", "AMP 2 A+/B- BRIDGED").
 */
const OUT = ["A", "B", "C", "D"] as const;

const AMP_FOUR: PartSpec = {
  ...AMP,
  nameLines: ["Nyquist Amplifier, 4 x 60 W at 25 V", "(Bogen NQ-A4060-G2)"],
  keyText: "Bogen, Nyquist Amplifier, 4 x 60 W at 25 V or 2 x 120 W Bridged, 120 VAC, NQ-A4060-G2",
  terminals: [
    ...OUT.flatMap((o, at) => [
      { name: `${o}+`, text: `${o} +`, role: "signal" as const, ...(at === 0 ? { strip: "OUTPUTS" } : {}) },
      { name: `${o}-`, text: `${o} −`, role: "signal" as const },
    ]),
    ...AMP.terminals.filter((t) => t.name === "ETH" || t.name === "AC"),
  ],
};

const fourZone = (at: number) => ({
  id: `Z${at + 1}`, code: "U1", label: `ZN-yy-0${at + 1}`, home: `To Zone ${at + 1} Speakers`,
  conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }],
});

export const NQ_AMP_V18_FOUR: TypicalSpec = {
  ...NQ_AMP_V18,
  parts: [AMP_FOUR, NQ_RACK],
  cables: [NQ_AMP_V18.cables[0]!, ...OUT.map((_, at) => fourZone(at)), NQ_AMP_V18.cables[NQ_AMP_V18.cables.length - 1]!],
  avLines: [
    NQ_AMP_V18.avLines![0]!,
    ...OUT.map((o, at) => ({ cable: `Z${at + 1}`, from: { part: "AMP", lands: [`${o}+`, `${o}-`] }, drops: [] })),
    NQ_AMP_V18.avLines![NQ_AMP_V18.avLines!.length - 1]!,
  ],
  notes: {
    heading: "Notes:",
    paragraphs: [
      NQ_AMP_V18.notes!.paragraphs[0]!,
      "2. A 25 V zone takes one output, A, B, C or D. A 70 V zone runs bridged across A+ and B− (or C+ and D−) and takes both outputs of that pair. Keep each zone's speaker taps at 80% of its channel's watts or less.",
      NQ_AMP_V18.notes!.paragraphs[2]!,
      NQ_AMP_V18.notes!.paragraphs[3]!,
    ],
  },
};
