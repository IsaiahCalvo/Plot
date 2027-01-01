import type { PartSpec, TypicalSpec } from "../types.ts";
import { AMP_HOME, AV_LEGEND, NEXT, RJ45, backBox, cat6, speakerLine } from "./av-parts.ts";

/**
 * Paging Typicals the ClickUp rebuilds had to make by hand (2026-11-03):
 * V19 Bogen BDT30A bi-directional horn (Specialty Steel gap 9) and V21 Algo 8180
 * PoE IP speaker (CPC High Point gap 1). V20 and V22 (Bogen's drop-in and metal
 * box speakers) are in av-speakers-2.ts. Sizes, taps and leads are the makers'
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

/** Two screws on a speaker's own strip or Euroblock: the sheets do not name them, so they read + and -. */
const PAIR = [{ name: "+", role: "signal" as const }, { name: "-", role: "signal" as const }];

type WallSpeaker = { code: string; id?: string; label: string; /** The detail's title words when two details share a label (V25 and V26). */ subtitle?: string; keyText: string; productId: string; size: { w: number; h: number; d: number }; heightIn: number; tapWatts: number; taps: string; mount: "wall" | "outdoor"; caption: string; box: PartSpec; notes: string[]; recessed?: boolean };

function wallSpeaker(s: WallSpeaker): TypicalSpec {
  const spk: PartSpec = {
    id: "SPK", kind: "speaker", label: s.label, keyText: s.keyText, productId: s.productId, size: s.size,
    mount: { heightIn: s.heightIn, ref: "floor" }, slot: "wall", face: "both", dimension: true,
    ...(s.recessed ? { mountRole: "recessed" as const } : {}),
    terminals: PAIR, tapWatts: s.tapWatts, tapText: `Tap: ${s.tapWatts} W @ 70 V`, within: s.box.id,
  };
  return {
    code: s.code,
    title: `Paging Type ${s.code} Detail`,
    ...(s.subtitle ? { subtitle: s.subtitle } : {}),
    font: "arial",
    context: {
      kind: "av", ceilingIn: 108, plenumIn: 24,
      views: [{ mount: s.mount, caption: s.caption, widthIn: 48, parts: ["SPK", s.box.id] }],
      cableCallout: ["18/2 Speaker Cable", "thru J-hooks or 3/4\" conduit"],
    },
    parts: [spk, s.box],
    cables: [speakerLine("U1", AMP_HOME, "SPK-xx-yy")],
    avLines: [{ cable: "U1", drops: [{ part: "SPK", lands: ["+", "-"] }], end: NEXT }],
    labelLegend: AV_LEGEND,
    notes: { heading: "Notes:", paragraphs: [`1. Set the speaker's tap to the watts on the plan: ${s.taps} on a 70 V line.`, "2. Loop the speaker line in and out on the speaker's terminals.", ...s.notes.map((n, i) => `${i + 3}. ${n}`), `${s.notes.length + 3}. Speaker shall be mounted {SPK} AFF to center of device, unless otherwise noted.`] },
  };
}

/** JBL Control 126WT spec sheet: in-wall, 11 x 8.5 x 4.1 in (3.8 in behind the wall face), cutout 9.7 x 7.2 in, 70 V taps 30 / 15 / 7.5 / 3.7 W, Euroblock to 14 AWG. */
export const IN_WALL_V23 = wallSpeaker({
  code: "V23", label: "In-Wall Speaker", keyText: "JBL, 6.5 in In-Wall Speaker, 70/100 V, Control 126WT", productId: "JBL Control 126WT",
  size: { w: 8.5, h: 11, d: 4.1 }, heightIn: 90, tapWatts: 3.7, taps: "30, 15, 7.5 or 3.7 W", mount: "wall", caption: "Recessed In-Wall - Interior", recessed: true,
  box: backBox("BOX", "Single Gang Box", 72, { w: 2, h: 3, d: 2.5 }),
  notes: ["Cut the wall 9.7 x 7.2 in with JBL's template (the WB6 rough-in frame in new walls); the speaker's dogs clamp the board.", "Bring the line into the stud bay; the Euroblock takes up to 14 AWG."],
});

/** AtlasIED SHS-3T2 data sheet: 4.3 x 3.62 x 3.62 in (6.2 in on its wall mount), 70 V taps 4 / 2 / 1 / 0.5 W, 4-pole Euro connector on top, sold in pairs. */
export const HIDDEN_SPEAKER_V24 = wallSpeaker({
  code: "V24", label: "Hidden Speaker", keyText: "AtlasIED, Strategically Hidden Speaker on Wall Mount, 70/100 V, SHS-3T2", productId: "AtlasIED SHS-3T2",
  size: { w: 3.62, h: 4.3, d: 6.2 }, heightIn: 96, tapWatts: 1, taps: "4, 2, 1 or 0.5 W", mount: "wall", caption: "Surface Wall Mounted - Interior",
  box: backBox("BOX", "Single Gang Box", 96, { w: 2, h: 3, d: 2.5 }),
  notes: ["Fix the swivel wall mount over the box and aim the speaker down at the room; AtlasIED sells it in pairs (order half the count)."],
});

/** Bogen A-Series spec sheets: sealed polypropylene cabinets on a 180 degree aluminum bracket, gold-plated barrier strip, Mil-Std-810E. */
const weatherBox = backBox("BOX", "Weatherproof Box", 120, { w: 2.5, h: 4.5, d: 2.5 }, "weatherBox");
export const CABINET_A6T_V25 = wallSpeaker({
  // Both Bogen cabinets on one Sheet read as one detail drawn twice (Saddle River V8 and V9, look pass 11): the title names the size.
  code: "V25", label: "Outdoor Cabinet Speaker", subtitle: "Outdoor Cabinet Speaker, 6.5 in (Bogen A6T)", keyText: "Bogen, 6.5 in All-Weather Cabinet Speaker, 70 V, White, A6TWHT", productId: "Bogen A6T",
  size: { w: 7.125, h: 13.4375, d: 7.6875 }, heightIn: 120, tapWatts: 8, taps: "32, 16 or 8 W", mount: "outdoor", caption: "Wall Mounted - Exterior",
  box: weatherBox,
  notes: ["Fix the bracket to the wall over the box and tie a safety strap to the cabinet's brass insert.", "Exterior: 3/4\" conduit and fittings rated for wet locations."],
});
export const CABINET_A2T_V26 = wallSpeaker({
  code: "V26", label: "Outdoor Cabinet Speaker", subtitle: "Outdoor Cabinet Speaker, 5.25 in (Bogen A2T)", keyText: "Bogen, 5.25 in All-Weather Cabinet Speaker, 70 V, A2T", productId: "Bogen A2T",
  size: { w: 9, h: 8, d: 8.25 }, heightIn: 120, tapWatts: 4, taps: "16, 8 or 4 W", mount: "outdoor", caption: "Wall Mounted - Exterior",
  box: weatherBox,
  notes: ["Fix the bracket to the wall over the box and tie a safety strap to the cabinet's brass insert.", "Exterior: 3/4\" conduit and fittings rated for wet locations."],
});

/**
 * Bogen (NEAR) S5T owner's guide, Technical Specifications (read 2026-11-10): 5-1/4 in two-way foreground speaker,
 * 9-3/4 x 6-7/8 x 6-1/8 in (8-1/8 in deep on its bracket), 70 V taps 32 / 16 / 8 / 4 / 2 / 1 W, pressure clamp
 * terminals, its aluminum mounting bracket in the box; S5TW is white, S5TB black. Bogen prints no mounting height
 * and no weather rating: it hangs at Plot's interior wall speaker height (Saddle River's two, Nov 10 content check).
 */
export const FOREGROUND_S5T_V27 = wallSpeaker({
  code: "V27", label: "Foreground Speaker", keyText: "Bogen, 5.25 in Foreground Speaker on Wall Bracket, 70 V, S5T", productId: "Bogen S5T",
  size: { w: 6.875, h: 9.75, d: 8.125 }, heightIn: 96, tapWatts: 1, taps: "32, 16, 8, 4, 2 or 1 W", mount: "wall", caption: "Surface Wall Mounted - Interior",
  box: backBox("BOX", "Single Gang Box", 96, { w: 2, h: 3, d: 2.5 }),
  notes: ["Fix the speaker's own bracket to the wall over the box and aim the speaker at the room; Bogen sells a safety cable, CK10, as an option.", "The line lands on the speaker's pressure clamp terminals."],
});

/**
 * Verkada BZ11 network horn speaker (BZ11 datasheet: 7.8 H x 10.8 W x 11.3 L in, 4.4 lb, IP66, 115 dB at 1 W / 1 m,
 * PoE+ 802.3at, 25.5 W; quick start guide: RJ45 inside, through its cable gland, CAT5/6 of 5-6.5 mm, on its own
 * angle bracket, aimed down so water cannot sit in the horn). Trenton Cadwalader and CHS (hub jobs 68, 69), Bunge
 * (job 83, six voice-down horns): a Block with no Typical warned no back box, voltage or label.
 */
const VERKADA_BZ11: PartSpec = {
  id: "HRN",
  kind: "horn",
  label: "Horn Speaker",
  keyText: "Verkada, Network Horn Speaker, PoE+ (802.3at), IP66, on its Mount Bracket, BZ11",
  productId: "Verkada BZ11",
  stencil: { model: "verkada/BZ11", view: "side" },
  size: { w: 11.3, h: 7.8, d: 10.8 },
  mount: { heightIn: 144, ref: "floor" },
  slot: "wall",
  face: "both",
  dimension: true,
  poe: { class: 4, watts: 25.5 },
  terminals: [RJ45],
};

export const HORN_BZ11_V31: TypicalSpec = {
  code: "V31",
  title: "Paging Type V31 Detail",
  subtitle: "Network Horn Speaker (Verkada BZ11)",
  font: "arial",
  context: {
    kind: "av",
    ceilingIn: 108,
    plenumIn: 24,
    views: [{ mount: "outdoor", caption: "Wall Mounted - Exterior", widthIn: 48, parts: ["HRN", "BOX"] }],
    cableCallout: ["Outdoor CAT6 Cable", "thru 3/4\" conduit to the weatherproof box"],
  },
  parts: [{ ...VERKADA_BZ11, within: "BOX" }, backBox("BOX", "Weatherproof Box", 132, { w: 2.5, h: 4.5, d: 2.5 }, "weatherBox")],
  cables: [cat6("A1", "To PoE Switch", "HN-xx-yy", "HRN")],
  avLines: [{ cable: "A1", drops: [{ part: "HRN", lands: ["ETHERNET"] }] }],
  labelLegend: AV_LEGEND,
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. PoE+ (802.3at), 25.5 W, from the closet switch. No 70 V line and no tap; Verkada Command sets its audio.",
      "2. The conduit ends in a weatherproof box under the horn. Run the CAT6 (5 to 6.5 mm jacket) on through the horn's cable gland onto its inside RJ45, and tighten the gland on the jacket.",
      "3. Mount the bracket with three M5 screws (two masonry screws on concrete) and aim the horn down so water cannot collect in it.",
      "4. Horn shall be mounted {HRN} AFF to center of device, unless otherwise noted.",
    ],
  },
};
