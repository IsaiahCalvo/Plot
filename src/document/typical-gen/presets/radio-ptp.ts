import type { AvLine, CableSpec, PartSpec, TypicalSpec } from "../types.ts";
import { BACKBOARD, GROUND_BAR, MAST } from "./cellular-parts.ts";
import { RADIO_NOTE } from "./radio-note.ts";

/**
 * Point-to-point radios, M8 (no product named) and M9 (Ubiquiti airFiber 60
 * LR), drawn like M7's building section: the radio on a roof mast aimed at
 * the far building, an Ethernet surge protector where the cable enters,
 * grounded to the telecom ground bar, and the PoE adapter on the IDF
 * backboard. Sources: Ubiquiti AF60-LR data sheet p.2 (Ø16.3 x 14.2 in,
 * Ø1-3 in pole, 18 W, 48 VDC passive PoE from the adapter in the box) and
 * the ETH-SP-G2 data sheet; docs/ui/build-v4/TYPICALS-GAPS.md.
 */

const rj = (name: string, text: string) => ({ name, text, jack: "rj45" as const, role: "data" as const });

export const ETH_SP: PartSpec = {
  id: "SP", kind: "surgeProtector", label: "Ethernet Surge Protector", keyText: "Ubiquiti, Ethernet Surge Protector, Gigabit, ETH-SP-G2", productId: "Ubiquiti ETH-SP-G2",
  stencil: { model: "ubiquiti/ETH-SP-G2", view: "front" },
  size: { w: 2.4, h: 3.58, d: 1.28 }, mount: { heightIn: 140, ref: "floor" }, slot: "frameHead", face: "both",
  terminals: [rj("IN", "IN"), { name: "GND", text: "GROUND SCREW", role: "ground" }, rj("OUT", "OUT")],
};

const ROOF_MAST: PartSpec = { ...MAST, keyText: "Pipe Mast, 1-1/4\" to 2\", on Non-Penetrating Roof Mount or Parapet Wall Mount" };

interface RadioInput {
  code: string;
  radio: Omit<PartSpec, "id" | "kind" | "mount" | "slot" | "face" | "terminals">;
  jack: string;
  adapter: Omit<PartSpec, "id" | "kind" | "mount" | "slot" | "face" | "terminals" | "size">;
  notes: string[];
}

function ptp(i: RadioInput): TypicalSpec {
  const radio: PartSpec = { ...i.radio, id: "RAD", kind: "other", mount: { heightIn: 196, ref: "floor" }, slot: "wall", face: "both", terminals: [rj("ETH", i.jack)] };
  const adapter: PartSpec = {
    ...i.adapter, id: "POE", kind: "powerSupply", size: { w: 2.3, h: 4, d: 1.3 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "both",
    terminals: [rj("LAN", "LAN"), { name: "AC", text: "120 VAC Cord", jack: "cord", role: "mains" }, rj("PO", "POE")],
  };
  const cables: CableSpec[] = [
    { id: "PTP", code: "A7", label: "PTP-yy-zz", from: "POE", plugTo: "SP:IN", conductors: [] },
    { id: "PC1", code: "PC", tickText: "Shielded Outdoor CAT6 Patch Cable", from: "SP", plugTo: "RAD", conductors: [] },
    { id: "LAN", code: "", tickText: "CAT6 Patch Cord", inRack: true, home: "To Network Switch (By Others)", plugTo: "POE:LAN", conductors: [] },
    { id: "PWR", code: "", home: "To 120 VAC Receptacle or UPS (By Others)", plugTo: "POE:AC", conductors: [] },
    { id: "GND", code: "", tickText: "#10 AWG Cu", home: "To Telecom Ground Bar (By Others)", homeRoles: { Green: "ground" }, conductors: [{ color: "Green", to: [{ part: "SP", terminal: "GND" }] }] },
  ];
  const lines: AvLine[] = [
    { cable: "LAN", drops: [{ part: "POE", lands: ["LAN"] }] },
    { cable: "PWR", drops: [{ part: "POE", lands: ["AC"] }] },
    { cable: "PTP", from: { part: "POE", lands: ["PO"] }, drops: [{ part: "SP", lands: ["IN"] }] },
    { cable: "PC1", from: { part: "SP", lands: ["OUT"] }, drops: [{ part: "RAD", lands: ["ETH"] }] },
    { cable: "GND", drops: [{ part: "SP", lands: ["GND"] }] },
  ];
  return {
    code: i.code,
    title: `Miscellaneous Type ${i.code} Detail`,
    font: "arial",
    context: {
      kind: "elev",
      ceilingIn: 108,
      views: [
        {
          caption: "Building Section - Point-to-Point Radio", mount: "section", widthIn: 240, ceilingIn: 108, roofIn: 132, scale: 1 / 48,
          parts: ["MST", "RAD", "SP", "BB", "POE", "TGB"],
          at: { MST: 40, RAD: 39 - radio.size.w / 2, SP: 76, BB: 150, POE: 150, TGB: 116 },
          runs: [
            { from: "RAD", to: "SP" },
            { from: "SP", to: "POE", words: ["A7"] },
            { from: "SP", to: "TGB", words: ["#10 AWG Ground"], dash: true, across: true },
            { from: "MST", to: "TGB", dash: true, across: true },
          ],
          dims: ["RAD", "POE"],
        },
      ],
    },
    deviceOrder: ["POE", "SP", "RAD"],
    parts: [radio, ROOF_MAST, ETH_SP, adapter, BACKBOARD, GROUND_BAR],
    cables,
    avLines: lines,
    labelLegend: ["Cable Label:", "yy-Floor Number", "zz-Radio Number"],
    notes: { heading: "Notes:", paragraphs: i.notes },
  };
}

const COMMON = [
  "Aim each radio at the other one. Keep the path between them clear of trees and roofs.",
  "Surge protector where the cable enters the building, its ground screw on #10 AWG copper to the telecom ground bar. Bond the mast to the same ground (NEC 800.100, 810.15).",
  "Outdoor cable A7 from the IDF to the surge protector; shielded outdoor CAT6 from the surge protector up to the radio, with shielded RJ45 plugs.",
];

export const RADIO_M9: TypicalSpec = ptp({
  code: "M9",
  radio: {
    label: "Point-to-Point Radio", keyText: "Ubiquiti, Point-to-Point Radio, 60 GHz Long Range, 48 V Passive PoE, 18 W, AF60-LR", productId: "Ubiquiti AF60-LR",
    stencil: { model: "ubiquiti/AF60-LR", view: "side" }, size: { w: 14.2, h: 16.3, d: 16.3 },
  },
  jack: "RJ45",
  adapter: { label: "PoE Adapter", keyText: "Ubiquiti, Gigabit PoE Adapter, 48 VDC 0.65 A, in the AF60-LR Box", productId: "Ubiquiti PoE adapter 48 VDC", stencil: { model: "ubiquiti/POE-48V-0.65A", view: "front" } },
  notes: [
    ...COMMON.map((n, k) => `${k + 1}. ${n}`),
    "4. Power the AF60-LR only from the 48 VDC adapter in its box (passive PoE, 18 W max). An 802.3af/at switch port does not power it.",
    "5. Clamp the alignment kit to a 1\" to 3\" pole. The beam is 1.6° wide, so align with the radio's alignment tool, then lock the mount.",
  ],
});

export const RADIO_M8: TypicalSpec = ptp({
  code: "M8",
  radio: {
    label: "Point-to-Point Radio", keyText: "Point-to-Point Radio, PoE", productId: "Point-to-point radio",
    stencil: { model: "hand/PTP radio", view: "side" }, size: { w: 3, h: 12, d: 12 },
  },
  jack: "RJ45",
  adapter: { label: "PoE Injector", keyText: "PoE Injector, per the Radio's Maker", productId: "PoE injector" },
  notes: [
    ...COMMON.map((n, k) => `${k + 1}. ${n}`),
    `4. ${RADIO_NOTE}`,
  ],
});

/**
 * M15: a point-to-point radio on a building wall or a pole arm, powered from a PoE port of the switch it uplinks
 * to (a NetWay in a pole enclosure, or the closet switch), with that switch's own surge protection (Hopatcong
 * Animal Shelter, hub job 63: M8's roof mast, plywood, ground bar and PoE injector were not on the job).
 * One outdoor CAT6 (A7) from the switch port to the radio; nothing else to buy at the radio but its bracket.
 */
export const RADIO_M15: TypicalSpec = (() => {
  const base = RADIO_M8;
  const radio = base.parts.find((part) => part.id === "RAD")!;
  // EDC's wall and pole radio is Ubiquiti's NanoStation AC, NS-5AC-US (Englewood calc-mackay and Perth Amboy, hub job
  // 79, both patched M15 to it; Bedminster, hub job 141 gap 3 printed TBD, TBD). Its reach comes from radio-range.ts.
  const onWall: PartSpec = { ...radio, keyText: "Ubiquiti, Point-to-Point Radio, 5 GHz, on its Wall or Pole Mount, NS-5AC-US", productId: "Ubiquiti NS-5AC-US", mount: { heightIn: 168, ref: "floor" } };
  const cables: CableSpec[] = [
    { id: "PTP", code: "A7", label: "PTP-yy-zz", home: "To PoE Switch Port (NetWay or Closet Switch)", plugTo: "RAD:ETH", conductors: [] },
  ];
  return {
    ...base,
    code: "M15",
    title: "Miscellaneous Type M15 Detail",
    context: {
      kind: "elev",
      ceilingIn: 240,
      views: [
        {
          caption: "Wall or Pole Mounted Point-to-Point Radio", mount: "pole", widthIn: 96, ceilingIn: 240, scale: 1 / 48,
          parts: ["RAD"],
          at: { RAD: 48 },
          runs: [],
          dims: ["RAD"],
        },
      ],
    } as TypicalSpec["context"],
    deviceOrder: ["RAD"],
    parts: [onWall],
    cables,
    avLines: [{ cable: "PTP", drops: [{ part: "RAD", lands: ["ETH"] }] }],
    notes: {
      heading: "Notes:",
      paragraphs: [
        "1. Aim each radio at the other one. Keep the path between them clear of trees and roofs.",
        "2. The NS-5AC takes 24 V passive PoE from the adapter in its box (an 802.3af/at port does not power it): set the adapter beside the switch it uplinks to (a NetWay in the pole enclosure, or the closet switch). That switch's own surge protection serves the drop: no separate surge protector.",
        "3. Outdoor cable A7 from the switch port to the radio, with shielded RJ45 plugs. Bond the bracket to the pole or building ground.",
        "4. The radio's bracket ships with it. Aim and align each end by Ubiquiti's sheet.",
      ],
    },
  };
})();
