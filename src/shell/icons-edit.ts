/**
 * The edit and navigation glyphs this slice adds: Lucide where Lucide has one
 * (align, clipboard, scissors, map, scan), drawn to the same 24 grid, 2px
 * stroke, where it does not (extend, join, explode, break, divide, polar).
 */
export type EditIconName =
  | "extend" | "join" | "explode" | "breakAt" | "divide" | "polar" | "pathArray" | "stretch" | "lengthen" | "zoomWindow" | "circleTwo" | "circleThree"
  | "alignLeft" | "alignCenter" | "alignRight" | "alignTop" | "alignMiddle" | "alignBottom" | "spreadX" | "spreadY"
  | "minimap" | "zoomSelection" | "front" | "back" | "spline";

export const EDIT_SYMBOLS: Readonly<Record<EditIconName, string>> = {
  extend: `<path d="M3 18 13 11"/><path d="m13 11 4-2.8" stroke-dasharray="2 2"/><path d="M20 3v14"/>`,
  /** A line, the piece it gains drawn dashed, and an arrow the way it grows. Extend meets a boundary, this one doesn't. */
  lengthen: `<path d="M3 8v8"/><path d="M3 12h9"/><path d="M12 12h9" stroke-dasharray="2 2"/><path d="m18 9 3 3-3 3"/>`,
  /** A circle that touches two lines, and one that touches three. */
  circleTwo: `<path d="M5 3v17h16"/><circle cx="12" cy="13" r="7"/>`,
  circleThree: `<path d="M12 3 22 20H2Z"/><circle cx="12" cy="14.3" r="5.7"/>`,
  /** Lucide scan-search: a magnifier in a frame. */
  zoomWindow: `<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/><path d="m16 16-1.9-1.9"/>`,
  join: `<path d="M3 18 10 11"/><path d="M10 11h11"/><circle cx="10" cy="11" r="2"/>`,
  explode: `<path d="M4 20l5-5"/><path d="M15 9l5-5"/><path d="M4 4l5 5"/><path d="M20 20l-5-5"/>`,
  breakAt: `<path d="M3 17 9.5 13.5"/><path d="M14.5 10.5 21 7"/><path d="m8 7 2.5 4"/><path d="m13.5 13 2.5 4"/>`,
  divide: `<path d="M3 12h18"/><path d="M9 8v8"/><path d="M15 8v8"/>`,
  stretch: `<path d="M13 5H4v14h9"/><path d="M13 5v14" stroke-dasharray="2 2"/><path d="M16 12h5"/><path d="m18.5 9.5 2.5 2.5-2.5 2.5"/>`,
  pathArray: `<path d="M3 19c4-1 5-6 9-7s5-6 9-7"/><circle cx="5.5" cy="18" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18.5" cy="6" r="1.5"/>`,
  polar: `<circle cx="12" cy="12" r="2"/><circle cx="12" cy="4" r="2"/><circle cx="19" cy="16" r="2"/><circle cx="5" cy="16" r="2"/>`,
  alignLeft: `<rect width="9" height="6" x="6" y="14" rx="2"/><rect width="16" height="6" x="6" y="4" rx="2"/><path d="M2 2v20"/>`,
  alignCenter: `<path d="M12 2v20"/><path d="M8 10H4a2 2 0 0 1-2-2V6c0-1.1.9-2 2-2h4"/><path d="M16 10h4a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-4"/><path d="M8 20H7a2 2 0 0 1-2-2v-2c0-1.1.9-2 2-2h1"/><path d="M16 14h1a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-1"/>`,
  alignRight: `<rect width="16" height="6" x="2" y="4" rx="2"/><rect width="9" height="6" x="9" y="14" rx="2"/><path d="M22 22V2"/>`,
  alignTop: `<rect width="6" height="16" x="4" y="6" rx="2"/><rect width="6" height="9" x="14" y="6" rx="2"/><path d="M22 2H2"/>`,
  alignMiddle: `<path d="M2 12h20"/><path d="M10 16v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4"/><path d="M10 8V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v4"/><path d="M20 16v1a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-1"/><path d="M14 8V7c0-1.1.9-2 2-2h2a2 2 0 0 1 2 2v1"/>`,
  alignBottom: `<rect width="6" height="16" x="4" y="2" rx="2"/><rect width="6" height="9" x="14" y="9" rx="2"/><path d="M22 22H2"/>`,
  spreadX: `<rect width="6" height="14" x="4" y="5" rx="2"/><rect width="6" height="10" x="14" y="7" rx="2"/><path d="M17 22v-5"/><path d="M17 7V2"/><path d="M7 22v-3"/><path d="M7 5V2"/>`,
  spreadY: `<path d="M22 17h-3"/><path d="M22 7h-5"/><path d="M5 17H2"/><path d="M7 7H2"/><rect x="5" y="14" width="14" height="6" rx="2"/><rect x="7" y="4" width="10" height="6" rx="2"/>`,
  minimap: `<path d="M14.1 5.55a2 2 0 0 0 1.8 0l3.65-1.83A1 1 0 0 1 21 4.62v12.76a1 1 0 0 1-.55.9l-4.55 2.27a2 2 0 0 1-1.8 0l-4.2-2.1a2 2 0 0 0-1.8 0l-3.65 1.83A1 1 0 0 1 3 19.38V6.62a1 1 0 0 1 .55-.9l4.55-2.27a2 2 0 0 1 1.8 0z"/><path d="M15 5.76v15"/><path d="M9 3.24v15"/>`,
  zoomSelection: `<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><rect x="8" y="8" width="8" height="8" rx="1"/>`,
  front: `<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>`,
  spline: `<path d="M3 18C6 6 10 6 12 12s6 6 9-6"/><circle cx="3" cy="18" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="21" cy="6" r="1.5"/>`,
  back: `<rect x="4" y="4" width="12" height="12" rx="2" stroke-dasharray="3 2"/><path d="M20 8v10a2 2 0 0 1-2 2H8"/>`,
};
