import { createStore, type Store } from "./store.ts";

/**
 * When the right panel shows its body, Survey's way (SelectionPropertiesPanel.jsx and
 * propertiesPanelStore.js; Plot audit, right panel, Dec 7 2026):
 *
 * - **Pinned**, it docks at the right edge as it always did, and stays up with nothing picked. The
 *   plan narrows to make room. Its header's pin turns it on and off.
 * - **Not pinned** (the start), the panel floats over the plan's top right and never moves the plan.
 *   With nothing picked it folds to its header, so the drawing gets the room. A pick opens it.
 * - **Collapse menu** on the floating panel shuts it, and picks no longer open it, until Expand menu
 *   on the selection bar or in the header opens it again. Survey keeps the same choice per browser.
 * - **Expand menu** in the folded header opens the Page's settings by hand. They stay up until he
 *   collapses them, or a pick he made comes and goes.
 *
 * The header and the undo and zoom strip always show. The phone shows the panel as a drawer and is
 * left alone. An earlier fold opened and shut on every click and re-fit the plan each time: this one
 * floats, so a pick changes no inset and no fit (bind-chrome.ts `publishDeskInset`).
 */

const PINNED_KEY = "plot.propsPinned.v1";
const OPEN_KEY = "plot.propsOpen.v1";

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
  /** Docked at the right edge, open with nothing picked. */
  readonly pinned: boolean;
  /** A pick opens the floating panel. Collapse menu turns it off, Expand menu back on. */
  readonly open: boolean;
  /** Opened by hand from the header with nothing picked: the Page's settings stay up until collapsed. */
  readonly held: boolean;
};

export const propsFold: Store<PropsFold> = createStore<PropsFold>(
  { pinned: read(PINNED_KEY, false), open: read(OPEN_KEY, true), held: false },
  (a, b) => a.pinned === b.pinned && a.open === b.open && a.held === b.held,
);

/** What the body shows for: a pick, Title block mode (its fields replace the body), or nothing. */
export type PropsReason = { readonly picked: boolean; readonly titleBlock: boolean };

/** True when the panel's body shows. */
export function propsBodyShown(fold: PropsFold, reason: PropsReason): boolean {
  if (fold.pinned || fold.held) return true;
  return fold.open && (reason.picked || reason.titleBlock);
}

/** The floating panel's header button: Expand menu while the body is shut, Collapse menu while it shows. */
export function propsMenuButton(fold: PropsFold, shown: boolean): "expand" | "collapse" | null {
  if (fold.pinned) return null;
  return shown ? "collapse" : "expand";
}

export function setPropsPinned(pinned: boolean): void {
  const was = propsFold.get();
  // Unpinned, it stays open for the next pick: Survey's "pinned implies open".
  if (pinned !== was.pinned) write(PINNED_KEY, pinned);
  if (pinned && !was.open) write(OPEN_KEY, true);
  propsFold.set({ pinned, open: pinned ? true : was.open, held: false });
}

/** Expand menu: picks open the panel again, and with nothing picked it opens the Page's settings. */
export function expandProps(picked: boolean): void {
  const was = propsFold.get();
  if (!was.open) write(OPEN_KEY, true);
  propsFold.set({ ...was, open: true, held: was.held || !picked });
}

/** Collapse menu: shut, and picks no longer open it until Expand menu. */
export function collapseProps(): void {
  const was = propsFold.get();
  if (was.open) write(OPEN_KEY, false);
  propsFold.set({ ...was, open: false, held: false });
}

/** A pick he made ended: a panel held open by hand folds with it. */
export function pickEnded(): void {
  const was = propsFold.get();
  if (was.held) propsFold.set({ ...was, held: false });
}

/** For tests: start over as a fresh browser would. */
export function resetPropsFold(next: Partial<PropsFold> = {}): void {
  propsFold.set({ pinned: false, open: true, held: false, ...next });
}
