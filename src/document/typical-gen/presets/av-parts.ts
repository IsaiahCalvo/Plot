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
 * Bogen T725 primary taps (S86T725PG8WBR, WBS8T725BR screw strip). One common
 * and nine taps: three for 25 V only, three that are the 70 V 4, 2 and 1 W
 * taps and also the 25 V 1/2, 1/4 and 1/8 W taps (the same impedance), and
 * three for 70 V only. Bogen's T725 leads in that order: Black COM, Brown,
 * Red, Orange, Yellow (70 V 4 W, 25 V 4 W is Brown), Green, Blue, Violet,
 * Gray, White.
 */
export const T725_TAPS: Terminal[] = [
  { name: "COM" },
  { name: "25V 4W", text: "25V 4W" },
  { name: "25V 2W", text: "25V 2W" },
  { name: "25V 1W", text: "25V 1W" },
  { name: "70V 4W", text: "70V 4W, 25V 1/2W" },
  { name: "70V 2W", text: "70V 2W, 25V 1/4W" },
  { name: "70V 1W", text: "70V 1W, 25V 1/8W" },
  { name: "70V 1/2W", text: "70V 1/2W" },
  { name: "70V 1/4W", text: "70V 1/4W" },
  { name: "70V 1/8W", text: "70V 1/8W" },
];

/** "70V 1W" -> "Tap: 1 W @ 70 V". */
export const tapText = (tap: string) => {
  const [v, w] = tap.split(" ");
  return `Tap: ${w!.replace("W", " W")} @ ${v!.replace("V", " V")}`;
};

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
    terminals: T725_TAPS,
    showAllTerminals: true,
    tapTerminal: tap,
    tapText: tapText(tap),
    within: "CAN",
  };
}

/** Where a speaker's line lands: Red on the tap, Black on COM. */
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

/** An electrical box behind a wall device, centred on it; named on a leader in the views, not keyed. */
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

/** 16 AWG 2 conductor speaker cable: the 25 V / 70 V line. Red = the tap, Black = COM. */
export function speakerLine(id: string, home: string | undefined, label: string | undefined, conductors: Conductor[] = [{ color: "Red", to: [] }, { color: "Black", to: [] }]): CableSpec {
  return { id, code: "U1", ...(label ? { label } : {}), ...(home ? { home } : {}), conductors };
}

/** CAT6 to a PoE port: lands on a telecom outlet, then a patch cord to the device's jack. */
export function cat6(id: string, home: string, label: string, plugTo: string): CableSpec {
  return { id, code: "A1", label, home, plugTo, conductors: [] };
}

export const RJ45: Terminal = { name: "ETHERNET", text: "RJ45", jack: "rj45" };

export const AMP_HOME = "To Amplifier, 70 V Zone Output";
export const NEXT = "To Next Speaker";
