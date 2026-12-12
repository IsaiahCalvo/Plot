import type { AvLine, CableSpec, PartSpec, TypicalSpec } from "../types.ts";

/**
 * Off-grid camera poles: no building power or network at the pole, so the
 * pole carries its own solar power and LTE (Camden gap 1, Cape May gap 4).
 * Both draw as a pole elevation on finished grade (elev view mount "pole").
 *
 * M11, Gridless Sentry 2 (GS2-LTE-3): a battery, LTE modem and three PoE
 * ports in one box on the pole, charged by two pairs of 220 W panels through
 * two GSX-019 two-panel adapters and two GSX-024 20 ft extender pairs (cable
 * SL). The cameras (any pole camera Typical, like N12) home to the Sentry's
 * PoE ports a few feet away: set each camera's Switch to the Sentry's tag.
 * Parts and port names from Gridless quote 1560406 as EDC built Camden
 * Academy (clickup-rebuilds/11-camden/work/m10.json); Gridless publishes no
 * datasheet, so the outline sizes are Camden's and the notes say to confirm.
 *
 * Q9, Verkada CR63-E remote camera on Verkada's own solar kit (Cape May
 * Public Works calculator): ACC-POLE-1 12 ft above-grade pole, ACC-SOLP-100W-1
 * panel on the ACC-MNT-SOLP-1 pole mount, ACC-BAT-430WH-E-1 battery behind the
 * panel, and the ACCX-TAP-DC100-E AC/DC power tap. Sizes and ports from
 * Verkada's datasheets: CR63-E 4.00 x 12.50 x 10.00 in, solar MC4 pigtail
 * (16-40 V, 96 W), passive PoE RJ45 (48-57 V, 65 W, for the AC pole tap),
 * built-in LTE; panel 30.12 x 29.92 x 1.18 in, 1.5 m lead; battery 17.03 x
 * 5.91 x 3.58 in, 16 V, MC4 solar input, RJ45 passive PoE, an M12 cable to
 * the camera; up to two batteries ride behind the panel on its mount.
 */

const rj = (name: string, text: string) => ({ name, text, jack: "rj45" as const, role: "data" as const });
const pair = (name: string, text: string, plus: "power" | "source") => [
  { name: `${name} +`, text: `${text} +`, role: `${plus}+` as const },
  { name: `${name} -`, text: `${text} -`, role: `${plus}-` as const },
];

// ---- M11: Gridless Sentry 2 -------------------------------------------------

const SENTRY: PartSpec = {
  id: "SEN", kind: "powerSupply", label: "Solar Power and LTE Unit", keyText: "Gridless, Sentry 2 Battery, LTE Modem and PoE Unit, GS2-LTE-3", productId: "Gridless GS2-LTE-3",
  size: { w: 16, h: 20, d: 9 }, mount: { heightIn: 120, ref: "floor" }, slot: "wall", face: "both",
  terminals: [...pair("Solar 1", "SOLAR 1", "power"), ...pair("Solar 2", "SOLAR 2", "power"), rj("PoE 1", "PoE OUT 1"), rj("PoE 2", "PoE OUT 2"), rj("PoE 3", "PoE OUT 3 (Spare)")],
};

const SENTRY_MOUNT: PartSpec = {
  id: "MNT", kind: "mountKit", label: "Sentry Pole Mount Kit", keyText: "Gridless, Pole Mount Kit, Straps for Poles up to 4 in, GSX-001", productId: "Gridless GSX-001",
  size: { w: 4, h: 12, d: 2 }, mount: { heightIn: 120, ref: "floor" }, slot: "wall", face: "both", priority: -1, terminals: [],
};

/** One pair of 220 W panels on a double mount; the job buys two (qty), the drawing shows both. */
const panels = (id: "PV1" | "PV2"): PartSpec => ({
  id, kind: "powerSupply", art: "solarPanel", label: "Solar Panel Pair", keyText: "Gridless, Solar Panel Pair, Two 220 W Panels on a Double Solar Mount, GSX-SP-2", productId: "Gridless GSX-SP-2",
  ...(id === "PV1" ? { qty: 2 } : { keyAs: "PV1" }),
  size: { w: 40, h: 60, d: 2 }, mount: { heightIn: 186, ref: "floor" }, slot: "wall", face: "both",
  terminals: [...pair("1", "Panel 1", "source"), ...pair("2", "Panel 2", "source")],
});

/** GSX-019: two panels onto one Sentry solar port. */
const adapter = (id: "YAD1" | "YAD2"): PartSpec => ({
  id, kind: "other", label: "Solar Adapter", keyText: "Gridless, Adapter for Two Solar Panels on One Port, GSX-019", productId: "Gridless GSX-019",
  ...(id === "YAD1" ? { qty: 2 } : { keyAs: "YAD1" }),
  size: { w: 3, h: 6, d: 1 }, mount: { heightIn: 150, ref: "floor" }, slot: "wall", face: "both",
  // Terminals ordered so the wiring draws no crossing: the panel leads come in from the outside, OUT faces the Sentry.
  terminals: id === "YAD1"
    ? [...pair("In 2", "IN 2", "power"), ...pair("In 1", "IN 1", "power"), ...pair("Out", "OUT", "source")]
    : [...pair("Out", "OUT", "source"), ...pair("In 2", "IN 2", "power"), ...pair("In 1", "IN 1", "power")],
  factoryWiring: [{ from: "In 1 +", to: "Out +" }, { from: "In 2 +", to: "Out +" }, { from: "In 1 -", to: "Out -" }, { from: "In 2 -", to: "Out -" }],
});

/** The 20 ft extender pair each adapter rides down the pole on: cable SL, bought as a part. */
const EXTENDER: PartSpec = {
  id: "EXT", kind: "other", label: "Solar Extension Cable", keyText: "Gridless, 20 ft Solar Extension Cable Pair (Cable SL), GSX-024", productId: "Gridless GSX-024", qty: 2,
  size: { w: 1, h: 1, d: 1 }, mount: { heightIn: 40, ref: "floor" }, slot: "wall", face: "both", priority: -2, terminals: [],
};

const GRIDLESS_LICENSE: PartSpec = {
  id: "LIC", kind: "other", label: "Gridless License", keyText: "Gridless, Sentry LTE and Cloud License, 3 Years, GS-LIC-3Y", productId: "Gridless GS-LIC-3Y",
  size: { w: 1, h: 1, d: 1 }, mount: { heightIn: 20, ref: "floor" }, slot: "wall", face: "both", priority: -2, terminals: [],
};

const GRIDLESS_POLE: PartSpec = {
  id: "POLE", kind: "mountKit", art: "mast", label: "Pole", keyText: "Steel Pole, 4 in Max. Diameter, on Concrete Base, Grounded", productId: "Pole", byOthers: true,
  size: { w: 4, h: 216, d: 4 }, mount: { heightIn: 108, ref: "floor" }, slot: "overDoor", face: "both", terminals: [],
};

const lead = (id: string, pv: "PV1" | "PV2", n: "1" | "2", yad: "YAD1" | "YAD2"): CableSpec => ({
  id, code: "", tickText: "Panel Lead",
  conductors: [
    { color: "Red", to: [{ part: pv, terminal: `${n} +` }, { part: yad, terminal: `In ${n} +` }] },
    { color: "Black", to: [{ part: pv, terminal: `${n} -` }, { part: yad, terminal: `In ${n} -` }] },
  ],
});
const solarRun = (id: string, yad: "YAD1" | "YAD2", port: "Solar 1" | "Solar 2"): CableSpec => ({
  id, code: "SL",
  conductors: [
    { color: "Red", to: [{ part: yad, terminal: "Out +" }, { part: "SEN", terminal: `${port} +` }] },
    { color: "Black", to: [{ part: yad, terminal: "Out -" }, { part: "SEN", terminal: `${port} -` }] },
  ],
});
const line = (cable: string, from: string, lands: string[], to: string, drops: string[]): AvLine => ({ cable, from: { part: from, lands }, drops: [{ part: to, lands: drops }] });

export const SOLAR_M11: TypicalSpec = {
  code: "M11",
  title: "Miscellaneous Type M11 Detail",
  font: "arial",
  context: {
    kind: "elev",
    ceilingIn: 216,
    views: [
      {
        caption: "Pole Elevation - Solar Power and LTE Unit",
        mount: "pole",
        widthIn: 120,
        ceilingIn: 216,
        scale: 1 / 48,
        parts: ["POLE", "PV1", "PV2", "YAD1", "YAD2", "SEN"],
        at: { POLE: 60, PV1: 38, PV2: 82, YAD1: 52, YAD2: 68, SEN: 60 },
        runs: [
          { from: "PV1", to: "YAD1" },
          { from: "PV2", to: "YAD2" },
          // One label for both legs: a second "SL" landed on the Sentry's key bubble.
          { from: "YAD1", to: "SEN", words: ["SL"] },
          { from: "YAD2", to: "SEN" },
        ],
        dims: ["PV1", "SEN"],
      },
    ],
  },
  deviceOrder: ["PV1", "YAD1", "SEN", "YAD2", "PV2"],
  parts: [SENTRY, SENTRY_MOUNT, panels("PV1"), panels("PV2"), adapter("YAD1"), adapter("YAD2"), EXTENDER, GRIDLESS_LICENSE, GRIDLESS_POLE],
  cables: [lead("P1A", "PV1", "1", "YAD1"), lead("P1B", "PV1", "2", "YAD1"), lead("P2A", "PV2", "1", "YAD2"), lead("P2B", "PV2", "2", "YAD2"), solarRun("SL1", "YAD1", "Solar 1"), solarRun("SL2", "YAD2", "Solar 2")],
  avLines: [
    line("P1A", "PV1", ["1 +", "1 -"], "YAD1", ["In 1 +", "In 1 -"]),
    line("P1B", "PV1", ["2 +", "2 -"], "YAD1", ["In 2 +", "In 2 -"]),
    line("P2A", "PV2", ["1 +", "1 -"], "YAD2", ["In 1 +", "In 1 -"]),
    line("P2B", "PV2", ["2 +", "2 -"], "YAD2", ["In 2 +", "In 2 -"]),
    line("SL1", "YAD1", ["Out +", "Out -"], "SEN", ["Solar 1 +", "Solar 1 -"]),
    line("SL2", "YAD2", ["Out +", "Out -"], "SEN", ["Solar 2 +", "Solar 2 -"]),
  ],
  notes: {
    heading: "Mounting Details:",
    paragraphs: [
      "No power or network at the pole: the Sentry's battery, charged by four 220 W panels, powers the pole's cameras over PoE, and its built-in LTE modem carries their video to the cloud. Each camera's cable homes to a Sentry PoE port on the same pole.",
      "Each GSX-019 adapter joins two panels onto one Sentry solar port; a 20 ft extender pair (GSX-024, cable SL) runs each adapter down the pole to the Sentry.",
      "Face the panels south. Mount them above the cameras so they do not shade or block the view.",
      "Bond the pole and the Sentry to the pole's ground (by others).",
      "PoE port 3 is a spare for a third device. Port names and outline sizes follow Gridless's quote; confirm them on the Sentry 2 install guide. Size the panels and battery by Gridless's solar study for the site.",
    ],
  },
};

// ---- Q9: Verkada CR63-E on Verkada's solar kit ------------------------------

const CR63: PartSpec = {
  id: "CAM", kind: "camera", label: "Remote Camera", keyText: "Verkada, Outdoor Remote Camera, 4K, Zoom Lens, Built-In LTE, 512 GB, CR63-512E-HW", productId: "Verkada CR63-E",
  size: { w: 4, h: 12.5, d: 10 }, mount: { heightIn: 136, ref: "floor" }, slot: "wall", face: "both",
  terminals: [
    { name: "PoE", text: "Passive PoE", jack: "rj45", role: "data" },
    { name: "BAT", text: "Battery (M12)", role: "power+" },
  ],
};

const CR_PANEL: PartSpec = {
  id: "PV", kind: "powerSupply", art: "solarPanel", label: "Solar Panel", keyText: "Verkada, 100 W Solar Panel, ACC-SOLP-100W-1", productId: "Verkada ACC-SOLP-100W-1",
  size: { w: 30.12, h: 29.92, d: 1.18 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both",
  terminals: [{ name: "+", text: "MC4 +", role: "source+" }, { name: "-", text: "MC4 -", role: "source-" }],
};

const CR_PANEL_MOUNT: PartSpec = {
  id: "SMT", kind: "mountKit", label: "Solar Panel Pole Mount", keyText: "Verkada, Solar Panel Pole Mount, Holds the Panel and up to Two Batteries, ACC-MNT-SOLP-1", productId: "Verkada ACC-MNT-SOLP-1",
  size: { w: 6, h: 24, d: 4 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", priority: -1, terminals: [],
};

const CR_BATTERY: PartSpec = {
  id: "BAT", kind: "battery", label: "Backup Battery", keyText: "Verkada, 430 Wh Backup Battery for CR Camera, Behind the Solar Panel, ACC-BAT-430WH-E-1", productId: "Verkada ACC-BAT-430WH-E-1",
  size: { w: 5.91, h: 17.03, d: 3.58 }, mount: { heightIn: 96, ref: "floor" }, slot: "wall", face: "both", priority: -1,
  terminals: [
    { name: "CAM", text: "Camera (M12)", role: "source+" },
    { name: "Solar +", text: "Solar MC4 +", role: "power+" },
    { name: "Solar -", text: "Solar MC4 -", role: "power-" },
  ],
};

const CR_TAP: PartSpec = {
  id: "TAP", kind: "powerSupply", label: "AC Pole Power Tap", keyText: "Verkada, AC/DC 7-Pin Power Tap, 100 W PoE Output, Outdoor (FP287A-180-BEN-A), ACCX-TAP-DC100-E", productId: "Verkada ACCX-TAP-DC100-E",
  size: { w: 6, h: 8, d: 3 }, mount: { heightIn: 60, ref: "floor" }, slot: "wall", face: "both",
  terminals: [{ name: "AC", text: "AC In", jack: "cord", role: "mains" }, rj("PoE", "PoE Out")],
};

const CR_POLE: PartSpec = {
  id: "POLE", kind: "mountKit", art: "mast", label: "Pole", keyText: "Verkada, 12 ft Above Grade Pole for CR Camera and Accessories, Direct Burial in Concrete, ACC-POLE-1", productId: "Verkada ACC-POLE-1",
  size: { w: 4, h: 144, d: 4 }, mount: { heightIn: 72, ref: "floor" }, slot: "overDoor", face: "both", terminals: [],
};

export const SOLAR_CR63_Q9: TypicalSpec = {
  code: "Q9",
  title: "Camera Type Q9 Detail",
  font: "arial",
  leadPart: "CAM",
  context: {
    kind: "elev",
    ceilingIn: 144,
    views: [
      {
        caption: "Pole Elevation - Remote Camera on Solar Power",
        mount: "pole",
        widthIn: 72,
        ceilingIn: 144,
        scale: 1 / 36,
        parts: ["POLE", "CAM", "PV", "SMT", "TAP"],
        at: { POLE: 36, CAM: 40, PV: 36, SMT: 36, TAP: 36 },
        // The camera's height dimension would run up the pole itself: the Camera Schedule carries it.
        dims: ["PV"],
      },
    ],
  },
  deviceOrder: ["TAP", "CAM", "BAT", "PV"],
  parts: [CR63, CR_PANEL, CR_PANEL_MOUNT, CR_BATTERY, CR_TAP, CR_POLE],
  cables: [
    {
      id: "PVL", code: "", tickText: "Panel Lead (MC4)",
      conductors: [
        { color: "Red", to: [{ part: "PV", terminal: "+" }, { part: "BAT", terminal: "Solar +" }] },
        { color: "Black", to: [{ part: "PV", terminal: "-" }, { part: "BAT", terminal: "Solar -" }] },
      ],
    },
    { id: "M12", code: "", tickText: "M12 Cable", conductors: [{ color: "Black", to: [{ part: "BAT", terminal: "CAM" }, { part: "CAM", terminal: "BAT" }] }] },
    { id: "POE", code: "", tickText: "Patch Cable", from: "TAP", plugTo: "CAM:PoE", conductors: [] },
    { id: "AC", code: "", home: "To 120 VAC at the Pole (By Others)", plugTo: "TAP:AC", conductors: [] },
  ],
  avLines: [
    line("PVL", "PV", ["+", "-"], "BAT", ["Solar +", "Solar -"]),
    line("M12", "BAT", ["CAM"], "CAM", ["BAT"]),
    { cable: "POE", from: { part: "TAP", lands: ["PoE"] }, drops: [{ part: "CAM", lands: ["PoE"] }] },
    { cable: "AC", drops: [{ part: "TAP", lands: ["AC"] }] },
  ],
  notes: {
    heading: "Mounting Details:",
    paragraphs: [
      "No network cable: the camera's built-in LTE modem (two SIM slots) carries its video to Verkada Command. It runs on its own battery, charged by the 100 W panel.",
      "The panel and up to two 430 Wh batteries ride the ACC-MNT-SOLP-1 pole mount, the batteries behind the panel. The panel's own 1.5 m lead plugs into the battery's solar MC4 input; the M12 cable in the battery's box runs to the camera.",
      "Where 120 VAC reaches the pole, the AC/DC pole tap powers the camera through its passive PoE pigtail (48-57 V only; active PoE will not work).",
      "Face the panel south, unshaded, tilted about 40 degrees (Verkada's year-round tilt for the US). Set ACC-POLE-1 in concrete, direct burial, and ground it (by others).",
      "Verkada publishes no pole diameter or power tap size: the pole draws 4 in and the tap as an outline. Confirm both, and the panel and camera heights, on Verkada's install guides.",
    ],
  },
};

// ---- Gridless 5G parts (blind test 3 job 01, Carteret Chrome Park) -----------------------------------------------

/**
 * Gridless's Sentry 0 communications kit with 5G and no solar or battery: EDC's Carteret calculator (Verkada 3.7, Bill
 * of Materials) buys one GSO-5G-4, "Gridless Sentry 0 All-in-one Communications Kit/Rugged Case Built in Antenna/Ac
 * Powered required", for the Borough's pole that has 120 V but no network (INT p.2 "Gridless-2 (GSO-5G-4)"; INT p.3
 * "Gridless Kit 1, 120V 24/7": a 5G modem and a PoE++ switch in one case). Gridless publishes no data sheet: the four
 * PoE ports follow the part number's last digit, as the GS2-000-3 on the same bill is the "3 POE Ports" Sentry 2, and
 * the outline is the Sentry 2's (above). Confirm both on the Gridless quote.
 */
export const GRIDLESS_SENTRY0_5G: PartSpec = {
  id: "SEN0", kind: "powerSupply", label: "5G Communications Unit", keyText: "Gridless, Sentry 0 Communications Kit, 5G, Built-In Antenna, 120 VAC Powered, GSO-5G-4", productId: "Gridless GSO-5G-4",
  size: { w: 16, h: 20, d: 9 }, mount: { heightIn: 120, ref: "floor" }, slot: "wall", face: "both",
  terminals: [
    { name: "AC L", text: "120 VAC L", role: "mains" },
    { name: "AC N", text: "120 VAC N", role: "mains" },
    rj("PoE 1", "PoE++ OUT 1"), rj("PoE 2", "PoE++ OUT 2"), rj("PoE 3", "PoE++ OUT 3"), rj("PoE 4", "PoE++ OUT 4"),
  ],
};

/**
 * The 5G modem a Sentry 2 takes in place of its LTE (Carteret's calculator: one GSX-H5G-T, "Gridless - 5G Modem Add-on
 * High Speed Dual Simm Router", with the GS2-000-3 on the Union St pole; Englewood Parks, hub job 13, bought the older
 * GSX-5G-EXT with each GS2-000-4). It rides in the Sentry's case and links to it by Ethernet.
 */
export const GRIDLESS_5G_ADDON: PartSpec = {
  id: "M5G", kind: "other", label: "5G Modem Add-On", keyText: "Gridless, 5G Modem Add-On, High Speed Dual SIM Router, GSX-H5G-T", productId: "Gridless GSX-H5G-T",
  size: { w: 6, h: 8, d: 2 }, mount: { heightIn: 120, ref: "floor" }, slot: "wall", face: "both",
  terminals: [rj("LAN", "LAN to the Sentry")],
};
