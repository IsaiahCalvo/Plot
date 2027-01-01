/**
 * A press outside an open menu, the same as Survey's (docs/DISMISS-RULES.md
 * there, the owner's rules, KAL-1065):
 *
 * - On a button, a panel or a row it closes the menu and still does its own
 *   job. An invisible cover over the window used to eat that press.
 * - On the button of another menu, or a right-click, it closes the menu before the
 *   other one opens: one menu stands open, never two (KAL-1016).
 * - On the bare drawing it only closes the menu, so an armed tool never draws
 *   behind it. Pan still pans, and Select still picks the mark that was pressed.
 *
 * Its listener stands on the window before the desk's own: this file is
 * loaded, and listens, before any of them is bound.
 */
// Two fingers are read before any press here.
import { unlessTwoFingers } from "../sheet/two-fingers.ts";
import { swallowRestOfPress } from "../sheet/swallow-press.ts";

export interface LightMenu {
  isOpen(): boolean;
  /** The menu's own area, its button included. */
  holds(target: Element): boolean;
  close(): void;
  /** It has no listener of its own for a press on the rest of the window. */
  anyPress?: boolean;
}

const menus = new Set<LightMenu>();
const PAGE = "[data-desk]:not(.landing)";
const ON_TOP = ".popover, .flyout, .tool-menu, .file-popover, .list-card, .dialog, [role=dialog], [role=menu], [role=listbox], button, input, textarea, select, [contenteditable=true]";

/** A button that opens a menu, and the things that lie over the window: a button in one of those belongs to it. */
const OPENS = "[aria-haspopup]:not([aria-haspopup=false]), [data-flyout], [data-toggle-chrome]";
const FLOATS = ".popover, .flyout, .tool-menu, .file-popover, .list-card, .dialog, [role=dialog], [role=menu], [role=listbox]";

/** What Select picks by a press right on it. */
const MARK = "[data-shape-id], [data-text-shape], [data-mark-id], [data-device], .device-mark, [data-handle], [data-resize-handle]";

/** Is this press on the drawing itself, not on a bar, a card or a button that lies over it? */
export function pressOnPage(target: Element): boolean {
  const page = target.closest<HTMLElement>(PAGE);
  if (!page) return false;
  const over = target.closest(ON_TOP);
  // A Device on the plan is a button too, but it is the drawing's (a right click on one left the menu open, KAL-1016).
  return !over || !page.contains(over) || over.closest(MARK) !== null;
}

export function watchLightMenu(menu: LightMenu): () => void {
  menus.add(menu);
  return () => void menus.delete(menu);
}

export function onPressAway(event: PointerEvent): void {
  if (!event.isPrimary) return;
  const target = event.target instanceof Element ? event.target : null;
  const away = target ? [...menus].filter((menu) => menu.isOpen() && !menu.holds(target)) : [];
  if (!target || !away.length) return;
  const page = pressOnPage(target);
  const opens = target.closest(OPENS) !== null && !target.closest(FLOATS);
  const shut = away.filter((menu) => page || opens || menu.anyPress);
  if (page) unlessTwoFingers(event, () => shut.forEach((menu) => menu.close()));
  else shut.forEach((menu) => menu.close());
  if (!page || event.button !== 0) return;
  const tool = target.closest<HTMLElement>(PAGE)?.dataset.tool;
  if (tool === "pan" || (tool === "select" && target.closest(MARK))) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  swallowRestOfPress();
}

/** A right-click, a hold or the Menu key makes no press these menus hear. The key on the desk itself opened its menu already. */
export function onMenuAsked(event: Event): void {
  const target = event.target instanceof Element ? event.target : null;
  if (!target || target.matches("[data-desk]")) return;
  for (const menu of menus) if (menu.isOpen() && !menu.holds(target)) menu.close();
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", onPressAway, true);
  window.addEventListener("contextmenu", onMenuAsked, true);
}
