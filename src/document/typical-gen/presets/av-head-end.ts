import type { PartSpec, TypicalSpec } from "../types.ts";
import { speakerLine } from "./av-parts.ts";
import { AMP, HEAD_RACK, uti1With } from "./av-head-parts.ts";

/**
 * V10, the paging head-end of one building, in one rack: telephone system ->
 * UTI1 -> TPU60B -> 70 V zone. Every connection is Bogen's:
 * - Telephone system loop start trunk port into the UTI1's TRUNK/PAGE PORT
 *   jack by modular cord, switches LS and TRUNK (UTI1 manual p. 7, "PBX Loop
 *   Start Trunk Port"; Bogen's "PBX to UTI1 switch set up"). The UTI1 gives
 *   the trunk its talk battery, which the TPU's dry TEL input cannot.
 * - UTI1 PAGE ONLY T and R onto the TPU60B's TEL T and R. The UTI1 manual,
 *   p. 11 "Paging Output Connections": the outputs "are also compatible with
 *   amplifier inputs"; p. 5: "also compatible with 70V amp inputs". The TPU
 *   manual (54-5900-01F) p. 6, Fig. 4: TEL T and R go "to PBX pageport or
 *   telephone paging access device". Bogen's "UTI312 to TPU Amplifiers" lands
 *   the interface's T and R on the TPU's TEL screws, Blue on T, Black on R;
 *   "Core 8X8 w/ UTI1 and M Class Amp" takes PAGE ONLY T and R as the feed.
 * - TPU 70 V and COM to the zone, COM-GND shorting clip left in (TPU manual
 *   p. 8); GND to the rack ground bar.
 * - UTI1 tone trigger on TN and C, AUX contact to the siren (V4), as before.
 * The MVP130BG pair is not here: Bogen documents it only to carry a page
 * between sites over IP (mvp130.pdf p. 3, Fig. 1, Corporate to Branch A and
 * B). See docs/ui/build-v3/typical-gen/audit/v10-head-end.md.
 */

const RECEPTACLE: PartSpec = {
  id: "REC", kind: "other", label: "Duplex Receptacle", keyText: "Duplex Receptacle, 120 VAC, 20 A", productId: "Duplex receptacle",
  byOthers: true, size: { w: 2.75, h: 4.5, d: 0.5 }, mount: { heightIn: 18, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

/**
 * The rack, keyed once: 12U wall-mount, center 48" AFF (top 58-1/2"). TPU manual 54-5900-01F p. 5 puts the
 * amplifier at the top with nothing above it and 2" open below it, so from the top: the TPU60B on its RPK82
 * (5U), 2" open, the UTI1 standing on a shelf, the power strip, the ground bar (av-rack.ts draws it so).
 * The heights below are the centers of that layout.
 */
const RACK: PartSpec = { ...HEAD_RACK, keyed: true, keyText: "19\" Wall-Mount Equipment Rack, 12U", mount: { heightIn: 48, ref: "floor" } };
const inRack = (p: Omit<PartSpec, "mount" | "slot" | "face" | "terminals" | "within" | "kind">, heightIn: number): PartSpec => ({
  kind: "mountKit", byOthers: true, mount: { heightIn, ref: "floor" }, slot: "backboard", face: "both", terminals: [], within: "RACK", ...p,
});
const SHELF = inRack({ id: "SHELF", art: "shelf", label: "Rack Shelf", keyText: "Rack Shelf, 2U", productId: "Rack shelf (by others)", size: { w: 19, h: 0.25, d: 12 } }, 41.9);
const KIT: PartSpec = { ...inRack({ id: "RPK", art: "rackKit", label: "Rack Mount Kit", keyText: "Bogen, Rack Mount Kit for TPU60B, RPK82", productId: "Bogen RPK82", size: { w: 19, h: 8.75, d: 4 } }, 53.6), byOthers: false };
const STRIP = inRack({ id: "PS", art: "powerStrip", label: "Rack Power Strip", keyText: "Rack Power Strip, 120 VAC, 1U", productId: "Rack power strip (by others)", size: { w: 19, h: 1.75, d: 6 } }, 39.6);
const GBAR = inRack({ id: "GB", art: "groundBar", label: "Ground Bar", keyText: "Rack Ground Bar", productId: "Rack ground bar (by others)", size: { w: 0.75, h: 5, d: 0.25 } }, 38.3);
const UTI1: PartSpec = { ...uti1With(["NC", "AUXCOM", "NO", "GS", "NTR", "C", "TN", "TP", "PO T", "PO R", "PO+", "PO-", "AC"]), mount: { heightIn: 44.6, ref: "floor" } };
const plain = (id: string, home: string) => ({ id, code: "", home, inRack: true, conductors: [] });

export const HEAD_END_V10: TypicalSpec = {
  code: "V10",
  title: "Paging Type V10 Detail",
  font: "arial",
  context: {
    kind: "av", ceilingIn: 108, plenumIn: 24,
    views: [{ mount: "rack", caption: "Equipment Rack Elevation", parts: ["RACK", "SHELF", "UTI1", "RPK", "AMP", "PS", "GB", "REC"] }],
  },
  deviceOrder: ["UTI1", "AMP"],
  parts: [UTI1, AMP, RACK, SHELF, KIT, STRIP, GBAR, RECEPTACLE],
  cables: [
    { id: "TEL", code: "", home: "From Telephone System Loop Start Trunk Port (By Others)", plugTo: "UTI1", conductors: [] },
    // PAGE ONLY to TEL, screw to screw inside the rack: Blue on T, Black on R, as Bogen's "UTI312 to TPU Amplifiers".
    { id: "PO", code: "", tickText: "Audio Pair", inRack: true, conductors: [{ color: "Blue", to: [] }, { color: "Black", to: [] }] },
    { ...speakerLine("U1", "To Zone Speakers", "ZN-yy-zz") },
    { id: "GND", code: "", home: "To Ground Bar", inRack: true, conductors: [{ color: "Green", to: [] }] },
    plain("AC", "To Power Strip"),
    { id: "U3A", code: "U3", label: "AL-yy-zz", home: "From Alert Contact (By Others)", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
    { id: "U3", code: "U3", label: "SIR-yy-zz", home: "To Siren (Type V4)", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
    plain("AC2", "To Power Strip"),
  ],
  avLines: [
    { cable: "AC2", from: { part: "UTI1", lands: ["AC"] }, drops: [] },
    { cable: "U3", from: { part: "UTI1", lands: ["AUXCOM", "NO"] }, drops: [] },
    { cable: "U3A", drops: [{ part: "UTI1", lands: ["TN", "C"] }] },
    { cable: "TEL", drops: [{ part: "UTI1", lands: ["TP"] }] },
    { cable: "PO", from: { part: "UTI1", lands: ["PO T", "PO R"] }, drops: [{ part: "AMP", lands: ["TEL T", "TEL R"] }] },
    { cable: "U1", from: { part: "AMP", lands: ["70V", "COM"] }, drops: [] },
    { cable: "GND", from: { part: "AMP", lands: ["GND"] }, drops: [] },
    { cable: "AC", from: { part: "AMP", lands: ["AC"] }, drops: [] },
  ],
  // Head-end cables are labelled by rack and port, as Schneider labels panel cables (SEC-M01: yy-access control board, zz-port number).
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Port Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. UTI1 PAGE ONLY T and R to the TPU60B TEL T and R: Blue on T, Black on R. Leave PAGE ONLY + and − (24 VDC for amplified speakers) unconnected.",
      "2. Set the UTI1 PAGE ONLY level and the TPU60B TEL VOLUME with the UTI1 setup tone (programming mode, dial 00).",
      "3. Total taps on the zone shall not exceed 48 W (80% of 60 W).",
      "4. Leave the TPU60B's factory shorting clip between COM and GND in place: the 70 V line is grounded.",
      "5. UTI1: set the tone trigger to Tone Follow Contact (feature code 21). Enable the AUX contact for the tone trigger event only (override, page and night ring disabled), Event-Driven, No Delay.",
      "6. Plug the line cords into the rack power strip. Do not use extension cords.",
      "7. UTI1 interface: PBX loop start trunk port on the TRUNK/PAGE PORT jack. Slide switches: GS/LS to LS, TRUNK/STATION to TRUNK. Trunk disconnect is off by default (feature code 14, UTI1 manual addendum). This typical leaves it off, because it works only if the PBX gives disconnect supervision on that trunk port. If the port has it, enable it (feature code 15) so the UTI1 releases the trunk when a caller leaves the page line open. GND STRT is used only with a ground start trunk: leave it unconnected. The center two conductors of the TRUNK/PAGE PORT jack are Tip and Ring (24 VDC) and have a specific polarity: if the trunk port needs the opposite polarity, use a reversing modular cord or reverse Tip and Ring at a modular block (UTI1 manual p. 7).",
      "8. One building: the telephone system's trunk port and this rack are on the same premises. Paging a second building over the network needs a Bogen MVP130BG at each end between the UTI1 and that building's amplifier; that is a separate detail.",
    ],
  },
};
