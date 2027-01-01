/**
 * The keyboard in every menu, the way desktop menus and the WAI-ARIA menu
 * button pattern work (https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/,
 * https://www.w3.org/WAI/ARIA/apg/patterns/menubar/):
 *
 * - Enter, Space or Down on a menu's button opens it on its first item; Up
 *   opens it on its last.
 * - Down and Up walk the items and wrap; Home and End jump to the ends; a
 *   letter jumps to the next item that starts with it.
 * - A menu opened with the mouse takes Down and Up too, so the arrows walk the
 *   menu, not the picked shape behind it.
 * - Esc, or Enter on an item, closes the menu and the focus goes back to the
 *   button that opened it (or to what had it before a right-click menu),
 *   unless the item took the focus somewhere else, such as a dialog.
 *
 * Before this the File menu, the dock's tool menus, the Snap and Zoom menus
 * and the canvas menu took no arrows at all, and Esc dropped the focus on the
 * page. Plot's menus are built all over the app, many inside a repaint, so as
 * with the focus trap (modal-trap.ts) one listener covers them all.
 */
import { isTextEntryTarget } from "../document/history.ts";
import { matchesShortcut, viewKey } from "./keymap.ts";

const MENU = '[role="menu"]';
const ITEM = '[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';
const OPENER = '[aria-haspopup="menu"], [aria-haspopup="true"]';

function shown(el: Element | null): el is HTMLElement {
  // A shut <details> (the schedule's More) keeps its menu laid out but unseen: checkVisibility sees that.
  return el instanceof HTMLElement && el.isConnected && !el.closest("[hidden], [inert], .is-leaving-pop") && el.getClientRects().length > 0 && (el.checkVisibility?.() ?? true);
}

/** The items a key can land on: shown and not turned off. */
export function menuItems(menu: Element): HTMLElement[] {
  return [...menu.querySelectorAll<HTMLElement>(ITEM)].filter(
    (item) => shown(item) && !(item as HTMLButtonElement).disabled && item.getAttribute("aria-disabled") !== "true",
  );
}

/** The menu a button opens, when it is open: named by aria-controls, else the one beside it. */
function menuOf(opener: Element): HTMLElement | null {
  const id = opener.getAttribute("aria-controls");
  const menu = (id ? document.getElementById(id) : null) ?? opener.parentElement?.querySelector<HTMLElement>(MENU) ?? null;
  return shown(menu) && menu.matches(MENU) ? menu : null;
}

function shownMenus(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(MENU)].filter(shown);
}

/** A selector that finds the same button after a repaint swaps it for a copy. */
function keyOf(el: HTMLElement): string {
  const hooks = [...el.attributes].filter((a) => a.name.startsWith("data-") && !a.name.startsWith("data-tip"));
  return hooks.map((a) => (a.value ? `[${a.name}="${CSS.escape(a.value)}"]` : `[${a.name}]`)).join("");
}

function refind(back: { el: HTMLElement; key: string }): HTMLElement | null {
  if (back.el.isConnected) return back.el;
  return back.key ? [...document.querySelectorAll<HTMLElement>(back.key)].find(shown) ?? null : null;
}

/** Where the focus came from when it went into a menu with no button (a right-click menu). */
const cameFrom = new WeakMap<Element, { el: HTMLElement; key: string }>();

function openerOf(menu: HTMLElement): { el: HTMLElement; key: string } | null {
  const button = [...document.querySelectorAll<HTMLElement>(OPENER)].find((b) => menuOf(b) === menu);
  if (button) return { el: button, key: keyOf(button) };
  return cameFrom.get(menu) ?? null;
}

function after(run: () => void): void {
  requestAnimationFrame(() => requestAnimationFrame(run));
}

/** An item takes the focus itself, or through the file box it wraps (Place floor plan… is a label over one). */
function focusOn(item: HTMLElement | undefined): void {
  if (!item) return;
  const inner = item.matches("label") ? item.querySelector<HTMLElement>("input, button") : null;
  (inner ?? item).focus({ preventScroll: false });
}

function focusItem(menu: HTMLElement | null, which: "first" | "last"): void {
  if (!menu) return;
  const items = menuItems(menu);
  focusOn(which === "first" ? items[0] : items[items.length - 1]);
}

/** After the menu closes, give the focus back to its button if nothing else took it. */
function giveBack(menu: HTMLElement | null, back: { el: HTMLElement; key: string } | null): void {
  if (!back) return;
  after(() => {
    if (menu && shown(menu as Element)) return;
    const active = document.activeElement;
    const lost = !active || active === document.body || !active.isConnected || !shown(active) || (menu !== null && (menu as HTMLElement).contains(active));
    // A repaint hands a lost focus to the desk; that is not a place he chose.
    const toDesk = active instanceof HTMLElement && active.matches("[data-desk]") && !back.el.matches("[data-desk]");
    if (!lost && !toDesk) return;
    refind(back)?.focus({ preventScroll: true });
  });
}

function move(menu: HTMLElement, event: KeyboardEvent): boolean {
  const items = menuItems(menu);
  if (items.length === 0) return false;
  const active = document.activeElement;
  const at = items.findIndex((item) => item === active || item.contains(active));
  let next: HTMLElement | undefined;
  // A row of icons (the canvas menu's Duplicate, Cut, Copy…) is one stop for Up and Down; Left and Right walk along it.
  const strip = active?.closest(".menu-icons") ?? null;
  const step = (by: 1 | -1): HTMLElement | undefined => {
    for (let n = 1, i = at < 0 && by < 0 ? 0 : at; n <= items.length; n++) {
      i = (i + by + items.length) % items.length;
      const row = items[i]!.closest(".menu-icons");
      if (!row) return items[i];
      if (row !== strip) return items.find((item) => row.contains(item));
    }
    return undefined;
  };
  if (event.key === "ArrowDown") next = step(1);
  else if (event.key === "ArrowUp") next = step(-1);
  else if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && strip) {
    const along = items.filter((item) => strip.contains(item));
    next = along[(along.findIndex((item) => item === active) + (event.key === "ArrowRight" ? 1 : -1) + along.length) % along.length];
  }
  else if (event.key === "Home") next = items[0];
  else if (event.key === "End") next = items[items.length - 1];
  else if (event.key.length === 1 && /\S/.test(event.key)) {
    // Type-ahead: the next item whose words start with the letter.
    const letter = event.key.toLowerCase();
    const words = (item: HTMLElement): string => (item.querySelector("span")?.textContent ?? (item.textContent?.trim() || item.getAttribute("aria-label")) ?? "").trim().toLowerCase();
    for (let step = 1; step <= items.length && !next; step++) {
      const item = items[(at + step + items.length) % items.length]!;
      if (words(item).startsWith(letter)) next = item;
    }
    if (!next) return false;
  } else return false;
  focusOn(next);
  return true;
}

/** The menus of the bars and rails: Share, the Menu, your picture's, a tab's. A right-click menu and a tool's list show the page's own keys, so those still work. */
const BAR_MENU = '.head-pop[role="menu"], .file-popover, .home-profile-menu, .tab-menu';

/** The browser's own keys for these must not answer in the page's place (its Find, Select all, bookmark bar). */
const BROWSER_TOO = new Set(["a", "b", "d", "f", "g", "h", "j", "k", "o"]);

/**
 * With one of those menus open the page behind it is off, for keys as for the pointer: a letter picked
 * a tool there, Alt+2 swapped the left panel and Page Down turned the page (KAL-1016, as Survey).
 * A letter jumps to the row that starts with it. The menu's own shortcuts (Save now, Keyboard
 * shortcuts), Print and the view keys pass. True when the press was held.
 */
export function heldByMenu(event: KeyboardEvent, menu: HTMLElement | null): boolean {
  if (!menu || event.isComposing || ["Escape", "Tab", "Enter", " ", "ArrowUp", "ArrowDown", "Shift", "Control", "Alt", "Meta"].includes(event.key)) return false;
  if (viewKey(event) || matchesShortcut(event, "save") || matchesShortcut(event, "print") || matchesShortcut(event, "shortcuts")) return false;
  const mod = event.ctrlKey || event.metaKey;
  if ((!mod && !event.altKey && move(menu, event)) || (mod && BROWSER_TOO.has(event.key.toLowerCase()))) event.preventDefault();
  event.stopImmediatePropagation();
  return true;
}

function onKey(event: KeyboardEvent): void {
  if (!event.defaultPrevented && !isTextEntryTarget(event.target) && heldByMenu(event, [...document.querySelectorAll<HTMLElement>(BAR_MENU)].find(shown) ?? null)) return;
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target instanceof HTMLElement ? event.target : null;
  const inMenu = target?.closest<HTMLElement>(MENU) ?? null;
  // A field inside a menu (the File menu's Rename) keeps its own keys.
  const typed = isTextEntryTarget(target) && !(target instanceof HTMLInputElement && ["file", "checkbox", "radio", "button"].includes(target.type));
  if (typed) return;
  if (inMenu && shown(inMenu)) {
    if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
      // Space presses the item when the key comes up. Until then it is the menu's key: the schedule
      // under a pick list took it as typing, opened the cell with the list still up, and the Enter
      // after it tried to save a blank Tag (keys-only walk, fault 62).
      // Enter presses the item at once, and is the menu's too: the schedule under its cell menu took
      // the same Enter and stepped down a row.
      if (event.key === " " || event.key === "Enter") event.stopPropagation();
      giveBack(inMenu, openerOf(inMenu));
      return;
    }
    if (event.key === "Tab") return;
    if (move(inMenu, event)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    } else if (event.key.length === 1) {
      // A letter no item starts with is still the menu's: it never types into what lies under it.
      event.stopPropagation();
    }
    return;
  }
  const opener = target?.closest<HTMLElement>(OPENER) ?? null;
  if (opener) {
    const menu = menuOf(opener);
    const back = { el: opener, key: keyOf(opener) };
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      event.stopImmediatePropagation();
      const which = event.key === "ArrowDown" ? "first" : "last";
      if (menu) focusItem(menu, which);
      else {
        opener.click();
        after(() => focusItem(menuOf(refind(back) ?? opener), which));
      }
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      // The button's own click opens or shuts it; once open, the first item takes the focus.
      const settle = (): void => after(() => {
        const button = refind(back);
        const open = button ? menuOf(button) : null;
        if (open && !open.contains(document.activeElement)) focusItem(open, "first");
        else if (!open) giveBack(menu, back);
      });
      // Enter clicks on key down; Space clicks only when the key comes up
      // (HTML's activation behavior for buttons and <summary>). Looked at
      // before then, a Space held a moment found the menu still shut.
      if (event.key === " " && !event.repeat) whenSpaceUp(settle);
      else if (event.key === "Enter") settle();
      return;
    }
    if (event.key === "Escape" && menu) giveBack(menu, back);
    return;
  }
  // A menu opened with the mouse: the arrows walk it, not the picked shape behind it.
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const menus = shownMenus();
    if (menus.length !== 1) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    focusItem(menus[0]!, event.key === "ArrowDown" ? "first" : "last");
  }
}

/** Runs once the Space key comes up (or at once if it never does within 2 s). */
function whenSpaceUp(run: () => void): void {
  let done = false;
  const go = (): void => {
    if (done) return;
    done = true;
    window.removeEventListener("keyup", onUp, true);
    run();
  };
  const onUp = (event: KeyboardEvent): void => {
    if (event.key === " ") go();
  };
  window.addEventListener("keyup", onUp, true);
  window.setTimeout(go, 2000);
}

/** The menu button of the last item pressed, for the dialog that item opens (the menu shuts first). */
let pressed: { spot: Spot | null; at: number } = { spot: null, at: 0 };

function onClick(event: MouseEvent): void {
  const item = event.target instanceof Element ? event.target.closest<HTMLElement>(ITEM) : null;
  if (item?.closest(MENU)) pressed = { spot: returnSpot(item), at: performance.now() };
}

/** Where a dialog opened just now from a menu item sends the focus back. */
export function recentMenuSpot(): Spot | null {
  return performance.now() - pressed.at < 1000 ? pressed.spot : null;
}

function onFocusIn(event: FocusEvent): void {
  const menu = event.target instanceof Element ? event.target.closest<HTMLElement>(MENU) : null;
  const from = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;
  if (!menu || !from || menu.contains(from) || cameFrom.has(menu)) return;
  cameFrom.set(menu, { el: from, key: keyOf(from) });
}

let installed = false;

/** Once, before the app's own key handlers, so a menu hears its keys first. */
export function installMenuKeys(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  window.addEventListener("keydown", onKey, true);
  document.addEventListener("focusin", onFocusIn, true);
  window.addEventListener("click", onClick, true);
}

installMenuKeys();

type Spot = { el: HTMLElement; key: string };

/**
 * Where the focus should go back to after a dialog that `el` opened: `el`
 * itself, or, when `el` is an item in a menu (which shuts as the dialog
 * opens), the button that opened that menu.
 */
export function returnSpot(el: Element | null): Spot | null {
  if (!(el instanceof HTMLElement) || el === document.body) return null;
  const menu = el.closest<HTMLElement>(MENU);
  if (!menu) return { el, key: keyOf(el) };
  const button = [...document.querySelectorAll<HTMLElement>(OPENER)].find((b) => {
    const id = b.getAttribute("aria-controls");
    return id ? id === menu.id : b.parentElement?.contains(menu) ?? false;
  });
  return button ? { el: button, key: keyOf(button) } : cameFrom.get(menu) ?? null;
}

/** The spot's element, or its copy after a repaint, if it can take the focus now. */
export function spotElement(spot: Spot | null): HTMLElement | null {
  if (!spot) return null;
  const el = refind(spot);
  return el && shown(el) ? el : null;
}
