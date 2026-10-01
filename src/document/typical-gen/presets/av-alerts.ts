import type { PartSpec, TypicalSpec } from "../types.ts";
import { AV_LEGEND, backBox, cat6 } from "./av-parts.ts";

/**
 * Alerting devices: S4 siren (24 VDC, switched by a paging relay), S5 strobe
 * (Algo 8128, PoE) and S6 speaker-strobe (Algo 8186 horn over an Algo 8128).
 * Strobe lens heights follow NFPA 72 (80–96 in AFF); horns keep their bottom
 * at 80 in or more (ADA 307.2).
 */

/** NFPA 72 18.5.5: wall strobe lens 80–96 in AFF (ada-and-heights.md). */
export const NFPA_STROBE = { minIn: 80, maxIn: 96, rule: "NFPA 72 wall strobe lens height" };

const SIREN: PartSpec = {
  id: "SIR",
  kind: "siren",
  label: "Siren, 24 VDC",
  productId: "24 VDC electronic siren (placeholder, by others)",
  byOthers: true,
  size: { w: 5, h: 5, d: 3.5 },
  mount: { heightIn: 96, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  terminals: [{ name: "+" }, { name: "-", text: "−" }],
};

const PAGING = { ceilingIn: 108, plenumIn: 24 } as const;

export const SIREN_S4: TypicalSpec = {
  code: "S4",
  title: "Paging Type S4 Siren Detail",
  font: "arial",
  context: {
    kind: "av",
    ...PAGING,
    views: [{ mount: "wall", caption: "Wall Mounted", widthIn: 48 }],
    cableCallout: ["18/2 Cable", "to ceiling"],
  },
  parts: [SIREN, backBox("BOX", "4 in Square Box", 96)],
  cables: [{
    id: "P3", code: "P3", label: "SIR-xx-yy", home: "To 24 VDC Supply thru Paging Relay",
    conductors: [{ color: "Red", to: [{ part: "SIR", terminal: "+" }] }, { color: "Black", to: [{ part: "SIR", terminal: "-" }] }],
  }],
  avLines: [{ cable: "P3", drops: [{ part: "SIR", lands: ["+", "-"] }] }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "The paging relay switches +24 VDC to the siren: the supply's + goes to the relay common, the relay's normally open contact to Red. Bogen's UTI1 AUX contact and the Nyquist speaker relay are each rated 2 A at 30 VDC; keep the siren's current under the relay rating.",
      "Size the 18/2 run for voltage drop at the siren's current. The siren is a paging alert, not a fire alarm appliance.",
    ],
  },
};

const STROBE: PartSpec = {
  id: "STB",
  kind: "strobe",
  label: "IP Strobe",
  keyText: "Algo, SIP Strobe Light, PoE, 8128",
  productId: "Algo 8128",
  size: { w: 4.8, h: 4.8, d: 3 },
  mount: { heightIn: 86, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  codeBand: NFPA_STROBE,
  terminals: [],
  internals: [{ kind: "jack", terminals: [] }],
};

export const STROBE_S5: TypicalSpec = {
  code: "S5",
  title: "Paging Type S5 Strobe Detail",
  font: "arial",
  context: { kind: "av", ...PAGING, views: [{ mount: "wall", caption: "Wall Mounted", widthIn: 48 }], cableCallout: ["CAT6 Cable", "to ceiling"] },
  parts: [STROBE, backBox("BOX", "Double-Gang Box", 86, { w: 4, h: 4, d: 2.5 })],
  cables: [cat6("A1", "To PoE Switch (By Others)", "STB-xx-yy", "STB")],
  avLines: [{ cable: "A1", drops: [{ part: "STB", lands: [] }] }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "Lens 80 in to 96 in AFF (NFPA 72 wall strobe height). Algo's bracket fits a single or double gang box.",
      "PoE 802.3af Class 0: budget 15.4 W at the switch port. The strobe flashes on the alert pages set in the paging system; it does not replace a fire alarm strobe.",
    ],
  },
};

const HORN_8186: PartSpec = {
  id: "HRN",
  kind: "horn",
  label: "IP Horn Speaker",
  keyText: "Algo, SIP Horn Speaker, PoE, 8186",
  productId: "Algo 8186",
  size: { w: 11, h: 6.6, d: 10.5 },
  mount: { heightIn: 98, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  terminals: [],
  internals: [{ kind: "jack", terminals: [] }],
};

export const SPEAKER_STROBE_S6: TypicalSpec = {
  code: "S6",
  title: "Paging Type S6 Speaker-Strobe Detail",
  font: "arial",
  context: { kind: "av", ...PAGING, views: [{ mount: "wall", caption: "Wall Mounted", widthIn: 48 }], cableCallout: ["CAT6 Cables (2)", "to ceiling"] },
  parts: [
    HORN_8186,
    { ...STROBE, mount: { heightIn: 84, ref: "floor" } },
    backBox("HBOX", "Double-Gang Box", 98, { w: 4, h: 4, d: 2.5 }),
    backBox("SBOX", "Double-Gang Box", 84, { w: 4, h: 4, d: 2.5 }),
  ],
  cables: [cat6("A1", "To PoE Switch (By Others)", "HRN-xx-yy", "HRN"), cat6("A2", "To PoE Switch (By Others)", "STB-xx-yy", "STB")],
  avLines: [{ cable: "A1", drops: [{ part: "HRN", lands: [] }] }, { cable: "A2", drops: [{ part: "STB", lands: [] }] }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "Horn above, strobe below on one centre line: the strobe lens 80–96 in AFF (NFPA 72); the horn sticks out 10 1/2 in, so its bottom stays at or above 80 in (ADA 307.2).",
      "Two PoE 802.3af Class 0 ports: 15.4 W each at the switch. Each device registers to the paging system on its own.",
    ],
  },
};
