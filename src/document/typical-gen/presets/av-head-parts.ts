import type { PartSpec } from "../types.ts";

/**
 * Head-end equipment of the paging system (V10), shared with V4, whose siren
 * is switched there. Terminal words are as Bogen prints them:
 * - UTI1 (manual and Bogen's UTI1 drawings): strip AUX CONTACT (N.C., COM,
 *   N.O., GND STRT; a dry contact rated 2 A @ 30 VDC, its events programmable),
 *   strip TONES (NTR, C, TN; the tone trigger is a contact closure on TN and C),
 *   strips PAGE & MUSIC and PAGE ONLY (T, R, +, −), and a 120 VAC line cord
 *   with a grounding plug ("DO NOT use extension cords").
 *   The TRUNK/PAGE PORT modular jack takes the telephone system's loop start trunk
 *   port, switches LS and TRUNK (UTI1 manual p. 7; GND STRT unused, ground start only).
 * - TPU60B: TEL (T, R), 70 V, COM, GND, with the factory COM–GND shorting clip.
 * The audio path is the UTI1's PAGE ONLY T and R onto the TPU's TEL T and R
 * (UTI1 manual p. 11; TPU manual p. 6, Fig. 4; Bogen's "UTI312 to TPU
 * Amplifiers"), all in one rack.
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
  // UTI1 manual p. 18: 12-3/16" W x 5-1/4" H x 2-1/2" D. A wall-mount box (p. 6), so its face is 12-3/16 x 5-1/4.
  size: { w: 12.19, h: 5.25, d: 2.5 },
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
    { name: "TP", text: "TRUNK/\nPAGE PORT", jack: "rj11" },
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
  // Bogen ships the TPU with COM and GND joined by a shorting clip (TPU manual; Bogen's UTI312 to TPU drawing rings them).
  clip: ["COM", "GND"],
  within: "RACK",
};
