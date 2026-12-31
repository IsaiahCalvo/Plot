import { uncoverPanels } from "./table-cover.ts";
import { createStore, type Store } from "./store.ts";

/**
 * Whether the right panel is open, Survey's and Walkthru's way (Isaiah, Dec 7 2026: "have it be in
 * place and expand in and out like we do with Survey and Walkthru"):
 *
 * - The panel is docked. It never floats over the plan. A thin strip of icons stays at the right edge
 *   (SurveySpacesRail.jsx, Walkthru's global-workspace-rail.tsx), and the panel opens beside it.
 * - The strip's Properties button opens and closes it; so do the panel's own Collapse button and the
 *   selection bar's Expand menu. A pick never opens or shuts it by itself, so the plan never jumps
 *   on a click (the fold before this one opened and shut on every pick).
 * - A window too narrow for both side panels keeps the one opened last (`PAGE_ROOM_MIN`).
 * - Open is the start, and the choice is kept per browser, as Survey keeps its panel's.
 *
 * The phone shows the panel as a drawer and is left alone.
 */

const OPEN_KEY = "plot.propsOpen.v2";

function read(key: string, fallback: boolean): boolean {
  try {
    if (typeof localStorage === "undefined") return fallback;
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === "1";
  } catch {
    return fallback;
  }
}

function write(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // Kept for this visit only.
  }
}

export type PropsFold = {
  /** The docked panel shows beside the strip. */
  readonly open: boolean;
};

export const propsFold: Store<PropsFold> = createStore<PropsFold>(
  { open: read(OPEN_KEY, true) },
  (a, b) => a.open === b.open,
);

/** True when the panel's body shows. */
export function propsBodyShown(fold: PropsFold): boolean {
  return fold.open;
}

export function setPropsOpen(open: boolean): void {
  if (propsFold.get().open === open) return;
  write(OPEN_KEY, open);
  propsFold.set({ open });
}

/**
 * What the page keeps between the two side panels, as in Survey and Walkthru. With less than this left, the panel
 * opened last stays and the other one shuts: an upright tablet showed 130 px of plan between them (KAL-1076).
 */
export const PAGE_ROOM_MIN = 360;

/** Whether the page has room beside both panels. `strips` is the two rails of icons. */
export function roomForBothPanels(viewport: number, left: number, right: number, strips: number): boolean {
  return viewport - left - right - strips >= PAGE_ROOM_MIN;
}

/** Shut to give the page room, not because he asked: the choice kept for his next visit stays as it was. */
export function shutPropsForRoom(): void {
  if (propsFold.get().open) propsFold.set({ open: false });
}

/** The strip's Properties button. */
export function toggleProps(): void {
  setPropsOpen(uncoverPanels() || !propsFold.get().open);
}

/** Expand menu (the selection bar) opens the panel. */
export function expandProps(): void {
  uncoverPanels();
  setPropsOpen(true);
}

/** For tests: start over as a fresh browser would. */
export function resetPropsFold(next: Partial<PropsFold> = {}): void {
  propsFold.set({ open: true, ...next });
}
