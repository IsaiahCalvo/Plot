/**
 * The one glide every drag-to-reorder list moves on (docs/suite/SUITE-RULES.md,
 * "Drag and drop"; Survey's src/reorder/dragMotion.js). While an item is held,
 * the items it passes slide apart to open the gap it will land in, with no drop
 * line; on release it settles into that gap, and on a cancel it goes home, all
 * in --motion-drag on --ease-out. legend-row-drag.ts (Legend, Abbreviations,
 * Layers and Typical rows) and sheet-drag.ts (Page rows and page tabs) both
 * move on it, down a list or along a tab row.
 */

/** --motion-drag and --ease-out (tokens.css). "Reduce motion" sets it to 0. */
export const GLIDE_MS = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200;
export const GLIDE_EASE = "cubic-bezier(0.33, 1, 0.68, 1)";
export const GLIDE = `transform ${GLIDE_MS}ms ${GLIDE_EASE}`;

export type Axis = "x" | "y";

/** One item's place along the axis, measured before anything moved. */
export type Slot = { readonly start: number; readonly size: number };

export function translate(axis: Axis, px: number): string {
  return px ? `translate${axis === "x" ? "X" : "Y"}(${px}px)` : "";
}

/**
 * How far item `index` slides when the held item goes from `from` to `to`:
 * the ones it passes step back by `room` (its size and one gap) to open the gap.
 */
export function gapShift(index: number, from: number, to: number, room: number): number {
  if (from < to && index > from && index <= to) return -room;
  if (from > to && index < from && index >= to) return room;
  return 0;
}

/** Slide every item but the held one so the gap stands at `to`. */
export function openGap(items: readonly HTMLElement[], from: number, to: number, room: number, axis: Axis): void {
  items.forEach((item, index) => {
    if (index !== from) item.style.transform = translate(axis, gapShift(index, from, to, room));
  });
}

/** Where the held item's start lands in slot `to`: the slot's start going back, its far edge going on. */
export function landingStart(slots: readonly Slot[], from: number, to: number): number {
  const self = slots[from]!;
  const slot = slots[to]!;
  return to > from ? slot.start + slot.size - self.size : slot.start;
}

/** From now on every item but the held one glides when it moves. */
export function readyGlide(items: readonly HTMLElement[], held: HTMLElement | null): void {
  for (const item of items) item.style.transition = item === held ? "" : GLIDE;
}

/** Back to rest at once: no glide, no shift. */
export function clearGlide(items: readonly HTMLElement[]): void {
  for (const item of items) {
    item.style.transition = "";
    item.style.transform = "";
  }
}
