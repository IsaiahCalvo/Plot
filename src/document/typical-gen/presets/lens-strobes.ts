import type { TypicalSpec } from "../types.ts";
import { STROBE_BOX, strobe } from "./lens-devices.ts";
import { EXP_CAB, LENS_CAB, acm8, fuseBlock, io1522 } from "./lens-parts.ts";
import { LENS_LEGEND, ROOM, boardWire, cable, fieldStrip, landed, stripRun, switchedOn } from "./lens-kit.ts";

/**
 * LENS strobes (docs/reference/lens-design.md 7, T5 and T6): X5 an interior
 * strobe on a head-end relay, X6 an exterior strobe on the LENS expansion.
 * EDC's rule: one 18/2 home run per strobe to the nearest LENS supply, never
 * daisy-chained. Tomar's yellow (sync) and blue (pattern) leads are capped
 * at the strobe.
 */

const STROBE_NOTES = (where: string, part: string) => [
  `1. One 18/2 (S1) home run per strobe to ${where}. Never daisy-chain strobes.`,
  "2. Cap the yellow (sync) and blue (pattern) leads at the strobe unless the district wants a pattern per event.",
  "3. Keep each run under 250 ft at 12 V; past that, check the voltage at the strobe (10.5 V or more) or use 16/2.",
  "4. Blue lens. Never clear: clear means fire. Not a fire alarm notification appliance; never on an FACP circuit.",
  `5. Strobe shall be mounted {${part}} AFF to center of device, unless otherwise noted.`,
];

const x5Run = stripRun({
  strip: "TS",
  cable: cable("S1", "S1", ["Red", "Black"], { label: "ST-I-xx-yy" }),
  device: { part: "STB", lands: ["+", "-"] },
  routes: [["IO2", "1NO"], ["FB", "V3-"]],
});
const x5Feed = boardWire("F12", ["Red"], ["FB", ["V3+"]], ["IO2", ["1C"]]);

export const LENS_X5: TypicalSpec = landed({
  code: "X5",
  title: "LENS Type X5 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Surface Wall Mounted - Interior", widthIn: 48 }], cableCallout: ["18/2 Cable (S1)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["STB", "TS", "IO2", "FB"],
  parts: [strobe(false), STROBE_BOX(false), LENS_CAB, fieldStrip("TS", 2), io1522("IO2", "Reset and Strobes", ["1C", "1NO"]), fuseBlock([3])],
  cables: [...x5Run.cables, x5Feed.cable],
  avLines: [...x5Run.avLines, x5Feed.line],
  labelLegend: LENS_LEGEND,
  operation: { heading: "Strobe Operation", paragraphs: ["Lockdown, Evacuate, Shelter in Place and Strobes On close relay 1 of the \"Reset and Strobes\" module, which switches fused 12 V to the strobe. Reset opens it."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      ...STROBE_NOTES("the LENS IP head end", "STB"),
      "6. A RECT-37 draws 0.79 A flashing (Tomar). Relay 1 and its D-1384 fuse carry 3 A: three strobes at most. The head end's 4 A supply also feeds the I/O modules and the dialer, so it takes two strobes at 80%; more go on a LENS expansion (Type X6).",
    ],
  },
  circuitExceptions: [switchedOn("STB", "+", "The strobe")],
});

const x6Run = stripRun({
  strip: "TS",
  cable: cable("S1", "S1", ["Red", "Black"], { label: "ST-E-xx-yy" }),
  device: { part: "STB", lands: ["+", "-"] },
  routes: [["ACM", "OUT1+"], ["ACM", "OUT1-"]],
});

export const LENS_X6: TypicalSpec = landed({
  code: "X6",
  title: "LENS Type X6 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [{ mount: "outdoor", caption: "Surface Wall Mounted - Exterior, Over Entrance", widthIn: 60 }], cableCallout: ["18/2 Cable (S1)", "in raceway, wet rated"] },
  deviceOrder: ["STB", "TS", "ACM", "IO2"],
  parts: [strobe(true), STROBE_BOX(true), EXP_CAB, fieldStrip("TS", 2, "EXPC"), acm8([1]), LENS_CAB, io1522("IO2", "Reset and Strobes", ["2C", "2NO"])],
  cables: [...x6Run.cables, cable("TRG", "E1", ["Red", "Black"], { label: "EXP-xx-yy" })],
  avLines: [...x6Run.avLines, { cable: "TRG", from: { part: "IO2", lands: ["2C", "2NO"] }, drops: [{ part: "ACM", lands: ["CTRL+", "CTRL-"] }] }],
  labelLegend: LENS_LEGEND,
  operation: { heading: "Strobe Operation", paragraphs: ["Relay 2 of the head end's \"Reset and Strobes\" module closes the ACM8's Control input; every ACM8 output then powers its strobes until Reset."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      ...STROBE_NOTES("the LENS expansion", "STB"),
      "6. Set each ACM8 output used for strobes to fail-secure (power on when triggered). Each output takes 2.5 A (three RECT-37 at 0.79 A), the AL1012ULXB 10 A: keep the strobes at 80% (8 A), ten RECT-37, or less.",
      "7. Exterior strobes: outdoor rated with the bezel, wet-rated cable in raceway.",
    ],
  },
});

/**
 * The two other pairings (Rutgers Prep gap 8): an exterior strobe on a head-end relay (X13) and an interior strobe
 * on the expansion (X14). Same wiring as X5 and X6; the strobe, its box and the mounting picture swap.
 */
const x13Run = stripRun({
  strip: "TS",
  cable: cable("S1", "S1", ["Red", "Black"], { label: "ST-E-xx-yy" }),
  device: { part: "STB", lands: ["+", "-"] },
  routes: [["IO2", "1NO"], ["FB", "V3-"]],
});
const x13Feed = boardWire("F12", ["Red"], ["FB", ["V3+"]], ["IO2", ["1C"]]);

export const LENS_X13: TypicalSpec = landed({
  code: "X13",
  title: "LENS Type X13 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [{ mount: "outdoor", caption: "Surface Wall Mounted - Exterior, Over Entrance", widthIn: 60 }], cableCallout: ["18/2 Cable (S1)", "in raceway, wet rated"] },
  deviceOrder: ["STB", "TS", "IO2", "FB"],
  parts: [strobe(true), STROBE_BOX(true), LENS_CAB, fieldStrip("TS", 2), io1522("IO2", "Reset and Strobes", ["1C", "1NO"]), fuseBlock([3])],
  cables: [...x13Run.cables, x13Feed.cable],
  avLines: [...x13Run.avLines, x13Feed.line],
  labelLegend: LENS_LEGEND,
  operation: LENS_X5.operation,
  notes: {
    heading: "Notes:",
    paragraphs: [
      ...STROBE_NOTES("the LENS IP head end", "STB"),
      "6. A RECT-37 draws 0.79 A flashing (Tomar). Relay 1 and its D-1384 fuse carry 3 A: three strobes at most. The head end's 4 A supply also feeds the I/O modules and the dialer, so it takes two strobes at 80%; more go on a LENS expansion (Type X6 or X14).",
      "7. Exterior strobes: outdoor rated with the bezel, wet-rated cable in raceway.",
    ],
  },
  circuitExceptions: [switchedOn("STB", "+", "The strobe")],
});

const x14Run = stripRun({
  strip: "TS",
  cable: cable("S1", "S1", ["Red", "Black"], { label: "ST-I-xx-yy" }),
  device: { part: "STB", lands: ["+", "-"] },
  routes: [["ACM", "OUT1+"], ["ACM", "OUT1-"]],
});

export const LENS_X14: TypicalSpec = landed({
  code: "X14",
  title: "LENS Type X14 Detail",
  font: "arial",
  context: { kind: "av", ...ROOM, views: [{ mount: "wall", caption: "Surface Wall Mounted - Interior", widthIn: 48 }], cableCallout: ["18/2 Cable (S1)", "thru J-hooks or 3/4\" conduit"] },
  deviceOrder: ["STB", "TS", "ACM", "IO2"],
  parts: [strobe(false), STROBE_BOX(false), EXP_CAB, fieldStrip("TS", 2, "EXPC"), acm8([1]), LENS_CAB, io1522("IO2", "Reset and Strobes", ["2C", "2NO"])],
  cables: [...x14Run.cables, cable("TRG", "E1", ["Red", "Black"], { label: "EXP-xx-yy" })],
  avLines: [...x14Run.avLines, { cable: "TRG", from: { part: "IO2", lands: ["2C", "2NO"] }, drops: [{ part: "ACM", lands: ["CTRL+", "CTRL-"] }] }],
  labelLegend: LENS_LEGEND,
  operation: LENS_X6.operation,
  notes: {
    heading: "Notes:",
    paragraphs: [
      ...STROBE_NOTES("the LENS expansion", "STB"),
      "6. Set each ACM8 output used for strobes to fail-secure (power on when triggered). Each output takes 2.5 A (three RECT-37 at 0.79 A), the AL1012ULXB 10 A: keep the strobes at 80% (8 A), ten RECT-37, or less.",
    ],
  },
});
