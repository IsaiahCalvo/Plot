import type { PartSpec, TypicalSpec } from "../types.ts";
import { cat6, speakerLine } from "./av-parts.ts";
import { AMP, HEAD_RACK, MVP, MVP_FAR, uti1With } from "./av-head-parts.ts";

/**
 * V10, the paging head-end, as Bogen documents the MVP130BG: a pair of
 * MultiVOIPs on an always-on pass-through link (Bogen's MVP130BG guide,
 * mvp130.pdf, "Bogen paging example using FXS Pass Through feature", page 3,
 * Figure 1; channel set to FXS Loop Start and Pass Through, page 6, step 3;
 * Auto Call to the other MultiVOIP, page 10, step 7; cords, page 12, steps
 * 9 and 10). Source end, in the source rack: the telephone system's loop
 * start trunk port on the UTI1 (UTI1 manual, page 7; switches LS and TRUNK,
 * as Bogen's "UTI1 to MVP130BG" and "PBX to UTI1 switch set up" show them), the UTI1's PAGE ONLY T
 * and R onto the source MVP130BG's FXS/FXO cord, Blue and Green (Bogen's
 * "UTI1 to MVP130BG"). Far end, in the amplifier's rack: the other
 * MVP130BG's FXS/FXO cord, Blue and Green, onto the TPU60B's TEL T and R
 * (Bogen's "Typical Amplifier Wiring from MVP130BG"), and the TPU's 70 V out
 * to the zone. The UTI1's tone trigger (TN, C) takes the alert contact and its
 * tone goes out on PAGE ONLY with the pages; its AUX contact starts the siren
 * (V4). Each rack: LAN on the patch panel, line cords and supplies on the
 * power strip, which plugs into the duplex receptacle; the TPU's GND on the
 * ground bar.
 */

const RECEPTACLE: PartSpec = {
  id: "REC", kind: "other", label: "Duplex Receptacle", keyText: "Duplex Receptacle, 120 VAC, 20 A", productId: "Duplex receptacle",
  byOthers: true, size: { w: 2.75, h: 4.5, d: 0.5 }, mount: { heightIn: 18, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

/** The racks, keyed once: 12U wall-mount, centre 48" AFF. The source rack holds the UTI1 and one MVP130BG, the far-end rack the other and the TPU60B. */
const RACK: PartSpec = { ...HEAD_RACK, keyed: true, label: "Equipment Rack, Source End", keyText: "19\" Wall-Mount Equipment Rack, 12U", mount: { heightIn: 48, ref: "floor" } };
const RACK2: PartSpec = { ...RACK, id: "RACK2", keyAs: "RACK", label: "Equipment Rack, Far End" };
const inRack = (p: Omit<PartSpec, "mount" | "slot" | "face" | "terminals" | "within" | "kind">, heightIn: number): PartSpec => ({
  kind: "mountKit", byOthers: true, mount: { heightIn, ref: "floor" }, slot: "backboard", face: "both", terminals: [], within: "RACK", ...p,
});
const PATCH = inRack({ id: "PP", art: "patchPanel", label: "Patch Panel", keyText: "Patch Panel, 24-Port CAT6, 1U", productId: "Patch panel (by others)", size: { w: 19, h: 1.75, d: 4 } }, 56.75);
const SHELF = inRack({ id: "SHELF", art: "shelf", label: "Rack Shelf", keyText: "Rack Shelf, 2U", productId: "Rack shelf (by others)", size: { w: 19, h: 0.25, d: 12 } }, 54);
const KIT: PartSpec = { ...inRack({ id: "RPK", art: "rackKit", label: "Rack Mount Kit", keyText: "Bogen, Rack Mount Kit for TPU60B, RPK82", productId: "Bogen RPK82", size: { w: 19, h: 8.75, d: 4 } }, 46), byOthers: false };
const STRIP = inRack({ id: "PS", art: "powerStrip", label: "Rack Power Strip", keyText: "Rack Power Strip, 120 VAC, 1U", productId: "Rack power strip (by others)", size: { w: 19, h: 1.75, d: 6 } }, 40.5);
const GBAR = inRack({ id: "GB", art: "groundBar", label: "Ground Bar", keyText: "Rack Ground Bar", productId: "Rack ground bar (by others)", size: { w: 0.75, h: 5, d: 0.25 } }, 48);
const UTI1 = uti1With(["NC", "AUXCOM", "NO", "GS", "NTR", "C", "TN", "TP", "PO T", "PO R", "PO+", "PO-", "AC"]);
const LINK = "To LAN (Pass-Through Link to";
const plain = (id: string, home: string, plugTo?: string) => ({ id, code: "", home, ...(plugTo ? { plugTo } : {}), inRack: true, conductors: [] });

export const HEAD_END_V10: TypicalSpec = {
  code: "V10",
  title: "Paging Type V10 Detail",
  font: "arial",
  context: {
    kind: "av", ceilingIn: 108, plenumIn: 24,
    views: [
      { mount: "rack", caption: "Equipment Rack Elevation, Source End", parts: ["RACK", "PP", "SHELF", "UTI1", "MVP", "PS", "REC"] },
      { mount: "rack", caption: "Equipment Rack Elevation, Far End", parts: ["RACK2", "PP", "SHELF", "MVP2", "RPK", "AMP", "PS", "GB", "REC"] },
    ],
  },
  deviceOrder: ["UTI1", "MVP", "MVP2", "AMP"],
  parts: [UTI1, MVP, MVP_FAR, AMP, RACK, RACK2, PATCH, SHELF, KIT, STRIP, GBAR, RECEPTACLE],
  cables: [
    { id: "TEL", code: "", home: "From Telephone System Loop Start Trunk Port (By Others)", plugTo: "UTI1", conductors: [] },
    { id: "PO", code: "", tickText: "Modular Cord", conductors: [{ color: "Blue", to: [] }, { color: "Green", to: [] }] },
    { ...cat6("A1", `${LINK} Far End)`, "PG-yy-zz", "MVP") },
    { ...cat6("A2", `${LINK} Source End)`, "PG-yy-zz", "MVP2") },
    plain("PWR", "Plug-In Supply to Power Strip", "MVP"),
    plain("PWR2", "Plug-In Supply to Power Strip", "MVP2"),
    { id: "CORD", code: "", tickText: "Modular Cord", conductors: [{ color: "Blue", to: [] }, { color: "Green", to: [] }] },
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
    { cable: "PO", from: { part: "UTI1", lands: ["PO T", "PO R"] }, drops: [{ part: "MVP", lands: ["FXS/FXO", "FXS/FXO"] }] },
    { cable: "PWR", drops: [{ part: "MVP", lands: ["POWER"] }] },
    { cable: "A1", drops: [{ part: "MVP", lands: ["ETHERNET"] }], outlet: true, outletLabel: "Patch Panel" },
    { cable: "PWR2", drops: [{ part: "MVP2", lands: ["POWER"] }] },
    { cable: "A2", drops: [{ part: "MVP2", lands: ["ETHERNET"] }], outlet: true, outletLabel: "Patch Panel" },
    { cable: "CORD", from: { part: "MVP2", lands: ["FXS/FXO", "FXS/FXO"] }, drops: [{ part: "AMP", lands: ["TEL T", "TEL R"] }] },
    { cable: "U1", from: { part: "AMP", lands: ["70V", "COM"] }, drops: [] },
    { cable: "GND", from: { part: "AMP", lands: ["GND"] }, drops: [] },
    { cable: "AC", from: { part: "AMP", lands: ["AC"] }, drops: [] },
  ],
  // Head-end cables are labelled by rack and port, as Schneider labels panel cables (SEC-M01: yy-access control board, zz-port number).
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Port Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. UTI1 PAGE ONLY to the source MVP130BG's FXS/FXO, and the far-end MVP130BG's FXS/FXO to the TPU60B TEL screws, by modular cord: Blue on T, Green on R.",
      "2. Both MVP130BGs: each paging channel set to FXS Loop Start with Pass Through, and Auto Call to the other MVP130BG's channel, for an always-on link.",
      "3. Total taps on the zone shall not exceed 48 W (80% of 60 W).",
      "4. Leave the TPU60B's factory shorting clip between COM and GND in place: the 70 V line is grounded.",
      "5. UTI1: set the tone trigger to Tone Follow Contact (feature code 21). Enable the AUX contact for the tone trigger event only (override, page and night ring disabled), Event-Driven, No Delay.",
      "6. Plug the line cords and the MVP130BG supplies into the rack power strips. Do not use extension cords.",
      "7. UTI1 interface: PBX loop start trunk port on the TRUNK/PAGE PORT jack. Slide switches: GS/LS to LS, TRUNK/STATION to TRUNK. Trunk disconnect is off by default (feature code 14, UTI1 manual addendum). This typical leaves it off, because it works only if the PBX gives disconnect supervision on that trunk port. If the port has it, enable it (feature code 15) so the UTI1 releases the trunk when a caller leaves the page line open. GND STRT is used only with a ground start trunk: leave it unconnected.",
    ],
  },
};
