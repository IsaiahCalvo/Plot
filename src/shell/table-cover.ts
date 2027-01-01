/**
 * A table that fills the canvas lies over both side panels (schedule-ui.ts). A press on a rail button then
 * used to open its panel under the table, where nobody could see it, or shut one that was already hidden.
 * Asking for a panel now puts the table back under the plan first, so the panel asked for shows.
 */
export const tableCover: { covers: () => boolean; back: () => void } = {
  covers: () => false,
  back: () => undefined,
};

/** Puts a table that covers the side panels back. True when one did. */
export function uncoverPanels(): boolean {
  if (!tableCover.covers()) return false;
  tableCover.back();
  return true;
}
