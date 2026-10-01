import type { PartSpec } from "../types.ts";

/**
 * Head-end equipment of the paging system (V10), shared with V4, whose siren
 * is switched there. Terminal words are as Bogen prints them:
 * - UTI1 (manual and Bogen's UTI1 drawings): strip AUX CONTACT (N.C., COM,
 *   N.O., GND STRT; a dry contact rated 2 A @ 30 VDC, its events programmable),
 *   strip TONES (NTR, C, TN; the tone trigger is a contact closure on TN and C),
 *   strips PAGE & MUSIC and PAGE ONLY (T, R, +, −), and a 120 VAC line cord
 *   with a grounding plug ("DO NOT use extension cords").
 * - MVP130BG: POWER, ETHERNET and FXS/FXO jacks.
 * - TPU60B: TEL (T, R), 70 V, COM, GND, with the factory COM–GND shorting clip.
 * The audio path is Bogen's "Typical Amplifier Wiring from MVP130BG": the
 * MVP130BG's FXS/FXO modular cord, Blue and Green, onto the TPU's TEL screws.
 */

/** The rack the head-end sits in: one dashed box round its equipment in the wiring. */
export const HEAD_RACK: PartSpec = {
  id: "RACK", kind: "mountKit", role: "enclosure", label: "Equipment Rack", productId: "19 in wall-mount equipment rack (by others)", byOthers: true,
  keyed: false, size: { w: 20.5, h: 21, d: 18 }, mount: { heightIn: 72, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

export const UTI1: PartSpec = {
  id: "UTI1",
  kind: "pagingInterface",
  label: "Universal Telephone Interface",
  nameLines: ["Universal Telephone Interface", "(Bogen UTI1)"],
  keyText: "Bogen, Universal Telephone Interface, UTI1",
  productId: "Bogen UTI1",
  size: { w: 8.5, h: 1.75, d: 8 },
  mount: { heightIn: 70, ref: "floor" },
  slot: "backboard",
  face: "both",
  terminals: [
    { name: "NC", text: "N.C.", strip: "AUX CONTACT" },
    { name: "AUXCOM", text: "COM" },
    { name: "NO", text: "N.O." },
    { name: "GS", text: "GND STRT" },
    { name: "NTR", text: "NTR", strip: "TONES" },
    { name: "C", text: "C" },
    { name: "TN", text: "TN" },
    { name: "PM T", text: "T", strip: "PAGE & MUSIC" },
    { name: "PM R", text: "R" },
    { name: "PM+", text: "+" },
    { name: "PM-", text: "−" },
    { name: "PO T", text: "T", strip: "PAGE ONLY" },
    { name: "PO R", text: "R" },
    { name: "PO+", text: "+" },
    { name: "PO-", text: "−" },
    { name: "AC", text: "Line Cord", jack: "cord" },
  ],
  within: "RACK",
};

/** The UTI1 strips a drawing shows: AUX CONTACT whole, and TONES when its tone trigger is wired. */
export const uti1With = (names: string[]): PartSpec => ({ ...UTI1, terminals: UTI1.terminals.filter((t) => names.includes(t.name)), showAllTerminals: true });

export const MVP: PartSpec = {
  id: "MVP", kind: "pagingInterface", label: "SIP Paging Interface", nameLines: ["SIP Paging Interface", "(Bogen MVP130BG)"], keyText: "Bogen, SIP Paging Interface, MVP130BG",
  productId: "Bogen MVP130BG", size: { w: 6, h: 1.5, d: 4 }, mount: { heightIn: 68, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "POWER", text: "POWER", jack: "barrel" },
    { name: "ETHERNET", text: "ETHERNET", jack: "rj45" },
    { name: "FXS/FXO", text: "FXS/FXO", jack: "rj11" },
  ],
  within: "RACK",
};

export const AMP: PartSpec = {
  id: "AMP", kind: "amplifier", label: "Paging Amplifier", nameLines: ["Paging Amplifier", "(Bogen TPU60B)"], keyText: "Bogen, 60 W Telephone Paging Amplifier, TPU60B",
  productId: "Bogen TPU60B", size: { w: 14.19, h: 8.375, d: 3.625 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "TEL T", text: "T", strip: "TEL" },
    { name: "TEL R", text: "R" },
    { name: "70V", text: "70 V", blockStart: true },
    { name: "COM" },
    { name: "GND" },
    { name: "AC", text: "Line Cord", jack: "cord" },
  ],
  // Bogen ships the TPU with COM and GND joined by a shorting clip (TPU manual; Bogen's MVP130BG to TPU drawing rings them).
  clip: ["COM", "GND"],
  boxNote: "COM–GND Shorting Clip (see Note 3)",
  within: "RACK",
};
