import type { AvLine, CableSpec, TypicalSpec } from "../types.ts";
import { AMP_1300, BACKBOARD, DONOR, GROUND_BAR, MAST, SPLITTER, SURGE, TAP, dome } from "./cellular-parts.ts";

/**
 * M7: a WilsonPro Enterprise 1300 cellular booster (ClickUp gap 9,
 * docs/reference/edc-project-gaps.md; EDC's K-12 add-on jobs). Common mode,
 * Wilson's default (guide p. 6): one directional donor antenna on a roof mast
 * aimed at the tower, a grounded lightning surge protector where the coax
 * enters the building (p. 5), the amplifier on the IDF backboard on a UPS, and
 * the inside port feeding three dome antennas through a -10 dB tap and a
 * 2-way splitter. Coax is J2, 1/2 in plenum 50 ohm with N connectors, indoors; the donor run (donor to surge to
 * amplifier) is J3, Wilson-400 outdoor coax, which EDC buys apart (Black Horse Pike, hub job 169 gap 16). Split
 * mode adds a donor and a surge protector on OUTSIDE 2 and OUTSIDE 3.
 * Sources: docs/ui/build-v3/typical-gen/intrusion-cellular.md.
 */

const coax = (id: string, from: string, to: string, label?: string, code = "J2"): CableSpec => ({ id, code, ...(label ? { label } : {}), from, plugTo: to, connector: "none", conductors: [] });
const link = (cable: string, from: string, out: string, to: string, inp: string): AvLine => ({ cable, from: { part: from, lands: [out] }, drops: [{ part: to, lands: [inp] }] });

const cables: CableSpec[] = [
  coax("DN1", "DON", "SP", "DN-yy-zz", "J3"),
  coax("DN2", "SP", "AMP", undefined, "J3"),
  coax("IN1", "AMP", "TAP", "IN-yy-zz"),
  coax("IN2", "TAP", "DM1"),
  coax("IN3", "TAP", "SPL"),
  coax("IN4", "SPL", "DM2"),
  coax("IN5", "SPL", "DM3"),
  { id: "GND", code: "", tickText: "#10 AWG Cu", home: "To Telecom Ground Bar (By Others)", homeRoles: { Green: "ground" }, conductors: [{ color: "Green", to: [] }] },
  { id: "PWR", code: "", home: "To 120 VAC UPS Receptacle (By Others)", plugTo: "AMP", conductors: [] },
  { id: "NET", code: "A1", label: "DAS-yy-zz", home: "To Network Switch (Optional, By Others)", plugTo: "AMP", conductors: [] },
];

const lines: AvLine[] = [
  link("DN1", "DON", "N", "SP", "ANT"),
  link("DN2", "SP", "AMP", "AMP", "OUT1"),
  { cable: "GND", drops: [{ part: "SP", lands: ["GND"] }] },
  { cable: "PWR", drops: [{ part: "AMP", lands: ["AC"] }] },
  { cable: "NET", drops: [{ part: "AMP", lands: ["ETH"] }] },
  link("IN1", "AMP", "IN", "TAP", "IN"),
  link("IN2", "TAP", "TAP", "DM1", "N"),
  link("IN3", "TAP", "THRU", "SPL", "IN"),
  link("IN4", "SPL", "OUT1", "DM2", "N"),
  link("IN5", "SPL", "OUT2", "DM3", "N"),
];

/** The surge protector's ground wire lands on its ground screw (filled from the line); the mast's own bond is drawn in the section. */
const withGround = (spec: TypicalSpec): TypicalSpec => ({
  ...spec,
  cables: spec.cables.map((c) => (c.id === "GND" ? { ...c, conductors: [{ color: "Green", to: [{ part: "SP", terminal: "GND" }] }] } : c)),
});

export const CELLULAR_M7: TypicalSpec = withGround({
  code: "M7",
  // The amplifier names the Device and buys the 460149 kit once; the donor buys on its own row (hub job 103 gap 3).
  leadPart: "AMP",
  title: "Miscellaneous Type M7 Detail",
  font: "arial",
  context: {
    kind: "elev",
    ceilingIn: 108,
    views: [
      {
        caption: "Building Section - Cellular Booster", mount: "section", widthIn: 300, ceilingIn: 108, roofIn: 132, scale: 1 / 48,
        parts: ["MST", "DON", "SP", "BB", "AMP", "TGB", "TAP", "SPL", "DM1", "DM2", "DM3"],
        at: { MST: 30, DON: 22, SP: 66, BB: 120, AMP: 128, TGB: 106, TAP: 180, SPL: 240, DM1: 180, DM2: 225, DM3: 280 },
        runs: [
          { from: "DON", to: "SP", words: ["J3"] },
          { from: "SP", to: "AMP", words: ["J3"] },
          { from: "AMP", to: "TAP", words: ["J2"] },
          { from: "TAP", to: "DM1" },
          { from: "TAP", to: "SPL" },
          { from: "SPL", to: "DM2" },
          { from: "SPL", to: "DM3" },
          { from: "SP", to: "TGB", words: ["#10 AWG Ground"], dash: true, across: true },
          { from: "MST", to: "TGB", dash: true, across: true },
        ],
        dims: ["AMP"],
      },
    ],
  },
  deviceOrder: ["DON", "SP", "AMP", "TAP", "DM1", "SPL", "DM2", "DM3"],
  parts: [DONOR, MAST, SURGE, AMP_1300, BACKBOARD, GROUND_BAR, TAP, SPLITTER, dome("DM1"), dome("DM2"), dome("DM3")],
  cables,
  avLines: lines,
  labelLegend: ["Cable Label:", "yy-Floor Number", "zz-Device Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Surge protector outside the building where the coax enters, in line between the donor antenna and the amplifier, its ground screw on #10 AWG copper to the telecom ground bar. Bond the mast to the same ground (Wilson guide p. 5; NEC 810.15, 810.21).",
      "2. Donor antenna no higher than 31'-9\" above ground (AWS rule, guide p. 42), aimed at the tower. Keep it as far from the dome antennas as you can and pointed away from them; a yellow or red band on the screen means they hear each other (guide pp. 8-9).",
      "3. Coax J2: 1/2\" plenum, 50 Ω, N connectors, hand tight on the amplifier (guide p. 7); the donor run is J3, Wilson-400 outdoor coax (952301). Keep every dome 6 ft from where people stand with phones and 8 in from anyone (guide p. 42).",
      "4. Put the tap on the run's near dome and the splitter at the far pair, so each dome gets about the same signal. Wilson lists the -10 dB tap 859119 and the 2-way splitter 859105.",
      "5. Plug the amplifier's own power supply into a UPS receptacle (110-240 VAC, 30 W). Its built-in LTE modem reaches WilsonPro Cloud; the CAT6 (A1) Ethernet is optional.",
      "6. Split mode: a donor antenna per band on OUTSIDE 1, 2 and 3 (700, 800, 1700-2200 MHz), each with its own surge protector (guide p. 5).",
    ],
  },
});
