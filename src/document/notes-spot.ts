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
  for (let r = 0; r + hc <= grid.rows; r += 1) {
    for (let c = 0; c + wc <= grid.cols; c += 1) {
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
