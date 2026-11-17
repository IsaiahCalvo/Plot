// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// crates/engine/src/cmd/array.rs (arrayrect: columns and rows, a spacing for each). See vendor/cadcraft/README.md.
import { translation, type Placement } from "./edit-transform.ts";

/**
 * Rectangular array (AutoCAD's ARRAYRECT): the pick copied into Rows and
 * Columns, for a grid of ceiling speakers, WAPs or smoke detectors. `col` is
 * the step from one column to the next and `row` the step from one row to the
 * next, each a page offset, so a turned grid is just turned steps.
 *
 * The copies come back in reading order on the Page, top row first and left
 * to right in each row, the way Path array hands its copies out down the
 * path: a copied Device takes the next tag in its Series, so the tags read
 * across the grid like a book. The original's own spot is not in the list.
 */

export type GridStep = { readonly dxIn: number; readonly dyIn: number };

/** The most spots one grid makes, the original's included: a 20 by 20 grid. */
export const GRID_MAX = 400;
export const GRID_SIDE_MAX = 100;

/** Why a grid of this size can't be made, or null when it can. */
export function gridRefusal(cols: number, rows: number): string | null {
  if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1 || cols > GRID_SIDE_MAX || rows > GRID_SIDE_MAX) {
    return `Columns and Rows each run from 1 to ${GRID_SIDE_MAX}`;
  }
  if (cols * rows < 2) return "Make at least 2 columns or 2 rows";
  if (cols * rows > GRID_MAX) return `That makes ${cols * rows}. Make ${GRID_MAX} or fewer at once.`;
  return null;
}

/** The order to walk one axis so it runs down, or across when it has no down part. */
function forward(step: GridStep, across: boolean): boolean {
  const main = across ? step.dxIn : step.dyIn;
  const side = across ? step.dyIn : step.dxIn;
  return Math.abs(main) > 1e-9 ? main > 0 : side >= 0;
}

/** The grid's cell offsets, original first, then copies in reading order. */
export function gridOffsets(col: GridStep, cols: number, row: GridStep, rows: number): { readonly col: number; readonly row: number; readonly dxIn: number; readonly dyIn: number }[] {
  const why = gridRefusal(cols, rows);
  if (why) throw new Error(why);
  const rowOrder = Array.from({ length: rows }, (_, i) => i);
  const colOrder = Array.from({ length: cols }, (_, i) => i);
  if (!forward(row, false)) rowOrder.reverse();
  if (!forward(col, true)) colOrder.reverse();
  const cells = rowOrder.flatMap((r) => colOrder.map((c) => ({ col: c, row: r, dxIn: col.dxIn * c + row.dxIn * r, dyIn: col.dyIn * c + row.dyIn * r })));
  return cells.filter((cell) => cell.col !== 0 || cell.row !== 0);
}

/** The placements for a grid: every spot but the original's, in reading order. */
export function gridPlacements(col: GridStep, cols: number, row: GridStep, rows: number): Placement[] {
  return gridOffsets(col, cols, row, rows).map((cell) => translation(cell.dxIn, cell.dyIn));
}
