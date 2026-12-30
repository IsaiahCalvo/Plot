import type { DeskTool } from "../sheet/draw-ui.ts";
import type { IconName } from "./icons.ts";
import { bindingText, keyText } from "./keymap.ts";

/**
 * §4.1 and §11 — every tool's word, its icon and its letter, in one table, so
 * the tool bar button, the flyout row, the status strip and the phone Tools
 * drawer cannot disagree about any of the three.
 */
/**
 * `key` is the tool's one letter and `alias` its AutoCAD name (CO, RO, PL).
 * Both are typed names: letters on the canvas open the command line, and Space
 * or Enter runs the match (AutoCAD's command prompt). Either one is an exact
 * match. The letters that take a tool at once are Survey's, in TOOL_LETTERS.
 */
export type ToolFacts = { label: string; icon: IconName; key: string | null; alias?: string };

export const TOOL_FACTS: Readonly<Record<DeskTool, ToolFacts>> = {
  select: { label: "Select", icon: "select", key: "V" },
  // Survey's Pan (the hand). M takes it, as in Survey (TOOL_LETTERS); AutoCAD's PAN is its typed name.
  pan: { label: "Pan", icon: "hand", key: null, alias: "PAN" },
  line: { label: "Line", icon: "line", key: "L" },
  wall: { label: "Wall", icon: "wall", key: "W" },
  arrow: { label: "Arrow", icon: "arrow", key: "A" },
  polyline: { label: "Polyline", icon: "polyline", key: null, alias: "PL" },
  // Rayon and AutoCAD give Arc A, but A is Arrow here; U is free and looks like an arc.
  arc: { label: "Arc", icon: "arc", key: "U" },
  rectangle: { label: "Rectangle", icon: "square", key: "R", alias: "REC" },
  circle: { label: "Ellipse", icon: "circle", key: "C" },
  polygon: { label: "Polygon", icon: "polygon", key: null, alias: "POL" },
  cloud: { label: "Cloud", icon: "cloud", key: "G" },
  pen: { label: "Pen", icon: "pen", key: "P" },
  highlighter: { label: "Highlighter", icon: "highlighter", key: "HL" },
  // The Pen smooths as Survey's does, so Freehand is the same tool under its old name: kept for the tool sets that hold it.
  freehand: { label: "Pen", icon: "freehand", key: null },
  // AutoCAD's SPLINE (SPL): fit points or control vertices.
  spline: { label: "Spline", icon: "spline", key: null, alias: "SPL" },
  text: { label: "Text", icon: "textBox", key: "T", alias: "MT" },
  callout: { label: "Callout", icon: "calloutBox", key: "K" },
  dimension: { label: "Dimension", icon: "dimension", key: "D", alias: "DIM" },
  measure: { label: "Measure", icon: "tapeMeasure", key: null, alias: "DI" },
  erase: { label: "Eraser", icon: "eraser", key: "E" },
  trim: { label: "Trim", icon: "trim", key: "X", alias: "TR" },
  offset: { label: "Offset", icon: "offset", key: "O" },
  fillet: { label: "Fillet", icon: "fillet", key: "F" },
  chamfer: { label: "Chamfer", icon: "chamfer", key: null, alias: "CHA" },
  rotate: { label: "Rotate", icon: "rotate", key: null, alias: "RO" },
  // AutoCAD's M. Marker moved to B (a balloon) so M is Move, as he expects.
  move: { label: "Move", icon: "move", key: "M" },
  copy: { label: "Copy", icon: "copy", key: null, alias: "CO" },
  scale: { label: "Scale", icon: "scale", key: null, alias: "SC" },
  stretch: { label: "Stretch", icon: "stretch", key: null, alias: "S" },
  // AutoCAD's LENGTHEN (LEN) and MATCHPROP (MA).
  lengthen: { label: "Lengthen", icon: "lengthen", key: null, alias: "LEN" },
  matchprop: { label: "Match properties", icon: "pipette", key: null, alias: "MA" },
  // AutoCAD's ZOOM Window (Z, W): "Zooms to display an area specified by a rectangular window."
  zoomwindow: { label: "Zoom window", icon: "zoomWindow", key: null, alias: "ZW" },
  // AutoCAD's XCLIP (XC) and PDFCLIP: a rectangular boundary hides the plan outside it (underlay-clip.ts).
  cropplan: { label: "Crop plan", icon: "crop", key: null, alias: "XC" },
  mirror: { label: "Mirror", icon: "mirror", key: null, alias: "MI" },
  array: { label: "Array", icon: "array", key: null, alias: "AR" },
  polar: { label: "Polar array", icon: "polar", key: null },
  // AutoCAD's ARRAYPATH, with DIVIDE and MEASURE's Block option: Blocks down a path (edit-path-array.ts).
  patharray: { label: "Path array", icon: "pathArray", key: null, alias: "ARRAYPATH" },
  // AutoCAD's ALIGN is AL. Plot's Align lines picked things up by an edge (control sweep 6).
  align: { label: "Align", icon: "alignLeft", key: null, alias: "AL" },
  extend: { label: "Extend", icon: "extend", key: null, alias: "EX" },
  join: { label: "Join", icon: "join", key: null, alias: "J" },
  explode: { label: "Explode", icon: "explode", key: null },
  break: { label: "Break", icon: "breakAt", key: null, alias: "BR" },
  divide: { label: "Divide", icon: "divide", key: null, alias: "DIV" },
  // AutoCAD's CIRCLE TTR and TTT, typed as their option names.
  ttr: { label: "Circle tangent to 2", icon: "circleTwo", key: null, alias: "TTR" },
  ttt: { label: "Circle tangent to 3", icon: "circleThree", key: null, alias: "TTT" },
  view: { label: "View", icon: "view", key: null },
  // Rayon's Elements: Zone is Z there too. Opening is OP, Rayon's own name for it
  // (O is Offset). It held H until Hatch took H, AutoCAD's letter (hatch v2).
  opening: { label: "Opening", icon: "opening", key: "OP" },
  // AutoCAD's HATCH: H, or BH (BHATCH). Click inside a closed area to fill it.
  hatch: { label: "Hatch", icon: "hatch", key: "H", alias: "BH" },
  // Survey's Insert tools (place-marks.ts). Shift+H is Survey's and Drawboard's key for a link (keymap.ts).
  stamp: { label: "Stamp", icon: "stamp", key: null, alias: "STAMP" },
  sticky: { label: "Note", icon: "stickyNote", key: null, alias: "NOTE" },
  hyperlink: { label: "Hyperlink", icon: "hyperlink", get key() { return keyText("hyperlink"); } },
  zone: { label: "Location", icon: "zone", key: "Z" },
  // Rayon's Zone divider is DV in both its shortcut sets; typed, then Enter.
  divider: { label: "Location divider", icon: "divider", key: "DV" },
  // A cable route: home run, conduit, J-hooks or tray. Typed PW, then Enter.
  pathway: { label: "Pathway", icon: "route", key: "PW" },
  // AutoCAD has no match line command; ML is the name drafters say.
  matchline: { label: "Match line", icon: "matchline", key: null, alias: "ML" },
};

/** §11's letter map: the letter that, typed then Space, runs each tool. */
export const TOOL_KEYS: Readonly<Record<string, DeskTool>> = Object.fromEntries(
  (Object.keys(TOOL_FACTS) as DeskTool[])
    .filter((tool) => TOOL_FACTS[tool].key !== null)
    .map((tool) => [TOOL_FACTS[tool].key!.toLowerCase(), tool]),
);

export const SPLIT_FAMILIES = {
  line: ["line", "wall", "arrow", "polyline", "arc"],
  shape: ["rectangle", "circle", "polygon", "cloud"],
  ink: ["pen", "highlighter"],
  text: ["text", "callout"],
} as const satisfies Record<string, readonly DeskTool[]>;

export type SplitFamily = keyof typeof SPLIT_FAMILIES;

export const FAMILY_LABEL: Readonly<Record<SplitFamily, string>> = {
  line: "Line tools",
  shape: "Annotation tools",
  ink: "Ink tools",
  text: "Text tools",
};

export function toolFacts(tool: DeskTool): ToolFacts {
  return TOOL_FACTS[tool];
}

/** The title a tool button carries: the word, then the letter. §2.3. */
export function toolTitle(tool: DeskTool): string {
  const facts = TOOL_FACTS[tool];
  return facts.key ? `${facts.label} — ${facts.key}` : facts.label;
}

/**
 * A typed command's hint: letters open the command line and wait for Enter
 * (Rayon's Command line mode, AutoCAD's prompt), so the hint says "W ↵", not a
 * bare "W" that reads as a one-key shortcut (critique 3, finding 11).
 */
export function typedHint(key: string | null | undefined): string | null {
  if (!key) return null;
  return /^[A-Z]{1,4}$/.test(key) ? `${key} ↵` : key;
}

/** Survey's tool letters: one press takes the tool. Every other letter opens the command line. */
export const TOOL_LETTERS: Readonly<Record<string, DeskTool>> = {
  v: "select", m: "pan", p: "pen", h: "highlighter", e: "erase", r: "rectangle", o: "circle", g: "polygon",
  k: "polyline", l: "line", a: "arrow", t: "text", q: "callout",
};

/** The hint a tooltip or menu row shows: Survey's letter, else the typed name, then Enter. */
export function toolKeyHint(tool: DeskTool): string | null {
  const letter = Object.keys(TOOL_LETTERS).find((key) => TOOL_LETTERS[key] === tool);
  // His own key, if he changed it (Keyboard shortcuts).
  if (letter) return bindingText(letter);
  const facts = TOOL_FACTS[tool];
  return typedHint(facts.key ?? facts.alias ?? null);
}

/** Marker's letter. M belongs to Move, as in AutoCAD. */
export const MARKER_KEY = "B";

/** AutoCAD's typed alias for ZOOM Previous, shown in the zoom menu and taken by the command line. */
export const ZOOM_PREVIOUS_ALIAS = "ZP";

/** AutoCAD's typed alias for ZOOM Extents (Z, E). */
export const ZOOM_EXTENTS_ALIAS = "ZE";
