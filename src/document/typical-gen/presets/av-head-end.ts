import type { PartSpec, TypicalSpec } from "../types.ts";
import { cat6, speakerLine } from "./av-parts.ts";
import { AMP, HEAD_RACK, MVP, uti1With } from "./av-head-parts.ts";

/**
 * V10, the paging head-end in its rack (Elyon's RCH racks, page 15): the
 * LAN lands on the rack's patch panel and a patch cord runs to the
 * MVP130BG; the MVP130BG's FXS/FXO modular cord lands Blue and Green on the
 * TPU60B's TEL screws (Bogen's "Typical Amplifier Wiring from MVP130BG");
 * the TPU's 70 V and COM go out to the zone; the UTI1 is the alert relay (an
 * alert contact on its tone trigger, its AUX contact out to the siren, V4).
 * Every line cord and the MVP130BG's plug-in supply plug into the rack power
 * strip, which plugs into the duplex receptacle; GND goes to the rack ground bar.
 */

const RECEPTACLE: PartSpec = {
  id: "REC", kind: "other", label: "Duplex Receptacle", keyText: "Duplex Receptacle, 120 VAC, 20 A", productId: "Duplex receptacle",
  byOthers: true, size: { w: 2.75, h: 4.5, d: 0.5 }, mount: { heightIn: 18, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};

/** The rack, keyed here: 12U wall-mount, centre 48" AFF. */
const RACK: PartSpec = { ...HEAD_RACK, keyed: true, keyText: "19\" Wall-Mount Equipment Rack, 12U", mount: { heightIn: 48, ref: "floor" } };
const inRack = (p: Omit<PartSpec, "mount" | "slot" | "face" | "terminals" | "within" | "kind">, heightIn: number): PartSpec => ({
  kind: "mountKit", byOthers: true, mount: { heightIn, ref: "floor" }, slot: "backboard", face: "both", terminals: [], within: "RACK", ...p,
});
const PATCH = inRack({ id: "PP", art: "patchPanel", label: "Patch Panel", keyText: "Patch Panel, 24-Port CAT6, 1U", productId: "Patch panel (by others)", size: { w: 19, h: 1.75, d: 4 } }, 56.75);
const SHELF = inRack({ id: "SHELF", art: "shelf", label: "Rack Shelf", keyText: "Rack Shelf, 2U", productId: "Rack shelf (by others)", size: { w: 19, h: 0.25, d: 12 } }, 54);
const KIT: PartSpec = { ...inRack({ id: "RPK", art: "rackKit", label: "Rack Mount Kit", keyText: "Bogen, Rack Mount Kit for TPU60B, RPK82", productId: "Bogen RPK82", size: { w: 19, h: 8.75, d: 4 } }, 46), byOthers: false };
const STRIP = inRack({ id: "PS", art: "powerStrip", label: "Rack Power Strip", keyText: "Rack Power Strip, 120 VAC, 1U", productId: "Rack power strip (by others)", size: { w: 19, h: 1.75, d: 6 } }, 40.5);
const GBAR = inRack({ id: "GB", art: "groundBar", label: "Ground Bar", keyText: "Rack Ground Bar", productId: "Rack ground bar (by others)", size: { w: 0.75, h: 5, d: 0.25 } }, 48);

export const HEAD_END_V10: TypicalSpec = {
  code: "V10",
  title: "Paging Type V10 Detail",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "rack", caption: "Equipment Rack Elevation" }] },
  deviceOrder: ["MVP", "AMP", "UTI1"],
  parts: [MVP, AMP, uti1With(["NC", "AUXCOM", "NO", "GS", "NTR", "C", "TN", "AC"]), RACK, PATCH, SHELF, KIT, STRIP, GBAR, RECEPTACLE],
  cables: [
    { ...cat6("A1", "To LAN (SIP Phone System)", "PG-yy-zz", "MVP") },
    { id: "PWR", code: "", home: "Plug-In Supply to Power Strip", plugTo: "MVP", inRack: true, conductors: [] },
    { id: "CORD", code: "", tickText: "Modular Cord", conductors: [{ color: "Blue", to: [] }, { color: "Green", to: [] }] },
    { ...speakerLine("U1", "To Zone Speakers", "ZN-yy-zz") },
    { id: "GND", code: "", home: "To Ground Bar", inRack: true, conductors: [{ color: "Green", to: [] }] },
    { id: "AC", code: "", home: "To Power Strip", inRack: true, conductors: [] },
    { id: "U3A", code: "U3", label: "AL-yy-zz", home: "From Alert Contact (By Others)", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
    { id: "U3", code: "U3", label: "SIR-yy-zz", home: "To Siren (Type V4)", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
    { id: "AC2", code: "", home: "To Power Strip", inRack: true, conductors: [] },
  ],
  avLines: [
    { cable: "PWR", drops: [{ part: "MVP", lands: ["POWER"] }] },
    { cable: "A1", drops: [{ part: "MVP", lands: ["ETHERNET"] }], outlet: true, outletLabel: "Patch Panel" },
    { cable: "CORD", from: { part: "MVP", lands: ["FXS/FXO", "FXS/FXO"] }, drops: [{ part: "AMP", lands: ["TEL T", "TEL R"] }] },
    { cable: "U1", from: { part: "AMP", lands: ["70V", "COM"] }, drops: [] },
    { cable: "GND", from: { part: "AMP", lands: ["GND"] }, drops: [] },
    { cable: "AC", from: { part: "AMP", lands: ["AC"] }, drops: [] },
    { cable: "U3", from: { part: "UTI1", lands: ["AUXCOM", "NO"] }, drops: [] },
    { cable: "U3A", drops: [{ part: "UTI1", lands: ["C", "TN"] }] },
    { cable: "AC2", from: { part: "UTI1", lands: ["AC"] }, drops: [] },
  ],
  // Head-end cables are labelled by rack and port, as Schneider labels panel cables (SEC-M01: yy-access control board, zz-port number).
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Port Number"],
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. MVP130BG FXS/FXO to the TPU60B TEL screws by modular cord: Blue on T, Green on R.",
      "2. Total taps on the zone shall not exceed 48 W (80% of 60 W).",
      "3. The TPU60B ships with a shorting clip between COM and GND, which grounds the speaker line. Remove the clip for an ungrounded 70 V line.",
      "4. UTI1: enable the AUX contact for the tone trigger event only (override, page and night ring disabled), Event-Driven, No Delay.",
      "5. Plug the line cords and the MVP130BG supply into the rack power strip. Do not use extension cords.",
    ],
  },
};
