import type { CableSpec, Conductor, PartSpec, Terminal } from "../types.ts";

/**
 * Parts and cables shared by the AV / paging typicals (Plot's V family).
 * Products, sizes, taps and terminals come from docs/reference/products/bogen.md
 * and algo.md, Bogen's connectivity drawings, and Bogen's NQ-S1810CT-T1 guide
 * for the T725 leads.
 */

/** Cable label legend, SE-011 style. */
export const AV_LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];

/**
 * The screw terminal strip of Bogen's BR assemblies (S86T725PG8WBR,
 * WBS8T725BR). Bogen's A&E specification: "Terminals shall be labeled for 4,
 * 2, 1, 1/2, 1/4, and 1/8 watt connection", plus the common. The wiring shows
 * only the two screws in use (the tap and COM), named as Bogen labels them.
 */
export const BR_TAPS: Terminal[] = [
  { name: "4W", role: "signal" },
  { name: "2W", role: "signal" },
  { name: "1W", role: "signal" },
  { name: "1/2W", role: "signal" },
  { name: "1/4W", role: "signal" },
  { name: "1/8W", role: "signal" },
  { name: "COM", role: "signal" },
];

/** "1W" -> "Tap: 1 W @ 70 V". */
export const tapText = (tap: string) => `Tap: ${tap.replace("W", " W")} @ 70 V`;

/** Bogen S86T725PG8WBR: 8 in cone on a 13 in grille, T725 transformer, rear screw terminal strip, in its back can. */
export function ceilingSpeaker(id: string, tap: string, remote = false): PartSpec {
  return {
    id,
    kind: "speaker",
    label: remote ? "Next Speaker" : "Ceiling Speaker",
    keyText: "Bogen, 8 in Ceiling Speaker, 25/70 V, S86T725PG8WBR",
    productId: "Bogen S86T725PG8WBR",
    size: { w: 13, h: 3.25, d: 13 },
    mount: { heightIn: 0, ref: "ceiling" },
    slot: "ceiling",
    face: "both",
    ...(remote ? { keyed: false, role: "remote" as const } : {}),
    terminals: BR_TAPS,
    tapTerminal: tap,
    tapText: tapText(tap),
    within: "CAN",
  };
}

/** Where a speaker's line lands: Red on the tap, Black on COM (the tap screw left of COM, so the line in fans without crossing). */
export const tapLands = (p: PartSpec): (string | null)[] => [p.tapTerminal ?? null, "COM"];

export const BACK_CAN: PartSpec = {
  id: "CAN",
  kind: "mountKit",
  art: "backCan",
  label: "Back Can",
  keyText: "Bogen, Recessed Enclosure (Back Can), RE84",
  productId: "Bogen RE84",
  size: { w: 12.25, h: 4.5, d: 12.25 },
  mount: { heightIn: -3, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: [],
};

export const TILE_BRIDGE: PartSpec = {
  id: "TB",
  kind: "mountKit",
  art: "tileBridge",
  label: "Tile Bridge",
  keyText: "Bogen, Tile Bridge, TB8",
  productId: "Bogen TB8",
  size: { w: 22.75, h: 0.75, d: 14.5 },
  mount: { heightIn: -1, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: [],
};

export const SUPPORT_RAILS: PartSpec = {
  id: "RAIL",
  kind: "mountKit",
  art: "rails",
  label: "Support Rails",
  productId: "Support rails (by others)",
  byOthers: true,
  size: { w: 32, h: 0.75, d: 2 },
  mount: { heightIn: -4, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: [],
};

/** The back can's support wires from its attachment tabs to the structure, independent of the ceiling. */
export const SUPPORT_WIRES: PartSpec = {
  id: "WIRE",
  kind: "mountKit",
  art: "supportWire",
  label: "Support Wires",
  keyText: "Support Wires to Structure",
  productId: "Support wires (by others)",
  byOthers: true,
  size: { w: 0.1, h: 24, d: 0.1 },
  mount: { heightIn: -12, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: [],
};

/** An electrical box behind a wall device, centred on it; named on a leader in the views, not keyed. In the wiring it is the device's dashed Junction Box. */
export function backBox(id: string, label: string, centerIn: number, size = { w: 4, h: 4, d: 2.125 }, art: "backBox" | "weatherBox" = "backBox"): PartSpec {
  return {
    id,
    kind: "mountKit",
    art,
    label,
    productId: label,
    byOthers: true,
    keyed: false,
    size,
    mount: { heightIn: centerIn, ref: "floor" },
    slot: "wall",
    face: "both",
    terminals: [],
  };
}

/**
 * 18 AWG 2 conductor speaker cable (U1): the 25 V / 70 V line. Red = the tap,
 * Black = COM. 16 AWG (U1H) when Bogen's wire loss chart says 18 is too long
 * (docs/reference/paging-design.md 2a; 2026-10-02).
 */
export function speakerLine(id: string, home: string | undefined, label: string | undefined, conductors: Conductor[] = [{ color: "Red", to: [] }, { color: "Black", to: [] }]): CableSpec {
  return { id, code: "U1", ...(label ? { label } : {}), ...(home ? { home } : {}), conductors };
}

/** CAT6 to a PoE port: lands on a telecom outlet, then a patch cord to the device's jack. */
export function cat6(id: string, home: string, label: string, plugTo: string): CableSpec {
  return { id, code: "A1", label, home, plugTo, conductors: [] };
}

export const RJ45: Terminal = { name: "ETHERNET", text: "RJ45", jack: "rj45", role: "data" };

export const AMP_HOME = "To Amplifier, 70 V Zone Output";
export const NEXT = "To Next Speaker";
