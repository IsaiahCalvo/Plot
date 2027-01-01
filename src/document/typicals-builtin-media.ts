import { landed } from "./typical-gen/presets/lens-kit.ts";
import { cableTypeIdFor } from "./cable-types.ts";
import type { PartSpec, TypicalSpec } from "./typical-gen/types.ts";
import { systemTypical } from "./typicals-builtin-systems.ts";

const port = (name: string, text: string, jack: "rj45" | "bnc" | "lc" | "cord" | "hdmi"): NonNullable<PartSpec["terminals"]>[number] =>
  ({ name, text, jack, role: jack === "cord" ? "mains" : "data" });

function equipment(id: string, label: string, terminals: PartSpec["terminals"], keyText?: string): PartSpec {
  return { id, label, keyText, productId: keyText ?? label, kind: "other", size: { w: 6, h: 2, d: 4 }, mount: { ref: "floor", heightIn: 60 }, slot: "backboard", face: "both", terminals, byOthers: !keyText };
}

type Link = readonly [code: string, from: string, to: string, field?: boolean];

function detail(code: string, title: string, parts: PartSpec[], links: Link[], paragraphs: string[]): TypicalSpec {
  const endpoint = (value: string) => {
    const [part, terminal] = value.split(":");
    return { part: part!, lands: [terminal!] };
  };
  return {
    code, title, font: "arial",
    context: { kind: "av", ceilingIn: 108, plenumIn: 24, views: [] },
    parts,
    deviceOrder: parts.map((part) => part.id),
    cables: links.map(([cable, from, to, field], index) => ({
      id: `LINK${index}`, code: cable, conductors: [],
      ...(from ? { from: endpoint(from).part } : { home: "To local UPS receptacle" }),
      plugTo: to,
      ...(field ? { label: `MC-xx-yy-${index + 1}` } : { tickText: cable || "Factory AC adapter" }),
    })),
    avLines: links.map(([, from, to], index) => ({
      cable: `LINK${index}`, ...(from ? { from: endpoint(from) } : {}), drops: [endpoint(to)],
    })),
    notes: { heading: "Notes:", paragraphs },
  };
}

const eocParts = [
  equipment("SW", "PoE Switch", [port("ETH", "PoE Out", "rj45")]),
  equipment("BASE", "Powerstar Base", [port("ETH", "PoE In", "rj45"), port("COAX", "Coax", "bnc")], "Veracity, Powerstar Base, VHW-HWPS-B"),
  equipment("REMOTE", "Powerstar Camera Adapter", [port("COAX", "Coax", "bnc"), port("ETH", "PoE Out", "rj45")], "Veracity, Powerstar Camera Adapter, VHW-HWPS-C"),
  equipment("CAM", "IP Camera", [port("ETH", "PoE In", "rj45")]),
];

function eoc(code: string, coax: "J4" | "J5") {
  return detail(code, `PoE over ${coax === "J4" ? "RG59" : "RG6"} Coax`, eocParts, [
    ["A1", "SW:ETH", "BASE:ETH"], [coax, "BASE:COAX", "REMOTE:COAX", true], ["A1", "REMOTE:ETH", "CAM:ETH"],
  ], [
    "Use a point-to-point 75-ohm run with matching BNC terminations. Remove legacy splitters and amplifiers.",
    "Check cable length, loss and available PoE power against the adapter and camera requirements before reuse. Test the link at full camera load.",
  ]);
}

function fiber(code: string, cable: "N1" | "N3" | "N4", medium: string, sfp: string) {
  const liu = (id: string, label: string) => equipment(id, label, [port("IN", "Duplex LC", "lc"), port("OUT", "Duplex LC", "lc")], "Leviton, SDX Wall-Mount Fiber Enclosure, 5WSML-02C");
  return detail(code, `Ethernet over ${medium} Fiber`, [
    equipment("SW", "IDF Switch", [port("ETH", "LAN", "rj45")]),
    equipment("BASE", "Local Converter", [port("ETH", "LAN", "rj45"), port("OPT", "Duplex LC", "lc"), port("AC", "Adapter", "cord")], "TP-Link, Gigabit SFP Media Converter, MC220L"),
    liu("LIUA", "Local Fiber LIU"),
    liu("LIUB", "Remote Fiber LIU"),
    equipment("REMOTE", "Remote Converter", [port("ETH", "LAN", "rj45"), port("OPT", "Duplex LC", "lc"), port("AC", "Adapter", "cord")], "TP-Link, Gigabit SFP Media Converter, MC220L"),
    equipment("LAN", "Remote Network Device", [port("ETH", "LAN", "rj45")]),
    { ...equipment("SFP", "Duplex LC SFP", [], `TP-Link, Duplex LC SFP, ${sfp}`), qty: 2 },
  ], [
    ["A4", "SW:ETH", "BASE:ETH"], [cable, "BASE:OPT", "LIUA:IN"],
    [cable, "LIUA:OUT", "LIUB:IN", true], [cable, "LIUB:OUT", "REMOTE:OPT"],
    ["A4", "REMOTE:ETH", "LAN:ETH"], ["", "", "BASE:AC"], ["", "", "REMOTE:AC"],
  ], [
    "Fit one matching SFP at each converter. Fit matching LC adapter plates and terminate the backbone at both LIUs. Install duplex LC patch cords matched to the backbone fiber.",
    "Confirm transmit-to-receive polarity and test the installed fiber against the approved loss budget.",
    "Supply local power at both converters. The copper ports shown carry data only.",
  ]);
}

export const BUILTIN_MEDIA = [
  eoc("M90", "J4"), eoc("M91", "J5"),
  fiber("M92", "N3", "OS2", "TL-SM311LS"),
  fiber("M93", "N1", "OM3", "TL-SM311LM"),
  fiber("M94", "N4", "OM4", "TL-SM311LM"),
].map((spec) => {
  const typical = systemTypical({ ...spec, leadPart: "BASE" }, "misc", spec.title, ["Veracity", "TP-Link", "Leviton"]);
  const counts = new Map<string, number>();
  for (const cable of spec.cables.filter((item) => item.label)) {
    counts.set(cable.code, (counts.get(cable.code) ?? 0) + 1);
  }
  return { ...typical, defaultCable: { kind: "list" as const, items: [...counts].map(([code, count]) => ({ cableTypeId: cableTypeIdFor(code), count })) } };
});

const switchPort = equipment("SW", "IDF PoE+ Switch", [port("ETH", "PoE+", "rj45")]);
const outdoorAp = detail("W6", "Outdoor Wi-Fi AP, Shielded Cat6A and Surge Protection", [
  switchPort,
  equipment("SP", "Gigabit Ethernet Surge Protector", [port("IN", "IDF", "rj45"), port("OUT", "AP", "rj45")], "Ubiquiti, Gigabit Ethernet Surge Protector, ETH-SP-G2"),
  equipment("AP", "Outdoor Wi-Fi Access Point", [port("ETH", "PoE+", "rj45")], "HPE Aruba, Outdoor Wi-Fi Access Point, AP-575"),
], [
  ["A13", "SW:ETH", "SP:IN", true], ["A13", "SP:OUT", "AP:ETH"],
], [
  "Bond the surge protector to the building grounding system at the cable entry. Use outdoor-rated shielded Cat6A on exposed segments.",
  "Use an 802.3at or better switch port. Confirm AP power mode and throughput for the selected switch and protector before release.",
]);
export const BUILTIN_OUTDOOR_AP = systemTypical({ ...outdoorAp, leadPart: "AP" }, "network", outdoorAp.title, ["Ubiquiti", "HPE Aruba"]);

const pair = (plus: string, minus: string, role: "audioIn" | "audioOut") => [
  { name: plus, role }, { name: minus, role },
];
/**
 * The wiring diagram's left-to-right device order, apart from the key numbers (parts order).
 * Each device sits beside the one it is cabled to, and each power cord drops between a device's
 * in and out ports, so no cable crosses another (issue 843).
 */
const inOrder = (spec: TypicalSpec, deviceOrder: string[]): TypicalSpec => ({ ...spec, deviceOrder });
const room = detail("V90", "HDBaseT Display and Room Audio", [
  equipment("SRC", "Room AV Source", [port("HDMI", "HDMI Out", "hdmi")]),
  equipment("TX", "HDBaseT Transmitter", [port("HDMI", "HDMI In", "hdmi"), port("HDBT", "HDBaseT Out", "rj45")], "Atlona, HDBaseT Transmitter and Receiver Kit, AT-OME-EX-KIT"),
  { ...equipment("RX", "HDBaseT Receiver", [port("HDBT", "HDBaseT In", "rj45"), port("AC", "Power Adapter", "cord"), port("HDMI", "HDMI Out", "hdmi")]), keyed: false },
  equipment("DISPLAY", "Room Display", [port("HDMI", "HDMI In", "hdmi"), port("AC", "AC", "cord")]),
  equipment("LAN", "IDF Switch", [port("PORT", "LAN", "rj45")]),
  equipment("DSP", "Room Mixer / DSP", [port("LAN", "LAN", "rj45"), ...pair("MIC+", "MIC-", "audioIn"), port("AC", "AC", "cord"), ...pair("OUT+", "OUT-", "audioOut")], "QSC, Room Mixer / DSP, MP-M40"),
  equipment("AMP", "Room Amplifier", [...pair("IN+", "IN-", "audioIn"), port("AC", "AC", "cord"), ...pair("70V", "COM", "audioOut")], "QSC, Room Amplifier, MP-A20V"),
  equipment("MIC", "Ceiling Microphone", pair("+", "-", "audioOut"), "Shure, Overhead Condenser Microphone, MX202BP/C"),
  equipment("SPK", "70 V Ceiling Speaker", pair("70V", "COM", "audioIn"), "Bogen, 70 V Ceiling Speaker, S86T725PG8WBR"),
], [
  ["K2", "SRC:HDMI", "TX:HDMI"], ["A13", "TX:HDBT", "RX:HDBT", true], ["K2", "RX:HDMI", "DISPLAY:HDMI"],
  ["A4", "LAN:PORT", "DSP:LAN", true], ["", "", "RX:AC"], ["", "", "DISPLAY:AC"], ["", "", "DSP:AC"], ["", "", "AMP:AC"],
], [
  "The extender kit includes both endpoints. Follow the kit's power and HDBaseT link length limits.",
  "Use balanced pairs for microphone and line audio. Bond shields per the equipment manuals and enable phantom power only for a microphone that requires it.",
  "Set the amplifier channel and speaker tap to 70 V. Check total tap load before energizing.",
]);

const audio = [
  { id: "MIC", code: "U4", label: "MC-xx-yy-MIC", from: { part: "MIC", lands: ["+", "-"] }, to: { part: "DSP", lands: ["MIC+", "MIC-"] } },
  { id: "LINE", code: "U4", from: { part: "DSP", lands: ["OUT+", "OUT-"] }, to: { part: "AMP", lands: ["IN+", "IN-"] } },
  { id: "SPK", code: "U1H", label: "MC-xx-yy-SPK", from: { part: "AMP", lands: ["70V", "COM"] }, to: { part: "SPK", lands: ["70V", "COM"] } },
];
export const BUILTIN_AV_ROOM = systemTypical(landed({
  ...inOrder(room, ["SRC", "TX", "RX", "DISPLAY", "MIC", "LAN", "DSP", "AMP", "SPK"]),
  leadPart: "TX",
  cables: [...room.cables, ...audio.map(({ id, code, label }) => ({ id, code, label, conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] }))],
  avLines: [...room.avLines!, ...audio.map(({ id, from, to }) => ({ cable: id, from, drops: [to] }))],
}), "av", room.title, ["Atlona", "QSC", "Shure", "Bogen"]);

const poeSwitch = equipment("SW", "IDF PoE Switch", [port("ETH", "PoE", "rj45")]);
const bond = equipment("BOND", "Building Grounding System", [{ name: "GND", role: "ground" }]);
const ditek = (model: string) => equipment("SP", "DITEK PoE Surge Protector", [
  port("IN", "IN", "rj45"), port("OUT", "OUT", "rj45"), { name: "GND", role: "ground" },
], `DITEK, PoE Surge Protector, ${model}`);

function wired(spec: TypicalSpec, runs: readonly {
  id: string; code: string; from: string; to: string;
  source: string[]; target: string[]; colors: string[]; label?: string; tickText?: string;
}[]) {
  return landed({
    ...spec,
    cables: [...spec.cables, ...runs.map(({ id, code, label, tickText, colors }) => ({
      id, code, label, tickText, conductors: colors.map((color) => ({ color, to: [] })),
    }))],
    avLines: [...spec.avLines!, ...runs.map((run) => ({
      cable: run.id, from: { part: run.from, lands: run.source }, drops: [{ part: run.to, lands: run.target }],
    }))],
  });
}
const groundRun = {
  id: "BOND", code: "", tickText: "14 AWG Cu min.", from: "SP", to: "BOND",
  source: ["GND"], target: ["GND"], colors: ["Green"],
};

const lprIr = wired(detail("Q19", "LPR Camera with Separate IR Illuminator", [
  poeSwitch, ditek("DTK-MRJPOE"),
  equipment("CAM", "LPR Camera", [port("ETH", "PoE In", "rj45")]),
  equipment("PS", "Listed IR Power Supply", [{ name: "+", role: "source+" }, { name: "-", role: "source-" }]),
  equipment("IR", "External IR Illuminator", [{ name: "+", role: "power+" }, { name: "-", role: "power-" }]),
  bond,
], [["A13", "SW:ETH", "SP:IN", true], ["A13", "SP:OUT", "CAM:ETH"]], [
  "Land the incoming PoE cable on DITEK IN and the camera patch cable on OUT. Mount the DTK-MRJPOE in a weatherproof enclosure.",
  "Bond GND to the building grounding system with at least 14 AWG copper. Follow DITEK's grounding and protected-side cable length instructions.",
  "Use a separate listed DC supply matched to the illuminator voltage and load. Check voltage drop and aim the illuminator at the capture zone after dark.",
]), [groundRun, { id: "IRPOWER", code: "E2", label: "MC-xx-yy-IR", from: "PS", to: "IR", source: ["+", "-"], target: ["+", "-"], colors: ["Red", "Black"] }]);

const horn = inOrder(wired(detail("V93", "Exterior Nyquist IP Paging Horn", [
  poeSwitch, ditek("DTK-MRJPOEX"),
  equipment("HORN", "Outdoor IP Horn", [port("ETH", "PoE / LAN", "rj45")], "Bogen, Nyquist Outdoor IP Horn, NQ-IPHRN01"),
  bond,
], [["A13", "SW:ETH", "SP:IN", true], ["A13", "SP:OUT", "HORN:ETH"]], [
  "Mount the horn with its supplied bracket. Aim it at the coverage area and seal the Ethernet entry per Bogen's instructions.",
  "Connect the incoming Ethernet run to surge IN and the horn patch lead to OUT. Bond the outdoor protector with at least 14 AWG copper.",
  "Check the PoE budget, enroll the horn in Nyquist, and test paging in its assigned zone.",
]), [groundRun]), ["SW", "SP", "BOND", "HORN"]);

const override = wired(detail("V94", "70 V Paging Zone with Fire Alarm Priority Override", [
  equipment("RELAY", "Fire Alarm Interface Relay", [{ name: "COM", role: "relayC" }, { name: "NO", role: "relayNO" }]),
  equipment("CTRL", "Paging Priority Controller", [{ name: "GPI", role: "signal" }, { name: "COM", role: "signal" }, ...pair("OUT+", "OUT-", "audioOut")]),
  equipment("AMP", "70 V Zone Amplifier", [...pair("IN+", "IN-", "audioIn"), ...pair("70V", "COM", "audioOut")]),
  equipment("SPK", "70 V Speaker Zone", pair("70V", "COM", "audioIn"), "Bogen, 70 V Ceiling Speaker, S86T725PG8WBR"),
], [], [
  "Have the fire alarm contractor provide the approved isolated dry contact. Use COM and NO for the active-on-closure interface shown.",
  "On alarm, use the priority input to inhibit routine paging and select the approved override state. Confirm alarm and reset behavior with both trades.",
  "Land the speaker pair on 70 V and COM and verify the total tap load. This detail serves the paging zone only. Fire alarm notification stays on the approved life safety system.",
]), [
  { id: "OVERRIDE", code: "E2", label: "MC-xx-yy-FA", from: "RELAY", to: "CTRL", source: ["NO", "COM"], target: ["GPI", "COM"], colors: ["Red", "Black"] },
  { id: "LINE", code: "U4", from: "CTRL", to: "AMP", source: ["OUT+", "OUT-"], target: ["IN+", "IN-"], colors: ["Red", "Black"] },
  { id: "ZONE", code: "U1H", label: "MC-xx-yy-ZONE", from: "AMP", to: "SPK", source: ["70V", "COM"], target: ["70V", "COM"], colors: ["Red", "Black"] },
]);

const rackDisplay = inOrder(wired(detail("V95", "Room Display over HDBaseT from Rack AV Switcher", [
  equipment("SW", "Rack AV Switcher", [port("HDMI", "HDMI Out", "hdmi"), ...pair("OUT+", "OUT-", "audioOut")]),
  equipment("TX", "HDBaseT Transmitter", [port("HDMI", "HDMI IN", "hdmi"), port("HDBT", "HDBaseT\nOUT", "rj45")], "Atlona, HDBaseT Extender Kit, AT-OME-EX-KIT"),
  { ...equipment("RX", "HDBaseT Receiver", [port("HDBT", "HDBaseT IN", "rj45"), port("DC", "DC 48V", "cord"), port("HDMI", "HDMI OUT", "hdmi")]), keyed: false },
  equipment("DISPLAY", "Room Display", [port("HDMI", "HDMI In", "hdmi"), port("AC", "AC", "cord")]),
  equipment("DSP", "Rack Audio DSP", pair("IN+", "IN-", "audioIn")),
], [
  ["K2", "SW:HDMI", "TX:HDMI"], ["A13", "TX:HDBT", "RX:HDBT", true],
  ["K2", "RX:HDMI", "DISPLAY:HDMI"], ["", "", "RX:DC"], ["", "", "DISPLAY:AC"],
], [
  "Connect the rack switcher's HDMI output to the transmitter and the receiver's HDMI output to the display.",
  "Run dedicated shielded Cat6A between HDBaseT ports. Power the receiver with the kit supply. Check the link length and video format limits before installation.",
  "Connect the switcher's balanced audio output to the rack DSP. Check lip sync with the display.",
]), [{ id: "AUDIO", code: "U4", from: "SW", to: "DSP", source: ["OUT+", "OUT-"], target: ["IN+", "IN-"], colors: ["Red", "Black"] }]), ["SW", "DSP", "TX", "RX", "DISPLAY"]);

export const BUILTIN_FOLLOWUP_DETAILS = ([
  [lprIr, "camera", "CAM"], [horn, "av", "HORN"], [override, "av", "SPK"], [rackDisplay, "av", "TX"],
] as const).map(([spec, kind, leadPart]) => {
  const typical = systemTypical({ ...spec, leadPart }, kind, spec.title, ["DITEK", "Bogen", "Atlona"]);
  const counts = new Map<string, number>();
  for (const cable of spec.cables) {
    if (cable.label && cable.code) counts.set(cable.code, (counts.get(cable.code) ?? 0) + 1);
  }
  return { ...typical, defaultCable: { kind: "list" as const, items: [...counts].map(([code, count]) => ({ cableTypeId: cableTypeIdFor(code), count })) } };
});
