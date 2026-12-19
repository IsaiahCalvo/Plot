import type { PartSpec } from "../types.ts";

/**
 * WilsonPro Enterprise 1300 booster parts for M7. Ports, power and kit from
 * Wilson's installation guide GDE000151_1300-1300R_Rev01 (pp. 1, 5, 7, 42-44)
 * and spec sheets; sources: docs/ui/build-v3/typical-gen/intrusion-cellular.md.
 * Every RF port is 50 ohm N-female.
 */

const n = (name: string, text: string) => ({ name, text, jack: "n" as const, role: "data" as const });

/** Enterprise 1300 (460149): three outside ports (one band each in split mode), one inside port, all on top; 110-240 VAC, 30 W. */
export const AMP_1300: PartSpec = {
  id: "AMP", kind: "amplifier", label: "Cell Signal Amplifier", keyText: "WilsonPro, Enterprise 1300 Cell Signal Amplifier, 460149", productId: "WilsonPro Enterprise 1300",
  stencil: { model: "wilson/1300", view: "front" },
  size: { w: 19, h: 12, d: 2.5 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
  terminals: [
    n("OUT1", "OUTSIDE 1"),
    // Split mode (M7 note 6): a donor per band on OUTSIDE 1 to 3 (Woodbury West End, hub job 103 gap 2).
    n("OUT2", "OUTSIDE 2"),
    n("OUT3", "OUTSIDE 3"),
    n("IN", "INSIDE"),
    { name: "ETH", text: "ETHERNET", jack: "rj45", role: "data" },
    { name: "AC", text: "POWER SUPPLY", jack: "cord", role: "mains" },
  ],
};

export const BACKBOARD: PartSpec = {
  id: "BB", kind: "other", art: "backboard", label: "Plywood Backboard", keyText: "3/4\" Fire-Rated Plywood Backboard, 4'-0\" x 8'-0\"", productId: "Plywood backboard", byOthers: true,
  size: { w: 48, h: 96, d: 0.75 }, mount: { heightIn: 54, ref: "floor" }, slot: "backboard", face: "both", role: "enclosure", terminals: [],
};

/** Outdoor directional donor antenna on a pipe mast, aimed at the tower (311233 spec sheet: 1.25-2 in mast). */
export const DONOR: PartSpec = {
  id: "DON", kind: "donorAntenna", label: "Donor Antenna", keyText: "WilsonPro, Wideband Directional Antenna, Outdoor, 311233 (314411 in the kit)", productId: "WilsonPro 311233",
  stencil: { model: "wilson/311233", view: "side" },
  size: { w: 3.7, h: 12.1, d: 8.2 }, mount: { heightIn: 196, ref: "floor" }, slot: "wall", face: "both",
  terminals: [n("N", "N-FEMALE")],
};

/** Roof pipe mast, bonded to the building ground (NEC 810.15). Not in Wilson's kit. */
export const MAST: PartSpec = {
  id: "MST", kind: "mountKit", art: "mast", label: "Antenna Mast", keyText: "Antenna Pipe Mast, 1-1/4\" to 2\", on Non-Penetrating Roof Mount", productId: "Pipe mast", byOthers: true,
  size: { w: 2, h: 72, d: 2 }, mount: { heightIn: 168, ref: "floor" }, slot: "overDoor", face: "both",
  terminals: [],
};

/** Lightning surge protector 859902 at the point of entry, grounded (guide p. 5). */
export const SURGE: PartSpec = {
  id: "SP", kind: "surgeProtector", label: "Surge Protector", keyText: "WilsonPro, Lightning Surge Protector, 50 Ohm, 859902", productId: "WilsonPro 859902",
  stencil: { model: "wilson/859902", view: "front" },
  size: { w: 5, h: 1.75, d: 1.25 }, mount: { heightIn: 140, ref: "floor" }, slot: "frameHead", face: "both",
  terminals: [n("ANT", "ANTENNA"), n("AMP", "AMPLIFIER"), { name: "GND", text: "GROUND SCREW", role: "ground" }],
};

const coupler = (id: string, model: string, label: string, keyText: string, ports: [string, string][], x: number): PartSpec => ({
  id, kind: "splitter", label, keyText, productId: `WilsonPro ${model}`,
  stencil: { model: `wilson/${model}`, view: "front" },
  size: { w: 3.4, h: 3.54, d: 0.9 }, mount: { heightIn: x, ref: "floor" }, slot: "aboveCeiling", face: id === "TAP" ? "entry" : "exit",
  terminals: ports.map(([name, text]) => n(name, text)),
});

/** -10 dB tap 859119: the near dome on TAP, the rest of the run on THRU (Wilson: "2 antennas ... similar power with uneven cable runs"). */
export const TAP = coupler("TAP", "859119", "Tap, -10 dB", "WilsonPro, Tap, -10 dB, 50 Ohm, 859119", [["IN", "INPUT"], ["TAP", "TAP"], ["THRU", "THRU"]], 118);
/** 2-way splitter 859105, -3 dB. */
/** -7 dB tap 859120: EDC's addon designs chain three of them, a dome on each TAP and the last THRU to the far dome (hub job 103). */
export const TAP_7DB = coupler("TAP", "859120", "Tap, -7 dB", "WilsonPro, Tap, -7 dB, 50 Ohm, 859120", [["IN", "INPUT"], ["TAP", "TAP"], ["THRU", "THRU"]], 118);

export const SPLITTER = coupler("SPL", "859105", "Splitter, 2-Way", "WilsonPro, Splitter, 2-Way, -3 dB, 50 Ohm, 859105", [["IN", "INPUT"], ["OUT1", "OUTPUT 1"], ["OUT2", "OUTPUT 2"]], 118);

/** Dome ceiling antenna 304412, through the tile on its N connector. */
export const dome = (id: string): PartSpec => ({
  id, kind: "serverAntenna", label: "Dome Antenna", keyText: "WilsonPro, Dome Ceiling Antenna, Indoor, 50 Ohm, 304412", keyAs: id === "DM1" ? undefined : "DM1", productId: "WilsonPro 304412",
  stencil: { model: "wilson/304412", view: "side" },
  size: { w: 7.3, h: 3.87, d: 7.3 }, mount: { heightIn: 1.37, ref: "ceiling" }, slot: "ceiling", face: id === "DM1" ? "entry" : id === "DM2" ? "exit" : "entry", ...(id === "DM3" ? { leaf: "inactive" as const } : {}),
  terminals: [n("N", "N-FEMALE")],
});

export const GROUND_BAR: PartSpec = {
  id: "TGB", kind: "other", label: "Ground Bar", keyText: "Telecommunications Ground Bar, Bonded to the Building Grounding Electrode", productId: "Telecom ground bar", byOthers: true,
  size: { w: 12, h: 2, d: 1 }, mount: { heightIn: 90, ref: "floor" }, slot: "wallHinge", face: "both", terminals: [],
};
