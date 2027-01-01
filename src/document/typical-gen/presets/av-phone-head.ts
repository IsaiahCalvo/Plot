import type { CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { ALGO8301, PAGING_BOARD } from "./av-nyquist-parts.ts";
import { NFPA_STROBE } from "./av-alerts.ts";
import { AMP_HOME, backBox, speakerLine } from "./av-parts.ts";

/**
 * V35: a one-amplifier telephone paging head end, as EDC designed Specialty Steel (hub job 09 gaps 1 and 9: Plot had
 * only V10's UTI1 and TPU60B): the owner's phone system pages an Algo 8301 SIP adapter, whose LINE OUT feeds a Bogen
 * TPU600-G2's TEL INPUT and whose RELAY OUT shorts its music MUTE, and the TPU's 70 V output runs the speaker loop.
 * Sources, each read:
 * - Bogen TPU600-G2 Installation and Use Guide 740-00127D: TEL INPUT + and − (600 ohm balanced, p.5), MUTE (shorted
 *   mutes music, p.5), the one 70V / 25V / 8-OHM speaker connector (p.7), 100-240 VAC 6.0 A, 3.43 x 8.00 x 13.48 in
 *   (p.10). Its watts and one channel are Plot's TPU600-G2 product (paging-products.ts).
 * - Algo 8301 terminals as V12 draws them (av-nyquist-parts.ts): LINE OUT, RELAY OUT, PoE.
 */

const onBoard = (p: PartSpec): PartSpec => ({ ...p, within: "HE" });
const pair = (id: string, code: string, label: string, extra: Partial<CableSpec> = {}): CableSpec => ({ id, code, label, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }], ...extra });

export const TPU600G2: PartSpec = {
  id: "TPU", kind: "amplifier", label: "Paging Amplifier", nameLines: ["Paging Amplifier", "(Bogen TPU600-G2)"],
  keyText: "Bogen, 600 W Telephone Paging Amplifier, 70/25 V, TPU600-G2", productId: "Bogen TPU600-G2",
  size: { w: 8, h: 3.43, d: 13.48 }, mount: { heightIn: 54, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "MUTE 1", text: "", strip: "MUTE", role: "signal" },
    { name: "MUTE 2", text: "", role: "signal" },
    { name: "TEL+", text: "+", strip: "TEL INPUT", role: "audioIn", blockStart: true },
    { name: "TEL-", text: "−", role: "audioIn" },
    { name: "70V", text: "70V", strip: "SPEAKER", blockStart: true, role: "signal" },
    { name: "COM", role: "signal" },
    { name: "AC", text: "100-240 VAC", jack: "cord", role: "mains", blockStart: true },
  ],
};

export const PHONE_HEAD_V35: TypicalSpec = {
  code: "V35",
  title: "Paging Type V35 Detail",
  subtitle: "Telephone Paging Head End, One Amplifier (Algo 8301, Bogen TPU600-G2)",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "backboard", caption: "Paging Head End - Elevation", widthIn: 60, parts: ["ALG", "TPU"] }] },
  deviceOrder: ["ALG", "TPU"],
  parts: [PAGING_BOARD, onBoard(ALGO8301), onBoard(TPU600G2)],
  cables: [
    { id: "A1", code: "A1", label: "PA-yy-zz", home: "To PoE Switch (By Others)", plugTo: "ALG", conductors: [] },
    pair("AUD", "U4", "PA-yy-zz"),
    pair("CC", "U3", "PA-yy-zz"),
    speakerLine("U1", "To 70 V Speaker Loop", "ZN-yy-zz"),
    { id: "AC", code: "", home: "To 120 VAC Receptacle (By Others)", conductors: [] },
  ],
  avLines: [
    { cable: "A1", drops: [{ part: "ALG", lands: ["ETH"] }] },
    { cable: "CC", from: { part: "ALG", lands: ["RNO", "RC"] }, drops: [{ part: "TPU", lands: ["MUTE 1", "MUTE 2"] }] },
    { cable: "AUD", from: { part: "ALG", lands: ["LO+", "LO-"] }, drops: [{ part: "TPU", lands: ["TEL+", "TEL-"] }] },
    { cable: "U1", from: { part: "TPU", lands: ["70V", "COM"] }, drops: [] },
    { cable: "AC", from: { part: "TPU", lands: ["AC"] }, drops: [] },
  ],
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Port Number"],
  operation: { heading: "Page Operation", paragraphs: ["Dial the 8301's SIP extension from the phone system. The 8301 plays the page into the amplifier's TEL INPUT and closes its relay, which mutes the amplifier's music while the page plays."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Register the 8301 as a SIP extension on the owner's phone system. Bells and schedules run from the 8301's own web page.",
      "2. One 70 V loop: run it speaker to speaker. Keep the loop's taps within 80% of 600 W (480 W).",
      "3. Set the TPU600-G2's TEL level and VOX sense with a test page. Do not put voltage on MUTE: it takes the 8301's dry relay only.",
      "4. Plug the amplifier into a 120 VAC receptacle on a UPS. Do not use extension cords.",
    ],
  },
};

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
    // The zone's line, as the speakers on it read it: V36 hangs on any paging amplifier's zone, not only V35's loop
    // (blind test set 11 job 03 bug 3: the Cable Schedule named a "Type V35" the job did not have).
    speakerLine("U1", AMP_HOME, "ZN-yy-zz"),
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
  // The zone's tag, as V11's speakers on the same line print it (yy amplifier, zz zone): the floor and Device legend
  // numbered each beacon onto another zone's tag (blind test set 11 job 03 bug 3).
  labelLegend: ["Cable Label:", "yy-Amp Number", "zz-Zone Number"],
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
