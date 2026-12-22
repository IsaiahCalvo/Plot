import { armed } from "./armed.ts";
import { bottomBarsInset } from "./bottom-bars.ts";
import { chromeState, setChromeState } from "./chrome-state.ts";
import { icon } from "./icons.ts";
import { cancelRowDrag } from "./legend-row-drag.ts";

/**
 * The right rail never scrolls (right-rail redesign, 2026-10-07). What does
 * not fit the rail goes behind one of two doors, never under a scroll:
 *
 * - **More**: a small popover beside the rail, for rare or read-only things
 *   about the pick or the page (exact X, Y, W, H; where it shows; Network).
 * - **A window**: a centered window over the desk for a whole table or a set
 *   of settings (the Project, the Legend rows, the Cable Types).
 *
 * Both are painted with the rail, so a repaint shows their new values and the
 * rail's own field handlers (document-level) work inside them. Which one is
 * open lives here; a click toggles `hidden` at once, with no repaint.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

type Open = { more: string | null; anchor: number; moreTop: number; window: string | null; windowTop: number | null };
const open: Open = { more: null, anchor: 96, moreTop: 96, window: null, windowTop: null };

export function openMoreKey(): string | null {
  return open.more;
}

export function openWindowKey(): string | null {
  return open.window;
}

/**
 * The More row: a full-width quiet button at the foot of the rail, saying what
 * is behind it ("More: Position, Shows on, Network"), so nothing hides without
 * a name. `warn` marks it when something behind it needs a look.
 */
export function moreButtonHtml(key: string, names: readonly string[], warn = false): string {
  if (names.length === 0) return "";
  const words = names.join(", ");
  const on = open.more === key;
  return `<div class="pp-more-row"><button type="button" class="pp-more-btn${warn ? " is-warn" : ""}" data-rail-more="${esc(key)}" aria-expanded="${on}" aria-controls="pp-more-${esc(key)}" title="${esc(words)}">${icon("more", 14)}<span class="pp-more-words"><b>More</b> ${esc(words)}</span>${warn ? icon("warn", 14) : ""}</button></div>`;
}

/** The popover itself, painted hidden unless it is the open one. */
export function morePopoverHtml(key: string, title: string, body: string): string {
  if (!body.trim()) return "";
  const shown = open.more === key;
  return `<div class="pp-more-pop" id="pp-more-${esc(key)}" data-rail-more-pop="${esc(key)}" role="dialog" aria-label="${esc(title)}" style="--more-top:${open.moreTop}px;--more-floor:${bottomBarsInset()}px" ${shown ? "" : "hidden"}>
      <div class="pp-more-head"><span>${esc(title)}</span><button type="button" class="icon-btn" data-rail-close aria-label="Close">${icon("x", 14)}</button></div>
      <div class="pp-more-body">${body}</div>
    </div>`;
}

/** A More row and its popover together, or "" when there is nothing behind it. */
export function moreHtml(key: string, title: string, names: readonly string[], body: string, warn = false): string {
  if (!body.trim()) return "";
  return `${moreButtonHtml(key, names, warn)}${morePopoverHtml(key, title, body)}`;
}

/** A button that opens a window: "Legend rows · 12 · Open". */
export function windowButtonHtml(key: string, label: string, count = ""): string {
  return `<button type="button" class="pp-window-btn" data-rail-window="${esc(key)}" aria-label="${esc(label)}"><span class="pp-window-label">${esc(label)}</span>${count ? `<span class="pp-window-count num">${esc(count)}</span>` : ""}${icon("expand", 14)}</button>`;
}

/** The window, painted hidden unless open. `wide` gives a table its room. */
export function railWindowHtml(key: string, title: string, body: string, options: { wide?: boolean; lead?: string; suite?: boolean } = {}): string {
  const shown = open.window === key;
  const lead = options.lead ? `<p class="rw-lead">${esc(options.lead)}</p>` : "";
  const pin = shown && open.windowTop !== null ? ` is-pinned" style="--rw-top:${open.windowTop}px` : "";
  return `<div class="rw-backdrop${pin}" data-rail-window-pop="${esc(key)}" ${shown ? "" : "hidden"}>
      <div class="rw-window${options.wide ? " is-wide" : ""}" role="dialog" ${shown ? `aria-modal="true"` : ""} aria-labelledby="rw-title-${esc(key)}">
        <div class="rw-head"><h2 id="rw-title-${esc(key)}">${esc(title)}</h2><button type="button" class="${options.suite ? "rw-x" : "icon-btn"}" data-rail-close aria-label="Close">${options.suite ? icon("sClose", 13) : icon("x", 14)}</button></div>
        ${lead}<div class="rw-body">${body}</div>
      </div>
    </div>`;
}

/**
 * More opens level with its row, and moves up as far as it must to end on
 * screen: the row sits at the rail's foot, so a tall More opens upward. It
 * ends above the tool bar, never over it: at 1440 its left edge comes out over
 * the bar's right end, and it covered Undo and Redo while it was open.
 */
function place(pop: HTMLElement): void {
  const floor = pop.closest(".is-phone") ? 8 : bottomBarsInset();
  pop.style.setProperty("--more-floor", `${floor}px`);
  pop.style.setProperty("--more-top", `${open.anchor}px`);
  const height = pop.getBoundingClientRect().height;
  const top = Math.max(8, Math.min(open.anchor, window.innerHeight - height - floor));
  open.moreTop = Math.round(top);
  pop.style.setProperty("--more-top", `${open.moreTop}px`);
}

/** Parts of a More popover built only when it opens (show-on.ts: where a Device shows). */
const fillers: ((pop: HTMLElement) => void)[] = [];

export function onMoreOpen(fill: (pop: HTMLElement) => void): void {
  fillers.push(fill);
}

function sync(): void {
  document.querySelectorAll<HTMLElement>("[data-rail-more-pop]").forEach((pop) => {
    const opening = pop.hidden && pop.dataset.railMorePop === open.more;
    if (opening) fillers.forEach((fill) => fill(pop));
    pop.hidden = pop.dataset.railMorePop !== open.more;
    if (!pop.hidden) place(pop);
  });
  document.querySelectorAll<HTMLElement>("[data-rail-more]").forEach((button) => button.setAttribute("aria-expanded", String(button.dataset.railMore === open.more)));
  document.querySelectorAll<HTMLElement>("[data-rail-window-pop]").forEach((pop) => {
    const shown = pop.dataset.railWindowPop === open.window;
    pop.hidden = !shown;
    // Only an open window is modal (modal-trap.ts keeps the keyboard in it); a hidden one is not.
    const win = pop.querySelector<HTMLElement>(".rw-window");
    if (shown) win?.setAttribute("aria-modal", "true");
    else win?.removeAttribute("aria-modal");
    if (shown && win) pin(pop, win);
  });
  if (!open.window) open.windowTop = null;
}

/**
 * A window opens centered, then its top stays where it opened: a row hidden
 * on the Legend, or a refusal note, grew the window and the centering moved
 * all of it up by half the growth, a jump under the pointer. It grows down
 * now, as a Visio or Excel dialog keeps its place. offsetTop, not the box, so
 * the open animation's scale does not skew it.
 */
function pin(pop: HTMLElement, win: HTMLElement): void {
  if (open.windowTop === null) {
    if (pop.closest(".is-phone")) return;
    open.windowTop = Math.max(0, Math.round(win.offsetTop));
  }
  pop.classList.add("is-pinned");
  pop.style.setProperty("--rw-top", `${open.windowTop}px`);
}

/**
 * On a phone the right rail (Properties, Project settings, More popovers) is
 * hidden until the Properties drawer is open (`phoneStop: "props"`). Opening a
 * rail window or jumping to a rail field from Search reveals that drawer so
 * the window or field can show and take focus.
 */
export function revealPhoneProps(node?: Element | null): void {
  if (typeof document === "undefined") return;
  const frame =
    node?.closest<HTMLElement>("[data-app-frame]") ??
    document.querySelector<HTMLElement>("[data-app-frame]");
  if (!frame || (!frame.classList.contains("is-phone") && frame.dataset.breakpoint !== "phone")) return;
  if (node && !node.closest(".region-right-rail, .props-panel")) return;
  const changed = chromeState().phoneStop !== "props";
  if (changed) {
    setChromeState({ phoneStop: "props" });
  }
  frame.dataset.phoneOpen = "props";
  const host = frame.querySelector<HTMLElement>("[data-left-panel-host]");
  if (host) host.hidden = true;
  if (changed && typeof window !== "undefined" && typeof window.dispatchEvent === "function" && typeof CustomEvent === "function") {
    window.dispatchEvent(new CustomEvent("plot:phone-drawer"));
  }
}

/** Opens a window by key (the Menu's "Project settings", the find box). */
export function openRailWindow(key: string): void {
  open.window = key;
  open.more = null;
  if (typeof document !== "undefined") {
    revealPhoneProps(document.querySelector<HTMLElement>(`[data-rail-window-pop="${CSS.escape(key)}"]`));
  }
  sync();
  requestAnimationFrame(() => {
    const pop = document.querySelector<HTMLElement>(`[data-rail-window-pop="${CSS.escape(key)}"]`);
    (pop?.querySelector<HTMLElement>("[data-autofocus]") ?? pop?.querySelector<HTMLElement>(":is(input:not([readonly]), select, textarea, button:not([data-rail-close]))"))?.focus({ preventScroll: true });
  });
}

/** Opens a More popover by key, as if its button were pressed. */
export function openMore(key: string): boolean {
  const button = document.querySelector<HTMLElement>(`[data-rail-more="${CSS.escape(key)}"]`);
  if (!button) return false;
  revealPhoneProps(button);
  placeFrom(button);
  open.more = key;
  sync();
  return true;
}

function placeFrom(button: HTMLElement): void {
  const box = button.getBoundingClientRect();
  open.anchor = Math.max(8, Math.round(box.top));
}

export function closeRailLayers(): boolean {
  if (!open.more && !open.window) return false;
  const was = open.more;
  open.more = null;
  if (!was) open.window = null;
  sync();
  if (was) document.querySelector<HTMLElement>(`[data-rail-more="${CSS.escape(was)}"]`)?.focus({ preventScroll: true });
  return true;
}

/** The table builds after the click, and the shut window hands its keys back to its button first: wait for both. */
function keysToGrid(): void {
  const until = performance.now() + 4000;
  let sink: Element | null = null;
  let held = 0;
  const tick = (): void => {
    held = sink && document.activeElement === sink ? held + 1 : 0;
    if (held === 0 && armed.focusGrid()) sink = document.activeElement;
    if (held < 3 && performance.now() < until) window.setTimeout(tick, 60);
  };
  tick();
}

const LEAVES = "[data-move-plan], [data-trace-start], [data-map-open], [data-underlay-replace], [data-underlay-remove], [data-forward], [data-page-go], [data-pathway-pick], [data-show-on], [data-show-table], [data-symbol-off='move'], .pc-link";

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (!from) return;
  const more = from.closest<HTMLElement>("[data-rail-more]");
  if (more?.dataset.railMore) {
    const key = more.dataset.railMore;
    placeFrom(more);
    open.more = open.more === key ? null : key;
    sync();
    return;
  }
  const win = from.closest<HTMLElement>("[data-rail-window]");
  if (win?.dataset.railWindow) {
    openRailWindow(win.dataset.railWindow);
    return;
  }
  // A verb that sends him to the desk (Move plan, Trace, Replace, Duplicate) closes More behind it.
  if (open.more && from.closest("[data-rail-more-pop]") && from.closest(LEAVES)) {
    open.more = null;
    sync();
    return;
  }
  if (from.closest("[data-rail-close]")) {
    closeRailLayers();
    return;
  }
  // Open the Cable Types table: the window shuts and the table takes the keys. The window stayed
  // up over the table it had just opened, and held the keys (fault 68).
  if (open.window && from.closest("[data-rail-window-pop] [data-front-cable-table]")) {
    closeRailLayers();
    keysToGrid();
    return;
  }
  // A press on the backdrop closes the window; a press outside a More popover closes it.
  if (open.window && from.matches("[data-rail-window-pop]")) {
    open.window = null;
    sync();
    return;
  }
  // Undo and Redo leave More open: he presses them to watch the numbers in it step back. It closed,
  // which read as the Device's card going away and the pick with it (Isaiah, 2026-11-10).
  if (open.more && !from.closest("[data-rail-more-pop], .popover, .color-popover, [data-rail-window-pop], [data-history]")) {
    open.more = null;
    sync();
  }
}

/** Once: the doors' clicks, and Esc closing the top one before anything else sees it. */
export function installRailMore(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotRailMore) return;
  marks.__plotRailMore = true;
  document.addEventListener("click", onClick);
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || (!open.more && !open.window)) return;
    // A dialog over the window (Settings' Delete account asks in one) takes its own Esc first.
    if (document.querySelector("[data-home-dialog-scrim]:not(.is-leaving)")) return;
    // Esc mid-drag of a Legend or Abbreviations row puts the row back; the window stays.
    if (cancelRowDrag()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    // A field's own Esc puts its old value back first; the next Esc closes.
    const field = event.target;
    // Esc in the blank row of Add an abbreviation drops that row (front-abbr-add.ts); it shut the whole window (fault 65).
    if (field instanceof Element && field.closest(".fp-abbr-draft")) return;
    if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.dataset.ppEdit !== undefined && field.value !== (field.dataset.ppWas ?? field.value)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    closeRailLayers();
  }, true);
}
