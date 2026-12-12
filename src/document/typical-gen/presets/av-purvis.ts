import type { PartSpec, Terminal, TypicalSpec } from "../types.ts";
import { AV_LEGEND, BACK_CAN, NEXT, RJ45, SUPPORT_WIRES, backBox, cat6, speakerLine } from "./av-parts.ts";

/**
 * Purvis fire station alerting, combined with overhead paging (blind test set 11 job 03, Worcester South Division:
 * T-020 "Station Alerting / Paging Combined-Use Purvis Symbol List"; T-400 rack space for station alerting).
 * Sources: purvis.com "FSAS equipment" (the Station Control Unit (SCU) runs the station; the Audio/Relay Expansion
 * Module (ARXM) adds audio zones and dry contact relays; the Dorm Remote Gateway (DRG) serves the dorm remotes; an
 * "Ambient Noise Sensing device" raises the speakers so alerts stay audible; the Turnout Timer counts the turnout),
 * and two public Purvis bills of material (Washoe County, Reno airport station, 2024; Worcester bid 8856-W7) for part
 * numbers: "Recessed Speaker, 8" with Red/White LED Ring (25/70v)" 315-141001-131-RW, "Recessed Speaker Mount"
 * 315-130360-131, "Dorm Remote (Color)" 315-410000-131-C, "Dorm Remote Gateway (DRG) 8 port" 315-400001-131-8,
 * "Audio/Relay Expansion Module (ARXM) 25/70v, 8 Zone/8 Relay" 315-442000-131-8/8, "Amplifier 1 Ch (25/70v) 250w"
 * 315-070304-131, "Station Control Unit (SCU) - No Screen" 315-030004-131-NN, "Turnout Timer" 315-210006-131-TT.
 * Neither bill lists an ambient noise sensor, so it has no part number here (owner's call, docs/research).
 * T-020 rough-in: beacon loudspeaker in a 2x2 drop tile, conduit box to box; dorm remote at +48" in a 2-gang box;
 * noise sensor at +12'-0" with its junction box above the accessible ceiling and PA cable to the next sensor, the
 * telecom room or the PA enclosure (T-504 notes 9 and 10).
 */

/** Two screws on a 25/70 V speaker's transformer: the tap set on the plan, and common. */
const TAP_COM: Terminal[] = [
  { name: "TAP", text: "Tap", role: "signal" },
  { name: "COM", text: "COM", role: "signal" },
];

const BEACON_SPK: PartSpec = {
  id: "SPK", kind: "speaker", label: "Beacon Loudspeaker", nameLines: ["Loudspeaker with Red/White LED Ring", "(Purvis 315-141001-131-RW)"],
  keyText: "Purvis, Recessed Speaker, 8 in, with Red/White LED Ring, 25/70 V, 315-141001-131-RW", productId: "Purvis 315-141001-131-RW",
  size: { w: 13, h: 3.25, d: 13 }, mount: { heightIn: 0, ref: "ceiling" }, slot: "ceiling", face: "both",
  terminals: [...TAP_COM, { name: "L+", text: "LED +", role: "signal", blockStart: true }, { name: "L-", text: "LED -", role: "signal" }],
  tapTerminal: "TAP", tapText: "Tap: as shown on the plan",
  within: "CAN",
};
const PURVIS_MOUNT: PartSpec = { ...BACK_CAN, label: "Recessed Speaker Mount", keyText: "Purvis, Recessed Speaker Mount, 315-130360-131", productId: "Purvis 315-130360-131" };

export const PURVIS_BEACON_V45: TypicalSpec = {
  code: "V45",
  title: "Paging Type V45 Detail",
  subtitle: "Loudspeaker with Beacon Light (Purvis Station Alerting)",
  font: "arial",
  context: {
    kind: "av", ceilingIn: 108, plenumIn: 24,
    views: [{ mount: "tile", caption: "Recessed Ceiling Mounted - 2'x2' Drop Tile", parts: ["SPK", "CAN", "WIRE"] }],
    cableCallout: ["18/2 Speaker Cable and 18/2 Light Pair", "thru 3/4\" conduit box to box"],
  },
  parts: [BEACON_SPK, PURVIS_MOUNT, SUPPORT_WIRES],
  cables: [
    speakerLine("U1", "To Station Alerting ARXM, Zone Output", "SPK-xx-yy"),
    { id: "U3", code: "U3", label: "SPK-xx-yy", home: "To Station Alerting ARXM, Light Output", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
  ],
  avLines: [
    { cable: "U1", drops: [{ part: "SPK", lands: ["TAP", "COM"] }] },
    { cable: "U3", drops: [{ part: "SPK", lands: ["L+", "L-"] }] },
  ],
  labelLegend: AV_LEGEND,
  operation: { heading: "Station Alerting", paragraphs: ["On an alert the station controller tones out only the zones of the units called. The speaker plays the alert and its LED ring lights red or white, so a crew in a loud room still sees it."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Loop the speaker line from speaker to speaker on its zone. Set each tap as shown on the plan.",
      "2. Run the LED ring's pair home to the ARXM light output for its zone. LED ring voltage: TBD. Get it and the wire size from Purvis before rough-in.",
      "3. Hang the mount from structure on its own support wires, independent of the ceiling.",
      "4. Keep the speaker line and the light pair apart from data cable.",
    ],
  },
};

const DORM_REMOTE: PartSpec = {
  id: "DR", kind: "av_control", label: "Dorm Remote", nameLines: ["Dorm Remote, Color", "(Purvis 315-410000-131-C)"],
  keyText: "Purvis, Dorm Remote, Color, 315-410000-131-C", productId: "Purvis 315-410000-131-C",
  size: { w: 4.5, h: 4.5, d: 1.5 }, mount: { heightIn: 48, ref: "floor" }, slot: "wall", face: "both", operable: true, dimension: true,
  terminals: [RJ45],
  within: "BOX",
};

export const PURVIS_DORM_REMOTE_V46: TypicalSpec = {
  code: "V46",
  title: "Paging Type V46 Detail",
  subtitle: "Dorm Remote (Purvis Station Alerting)",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "wall", caption: "Wall Mounted - By the Bunk Room Door", widthIn: 48, parts: ["DR", "BOX"] }], cableCallout: ["CAT6 Cable", "thru 3/4\" conduit to accessible ceiling"] },
  parts: [DORM_REMOTE, backBox("BOX", "2-Gang Box", 48, { w: 4, h: 4, d: 2.125 })],
  cables: [cat6("A1", "To Dorm Remote Gateway (DRG) Port", "DR-xx-yy", "DR")],
  avLines: [{ cable: "A1", drops: [{ part: "DR", lands: ["ETHERNET"] }], outlet: true }],
  labelLegend: AV_LEGEND,
  operation: { heading: "Dorm Remote", paragraphs: ["The crew in the bunk room sets which units wake them and the room's light and volume. On an alert for their unit, the room lights come up and the speakers play."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One CAT6 home run from each dorm remote to its own DRG port. A DRG takes 8 or 16 dorm remotes.",
      "2. Dorm remote power: TBD. Get from Purvis whether the DRG port powers it.",
      "3. Dorm remote shall be mounted {DR} AFF to center, by the door, unless otherwise noted.",
      "4. Route the cable so the dorm remote controls its own room's lights and speakers, as the plans show.",
    ],
  },
};

const NOISE_SENSOR: PartSpec = {
  id: "NS", kind: "microphone", label: "Ambient Noise Sensor", nameLines: ["Ambient Noise Sensor", "(Purvis, Ceiling Mounted)"],
  keyText: "Purvis, Ambient Noise Sensor, Ceiling Mounted, TBD", productId: "Purvis TBD",
  size: { w: 4, h: 1.5, d: 4 }, mount: { heightIn: 0, ref: "ceiling" }, slot: "ceiling", face: "both",
  terminals: [{ name: "S+", text: "Sense +", role: "audioOut" }, { name: "S-", text: "Sense -", role: "audioOut" }],
  within: "JB",
};
const SENSOR_BOX: PartSpec = {
  ...BACK_CAN, id: "JB", label: "Junction Box Above Ceiling", keyText: "4\" Square Junction Box Above the Accessible Ceiling", productId: "4\" square junction box (by others)",
  byOthers: true, keyed: false, size: { w: 4, h: 2.125, d: 4 },
};

export const PURVIS_NOISE_SENSOR_V47: TypicalSpec = {
  code: "V47",
  title: "Paging Type V47 Detail",
  subtitle: "Ambient Noise Sensor (Purvis Station Alerting)",
  font: "arial",
  context: {
    kind: "av", ceilingIn: 144, plenumIn: 24,
    views: [{ mount: "tile", caption: "Ceiling Mounted at 12'-0\" AFF", parts: ["NS"] }],
    cableCallout: ["Shielded Audio Pair", "thru 1\" rigid conduit"],
  },
  parts: [NOISE_SENSOR, SENSOR_BOX],
  cables: [{ id: "U4", code: "U4", label: "NS-xx-yy", home: "To Station Alerting ARXM, Noise Sensor Input", conductors: [{ color: "Black", to: [] }, { color: "Red", to: [] }] }],
  avLines: [{ cable: "U4", drops: [{ part: "NS", lands: ["S+", "S-"] }] }],
  labelLegend: AV_LEGEND,
  operation: { heading: "Noise Sensing", paragraphs: ["The sensor hears the room. When the room gets loud, the station alerting system turns up that zone's speakers so the alert stays clear."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Mount the sensor in the ceiling at 12'-0\" AFF, away from speakers and air outlets. Put its junction box above the accessible ceiling.",
      "2. Run 1\" rigid conduit and the shielded pair to the next sensor, the telecom room or the station alerting enclosure, as the plans show.",
      "3. Sensor part number: TBD. Get it and the cable type from Purvis before rough-in.",
    ],
  },
};

const ETH: Terminal = { name: "ETH", text: "RJ45", jack: "rj45", role: "data" };
const shelf = (p: Omit<PartSpec, "mount" | "slot" | "face" | "within">, heightIn: number): PartSpec => ({ ...p, mount: { heightIn, ref: "floor" }, slot: "backboard", face: "both", within: "RACK" });

const PURVIS_RACK: PartSpec = {
  id: "RACK", kind: "mountKit", role: "enclosure", label: "Station Alerting Rack", keyText: "Purvis, Rack 18U, Wall Mount, 315-380001-100", productId: "Purvis 315-380001-100",
  keyed: true, size: { w: 20.5, h: 31.5, d: 18 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both", terminals: [],
};
const SCU = shelf({
  id: "SCU", kind: "av_control", label: "Station Control Unit", nameLines: ["Station Control Unit", "(Purvis SCU, 315-030004-131-NN)"], keyText: "Purvis, Station Control Unit (SCU), No Screen, 315-030004-131-NN", productId: "Purvis 315-030004-131-NN",
  size: { w: 19, h: 3.5, d: 14 }, terminals: [{ ...ETH, name: "WAN", text: "WAN" }, { ...ETH, name: "LAN1", text: "LAN 1" }, { ...ETH, name: "LAN2", text: "LAN 2" }, { name: "AO+", text: "Audio +", role: "audioOut", blockStart: true }, { name: "AO-", text: "Audio -", role: "audioOut" }],
}, 72);
const AMP = shelf({
  id: "AMP", kind: "amplifier", label: "Amplifier", nameLines: ["Amplifier, 1 Ch, 250 W at 70 V", "(Purvis 315-070304-131)"], keyText: "Purvis, Amplifier 1 Ch, 25/70 V, 250 W, 315-070304-131", productId: "Purvis 315-070304-131",
  size: { w: 19, h: 3.5, d: 14 }, terminals: [{ name: "IN+", text: "In +", role: "audioIn" }, { name: "IN-", text: "In -", role: "audioIn" }, { name: "O+", text: "70 V +", role: "signal", blockStart: true }, { name: "O-", text: "70 V -", role: "signal" }],
}, 64);
const ARXM = shelf({
  id: "ARXM", kind: "other", label: "Audio/Relay Expansion Module", nameLines: ["Audio/Relay Expansion Module, 8 Zone/8 Relay", "(Purvis ARXM, 315-442000-131-8/8)"], keyText: "Purvis, Audio/Relay Expansion Module (ARXM), 25/70 V, 8 Zone/8 Relay, 315-442000-131-8/8", productId: "Purvis 315-442000-131-8/8",
  size: { w: 19, h: 1.75, d: 10 }, terminals: [
    { name: "A+", text: "70 V In +", role: "signal" }, { name: "A-", text: "70 V In -", role: "signal" },
    { name: "Z1+", text: "Zone 1 +", role: "signal", blockStart: true }, { name: "Z1-", text: "Zone 1 -", role: "signal" },
    { name: "R1C", text: "Relay 1 C", role: "relayC", contact: "Relay 1", blockStart: true }, { name: "R1NO", text: "Relay 1 NO", role: "relayNO", contact: "Relay 1" },
    { name: "NS+", text: "Sense +", role: "audioIn", blockStart: true }, { name: "NS-", text: "Sense -", role: "audioIn" },
    { ...ETH, blockStart: true },
  ],
}, 58);
const DRG = shelf({
  id: "DRG", kind: "networkSwitch", label: "Dorm Remote Gateway", nameLines: ["Dorm Remote Gateway, 8 Port", "(Purvis DRG, 315-400001-131-8)"], keyText: "Purvis, Dorm Remote Gateway (DRG), 8 Port, 315-400001-131-8", productId: "Purvis 315-400001-131-8",
  size: { w: 19, h: 1.75, d: 10 }, terminals: [ETH, { ...ETH, name: "P1", text: "Port 1" }],
}, 54);

const cord = (id: string, from: string, port: string, to: string) => ({
  cable: { id, code: "", tickText: "CAT6 Patch Cord", from, plugTo: to, inRack: true, conductors: [] },
  line: { cable: id, from: { part: from, lands: [port] }, drops: [{ part: to, lands: ["ETH"] }] },
});
const pair = (id: string, code: string, label: string, home: string, fieldRun = false) => ({ id, code, label, home, ...(fieldRun ? { fieldRun } : {}), conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] });
const CORDS = [cord("PC1", "SCU", "LAN1", "ARXM"), cord("PC2", "SCU", "LAN2", "DRG")];
const RACK_LAYOUT = [
  [{ part: "SCU", words: "Purvis SCU", w: 19, h: 3.5 }],
  [{ part: "AMP", words: "Amplifier 250 W", w: 19, h: 3.5 }],
  [{ part: "ARXM", words: "ARXM 8/8", w: 19, h: 1.75 }],
  [{ part: "DRG", words: "DRG 8 Port", w: 19, h: 1.75 }],
  [{ words: "1U Vent Panel", w: 19, h: 1.75 }],
];

export const PURVIS_HEAD_V48: TypicalSpec = {
  code: "V48",
  title: "Paging Type V48 Detail",
  leadPart: "SCU",
  subtitle: "Station Alerting and Paging Head End (Purvis)",
  font: "arial",
  context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [{ mount: "cabinet", caption: "Station Alerting Rack (18U) - Front Elevation, Door Removed", widthIn: 60, parts: ["RACK"], layout: RACK_LAYOUT }] },
  deviceOrder: ["SCU", "AMP", "ARXM", "DRG"],
  parts: [PURVIS_RACK, SCU, AMP, ARXM, DRG],
  cables: [
    ...CORDS.map((c) => c.cable),
    { id: "UP", code: "A1", label: "SA-yy-zz", home: "To Dispatch Network, CAD Alerting (By Others)", plugTo: "SCU", conductors: [] },
    { id: "AU", code: "", tickText: "Audio Pair", inRack: true, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
    { id: "LI", code: "", tickText: "18/2 in Rack", inRack: true, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
    pair("Z1", "U1", "ZN-yy-01", "To Zone 1 Speakers"),
    // The beacon pairs, noise sensor pairs and dorm remote CAT6 are drawn landing here, but each is its own Device's run
    // and tag (V45, V47, V46): the head end prints no copy of them (KAL-612 fixes 178, blind test set 11 job 03 bug 4).
    pair("LT", "U3", "SA-yy-zz", "To Zone 1 Beacon Light Pairs", true),
    pair("NS", "U4", "NS-xx-yy", "From Ambient Noise Sensor", true),
    { id: "DR", code: "A1", label: "DR-xx-yy", home: "To Dorm Remote", plugTo: "DRG", fieldRun: true, conductors: [] },
  ],
  avLines: [
    ...CORDS.map((c) => c.line),
    { cable: "UP", drops: [{ part: "SCU", lands: ["WAN"] }] },
    { cable: "AU", from: { part: "SCU", lands: ["AO+", "AO-"] }, drops: [{ part: "AMP", lands: ["IN+", "IN-"] }] },
    { cable: "LI", from: { part: "AMP", lands: ["O+", "O-"] }, drops: [{ part: "ARXM", lands: ["A+", "A-"] }] },
    { cable: "Z1", from: { part: "ARXM", lands: ["Z1+", "Z1-"] }, drops: [] },
    { cable: "LT", from: { part: "ARXM", lands: ["R1C", "R1NO"] }, drops: [] },
    { cable: "NS", drops: [{ part: "ARXM", lands: ["NS+", "NS-"] }] },
    { cable: "DR", drops: [{ part: "DRG", lands: ["P1"] }] },
  ],
  labelLegend: ["Cable Label:", "yy-Rack Number", "zz-Port or Zone Number"],
  operation: { heading: "Station Alerting", paragraphs: ["Dispatch sends the call to the SCU over the network. The SCU tones out the zones of the units called, plays the alert through the amplifier and the ARXM's zone outputs, and closes the ARXM relays that light the beacons. The same speakers carry the station's overhead pages."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. One ARXM output per paging zone and one relay per zone's beacon lights. Add an ARXM for each 8 zones, and amplifiers by zone watts at 80% or less of 250 W.",
      "2. One DRG port per dorm remote: 8 or 16 port gateways.",
      "3. The dispatch link and the CAD alerting server are by others. Coordinate the SCU's addresses with the owner's IT.",
      "4. The paging microphones at the watch room plug into the SCU. Plug every line cord into the rack's UPS.",
      "5. Beacon light voltage at the relays: TBD. Get it and the noise sensor input from Purvis before rough-in.",
    ],
  },
};

/**
 * Purvis's own paging mic for its SCU (KAL-612 fixes 181, blind test set 11 job 03 gap 8: Bogen Nyquist mics beside a
 * Purvis head end, with nothing to page through). Purvis's bills buy one a station: "Handheld Wall Mount/Clip Mount
 * Microphone" 315-032003-131-E (Washoe County, Reno airport station, 2024, 1 for 1 station) and 315-032001-131-E
 * (Truckee Meadows, 2021, 11 for 11 stations); Plot keys the newer number. Job 03 T-020's "M" row: "Overhead paging
 * system microphone", device on the work surface, a 2-gang box at +18" with a 1-gang ring and 3/4" conduit to the
 * accessible ceiling, "route cable as required by system". No Purvis source says what cable the mic takes or which SCU
 * input it lands on, so the U7 balanced mic line is shown and its note asks Purvis (an owner's call, rule-evidence-audit.md).
 */
const PURVIS_MIC: PartSpec = {
  id: "MIC", kind: "microphone", label: "Paging Microphone", nameLines: ["Handheld Paging Microphone, Wall/Clip Mount", "(Purvis 315-032003-131-E)"],
  keyText: "Purvis, Handheld Wall Mount/Clip Mount Microphone, 315-032003-131-E", productId: "Purvis 315-032003-131-E",
  size: { w: 2.5, h: 1.5, d: 4 }, mount: { heightIn: 30, ref: "floor" }, slot: "wall", face: "both",
  terminals: [{ name: "M+", text: "Mic +", role: "audioOut" }, { name: "M-", text: "Mic -", role: "audioOut" }, { name: "MG", text: "Shield", role: "ground" }],
  within: "BOX",
};

export const PURVIS_MIC_V50: TypicalSpec = {
  code: "V50",
  title: "Paging Type V50 Detail",
  subtitle: "Paging Microphone (Purvis Station Alerting)",
  font: "arial",
  context: {
    kind: "av", ceilingIn: 108, plenumIn: 24,
    views: [{ mount: "wall", on: "deskMic", caption: "On the Work Surface - Section", widthIn: 36, parts: ["MIC", "BOX"] }],
    cableCallout: ["Shielded Mic Cable", "thru 3/4\" conduit"],
  },
  parts: [PURVIS_MIC, backBox("BOX", "2-Gang Box", 18, { w: 4, h: 4, d: 2.125 })],
  cables: [{ id: "U7", code: "U7", label: "PH-xx-yy", home: "To Station Control Unit (SCU), Microphone Input", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }, { color: "Drain", to: [] }] }],
  avLines: [{ cable: "U7", drops: [{ part: "MIC", lands: ["M+", "M-", "MG"] }] }],
  labelLegend: AV_LEGEND,
  operation: { heading: "Paging Microphone", paragraphs: ["Lift the mic off its clip, pick the zones or All Call at the station controller, press the talk bar and speak. The SCU plays the page on those zones' speakers."] },
  notes: {
    heading: "Notes:",
    paragraphs: [
      "1. Mic cable and the SCU input it lands on: TBD. Get them from Purvis before rough-in.",
      "2. Mount the mic's clip on the work surface. Mic box shall be mounted {BOX} AFF to center, under the work surface, unless otherwise noted.",
      "3. Keep the mic cable apart from speaker lines and power.",
    ],
  },
};

/** In the library since fix 175 (owner OK 2026-12-02): job 03 T-020, T-400 and T-504; Purvis's FSAS page and bills. The mic since fix 181. */
export const PURVIS_TYPICALS: readonly TypicalSpec[] = [PURVIS_BEACON_V45, PURVIS_DORM_REMOTE_V46, PURVIS_NOISE_SENSOR_V47, PURVIS_HEAD_V48, PURVIS_MIC_V50];
