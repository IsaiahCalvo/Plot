/** Excel's AutoFit when a table opens (UI audit 4): never narrower than this, so a short column still takes a click. */
export const GRID_FIT_MIN_PX = 56;
/** ...and never wider than this; a longer value ends in an ellipsis and shows whole in the cell's tip and editor. */
export const GRID_FIT_MAX_PX = 260;

/**
 * Every column takes the width of its header or longest value when the table
 * opens, as Excel's AutoFit does, between GRID_FIT_MIN_PX and GRID_FIT_MAX_PX
 * (UI audit 4; "Power su...", "Typical Wiri..." were cut at the set widths).
 * Room counts the cell padding: 8 px each side, 26 px before a pick cell's
 * arrow, 24 px before a header's sort arrow, and the 1 px rule. `measureValue`
 * measures the cells when they print in another weight than the header.
 */
export function fitColumnWidth(measure: (text: string) => number, title: string, values: readonly string[], pick: boolean, measureValue: (text: string) => number = measure): number {
  const head = measure(title) + 8 + 24 + 1;
  const pad = 8 + (pick ? 26 : 8) + 1;
  const longest = values.reduce((most, value) => (value ? Math.max(most, measureValue(value) + pad) : most), head);
  return Math.round(Math.min(GRID_FIT_MAX_PX, Math.max(GRID_FIT_MIN_PX, longest)));
}
