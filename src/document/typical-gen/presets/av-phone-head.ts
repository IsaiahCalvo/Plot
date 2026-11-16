import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { NFPA_STROBE } from "./av-alerts.ts";
import { backBox, speakerLine } from "./av-parts.ts";

/**
 * V36: a strobe for a loud area that flashes while a page plays, started by a voice-activated relay on the 70 V loop
 * (Specialty Steel, hub job 09 gaps 8 and 9: 4 "VAR" strobes on the loop, no relay part in Plot). Bogen VAR1 data sheet:
 * "monitors audio activity over a wide range of input voltages" and closes its relay; 70 V line input 200k ohm; two
 * form C contacts, 2 A at 30 VDC; external 12 to 24 VDC at 100 mA (the PRS40C 12 VDC supply its sheet lists); hold
 * 0.25 to 25 s; 5-3/8 x 3-7/8 x 1-3/8 in. The VAR1's sheet prints no screw names, so Plot names them by function.
 * Job 09 named no strobe model (gap 9: "strobe model TBD", not in the quote either): the strobe is a 12 VDC strobe
 * per the design, drawn at 4 x 4 x 3 in.
 */
const VAR1: PartSpec = {
  id: "VAR", kind: "pagingInterface", label: "Voice-Activated Relay", nameLines: ["Voice-Activated Relay", "(Bogen VAR1)"],
  keyText: "Bogen, Voice-Activated Relay, 70/25 V Line Input, Two Form C Contacts, VAR1", productId: "Bogen VAR1",
  size: { w: 5.375, h: 3.875, d: 1.375 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both",
  // Over its own double gang box, where the loop and the 12 VDC land (as V5's strobe sits on its box).
  within: "RBOX",
  terminals: [
    { name: "70V", text: "70V IN", strip: "LINE INPUT", role: "signal" }, { name: "COM", text: "COM", role: "signal" },
    { name: "NO1", text: "NO1", role: "relayNO", contact: "Relay 1", blockStart: true }, { name: "C1", text: "C1", role: "relayC", contact: "Relay 1" },
    { name: "NO2", text: "NO2", role: "relayNO", contact: "Relay 2", blockStart: true }, { name: "C2", text: "C2", role: "relayC", contact: "Relay 2" },
    { name: "PWR+", text: "12-24 VDC +", role: "power+", blockStart: true }, { name: "PWR-", text: "12-24 VDC −", role: "power-" },
  ],
  drawMa: 100,
};

const PRS40C: PartSpec = {
  id: "PS", kind: "powerSupply", label: "Power Supply", nameLines: ["12 VDC Power Supply", "(Bogen PRS40C)"],
  keyText: "Bogen, 12 VDC Plug-In Power Supply, PRS40C", productId: "Bogen PRS40C",
  size: { w: 2.5, h: 3, d: 2 }, mount: { heightIn: 18, ref: "floor" }, slot: "wall", face: "both",
  // A plug-in supply's two output leads, spliced to the cable to the relay's power screws.
  // Plugged into a receptacle; its leads splice to the cables in that receptacle's box.
  within: "PBOX",
  terminals: [{ name: "+", text: "+12 VDC", lead: "Red", role: "source+" }, { name: "-", text: "−", lead: "Black", role: "source-" }],
};

const VAR_STROBE: PartSpec = {
  id: "STB", kind: "strobe", label: "Strobe Light", keyText: "Strobe Light, 12 VDC (model per design)", productId: "12 VDC strobe (model per design)",
  size: { w: 4, h: 4, d: 3 }, mount: { heightIn: 86, ref: "floor" }, slot: "wall", face: "both", dimension: true,
  // NFPA 72 lens band, as V5: with no model named, the whole 4 in face counts as the lens (84 to 88 in AFF).
  codeBand: { ...NFPA_STROBE, spanIn: 4 },
  terminals: [{ name: "+", text: "+12 VDC", role: "power+" }, { name: "-", text: "−", role: "power-" }],
  // On a double gang box, as V5's strobe.
  within: "BOX",
};

const wires = (id: string, code: string, label: string | undefined, home?: string): CableSpec => ({ id, code, ...(label ? { label } : {}), ...(home ? { home } : {}), conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] });

export const VAR_STROBE_V36: TypicalSpec = {
  code: "V36",
  title: "Paging Type V36 Detail",
  subtitle: "Strobe on the 70 V Loop, Voice-Activated Relay (Bogen VAR1)",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "wall", caption: "Surface Wall Mounted - Interior", widthIn: 48 }] },
  deviceOrder: ["VAR", "PS", "STB"],
  parts: [
    VAR1, PRS40C, VAR_STROBE,
    backBox("RBOX", "Double Gang Box", 96, { w: 4, h: 4, d: 2.5 }),
    backBox("PBOX", "Receptacle Box", 18, { w: 4, h: 4, d: 2.5 }),
    backBox("BOX", "Double Gang Box", 86, { w: 4, h: 4, d: 2.5 }),
  ],
  cables: [
    speakerLine("U1", "From 70 V Speaker Loop", "ZN-yy-zz"),
    { ...wires("PWR", "U3", undefined), conductors: [{ color: "Red", to: [{ part: "PS", terminal: "+" }, { part: "VAR", terminal: "PWR+" }] }, { color: "Black", to: [{ part: "PS", terminal: "-" }, { part: "VAR", terminal: "PWR-" }] }] },
    { ...wires("STB", "U3", "STB-xx-yy"), conductors: [{ color: "Red", to: [{ part: "VAR", terminal: "NO1" }, { part: "STB", terminal: "+" }] }, { color: "Black", to: [{ part: "VAR", terminal: "NO2" }, { part: "STB", terminal: "-" }] }] },
  ],
  avLines: [
    { cable: "U1", drops: [{ part: "VAR", lands: ["70V", "COM"] }] },
    { cable: "PWR", from: { part: "PS", lands: ["+", "-"] }, drops: [{ part: "VAR", lands: ["PWR+", "PWR-"] }] },
    { cable: "STB", from: { part: "VAR", lands: ["NO1", "NO2"] }, drops: [{ part: "STB", lands: ["+", "-"] }] },
  ],
  // The VAR1's two form C contacts switch one leg of the strobe each, so one pair runs relay to strobe with no splice.
  jumpers: [{ a: { part: "VAR", terminal: "PWR+" }, b: { part: "VAR", terminal: "C1" } }, { a: { part: "VAR", terminal: "PWR-" }, b: { part: "VAR", terminal: "C2" } }],
  circuitExceptions: [
    { key: "unpowered-at-rest:T:STB:+", why: "The strobe is meant to be off at rest: the VAR1 closes its relay only while a page plays (Bogen VAR1 data sheet)." },
    { key: "unpowered-at-rest:T:STB:-", why: "The strobe is meant to be off at rest: the VAR1 closes its relay only while a page plays (Bogen VAR1 data sheet)." },
  ],
  labelLegend: ["Cable Label:", "xx-Floor Number", "yy-Device Number"],
  operation: { heading: "Strobe Operation", paragraphs: ["Activation: The relay hears the page on the 70 V loop and closes, and the strobe flashes until the page ends and the hold time runs out. Not a fire alarm notification appliance."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Land the 70 V loop on the relay's line input in parallel with the speakers: the relay takes no tap.",
      "2. Jumper 12 VDC + to relay 1's C and 12 VDC − to relay 2's C, so the relay switches both legs of the strobe. Keep the strobe within the supply's rating and the contacts' 2 A.",
      "3. Set the relay's sensitivity so music does not start it, and the hold time (0.25 to 25 seconds) so the strobe stays on between words.",
      "4. Strobe lens shall be wholly between 80\" and 96\" AFF.",
    ],
  },
};
