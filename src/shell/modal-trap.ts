import { createFocusTrap, type FocusTrap } from "focus-trap";
import { tabbable } from "tabbable";
import { ensureDialogX } from "./dialog-close.ts";
import { recentMenuSpot, returnSpot, spotElement } from "./menu-keys.ts";

/**
 * Every dialog that says `aria-modal="true"` keeps the keyboard inside it,
 * through focus-trap (MIT), the trap Headless UI and many design systems use.
 * Before this, Tab walked out of a dialog into the desk and the dock behind
 * its backdrop, though the dialog told a screen reader nothing else was there.
 *
 * focus-trap owns the edge cases: Tab and Shift Tab wrap at either end,
 * focus that leaves by a click or a script is brought back, a dialog opened
 * over a dialog pauses the one under it and resumes it on close, and focus
 * goes back to what had it before the dialog opened.
 *
 * Plot's dialogs are built all over the app, many inside a repaint, so no
 * dialog opts in: one observer traps each modal as it lands and lets it go
 * when it leaves. Each dialog still owns its own Esc and backdrop click.
 */

const MODAL = '[aria-modal="true"]';

const traps = new Map<HTMLElement, FocusTrap>();

function focusIsLost(): boolean {
  const active = document.activeElement;
  // A field in a window that was just hidden still holds the focus until the browser lets go.
  return !active || active === document.body || !active.isConnected || active.getClientRects().length === 0;
}

/** On the page and drawn: a dialog kept in the DOM but `hidden` traps nothing. */
function isShown(modal: HTMLElement): boolean {
  return modal.isConnected && modal.getClientRects().length > 0;
}

function usable(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement) || el.getClientRects().length === 0) return false;
  if (el.closest("[hidden], [inert]") || el.getAttribute("tabindex") === "-1") return false;
  if ((el as HTMLInputElement).disabled || el.getAttribute("aria-disabled") === "true") return false;
  return !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || !el.readOnly;
}

/**
 * Where a dialog opens its caret (bughunt 10, left item 3): its first field,
 * else its remembered choice or primary button, else its first button that is
 * not Close. Opening on the X made Enter close the dialog and read as nothing
 * to do. Null leaves it to focus-trap.
 */
export function initialFocusOf(modal: HTMLElement): HTMLElement | null {
  // A window can name where it opens: the Abbreviations list opens on Add, not with its first meaning picked.
  const named = modal.querySelector("[data-autofocus]");
  if (usable(named)) return named;
  const fields = modal.querySelectorAll("input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=file]), select, textarea, [contenteditable=true]");
  const field = Array.from(fields).find(usable);
  if (field instanceof HTMLInputElement && field.type === "radio" && !field.checked) {
    // A choice opens on the one picked, as arrow keys walk a radio group.
    const picked = Array.from(modal.querySelectorAll<HTMLInputElement>("input[type=radio]")).find((r) => r.name === field.name && r.checked && usable(r));
    if (picked) return picked;
  }
  if (field) return field;
  const picks = [
    ...modal.querySelectorAll(".dialog-actions [aria-pressed='true']"),
    ...modal.querySelectorAll(".dialog-actions .is-primary, .dialog-actions button:not(.secondary):not(.p-btn)"),
    ...modal.querySelectorAll(".is-primary, [data-primary]"),
  ];
  const primary = picks.find(usable);
  if (primary) return primary;
  const buttons = modal.querySelectorAll("button, [href], [tabindex]:not([tabindex='-1'])");
  return Array.from(buttons).find((el): el is HTMLElement => usable(el) && !el.matches(".dialog-x, [aria-label='Close']")) ?? null;
}

function trap(modal: HTMLElement): void {
  if (traps.has(modal) || !isShown(modal)) return;
  if (!modal.hasAttribute("tabindex")) {
    // The fallback when a dialog has nothing to tab to yet (a busy one).
    modal.setAttribute("tabindex", "-1");
  }
  // A dialog opened from a menu item goes back to the menu's button: the item is gone with its menu.
  const fromMenu = recentMenuSpot();
  // A dialog that put the caret in itself before the trap came (Keyboard shortcuts, About) goes back to what had it before.
  const active = document.activeElement;
  // How this open happened decides it, not the opener's ring: a key (Enter on a button the mouse focused,
  // a shortcut) is the keyboard, so Escape went back to Issue Revision and not the plan; a click is the
  // mouse, even on a button the keyboard focused before, which kept its ring and sent focus back (#853).
  const outside = active && modal.contains(active) ? lastOutside : { el: active };
  const was = { el: outside.el, keys: lastInputWasKey };
  // A repaint can swap a dialog for its copy while the old one is still up:
  // the copy goes back where the dialog it replaces would have, not to
  // whatever had the focus when the copy came.
  const twin = [...traps.keys()].find((other) => other !== modal && other.className === modal.className);
  const gone = lastReleased && lastReleased.name === modal.className && sweptAt - lastReleased.at < 250 ? lastReleased.homing : undefined;
  const carried = (twin ? homes.get(twin) : undefined) ?? gone;
  const home = carried ? carried.home : fromMenu ?? returnSpot(was.el);
  // Reached from the keyboard or a menu: the paint that shuts the dialog hands the keys to the desk, but he goes back where he was.
  const byKeys = carried ? carried.byKeys : fromMenu !== null || was.keys;
  homes.set(modal, { home, byKeys });
  // The copy opens on the field the old one had, not on its first: a job still loading paints again a moment after it opens.
  const heldSpot = (twin ? held.get(twin) : undefined) ?? (gone ? lastReleased?.held : undefined);
  // Kept for the copy at once: it takes the caret a moment later, and a second paint in that moment found no spot to hand on.
  if (heldSpot) held.set(modal, heldSpot);
  // A dialog whose answer opens another Sheet (Duplicate Sheet opens the copy) hands the keys to that page:
  // going back to the old Sheet's tab put Delete on the Sheet he had left (broken-feel round four, fault 79).
  const sheetAt = document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)")?.dataset.sheetId;
  const focusTrap = createFocusTrap(modal, {
    // The dialog decides its first field; take focus only when nothing inside has it.
    initialFocus: () => (modal.contains(document.activeElement) ? false : (heldAgain(modal, heldSpot) ?? initialFocusOf(modal) ?? undefined)),
    fallbackFocus: modal,
    // Focus lands on the first field without scrolling the dialog to it: the
    // Abbreviations window opened scrolled to its Add field at the foot, so its
    // list jumped when he scrolled back up (Isaiah, 2026-10-21).
    preventScroll: true,
    escapeDeactivates: false,
    clickOutsideDeactivates: false,
    allowOutsideClick: true,
    returnFocusOnDeactivate: true,
    // A repaint swaps a dialog for its copy: the copy keeps focus, nothing returns.
    setReturnFocus: (previous) => {
      const toDesk = byKeys && document.activeElement instanceof HTMLElement && document.activeElement.matches("[data-desk]");
      if (!(focusIsLost() || toDesk) || document.querySelector(MODAL)) return false;
      const desk = document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)");
      if (desk && sheetAt && desk.dataset.sheetId !== sheetAt) return toDesk ? false : desk;
      return spotElement(home) ?? (previous instanceof HTMLElement && previous.isConnected ? previous : false);
    },
    tabbableOptions: { displayCheck: "full" },
  });
  traps.set(modal, focusTrap);
  try {
    focusTrap.activate();
  } catch {
    traps.delete(modal);
  }
}

/**
 * When this look over the page began. The 250 ms a copy has to follow its dialog count up to here: measuring the copy
 * itself can take a slow computer longer than that, and the caret then went from Paper to the window's first field.
 */
let sweptAt = 0;

/** The traps at rest while a native dialog stands over them. */
const resting = new Set<FocusTrap>();

/**
 * The check at sign-in (vendor/survey-feel/humanCheck.js, KAL-1086) is a native dialog over Plot's own. The browser
 * keeps the keys in it, and the trap below took every Tab, so the check could not be reached from Cancel.
 */
function restUnderNative(): void {
  if (document.querySelector("dialog[open]")) {
    for (const focusTrap of traps.values()) if (!resting.has(focusTrap)) resting.add(focusTrap.pause());
  } else {
    for (const focusTrap of resting) focusTrap.unpause();
    resting.clear();
  }
}

function sweep(): void {
  sweptAt = performance.now();
  for (const [modal, focusTrap] of traps) {
    if (!isShown(modal) || modal.getAttribute("aria-modal") !== "true") {
      const homing = homes.get(modal);
      if (homing) lastReleased = { name: modal.className, homing, held: held.get(modal), at: performance.now() };
      traps.delete(modal);
      focusTrap.deactivate();
    }
  }
  document.querySelectorAll<HTMLElement>(MODAL).forEach((modal) => {
    // Every dialog closes by an X at its title, as Survey's do (KAL-798, A#17).
    ensureDialogX(modal);
    trap(modal);
  });
  restUnderNative();
}

/**
 * A popover that floats over the dialog on the page itself (the color popover, KAL-1064) shares its keys while it is
 * up: the trap took the caret straight back out of its hex field. The call back takes it out of the trap again.
 */
export function letIntoModal(popover: HTMLElement): () => void {
  const modal = document.activeElement?.closest<HTMLElement>(MODAL) ?? [...traps.keys()].findLast(isShown);
  const focusTrap = modal ? traps.get(modal) : undefined;
  if (!modal || !focusTrap) return () => {};
  focusTrap.updateContainerElements([modal, popover]);
  return () => {
    if (traps.get(modal) === focusTrap) focusTrap.updateContainerElements(modal);
  };
}

let bound = false;

/**
 * Inside a dialog, every Tab moves the focus here, not only the one at either
 * end (#853). focus-trap steps in at the ends and leaves the rest to the
 * browser, but Safari, with the Mac's keyboard navigation off as it ships,
 * skips buttons: from Advanced in Issue Revision it found nothing after it
 * in the dialog and sent the focus out of the page while the dialog stayed
 * open. The order is focus-trap's own (tabbable, MIT), so Chrome walks the
 * same stops as before. A control that took the Tab itself keeps it.
 */
export function stepInsideModal(event: KeyboardEvent): void {
  if (event.key !== "Tab" || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const active = document.activeElement;
  const modal = active instanceof HTMLElement ? active.closest<HTMLElement>(MODAL) : null;
  if (!modal || !traps.has(modal)) return;
  const stops = tabbable(modal, { displayCheck: "full" });
  const at = stops.indexOf(active as HTMLElement);
  if (at < 0 || stops.length < 2) return;
  const next = stops[(at + (event.shiftKey ? stops.length - 1 : 1)) % stops.length];
  event.preventDefault();
  next?.focus();
}

/** Where each trapped dialog sends the focus back, for a copy that replaces it. */
const homes = new WeakMap<HTMLElement, { home: ReturnType<typeof returnSpot>; byKeys: boolean }>();

/** The dialog let go of last, for its copy when the repaint puts the copy up just after. */
let lastReleased: { name: string; homing: { home: ReturnType<typeof returnSpot>; byKeys: boolean }; held: Held | undefined; at: number } | null = null;

/** The control each dialog had the focus on: found again in a copy by its tag, name and data hooks, and its place among the matches. */
type Held = { readonly label: string | null; readonly selector: string; readonly index: number };
const held = new WeakMap<HTMLElement, Held>();

const labelOf = (modal: HTMLElement): string | null => modal.getAttribute("aria-labelledby") ?? modal.getAttribute("aria-label");

function noteHeld(modal: HTMLElement, el: HTMLElement): void {
  if (el === modal) return;
  const hooks = [...el.attributes].filter((attr) => attr.name === "id" || attr.name === "name" || attr.name === "type" || (attr.name.startsWith("data-") && attr.name !== "data-tip"));
  const selector = el.localName + hooks.map((attr) => `[${attr.name}="${CSS.escape(attr.value)}"]`).join("");
  held.set(modal, { label: labelOf(modal), selector, index: [...modal.querySelectorAll(selector)].indexOf(el) });
}

function heldAgain(modal: HTMLElement, spot: Held | undefined): HTMLElement | null {
  if (!spot || spot.label !== labelOf(modal)) return null;
  const again = modal.querySelectorAll(spot.selector)[spot.index] ?? null;
  return usable(again) ? again : null;
}

/** Whether the last thing he did was press a key, not point: a dialog opened by a key goes back where it came from. */
let lastInputWasKey = false;

/** What had the focus last outside any dialog. */
let lastOutside: { el: Element | null } = { el: null };

/**
 * A press on the dark cover beside a window, or on the page behind it, holds nothing that can take the keys: the browser
 * then gave them to the page's body, and Escape no longer shut the window (KAL-1016). The window keeps them; its own
 * click on the cover still comes.
 */
export function keepModalFocus(event: MouseEvent): void {
  const target = event.target;
  if (!(target instanceof Element) || target.closest(MODAL) || !document.activeElement?.closest(MODAL)) return;
  if (target.closest("button, a[href], input, select, textarea, label, summary, [contenteditable='true'], [tabindex]")) return;
  event.preventDefault();
}

/** Called once from `main.ts`. */
export function bindModalTraps(): void {
  if (bound || typeof MutationObserver === "undefined") return;
  bound = true;
  document.addEventListener(
    "focusin",
    (event) => {
      const el = event.target;
      if (!(el instanceof HTMLElement)) return;
      const modal = el.closest<HTMLElement>(MODAL);
      if (modal) noteHeld(modal, el);
      else lastOutside = { el };
    },
    true,
  );
  document.addEventListener("pointerdown", () => (lastInputWasKey = false), true);
  document.addEventListener("mousedown", keepModalFocus, true);
  document.addEventListener(
    "keydown",
    (event) => {
      if (!["Shift", "Control", "Alt", "Meta"].includes(event.key)) lastInputWasKey = true;
    },
    true,
  );
  // Bubbling, so focus-trap's own edge step (on capture) and any control's own Tab handling come first.
  document.addEventListener("keydown", stepInsideModal);
  new MutationObserver(sweep).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-modal", "hidden", "open"],
  });
  sweep();
}

/** How many dialogs are trapped now (for tests). */
export function trappedModalCount(): number {
  return traps.size;
}

/**
 * True while a modal dialog is on screen. The desk's edit keys (undo, paste,
 * delete...) wait until it closes, so nothing changes behind it.
 */
export function modalShown(): boolean {
  return typeof document !== "undefined" && Array.from(document.querySelectorAll<HTMLElement>(MODAL)).some(isShown);
}
