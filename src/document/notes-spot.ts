import { DEFAULT_NOTES_FRAME, MIN_NOTES_HEIGHT_IN, MIN_NOTES_WIDTH_IN } from "./notes.ts";

/**
 * Where a new Notes frame goes: in empty paper, the way a drafter puts the
 * general notes. He looks for a clear block of paper inside the drawing area,
 * as close to the title block as he can get it (the right edge), tucked into a
 * corner, and keeps a little air between the notes and the plan. A crowded
 * sheet gets a smaller block before it gets a covered plan; a full sheet gets
 * the least-drawn-on spot, never one over the title block.
 *
 * This is the pure half. The desk measures what is drawn (the Underlay's ink,
 * Devices, Shapes, Walls, tables) into an `Occupancy` grid; this picks the box.
 */

export type Box = { readonly xIn: number; readonly yIn: number; readonly widthIn: number; readonly heightIn: number };

/** How drawn-on each cell of the drawing area is, 0 (bare paper) to 1 (covered). */
export type Occupancy = {
  readonly area: Box;
  readonly cellIn: number;
  readonly cols: number;
  readonly rows: number;
  readonly busy: Float32Array;
  /**
   * Cells Plot's own boxes sit on (key plan, north arrow, views, a placed table): a box may cover the
   * architect's lines when the plan fills the Sheet, never these (Watchung S29-3: the notes landed on the key plan).
   */
  hard?: Uint8Array;
};

/**
 * Sizes tried in turn: the standard frame, then shorter, then a narrow column
 * (the strip a plan often leaves beside the title block), then small blocks.
 */
export const NOTES_SPOT_SIZES: readonly { readonly widthIn: number; readonly heightIn: number }[] = [
  { widthIn: DEFAULT_NOTES_FRAME.widthIn, heightIn: DEFAULT_NOTES_FRAME.heightIn },
  { widthIn: DEFAULT_NOTES_FRAME.widthIn, heightIn: 5.2 },
  { widthIn: 4.4, heightIn: DEFAULT_NOTES_FRAME.heightIn },
  { widthIn: 4, heightIn: 6 },
  { widthIn: 5.2, heightIn: 3.6 },
  { widthIn: 4, heightIn: 2.4 },
];

/** Air kept between the frame and anything drawn, in cells of the grid. */
const AIR_CELLS = 1;
/** A spot this drawn-on or less counts as clear: a stray speck, a hairline's end. */
const CLEAR = 0.004;

export function emptyOccupancy(area: Box, cellIn = 0.25): Occupancy {
  const cols = Math.max(1, Math.floor(area.widthIn / cellIn));
  const rows = Math.max(1, Math.floor(area.heightIn / cellIn));
  return { area, cellIn, cols, rows, busy: new Float32Array(cols * rows) };
}

/** Mark a box (paper inches) as covered, clipped to the grid. */
export function markBusy(grid: Occupancy, box: Box, amount = 1): void {
  const c0 = Math.max(0, Math.floor((box.xIn - grid.area.xIn) / grid.cellIn));
  const r0 = Math.max(0, Math.floor((box.yIn - grid.area.yIn) / grid.cellIn));
  const c1 = Math.min(grid.cols, Math.ceil((box.xIn + box.widthIn - grid.area.xIn) / grid.cellIn));
  const r1 = Math.min(grid.rows, Math.ceil((box.yIn + box.heightIn - grid.area.yIn) / grid.cellIn));
  for (let r = r0; r < r1; r += 1) {
    for (let c = c0; c < c1; c += 1) {
      const i = r * grid.cols + c;
      grid.busy[i] = Math.max(grid.busy[i]!, amount);
    }
  }
}

/** Mark a box as one of Plot's own: covered, and never to be covered by a box placed later. */
export function markHard(grid: Occupancy, box: Box): void {
  markBusy(grid, box, 1);
  const hard = (grid.hard ??= new Uint8Array(grid.cols * grid.rows));
  const c0 = Math.max(0, Math.floor((box.xIn - grid.area.xIn) / grid.cellIn));
  const r0 = Math.max(0, Math.floor((box.yIn - grid.area.yIn) / grid.cellIn));
  const c1 = Math.min(grid.cols, Math.ceil((box.xIn + box.widthIn - grid.area.xIn) / grid.cellIn));
  const r1 = Math.min(grid.rows, Math.ceil((box.yIn + box.heightIn - grid.area.yIn) / grid.cellIn));
  for (let r = r0; r < r1; r += 1) for (let c = c0; c < c1; c += 1) hard[r * grid.cols + c] = 1;
}

/** Summed-area table of the hard cells, or null when there are none. */
function summedHard(grid: Occupancy): Float64Array | null {
  if (!grid.hard) return null;
  const w = grid.cols + 1;
  const sat = new Float64Array(w * (grid.rows + 1));
  for (let r = 0; r < grid.rows; r += 1) {
    let run = 0;
    for (let c = 0; c < grid.cols; c += 1) {
      run += grid.hard[r * grid.cols + c]!;
      sat[(r + 1) * w + c + 1] = sat[r * w + c + 1]! + run;
    }
  }
  return sat;
}

/** Summed-area table, so any block's ink is four reads. */
function summed(grid: Occupancy): Float64Array {
  const w = grid.cols + 1;
  const sat = new Float64Array(w * (grid.rows + 1));
  for (let r = 0; r < grid.rows; r += 1) {
    let run = 0;
    for (let c = 0; c < grid.cols; c += 1) {
      run += grid.busy[r * grid.cols + c]!;
      sat[(r + 1) * w + c + 1] = sat[r * w + c + 1]! + run;
    }
  }
  return sat;
}

function blockSum(sat: Float64Array, cols: number, c0: number, r0: number, c1: number, r1: number): number {
  const w = cols + 1;
  return sat[r1 * w + c1]! - sat[r0 * w + c1]! - sat[r1 * w + c0]! + sat[r0 * w + c0]!;
}

type Candidate = { box: Box; ink: number; reach: number };

/** Every placement of one size on the grid, with its ink and its distance from the drafter's spot. */
function candidates(grid: Occupancy, sat: Float64Array, size: { widthIn: number; heightIn: number }): Candidate[] {
  const wc = Math.ceil(size.widthIn / grid.cellIn);
  const hc = Math.ceil(size.heightIn / grid.cellIn);
  const out: Candidate[] = [];
  if (wc > grid.cols || hc > grid.rows) return out;
  const hard = summedHard(grid);
  for (let r = 0; r + hc <= grid.rows; r += 1) {
    for (let c = 0; c + wc <= grid.cols; c += 1) {
      if (hard && blockSum(hard, grid.cols, c, r, c + wc, r + hc) > 0) continue;
      // The air around the block counts, except where the block meets the drawing area's own edge.
      const a0 = Math.max(0, c - AIR_CELLS);
      const b0 = Math.max(0, r - AIR_CELLS);
      const a1 = Math.min(grid.cols, c + wc + AIR_CELLS);
      const b1 = Math.min(grid.rows, r + hc + AIR_CELLS);
      const ink = blockSum(sat, grid.cols, a0, b0, a1, b1) / ((a1 - a0) * (b1 - b0));
      const right = grid.cols - (c + wc);
      const vertical = Math.min(r, grid.rows - (r + hc));
      // Hug the title block's side first, then a corner; the foot wins a tie.
      const reach = right * 2 + vertical + (grid.rows - (r + hc)) * 0.01;
      const box = {
        // Right-aligned in its cells, so a frame hugging the right edge meets it.
        xIn: grid.area.xIn + (c + wc) * grid.cellIn - size.widthIn,
        yIn: grid.area.yIn + r * grid.cellIn,
        widthIn: size.widthIn,
        heightIn: size.heightIn,
      };
      out.push({ box, ink, reach });
    }
  }
  return out;
}

/**
 * A clear spot for a box of one fixed size (an added view and its caption):
 * the clear spot nearest the title block, else the least drawn on, nearest
 * the title block among equals. Clamped to the grid when it is bigger.
 */
export function chooseClearSpot(grid: Occupancy, size: { widthIn: number; heightIn: number }): Box {
  const fit = { widthIn: Math.min(size.widthIn, grid.area.widthIn), heightIn: Math.min(size.heightIn, grid.area.heightIn) };
  const all = candidates(grid, summed(grid), fit);
  if (all.length === 0) return { xIn: grid.area.xIn, yIn: grid.area.yIn, ...fit };
  const clear = all.filter((item) => item.ink <= CLEAR);
  const pool = clear.length > 0 ? clear : (() => {
    const least = Math.min(...all.map((item) => item.ink));
    return all.filter((item) => item.ink <= least + 0.02);
  })();
  return pool.reduce((best, item) => (item.reach < best.reach ? item : best)).box;
}

/** A spot where nothing is drawn, or null when no box of this size fits on clear paper. */
export function clearSpotOnly(grid: Occupancy, size: { widthIn: number; heightIn: number }): Box | null {
  if (size.widthIn > grid.area.widthIn || size.heightIn > grid.area.heightIn) return null;
  const clear = candidates(grid, summed(grid), size).filter((item) => item.ink <= CLEAR);
  return clear.length > 0 ? clear.reduce((best, item) => (item.reach < best.reach ? item : best)).box : null;
}

/**
 * The spot for a new Notes frame. The first size with a clear spot wins, at
 * its clear spot nearest the title block. With no clear spot at any size (a
 * plan that fills the Viewport), the standard frame goes where the least is
 * drawn, nearest the title block among equals.
 */
export function chooseNotesSpot(grid: Occupancy, sizes = NOTES_SPOT_SIZES): Box {
  const sat = summed(grid);
  const fitting = sizes
    .map((size) => ({ widthIn: Math.max(MIN_NOTES_WIDTH_IN, Math.min(size.widthIn, grid.area.widthIn)), heightIn: Math.max(MIN_NOTES_HEIGHT_IN, Math.min(size.heightIn, grid.area.heightIn)) }));
  for (const size of fitting) {
    const clear = candidates(grid, sat, size).filter((item) => item.ink <= CLEAR);
    if (clear.length > 0) {
      return clear.reduce((best, item) => (item.reach < best.reach ? item : best)).box;
    }
  }
  const all = candidates(grid, sat, fitting[0]!);
  if (all.length === 0) {
    return { xIn: grid.area.xIn, yIn: grid.area.yIn, ...fitting[0]! };
  }
  const least = Math.min(...all.map((item) => item.ink));
  return all.filter((item) => item.ink <= least + 0.02).reduce((best, item) => (item.reach < best.reach ? item : best)).box;
}

export type NotesCorner = "tr" | "br" | "tl" | "bl";

/** Corners in the order a tie goes: Schneider's top right first, then down the title block's side. */
export const NOTES_CORNERS: readonly NotesCorner[] = ["tr", "br", "tl", "bl"];

const isClear = (grid: Occupancy, c: number, r: number): boolean => grid.busy[r * grid.cols + c]! <= CLEAR;

/**
 * Blank paper reachable from one corner: the largest clear rectangle that has
 * that corner of the drawing area as its own corner, in square inches.
 */
export function blankAtCorner(grid: Occupancy, corner: NotesCorner): number {
  const right = corner === "tr" || corner === "br";
  const bottom = corner === "br" || corner === "bl";
  let reach = grid.cols;
  let best = 0;
  for (let i = 0; i < grid.rows && reach > 0; i += 1) {
    const r = bottom ? grid.rows - 1 - i : i;
    let run = 0;
    while (run < reach && isClear(grid, right ? grid.cols - 1 - run : run, r)) run += 1;
    reach = run;
    best = Math.max(best, (i + 1) * reach);
  }
  return best * grid.cellIn * grid.cellIn;
}

/** A box of one size tucked into one corner of the grid's area. */
export function boxAtCorner(grid: Occupancy, corner: NotesCorner, size: { widthIn: number; heightIn: number }): Box {
  const a = grid.area;
  const xIn = corner === "tr" || corner === "br" ? a.xIn + a.widthIn - size.widthIn : a.xIn;
  const yIn = corner === "br" || corner === "bl" ? a.yIn + a.heightIn - size.heightIn : a.yIn;
  return { xIn, yIn, ...size };
}

/** How drawn-on a box is, with a cell of air round it, 0 to 1. */
function inkIn(grid: Occupancy, box: Box): number {
  const c0 = Math.max(0, Math.floor((box.xIn - grid.area.xIn) / grid.cellIn) - AIR_CELLS);
  const r0 = Math.max(0, Math.floor((box.yIn - grid.area.yIn) / grid.cellIn) - AIR_CELLS);
  const c1 = Math.min(grid.cols, Math.ceil((box.xIn + box.widthIn - grid.area.xIn) / grid.cellIn) + AIR_CELLS);
  const r1 = Math.min(grid.rows, Math.ceil((box.yIn + box.heightIn - grid.area.yIn) / grid.cellIn) + AIR_CELLS);
  let sum = 0;
  for (let r = r0; r < r1; r += 1) for (let c = c0; c < c1; c += 1) sum += grid.busy[r * grid.cols + c]!;
  return sum / Math.max(1, (c1 - c0) * (r1 - r0));
}

/**
 * Where untouched notes go (Isaiah, 2026-10-07: "if there's more blank space
 * in any other corner, it should go there"): of the corners where the box
 * sits on clear paper, the one with the most blank paper; a near tie keeps
 * the earlier corner (top right first). With no clear corner, the clear spot
 * nearest the title block (a band beside the plan); with none, the least
 * drawn-on spot.
 */
export function chooseNotesCorner(grid: Occupancy, size: { widthIn: number; heightIn: number }): { box: Box; corner: NotesCorner | null; crowded?: true } {
  const fit = { widthIn: Math.min(size.widthIn, grid.area.widthIn), heightIn: Math.min(size.heightIn, grid.area.heightIn) };
  let best: { corner: NotesCorner; blank: number } | null = null;
  for (const corner of NOTES_CORNERS) {
    if (inkIn(grid, boxAtCorner(grid, corner, fit)) > CLEAR) continue;
    const blank = blankAtCorner(grid, corner);
    // To win, a later corner must have more blank paper by a strip the box's width and a cell deep.
    if (!best || blank > best.blank + grid.cellIn * fit.widthIn) best = { corner, blank };
  }
  if (best) return { box: boxAtCorner(grid, best.corner, fit), corner: best.corner };
  // A corner where the list only grazes ink at its very edge (the air cell, or the
  // quarter-inch cell a line ends in) still beats a spot out on the plan: River Edge's
  // notes fit beside the enlarged view to a hundredth, and the desk set them on the
  // parking stalls while the Issue printed them in the corner (shared gap S15-16).
  for (const corner of NOTES_CORNERS) {
    if (inkWithin(grid, boxAtCorner(grid, corner, fit)) <= CLEAR) return { box: boxAtCorner(grid, corner, fit), corner };
  }
  const clear = clearSpotOnly(grid, fit);
  // `crowded`: no clear paper anywhere (an aerial photo edge to edge). The least-drawn spot
  // is then only a guess, and on Avon's aerial it was the building's pale roof.
  return clear ? { box: clear, corner: null } : { box: chooseClearSpot(grid, fit), corner: null, crowded: true };
}

/**
 * The box sits on clear paper, its air round it included (the test a corner passes in chooseNotesCorner). The desk
 * keeps notes the Issue already set on clear paper where they are (job 171 B02: the Issue printed them top right,
 * opening the Page moved them bottom right, and the set read as changed though no one touched it).
 */
export function boxIsClear(grid: Occupancy, box: Box): boolean {
  return inkIn(grid, box) <= CLEAR;
}

/** How drawn-on a box is with no air round it and a cell's slack at each edge, 0 to 1. */
function inkWithin(grid: Occupancy, box: Box): number {
  const c0 = Math.max(0, Math.floor((box.xIn - grid.area.xIn) / grid.cellIn) + 1);
  const r0 = Math.max(0, Math.floor((box.yIn - grid.area.yIn) / grid.cellIn) + 1);
  const c1 = Math.min(grid.cols, Math.ceil((box.xIn + box.widthIn - grid.area.xIn) / grid.cellIn) - 1);
  const r1 = Math.min(grid.rows, Math.ceil((box.yIn + box.heightIn - grid.area.yIn) / grid.cellIn) - 1);
  if (c1 <= c0 || r1 <= r0) return 1;
  let sum = 0;
  for (let r = r0; r < r1; r += 1) for (let c = c0; c < c1; c += 1) sum += grid.busy[r * grid.cols + c]!;
  return sum / ((c1 - c0) * (r1 - r0));
}

/** The narrowest a list is made to fit a column of blank paper: under this its lines break every few words. */
export const NARROW_NOTES_MIN_IN = 3.2;

/**
 * When the standard Notes frame does not fit on clear paper (`crowded`), try
 * reshaping it onto clear paper: first at its own fitted height (if shorter
 * than the padded room), then wider and shorter (a blank strip above or below a
 * full-sheet plan), then narrower and taller (a column beside the title block
 * or between wings). Returns null when no clear paper exists at any size.
 */
export function reshapeNotesInGrid(
  grid: Occupancy,
  view: { readonly w: number; readonly h: number },
  frame: { readonly widthIn: number; readonly heightIn: number },
  heightForWidth: (widthIn: number) => number,
  triedHeightIn = frame.heightIn,
): Box | null {
  const ownHeight = heightForWidth(frame.widthIn);
  if (ownHeight + 0.05 < triedHeightIn && ownHeight <= view.h) {
    const compact = chooseNotesCorner(grid, { widthIn: frame.widthIn, heightIn: ownHeight });
    if (!compact.crowded) return { xIn: compact.box.xIn, yIn: compact.box.yIn, widthIn: frame.widthIn, heightIn: ownHeight };
  }
  // Wider, shorter list: fits a blank strip above or below a full-sheet plan.
  for (const times of [1.5, 2, 2.5, 3, 4]) {
    const widthIn = Math.min(view.w - 0.5, frame.widthIn * times);
    if (widthIn <= frame.widthIn) break;
    const heightIn = heightForWidth(widthIn);
    if (heightIn > view.h) continue;
    const wide = chooseNotesCorner(grid, { widthIn, heightIn });
    if (!wide.crowded) return { xIn: wide.box.xIn, yIn: wide.box.yIn, widthIn, heightIn };
  }
  // Narrower, taller list: fits a blank column beside the title block or between wings.
  // Not under two thirds of its width: a thinner column breaks every few words.
  for (const times of [0.8, 0.65]) {
    const widthIn = Math.max(NARROW_NOTES_MIN_IN, frame.widthIn * times);
    if (widthIn >= frame.widthIn) break;
    const heightIn = heightForWidth(widthIn);
    if (heightIn > view.h) continue;
    const narrow = chooseNotesCorner(grid, { widthIn, heightIn });
    if (!narrow.crowded) return { xIn: narrow.box.xIn, yIn: narrow.box.yIn, widthIn, heightIn };
  }
  return null;
}
