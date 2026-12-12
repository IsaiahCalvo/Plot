/**
 * The printed page, at Schneider's sizes on 11x17 (ANSI B, 17 x 11 in
 * landscape). Isaiah, 2026-10-04: 11x17 is the layout size; Arch D prints the
 * same page scaled up.
 *
 * Every size here is in points on the 11x17 sheet, measured from Schneider's
 * SE-011 (`docs/design/schneider-guide/tokens.json`, which
 * `test/paper-11x17.test.ts` checks these against). Plot keeps its positions in
 * sheet inches on a 36 x 24 drawing canvas; on 11x17 that canvas prints at
 * 11/24, centered, so one sheet inch is 33 pt on the 11x17 sheet. On Arch D the
 * canvas prints 1:1: the 11x17 page scaled up by 24/11, with the quarter-inch
 * strips at its left and right edges (which hold nothing) trimmed to fit 36 in.
 *
 * Use `sheetIn(pt)` for a length (line weight, row height, margin) and
 * `canvasPt(pt)` for a type size, never a bare number in a sheet maker.
 */

/** Points on the 11x17 sheet per sheet inch: 72 x 11/24. */
export const PT11_PER_SHEET_IN = 33;
/** How much the canvas shrinks onto 11x17 (11/24). */
export const CANVAS_TO_11X17 = 11 / 24;
/** Where the canvas starts on 11x17: (17 in - 16.5 in) / 2, in points. */
export const CANVAS_X_ON_11X17_PT = 18;

/** Sheet inches for a length given in 11x17 points. */
export function sheetIn(pt11: number): number {
  return pt11 / PT11_PER_SHEET_IN;
}

/** Canvas points (what `sizePt` means in the PDF writer and on the desk) for an 11x17 type size. */
export function canvasPt(pt11: number): number {
  return pt11 / CANVAS_TO_11X17;
}

/** 11x17 points for a size given in canvas points: the inverse of `canvasPt`. */
export function pt11Of(canvasPoints: number): number {
  return canvasPoints * CANVAS_TO_11X17;
}

/** 11x17 x (points from the sheet's left edge) to sheet inches. */
export function sheetXIn(pt11: number): number {
  return (pt11 - CANVAS_X_ON_11X17_PT) / PT11_PER_SHEET_IN;
}

/** 11x17 y (points from the sheet's top edge) to sheet inches. */
export function sheetYIn(pt11: number): number {
  return pt11 / PT11_PER_SHEET_IN;
}

/** The sheet, in 11x17 points (tokens.json `sheet`). */
export const SHEET = {
  paper: { name: "ANSI B", w: 1224, h: 792 },
  /** The drawing area: inside the frame, left of the title block (AutoCAD plan frame). */
  frame: { x0: 54, y0: 18, x1: 1119.6, y1: 774 },
  margin: { left: 54, top: 18, bottom: 18, right: 19.6 },
  /** The title block strip, 8.8 pt right of the drawing area. */
  titleStrip: { x0: 1128.4, x1: 1204.4, width: 76, gapFromDrawing: 8.8 },
  /** Where tables and titles start inside the frame. */
  contentInset: { left: 5, top: 6 },
} as const;

/**
 * Where every page's tables and their titles start, in 11x17 points right of
 * the frame's left edge (UI audit 4, 2026-10-04): one inset for the Legend,
 * the Drawing List, the set schedules, the Enclosure Schedule (G01) and the
 * board schedule (H01). Schneider's Legend columns start 13.4 pt in (x 67.4)
 * and his tables 5 to 27 pt in (tokens.json `sheet.contentInset.tableLeftX`).
 * 13.2 pt is 0.4 sheet inch, where the Legend and set schedules already sat.
 */
export const CONTENT_LEFT_PT = 13.2;

/**
 * One title band (UI audit 4, 2026-10-04): every page's first titles (a
 * schedule's, a Legend heading, the Drawing List's, a wall layout's, a
 * detail's, a panel layout's) have their tops 6 pt under the frame's top,
 * Schneider's title y of 24 (tokens.json `sheet.contentInset.titleY`), so a
 * title's baseline sits its own size lower. Returns sheet inches under the
 * frame's top.
 */
export function titleBaselineIn(sizePt11: number): number {
  return sheetIn(SHEET.contentInset.top + sizePt11);
}

/** Type sizes in 11x17 points (tokens.json `type`). */
export const TYPE = {
  coverTitle: 36,
  coverLine: 24,
  coverBranch: 18,
  coverAddress: 12,
  status: 12,
  drawingTitle: 9.96,
  legendHeading: 9.96,
  tbDrawingTitle: 9.96,
  tbProjectName: 9,
  tbValue: 8.04,
  tbLabel: 6,
  /** G and H schedules, the drawing list, the cable schedule. */
  tableGH: 8.24,
  /** I-series point and lock schedules: the floor for a schedule. */
  tableI: 6.74,
  /** Camera and intercom schedules (N, K). */
  tableNK: 9,
  keyNote: 6.96,
  planBubble: 6.29,
  planNote: 6.29,
  partLabel: 6,
  detailBody: 5.04,
  riser: 5.04,
  legal: 3.96,
  /** Nothing on a schedule prints smaller than this. */
  minimumOnSchedules: 6.7,
} as const;

/** Line weights in 11x17 points (tokens.json `line`). */
export const LINE = {
  networkConnection: 3,
  frameVisio: 1.2,
  legendHeadingRule: 1.2,
  detailHeavy: 1,
  tableRule: 0.75,
  frameCad: 0.72,
  revisionGrid: 0.72,
  enclosureOnWall: 0.72,
  detailCellRule: 0.72,
  terminationScheduleRule: 0.6,
  bubbleRing: 0.54,
  deviceBody: 0.5,
  conduit: 0.5,
  wire: 0.25,
  plywood: 0.25,
  dimension: 0.24,
  boardArt: 0.14,
} as const;

/** Spacing in 11x17 points (tokens.json `spacing`). */
export const SPACING = {
  legendGutter: 9,
  revisionRow: 9,
  revisionHeaderRow: 13.5,
  tableRow: 11.25,
  cameraRow: 12,
  intercomRow: 15,
  terminationScheduleRow: 14.4,
  cellPaddingLeft: 1.9,
  planNotePitch: 15,
} as const;

/** Wall layout words in 11x17 points (tokens.json `pages.wallLayout`). */
export const WALL = {
  /** Calibri Bold 8.04 pt over each wall layout and rack elevation. */
  title: 8.04,
  /** Calibri 5.04 pt rack unit numbers (G04). */
  rackUnit: 5.04,
} as const;

/** Panel layout words in 11x17 points (tokens.json `pages.panelLayout`). */
export const PANEL = {
  /** Arial Bold 9.96 pt over a Panel Type's views (`title`). */
  title: 9.96,
  /** The parts key's words on Schneider's H03 (`partsKey`). */
  partsKey: 8.04,
} as const;

/** The Enclosure Schedule's words (tokens.json `pages.schedules.enclosure`), 8.26 pt on SEC-G01. */
export const ENCLOSURE_SCHEDULE_PT = 8.26;

/** Floor plan marks in 11x17 points (tokens.json `pages.floorPlan`). */
export const PLAN = {
  bubbleDiameter: 27.1,
  bubbleRing: 0.54,
  bubbleWords: 6.29,
  noteSize: 6.29,
  noteHangingIndent: 14.1,
  notePitch: 15,
} as const;

/**
 * A generated page drawing (a panel layout, the Enclosure Schedule) is laid
 * out in real 11x17 inches and points, so its type sizes and rules are
 * Schneider's numbers as written, then placed on the canvas at this scale.
 */
export const PAGE_DRAWING_SCALE = 1 / CANVAS_TO_11X17;
