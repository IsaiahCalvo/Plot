import type { CableSpec, Conductor, PartSpec, Terminal, TermRef } from "../types.ts";

/**
 * Parts and cables shared by the AV / paging typicals (Plot's S family).
 * Products, sizes, taps and terminals come from the component primer
 * (docs/reference/typicals/component-primer.md, "AV and paging") and
 * docs/reference/products/bogen.md and algo.md.
 */

/** Cable label legend, SE-011 style. */
export const AV_LEGEND = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];

/** Bogen T725 transformer taps (S86T725PG8WBR, WBS8T725BR): COM plus six watt taps, the same at 25 V and 70 V. */
export const T725_TAPS: Terminal[] = [
  { name: "COM" },
  { name: "1/8 W" },
  { name: "1/4 W" },
  { name: "1/2 W" },
  { name: "1 W" },
  { name: "2 W" },
  { name: "4 W" },
];

const tapName = (w: number) => ({ 0.125: "1/8 W", 0.25: "1/4 W", 0.5: "1/2 W", 1: "1 W", 2: "2 W", 4: "4 W" })[w] ?? `${w} W`;

/** Bogen S86T725PG8WBR: 8 in cone on a 13 in grille, T725 transformer, rear screw terminal strip. */
export function ceilingSpeaker(id: string, tapWatts: number, remote = false): PartSpec {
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
    terminals: T725_TAPS,
    showAllTerminals: true,
    tapWatts,
  };
}

/** Where a speaker's line lands: the tap for the hot, COM for the common. */
export const tapLands = (p: PartSpec): (string | null)[] => [tapName(p.tapWatts ?? 1), "COM"];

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
  keyText: "Bogen, Tile Bridge, TB8 (lay-in tile)",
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
  keyText: "Speaker support rails across the framing (hard lid)",
  productId: "Support rails (placeholder)",
  byOthers: true,
  size: { w: 32, h: 0.75, d: 2 },
  mount: { heightIn: -3, ref: "ceiling" },
  slot: "ceiling",
  face: "both",
  terminals: [],
};

/** An electrical box behind a wall device, centered on it. */
export function backBox(id: string, label: string, centerIn: number, size = { w: 4, h: 4, d: 2.125 }, art: "backBox" | "weatherBox" = "backBox"): PartSpec {
  return {
    id,
    kind: "mountKit",
    art,
    label,
    productId: label,
    byOthers: true,
    size,
    mount: { heightIn: centerIn, ref: "floor" },
    slot: "wall",
    face: "both",
    terminals: [],
  };
}

/** 16 AWG 2 conductor speaker cable, plenum: the 25 V / 70 V line. Red = line (hot), Black = COM. */
export function speakerLine(id: string, home: string | undefined, label: string | undefined, hot: TermRef[], com: TermRef[]): CableSpec {
  const conductors: Conductor[] = [
    { color: "Red", to: hot },
    { color: "Black", to: com },
  ];
  return { id, code: "P1", ...(label ? { label } : {}), ...(home ? { home } : {}), conductors };
}

/** CAT6 to a PoE port, plugged into the device's RJ45 jack. */
export function cat6(id: string, home: string, label: string, plugTo: string): CableSpec {
  return { id, code: "A1", label, home, plugTo, conductors: [] };
}

export const AMP_HOME = "To Amplifier, 70 V Zone Output";
export const NEXT = "To Next Speaker";
