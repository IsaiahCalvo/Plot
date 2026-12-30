/**
 * The menus that live inside the repainted chrome: the dock's group menus, the
 * status strip's Snap and Zoom menus, the File menu and the Sheet tab menu.
 * They used to open where the stylesheet put them and be nudged left by hand
 * (`clampFlyouts`), which knew the right edge and the fold but not the phone's
 * bottom bar, never flipped, and did not follow the button on resize.
 *
 * Now Floating UI (MIT, `shell/float.ts`) places each one against its own
 * button, the same engine the context menus and tooltips use. The menu stays
 * in its subtree (so "press outside closes it" and the dock's paint slots keep
 * working) but floats fixed, so a panel's clipping no longer cuts it off (the
 * Zoom menu at 1024 used to open inside the folded properties card). Its room
 * is the canvas: the window less the properties panel and the phone's bar.
 */
import type { Placement } from "@floating-ui/dom";
import { floatBeside, type FloatOptions } from "./float.ts";

type Spec = { readonly anchor: Element; readonly options: FloatOptions };

const placed = new WeakMap<HTMLElement, () => void>();

/** The window, less the properties panel when the menu opens over the canvas. */
export function canvasRoom(popover: HTMLElement, anchor: Element): { x: number; y: number; width: number; height: number } {
  // A menu of the tools starts right of the icon rail: Tool sets, too wide for its button's right side in a 900 px
  // window, flipped to the left and covered the rail's History and picture (KAL-1016).
  const rail = popover.matches(".dock-menu") ? document.querySelector<HTMLElement>(".icon-rail")?.getBoundingClientRect() : undefined;
  const x = rail && rail.width > 0 && rail.right < window.innerWidth / 4 ? rail.right : 0;
  const whole = { x, y: 0, width: window.innerWidth - x, height: window.innerHeight };
  // The right column as it stands: the strip alone while the panel is shut (props-fold.ts).
  const props = popover.closest(".props-panel") ? null : document.querySelector<HTMLElement>(".region-right-rail") ?? document.querySelector<HTMLElement>(".props-panel");
  if (!props || props.offsetWidth === 0) {
    return whole;
  }
  const panel = props.getBoundingClientRect();
  const at = anchor.getBoundingClientRect();
  const tall = popover.offsetHeight;
  // A panel that covers most of the window (the phone's sheet) is not a wall,
  // nor is one folded to its header far above the menu's band (the dock's
  // menus at 1024 run under an idle panel's empty column).
  const beside = panel.left > window.innerWidth * 0.4;
  const inBand = panel.bottom > at.top - tall && panel.top < at.bottom + tall;
  return beside && inBand ? { ...whole, width: Math.min(window.innerWidth, panel.left) - x } : whole;
}

/** A rail button's own 8px margin, then 8px clear of the rail. */
const RAIL_GAP = 16;

function spec(popover: HTMLElement): Spec | null {
  const button = (selector: string): Element | null => popover.parentElement?.querySelector(`:scope > ${selector}`) ?? null;
  const base = (placement: Placement, gap: number, anchor: Element | null): Spec | null =>
    anchor ? { anchor, options: { placement, gap, fitHeight: true, minHeight: 160 } } : null;
  if (popover.matches(".dock-menu")) {
    // Above the dock, left-aligned to the caret. The mode strip is up under the
    // tab card now, so nothing else sits over the dock. In the full bar the
    // caret is under its tools, so the list clears them too.
    const anchor = button("[data-flyout]");
    const dock = popover.closest(".dock");
    const under = anchor && dock ? anchor.getBoundingClientRect().top - dock.getBoundingClientRect().top : 0;
    return base("top-start", Math.max(11, under + 6), anchor);
  }
  if (popover.matches(".toolbars-card")) {
    // Beside the rail's Toolbars button, their bottoms level (Survey's toolBarVisibility.css).
    return base("right-end", RAIL_GAP, button("[data-flyout]"));
  }
  if (popover.matches(".strip-menu")) {
    // Above the strip control, right-aligned to its group.
    return base("top-end", 6, popover.parentElement);
  }
  if (popover.matches(".file-popover")) {
    // Beside the rail's Menu button, its top 2px under the button's.
    const spot = base("right-start", RAIL_GAP, popover.closest(".rail-menu")?.querySelector("[data-rail-file]") ?? popover.parentElement);
    return spot ? { anchor: spot.anchor, options: { ...spot.options, slide: 2 } } : null;
  }
  if (popover.matches(".tab-menu")) {
    // Under the tab it belongs to, so it follows the tab when the strip scrolls.
    const id = popover.dataset.tabMenu ?? "";
    const tab = [...(popover.parentElement?.querySelectorAll<HTMLElement>("[data-sheet-tab]") ?? [])].find((node) => node.dataset.sheetTab === id);
    return base("bottom-start", 5, tab ?? popover.parentElement);
  }
  // A popover drawn at a point (`style="left:…"`) or already floated keeps its spot.
  if (popover.style.left || popover.dataset.float !== undefined) {
    return null;
  }
  return base("bottom-start", 5, popover.parentElement);
}

function shown(popover: HTMLElement): boolean {
  return !popover.hidden && popover.getClientRects().length > 0;
}

/** Which menu a popover is, the same from one paint to the next. */
function menuKey(popover: HTMLElement): string {
  const button = popover.parentElement?.querySelector<HTMLElement>(":scope > [data-flyout]");
  return button?.dataset.flyout ?? popover.dataset.tabMenu ?? popover.className;
}

/**
 * Call before a paint swaps out part of `root`; call what it returns right
 * after. A menu that was open before the paint and is drawn again by it is the
 * same menu to him, so its new node skips the pop-in: it used to replay the
 * 3px rise each time a late paint (a save answering, the plan's rooms read)
 * landed while the menu was open, so the menu twitched under the pointer.
 */
export function holdOpenMenus(root: ParentNode): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  // Followed menus only: no layout read, so a patch per drag frame stays cheap.
  const before = [...root.querySelectorAll<HTMLElement>(".popover")].filter((popover) => placed.has(popover) && !popover.hidden);
  if (before.length === 0) {
    return () => {};
  }
  const open = new Set(before.map(menuKey));
  const old = new Set(before);
  return () => {
    root.querySelectorAll<HTMLElement>(".popover").forEach((popover) => {
      if (!old.has(popover) && open.has(menuKey(popover))) {
        popover.dataset.still = "";
      }
    });
  };
}

/**
 * Place every open in-chrome menu under `root` and keep it placed until it
 * closes or is repainted away. Safe to call after every paint: a menu already
 * followed is left alone, and a closed one stops being followed.
 */
export function placeFlyouts(root: ParentNode = document): void {
  if (typeof window === "undefined") {
    return;
  }
  root.querySelectorAll<HTMLElement>(".popover").forEach((popover) => {
    const stop = placed.get(popover);
    if (!shown(popover)) {
      // Closed: the next opening pops in again.
      delete popover.dataset.still;
      delete popover.dataset.fromScaleCell;
      if (stop) {
        // Closed without a repaint: hand it back to the stylesheet, so the
        // next opening is placed afresh against wherever its button is then.
        stop();
        placed.delete(popover);
        delete popover.dataset.float;
        delete popover.dataset.side;
        for (const prop of ["position", "left", "top", "right", "bottom", "max-height"]) popover.style.removeProperty(prop);
      }
      return;
    }
    // Followed by us already, or placed by someone else (a context menu).
    if (stop || popover.dataset.float !== undefined) {
      return;
    }
    const where = spec(popover);
    if (!where) {
      return;
    }
    const room = (): ReturnType<typeof canvasRoom> => {
      const bounds = canvasRoom(popover, where.anchor);
      // Keep the drawing scale and its explanation visible when the cell opened Zoom.
      if (popover.dataset.fromScaleCell !== undefined) {
        const cell = document.querySelector<HTMLElement>('.title-strip:not(.tb-float-strip) [data-field="drawingScale"]');
        const left = cell?.getBoundingClientRect().left ?? 0;
        if (left >= popover.offsetWidth + 16) bounds.width = Math.min(bounds.width, left - bounds.x);
      }
      return bounds;
    };
    placed.set(popover, floatBeside(popover, where.anchor, { ...where.options, room }));
  });
}
