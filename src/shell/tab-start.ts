/**
 * Where Tab starts (critique 6 and 7: the rail came at stop 53).
 *
 * The frame's DOM is already in visual order: the rail, the left panel, the
 * Sheet tabs, the desk (its Devices one roving stop, round 6), the dock, the
 * right panel and the status strip at its foot. But every paint gives the desk
 * the focus, so its keys (Esc, arrows, Ctrl 0) work without a click, and the
 * browser then starts Tab from the desk: dock, panel, and only then the rail.
 *
 * A desk that took the focus by itself is not a place he chose. The first Tab
 * from there starts at the active Page control,
 * and Shift Tab starts at the bottom, the status strip. Once he clicks into the
 * desk or reaches it with Tab, Tab moves on from it as usual.
 */

const AUTO = "autoFocus";

const TABBABLE =
  "a[href], button:not([disabled]), input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

/** True once he clicked into the desk or reached it with Tab, until focus leaves it. */
let chosen = false;
let quiet = false;

/** The desk wears its 2 px ring only while Tab is what brought him to it (desk.css). */
const TAB = "tabFocus";
let tabAt = 0;
/** The key before this one was Tab too, with no press between. */
let lastTab = false;
let byTab = false;

/** Focus the desk for its keys, without making it where Tab starts. */
export function focusDeskForKeys(desk: HTMLElement | null): void {
  // Words typed in place keep the keys too: a Tag typed over its label floats outside the desk, and a
  // paint that landed just after F2 (the pick's own repaint) handed the keys to the plan mid word.
  if (!desk || document.activeElement?.closest("[data-device-card], [data-text-editor]")) return;
  // He is mid press on a field: the browser is moving the keys there. A paint in between (the field
  // he left commits on the way out) used to see them on nothing and hand them to the desk, and the
  // browser then gave up on the field: Old tag typed, Location clicked, and the next keys went to the plan.
  if (pressing?.isConnected && !desk.contains(pressing)) return;
  quiet = true;
  desk.focus({ preventScroll: true });
  quiet = false;
  if (document.activeElement === desk && !chosen) desk.dataset[AUTO] = "";
  // A paint gives the desk a fresh node: the ring he reached with Tab goes on it too.
  if (document.activeElement === desk && byTab) desk.dataset[TAB] = "";
}

/** A control the keys were put on by a key press (Alt+2 opens Layers and lands on its first button). */
let landed: Element | null = null;

/** Focus a control because of a key he pressed, so a paint nobody asked for leaves him on it. */
export function landKeys(control: HTMLElement): void {
  control.focus({ preventScroll: true });
  landed = control;
  // A press on it is a mouse at work again.
  control.addEventListener("pointerdown", () => { landed = null; }, { once: true });
}

/**
 * He got to this control with the keys. The browser's own :focus-visible misses a control the app moved
 * him to from a plan he had clicked: a late paint then took Layers' first button from him, and the next
 * Tabs walked the plan.
 */
export function heldByKeys(active: Element | null): boolean {
  return active instanceof HTMLElement && active !== document.body && (active === landed || active.matches(":focus-visible"));
}

function shown(node: HTMLElement): boolean {
  if (node.tabIndex < 0 || node.closest("[inert], [hidden], [aria-hidden='true']")) return false;
  const box = node.getBoundingClientRect();
  if (box.width === 0 && box.height === 0) return false;
  return getComputedStyle(node).visibility !== "hidden";
}

/** The frame's Tab stops in order; the Tab order the browser would walk. */
export function chromeStops(root: ParentNode = document): HTMLElement[] {
  const frame = root.querySelector<HTMLElement>("[data-app-frame]") ?? document.body;
  return [...frame.querySelectorAll<HTMLElement>(TABBABLE)].filter(shown);
}

/** The running command's first field once it has a point, else the first control in its bar. */
function commandStop(): HTMLElement | null {
  const stack = document.querySelector<HTMLElement>("[data-command-stack]");
  if (!stack) return null;
  return [...stack.querySelectorAll<HTMLElement>("[data-command-fields] input")].find(shown) ?? [...stack.querySelectorAll<HTMLElement>(TABBABLE)].find(shown) ?? null;
}

function onKey(event: KeyboardEvent): void {
  // A key means the press is over, even where its pointerup never came (let go outside the window, or another
  // handler stopped it): a press held for good kept the desk from taking its keys back, so Esc did nothing.
  pressing = null;
  const wasTab = lastTab;
  lastTab = event.key === "Tab" && !event.ctrlKey && !event.metaKey && !event.altKey;
  tabAt = event.key === "Tab" ? event.timeStamp : 0;
  if (event.key !== "Tab" || event.ctrlKey || event.metaKey || event.altKey) return;
  // A drawing tool with several snaps in reach: Tab steps through them (tracking-ui.ts), as in AutoCAD.
  const tool = document.querySelector<HTMLElement>("[data-desk]")?.dataset.tool ?? "select";
  if (!event.shiftKey && tool !== "select" && tool !== "hand" && (window as unknown as Record<string, boolean>).__plotSnapTab) return;
  const target = event.target;
  // Tab went off the window's end (the desktop app has no address bar to go to next): the browser starts again
  // at the top. Started at the Page tabs, a second round never came to the tabs, Share or the rail (KAL-1016).
  if (wasTab && target === document.body) return;
  const desk = document.querySelector<HTMLElement>('[data-desk="sheet"]:not(.sp-desk)');
  // A command is running: Tab goes to its own fields (Distance, Angle), as in AutoCAD, not to the Keynotes on the
  // paper, where the next number typed renumbered a note and Esc no longer reached the draw.
  const field = tool !== "select" && !event.shiftKey && desk && (target === document.body || target === desk) ? commandStop() : null;
  if (field) {
    event.preventDefault();
    field.focus();
    if (field instanceof HTMLInputElement) field.select();
    return;
  }
  if (!desk || (target !== document.body && (target !== desk || desk.dataset[AUTO] === undefined))) return;
  const stops = chromeStops();
  const first = stops.find((node) => node.matches('[data-sheet-tab][aria-selected="true"], [data-tab-picker], .phone-chip'))
    ?? stops.find((node) => node.closest('[data-region="left-rail"]'));
  const next = event.shiftKey ? stops[stops.length - 1] : first;
  if (!next || next === desk) return;
  event.preventDefault();
  delete desk.dataset[AUTO];
  next.focus();
}

/**
 * A press on the desk takes the keys out of a field in a panel. The desk
 * handles its own presses and stops the browser's default, so focus stayed in
 * the field he had typed in: after a click on the plan, Delete and the arrows
 * still went to that field and not to what he had just clicked (broken-feel
 * audit, 2026-11-10). Only fields in the side panels: a field on the desk
 * itself (a title block cell, a text box), a command's boxes in the dock, the
 * command line and the schedule grid keep the keys by design.
 */
function leaveField(desk: HTMLElement, target: Element): void {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body || desk.contains(active)) return;
  const typing = active.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName);
  // A button he pressed keeps the keys too, wherever it is: after New Block, a click on a Device and
  // Enter opened New Block again, and Space pressed it once more (broken-feel audit, 2026-11-10).
  // A button holds nothing to type into, so the desk always takes the keys from one.
  const button = active.matches("button, [role=button], summary, a[href]") && !active.closest("[role=dialog], [role=alertdialog], .dialog, [data-schedule], .split-host");
  // Only the side panels' fields: a command's own boxes in the dock, the command line and the schedule keep the keys while he clicks points.
  if (!button && (!typing || !active.closest(".props-panel, .left-panel") || active.closest("[data-schedule], .split-host"))) return;
  if (target.closest("input, textarea, select, [contenteditable]")) return;
  active.blur();
  // The blur commits the field, and a page Plot draws can paint its desk anew inside that blur (a hand gear page
  // renamed from its card): the pressed desk is gone, so the keys go to the one now standing (round four, fault 73).
  const standing = desk.isConnected ? desk : document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)");
  if (!document.activeElement || document.activeElement === document.body) focusDeskForKeys(standing);
}

function clear(event: Event): void {
  const target = event.target instanceof Element ? event.target : null;
  const desk = target?.closest<HTMLElement>("[data-desk]") ?? null;
  if (event.type === "pointerdown") {
    chosen = desk !== null;
    byTab = false;
    lastTab = false;
    tabAt = 0;
    if (desk) {
      delete desk.dataset[AUTO];
      delete desk.dataset[TAB];
    }
    if (desk && target) leaveField(desk, target);
    // The press is on a desk that the field's commit just painted over. Its mousedown would land on nothing and
    // the browser would hand the keys to the page body; the press is spent, so keep the keys where they now are.
    if (desk && !desk.isConnected) event.preventDefault();
  } else if (event.type === "focusin" && !quiet) {
    // Focus a paint put back on a fresh desk is not a choice; anything else is.
    chosen = desk !== null;
    byTab = desk !== null && target === desk && tabAt > 0;
    if (byTab) desk!.dataset[TAB] = "";
  } else if (event.type === "focusout" && target instanceof HTMLElement && target.matches("[data-desk]")) {
    delete target.dataset[AUTO];
    delete target.dataset[TAB];
  }
}

/**
 * A field he pressed in a side panel keeps the keys. With a change still open
 * in another field, the press commits that change first and the paint that
 * follows swaps the pressed field for a new one mid click. The browser then
 * has nothing to focus, so the keys fell to the desk: he typed in Old tag,
 * clicked Location, and what he typed next armed tools on the plan
 * (broken-feel audit, 2026-11-10). The pressed field is found again by its
 * hooks and its place among its like in the panel.
 */
const PANELS = ".props-panel, .left-panel";
const VALUE_HOOKS = new Set(["data-was", "data-saved", "data-tip", "data-tip-key", "data-tip-side"]);
type Pressed = { el: HTMLElement; panel: string; selector: string; index: number };
let pressed: Pressed | null = null;

function fieldsLike(panel: string, selector: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(panel)].filter((one) => one.getClientRects().length > 0).flatMap((one) => [...one.querySelectorAll<HTMLElement>(selector)]);
}

/** The field under a press that is still down. */
let pressing: HTMLElement | null = null;

function notePressedField(event: PointerEvent): void {
  pressed = null;
  const field = event.target instanceof Element ? event.target.closest<HTMLElement>("input, textarea, select") : null;
  pressing = field;
  const panel = field?.closest(".props-panel") ? ".props-panel" : field?.closest(".left-panel") ? ".left-panel" : null;
  if (!field || !panel || field === document.activeElement || (field instanceof HTMLInputElement && /^(checkbox|radio|file|range)$/.test(field.type))) return;
  const hooks = [...field.attributes].filter((attr) => !VALUE_HOOKS.has(attr.name) && (attr.name === "name" || attr.name === "type" || attr.name === "aria-label" || attr.name.startsWith("data-")));
  const selector = field.localName + hooks.map((attr) => `[${attr.name}="${CSS.escape(attr.value)}"]`).join("");
  pressed = { el: field, panel, selector, index: fieldsLike(panel, selector).indexOf(field) };
}

function keepPressedField(): void {
  const held = pressed;
  pressed = null;
  window.setTimeout(() => (pressing = null), 0);
  // Only when the paint took the field he pressed: a field that still stands has the keys from the browser.
  if (!held || held.index < 0 || held.el.isConnected) return;
  window.setTimeout(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && active.closest(PANELS) && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
    const again = fieldsLike(held.panel, held.selector)[held.index];
    if (!again) return;
    again.focus({ preventScroll: true });
    if ((again instanceof HTMLInputElement || again instanceof HTMLTextAreaElement) && typeof again.selectionStart === "number") {
      try {
        again.setSelectionRange(again.value.length, again.value.length);
      } catch {
        // A number field has no caret to set.
      }
    }
  }, 0);
}

const OWN_KEYS = "[role=dialog], [role=alertdialog], .dialog, [data-schedule], .split-host, [role=menu], .flyout, [contenteditable]";

/**
 * A press on an empty part of a bar, a rail or a panel gives the keys to
 * nothing: he picks a Device, clicks beside a tool, and Delete does nothing
 * (random walk, KAL-1016). The same after a drag whose paint took the focused
 * node away. Once the press is over and nothing holds the keys, the desk does.
 */
function keysBackToDesk(event: Event): void {
  const target = event.target instanceof Element ? event.target : null;
  if (!target?.closest("[data-app-frame], .ws-host") || target.closest(OWN_KEYS)) return;
  window.setTimeout(() => giveDeskKeys(target), 0);
  // A drag's own paint can land a frame later.
  window.setTimeout(() => giveDeskKeys(target), 120);
}

/** The desk takes the keys when nothing holds them: `pressed` is what the press was on. */
function giveDeskKeys(pressed: Element | null): void {
  const active = document.activeElement;
  if (active && active !== document.body) return;
  // Words he marked on a page stay his to copy. A press where no words can be marked lets them go, as any press does.
  const words = document.getSelection();
  if (words && !words.isCollapsed) {
    if (!pressed?.isConnected || getComputedStyle(pressed).userSelect !== "none") return;
    words.removeAllRanges();
  }
  if ([...document.querySelectorAll<HTMLElement>(`[role=dialog], [role=alertdialog]${pressed ? "" : ", [role=menu], .popover"}`)].some((one) => one.getClientRects().length > 0 && !one.closest("[inert], [data-paint-kept]"))) return;
  focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)"));
}

/** The desk stood aside while the whole set moved and could not hold the keys: it takes them back when it shows again, if nothing holds them. */
export function deskTakesLostKeys(): void {
  giveDeskKeys(null);
}

/**
 * A window or a menu gives the keys back to what opened it. When that has gone
 * (a shortcut opened the window with a menu's row in hand), nothing took them.
 */
function keysAfterWindow(event: FocusEvent): void {
  const left = event.target instanceof Element ? event.target : null;
  if (!event.relatedTarget && left?.closest("[role=dialog], [role=alertdialog], [role=menu], .popover")) window.setTimeout(() => giveDeskKeys(null), 150);
}

/**
 * A press on a menu's grey row or on the space beside its rows took the keys
 * from the menu, and the arrows did nothing after it (KAL-1016). The menu
 * keeps them; a field in the menu still takes the press.
 */
function menuKeepsKeys(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  const menu = target?.closest<HTMLElement>("[role=menu], .popover");
  // A field being typed in still gives its words up to a press beside it. A menu opened with a tool on leaves the keys on the plan.
  const held = document.activeElement;
  if (!menu || !held || held === document.body || held.matches("input, textarea, [contenteditable]")) return;
  if (target!.closest("input, select:not(:disabled), textarea, [contenteditable], button:not(:disabled), a[href], [draggable=true]")) return;
  event.preventDefault();
}

/** A press on a row or button that is off takes the keys from its menu or window, and sends no mousedown to stop it by. */
function offKeepsKeys(event: Event): void {
  const off = event.target instanceof Element ? event.target.closest("button:disabled, select:disabled, input:disabled, textarea:disabled") : null;
  const held = document.activeElement as HTMLElement | null;
  if (!held || held === document.body || !off?.closest("[role=menu], .popover, [role=dialog], [role=alertdialog]")?.contains(held)) return;
  window.setTimeout(() => {
    if (held.isConnected && document.activeElement === document.body) held.focus({ preventScroll: true });
  }, 0);
}

/** Once per page. */
export function installTabStart(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotTabStart) return;
  marks.__plotTabStart = true;
  window.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", clear, true);
  window.addEventListener("pointerdown", offKeepsKeys, true);
  // On the window: before the press blurs the field with the open change.
  window.addEventListener("pointerdown", notePressedField, true);
  window.addEventListener("pointerup", keepPressedField, true);
  window.addEventListener("pointercancel", keepPressedField, true);
  window.addEventListener("pointerup", keysBackToDesk, true);
  // Marked words dragged off a panel end in the browser's own drag, which sends no pointerup.
  window.addEventListener("dragend", keysBackToDesk, true);
  window.addEventListener("mousedown", menuKeepsKeys, true);
  document.addEventListener("focusout", clear, true);
  document.addEventListener("focusout", keysAfterWindow, true);
  document.addEventListener("focusin", clear, true);
}
