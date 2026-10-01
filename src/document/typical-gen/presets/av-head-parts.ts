import type { Jumper, PartSpec } from "../types.ts";

/**
 * Head-end equipment of the paging system (V10), shared with V4, whose siren
 * is powered and switched there. Terminal words are as Bogen prints them:
 * the UTI1's AUX CONTACT strip (N.C., COM, N.O., GND STRT, a 2 A at 30 VDC
 * contact), its PAGE & MUSIC and PAGE ONLY strips (T, R, +, −; + and − are its
 * built-in 24 VDC, 1 A total), its TRUNK/PAGE PORT modular jack; the
 * MVP130BG's POWER, ETHERNET and FXS/FXO jacks; the
 * TPU60B's TEL, 70 V, COM and GND screws (UTI1 manual, Bogen's MVP130BG,
 * UTI1 and UTI312 connectivity drawings).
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
  keyText: "Bogen, Universal Telephone Interface, UTI1",
  productId: "Bogen UTI1",
  size: { w: 8.5, h: 1.75, d: 8 },
  mount: { heightIn: 70, ref: "floor" },
  slot: "backboard",
  face: "both",
  terminals: [
    { name: "NC", text: "N.C." },
    { name: "AUXCOM", text: "COM" },
    { name: "NO", text: "N.O." },
    { name: "GS", text: "GND STRT" },
    { name: "TRUNK", text: "TRUNK/PAGE PORT", jack: "rj11" },
    { name: "PM T", text: "T" },
    { name: "PM R", text: "R" },
    { name: "PM+", text: "+" },
    { name: "PM-", text: "−" },
    { name: "PO T", text: "T", blockStart: true },
    { name: "PO R", text: "R" },
    { name: "PO+", text: "+" },
    { name: "PO-", text: "−" },
  ],
  within: "RACK",
};

/** The siren's +24 VDC goes through the AUX contact: PAGE & MUSIC + jumpered to AUX COM. */
export const UTI1_SIREN_JUMPER: Jumper = { a: { part: "UTI1", terminal: "PM+" }, b: { part: "UTI1", terminal: "AUXCOM" } };

export const MVP: PartSpec = {
  id: "MVP", kind: "pagingInterface", label: "SIP Paging Interface", keyText: "Bogen, SIP Paging Interface, MVP130BG",
  productId: "Bogen MVP130BG", size: { w: 6, h: 1.5, d: 4 }, mount: { heightIn: 68, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "POWER", text: "POWER", jack: "barrel" },
    { name: "ETHERNET", text: "ETHERNET", jack: "rj45" },
    { name: "FXS/FXO", text: "FXS/FXO", jack: "rj11" },
  ],
  within: "RACK",
};

export const AMP: PartSpec = {
  id: "AMP", kind: "amplifier", label: "Paging Amplifier", keyText: "Bogen, 60 W Telephone Paging Amplifier, TPU60B",
  productId: "Bogen TPU60B", size: { w: 14.19, h: 8.375, d: 3.625 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    { name: "TEL T", text: "TEL" },
    { name: "TEL R", text: "TEL" },
    { name: "70V", text: "70 V" },
    { name: "COM" },
    { name: "GND" },
    { name: "AC", text: "Line Cord", jack: "cord" },
  ],
  within: "RACK",
};
