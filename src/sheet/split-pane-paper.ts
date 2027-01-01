import type { PlotDocument } from "../document/model.ts";

/** Fields of the job that never change what a pane's paper shows. */
const NOT_ON_PAPER = new Set(["selection", "scheduleView"]);

/** The pick, as far as it shows on this Sheet. */
function pickOn(document: PlotDocument, selected: string | null, sheetId: string): unknown[] {
  const selection = document.selection;
  const onSheet = selection.kind !== "none" && selection.sheetId === sheetId ? selection : null;
  const device = selected ? document.devices.find((item) => item.id === selected) : undefined;
  const shown = device?.placement.kind === "placed" && device.placement.sheetId === sheetId ? selected : null;
  return [onSheet, shown];
}

/**
 * True when nothing this Sheet's paper shows changed: every field of the job
 * but the pick is the same object, and the pick did not move on or off this
 * Sheet. A pick on B01 leaves a pane showing the riser alone.
 */
export function samePaper(before: PlotDocument, selectedBefore: string | null, after: PlotDocument, selectedAfter: string | null, sheetId: string): boolean {
  if (before !== after) {
    const a = before as unknown as Record<string, unknown>;
    const b = after as unknown as Record<string, unknown>;
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const key of keys) if (!NOT_ON_PAPER.has(key) && a[key] !== b[key]) return false;
  }
  const [x1, y1] = pickOn(before, selectedBefore, sheetId);
  const [x2, y2] = pickOn(after, selectedAfter, sheetId);
  return x1 === x2 && y1 === y2;
}
