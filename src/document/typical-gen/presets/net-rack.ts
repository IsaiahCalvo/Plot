import type { CableSpec, PartSpec, Terminal, TypicalSpec } from "../types.ts";

/**
 * IDF rack elevations (family U): a two-post and a four-post rack, filled the
 * way Rock Center's IDFs are (SE-014 SE-T-G01 to G05): fiber enclosure at the
 * top, a horizontal manager, then 48-port PoE switches "sandwiched" between
 * 24-port patch panels (Schneider's note 2: agreed with the owner's IT as the
 * cleanest patching; rack decision 6), a CAT 6A panel for the APs, the PDU
 * and the UPS at the bottom. Items are Schneider's labeled bars; the makers'
 * faces draw in them when the vendor art is loaded (net-rack.ts).
 *
 * Products (vendor looks in vendor-import.md): Panduit Mini-Com 24-port flush
 * panels (CPP24FMWBLY) with CAT 6 or CAT 6A jacks, Panduit NM2 horizontal and
 * PR2VD06 vertical managers, HPE Aruba CX 6100 48G Class4 PoE (JL675A),
 * Leviton Opt-X UHDX 1RU fiber enclosure (5R1UD-S12), APC Smart-UPS X 2000
 * (SMX2000LVUS, Schneider's own UPS on SE-T-G01), APC Basic Rack PDU
 * (AP9562), Panduit R2P two-post rack, APC NetShelter AR203A four-post rack.
 */

const mains = (name: string, text?: string): Terminal => ({ name, role: "mains", jack: "cord", ...(text ? { text } : {}) });
const data = (name: string, text?: string): Terminal => ({ name, role: "data", jack: "rj45", ...(text ? { text } : {}) });

function item(id: string, kind: PartSpec["kind"], label: string, keyText: string, productId: string, at: number, units: number, terminals: Terminal[], more: Partial<PartSpec> = {}): PartSpec {
  return {
    id, kind, label, keyText, productId, size: { w: 19, h: units * 1.75, d: 12 }, mount: { heightIn: at * 1.75, ref: "floor" },
    slot: "backboard", face: "both", within: "RACK", rackU: { at, units }, terminals, ...more,
  };
}

const PP = (id: string, at: number, cat6a = false, keyAs?: string) =>
  item(id, "patchPanel", `Patch Panel, 24P, ${cat6a ? "CAT6A" : "CAT6"}`, `Panduit, Mini-Com Patch Panel 24-Port with ${cat6a ? "CAT6A" : "CAT6"} Jacks, ${cat6a ? "CPP24FMWBLY + CJ6X88TGBL" : "CPP24FMWBLY + CJ688TGBL"}`,
    "Panduit CPP24FMWBLY", at, 1, [data("Port 1"), data("Port 24")], { art: "vendor:panduit/CPP24FMWBLY:front", ...(keyAs ? { keyAs } : {}) });
const SW = (id: string, at: number, keyAs?: string) =>
  item(id, "networkSwitch", "PoE Switch, 48P", "HPE Aruba, CX 6100 48G Class4 PoE 4SFP+ 370W Switch, JL675A", "HPE Aruba JL675A", at, 1,
    [data("1"), data("48"), data("49", "SFP+ 49"), mains("AC", "AC Inlet")], { art: "vendor:hpe-aruba/JL675A:front", amps: 3.5, ...(keyAs ? { keyAs } : {}) });

function rackParts(kind: "2" | "4", units: number): PartSpec[] {
  const top = units;
  const rack: PartSpec = kind === "2"
    ? { id: "RACK", kind: "rack", label: "Two-Post Rack", keyText: "Panduit, Two-Post Rack 45RU, 19\" EIA, R2P", productId: "Panduit R2P", size: { w: 20.3, h: 84, d: 3 }, mount: { heightIn: 42, ref: "floor" }, slot: "backboard", face: "both", terminals: [] }
    : { id: "RACK", kind: "rack", label: "Four-Post Rack", keyText: "APC, NetShelter 4-Post Open Frame Rack 44U, AR203A", productId: "APC AR203A", size: { w: 23.53, h: 83.89, d: 30 }, mount: { heightIn: 42, ref: "floor" }, slot: "backboard", face: "both", terminals: [], art: "vendor:apc/AR203A:front" };
  const vcm: PartSpec[] = kind === "2"
    ? [{ id: "VCM", kind: "cableManager", label: "Vertical Cable Manager", keyText: "Panduit, PatchRunner 2 Vertical Cable Manager 6\" (Qty 2), PR2VD06", productId: "Panduit PR2VD06", size: { w: 6, h: 83.9, d: 16 }, mount: { heightIn: 42, ref: "floor" }, slot: "backboard", face: "both", terminals: [], art: "vendor:panduit/PR2VD06xx:front" }]
    : [];
  return [
    rack,
    ...vcm,
    item("FE", "fiberEnclosure", "Fiber Enclosure", "Leviton, Opt-X UHDX 1RU Fiber Enclosure, 5R1UD-S12", "Leviton 5R1UD-S12", top, 1, [data("LC", "LC Adapter")], { art: "vendor:leviton/5R1UD-S12:front" }),
    item("HCM", "cableManager", "Cable Manager", "Panduit, 2RU Horizontal Cable Manager, NM2", "Panduit NM2", top - 2, 2, [], { art: "vendor:panduit/NM2:front" }),
    PP("PP1", top - 3),
    SW("SW1", top - 4),
    PP("PP2", top - 5, false, "PP1"),
    item("HCM2", "cableManager", "Cable Manager", "", "Panduit NM2", top - 7, 2, [], { art: "vendor:panduit/NM2:front", keyAs: "HCM" }),
    PP("PP3", top - 8, false, "PP1"),
    SW("SW2", top - 9, "SW1"),
    PP("PP4", top - 10, true),
    item("PDU", "pdu", "PDU", "APC, Basic Rack PDU 1U, 120V 15A, (10) 5-15R, AP9562", "APC AP9562", 4, 1,
      [mains("IN", "Input Cord"), mains("OUT1", "Outlet 1"), mains("OUT2", "Outlet 2")],),
    item("UPS", "ups", "UPS", "APC, Smart-UPS X 2000VA Rack/Tower LCD 120V, SMX2000LVUS", "APC SMX2000LVUS", 1, 2,
      [mains("IN", "Input Cord, 5-20P"), mains("OUT", "Output 5-20R")], { amps: 16 }),
  ];
}

function rackCables(): CableSpec[] {
  const cord = (id: string, from: string, to: string, words: string): CableSpec => ({ id, code: "", tickText: words, from, plugTo: to, inRack: true, conductors: [] });
  // A cord between two named ports (power, and the fiber jumper into the SFP+ port): one lead landing on both ends.
  const lead = (id: string, words: string, a: [string, string], b: [string, string]): CableSpec => ({
    id, code: "", tickText: words, inRack: true, conductors: [{ color: words, to: [{ part: a[0], terminal: a[1] }, { part: b[0], terminal: b[1] }] }],
  });
  return [
    { id: "N1", code: "N1", label: "FO-yy-zz", home: "To MDF (Fiber Backbone)", plugTo: "FE", conductors: [] },
    { id: "A1", code: "A1", label: "DO-yy-zz", home: "From Data Outlets (Type J) and CAT6 APs (Types W1, W2)", plugTo: "PP1", conductors: [] },
    { id: "A4", code: "A4", label: "W-yy-zz", home: "From CAT6A Access Points (Types W3, W4)", plugTo: "PP4", conductors: [] },
    lead("FPC", "Fiber Patch Cord, LC-LC", ["FE", "LC"], ["SW1", "49"]),
    cord("PC1", "PP1", "SW1", "CAT6 Patch Cord"),
    cord("PC2", "PP2", "SW1", "CAT6 Patch Cord"),
    cord("PC3", "PP3", "SW2", "CAT6 Patch Cord"),
    cord("PC4", "PP4", "SW2", "CAT6A Patch Cord"),
    { id: "UPSIN", code: "", tickText: "UPS Input Cord", home: "To 20A Dedicated Receptacle (by EC)", inRack: true, conductors: [{ color: "Line Cord", to: [{ part: "UPS", terminal: "IN" }] }], homeRoles: { "Line Cord": "mains" } },
    lead("PDUIN", "PDU Input Cord", ["PDU", "IN"], ["UPS", "OUT"]),
    lead("SW1AC", "Switch Line Cord", ["SW1", "AC"], ["PDU", "OUT1"]),
    lead("SW2AC", "Switch Line Cord", ["SW2", "AC"], ["PDU", "OUT2"]),
  ];
}

export function idfRack(code: string, kind: "2" | "4"): TypicalSpec {
  const units = kind === "2" ? 45 : 44;
  return {
    code,
    title: `Network Type ${code} Elevation Detail`,
    font: "arial",
    context: { kind: "net", ceilingIn: 108, plenumIn: 24, views: [{ mount: kind === "2" ? "rack2" : "rack4", caption: kind === "2" ? "Two-Post Rack - Front" : "Four-Post Rack - Front", units }] },
    parts: rackParts(kind, units),
    cables: rackCables(),
    notes: {
      heading: "Notes:",
      paragraphs: [
        "1. Each 48-port switch sits between two 24-port patch panels, so every patch cord runs one unit up or down.",
        "2. APs on CAT6A (A4) land on the CAT6A panel; outlets and APs on CAT6 (A1) land on the CAT6 panels. The Patching Schedule gives the port counts and each port's switch.",
        `3. ${kind === "2" ? "Anchor the rack to the floor and brace it to the wall or ladder rack." : "Anchor the rack to the floor."} Bond it to the telecom ground bar with a #6 AWG conductor (by EC).`,
        "4. Switches plug into the PDU, the PDU into the UPS, the UPS into a dedicated 20A receptacle (by EC). Each item is by the contractor unless marked by others.",
      ],
    },
  };
}

export const NET_U1 = idfRack("U1", "2");
export const NET_U2 = idfRack("U2", "4");
