import { createTabStripGlide, type TabPlaces } from "../vendor/survey-feel/tabs/tabStripGlide.js";
import { MOTION_MS } from "../vendor/survey-feel/utils/motion.js";
import { GLIDE, GLIDE_MS, clearGlide, landingStart, openGap, readyGlide, type Slot } from "./drag-glide.ts";
import { HELD_MS } from "./held-row.ts";
import { icon } from "./icons.ts";
import { moveTab, openTabs } from "./open-tabs.ts";

/**
 * What Survey's document tabs do beyond a click and an X (its TabBar.jsx), for Plot's job tabs:
 *
 * - Drag a tab along the strip to reorder it. Home stays first. The tab lifts, the ones it passes slide
 *   apart, and it glides into its gap. From the keys: Space picks it up, the arrows move it, Space or
 *   Enter drops it, Esc puts it back.
 * - Right-click a tab (or Shift+F10 on it) for its menu, which main.ts fills.
 * - When the tabs no longer fit, the strip scrolls, Home narrows to its icon and a button at the end
 *   lists every open job.
 * - A tab that opens or closes, and the ones beside it, glide to their new places (Survey's own glide,
 *   src/vendor/survey-feel/tabs/tabStripGlide.js).
 */

const LANE = "[data-app-tabs-lane]";
const TAB = "[data-app-tab]";
const HOME_WIDTH = 168;
/** Below this much room a job, with more than two open, Home shows its icon alone. */
const ROOMY_TAB = 180;
const MOUSE_ACTIVATE_PX = 6;
const TOUCH_HOLD_MS = 160;
const TOUCH_SLOP_PX = 5;
/** Survey's strip auto-scroll: the outer tenth, up to 4px every 5ms. */
const EDGE_SHARE = 0.1;
const EDGE_PX_PER_MS = 0.8;

const glide = createTabStripGlide({
  tabs: `${TAB}, [data-app-tab-home]`,
  keyOf: (node) => (node.hasAttribute("data-app-tab-home") ? "__home__" : node.dataset.appTab ?? ""),
  closeButton: ".app-tab-close",
  strip: ["data-app-tab", "data-app-tab-home"],
});

export type TabStripHooks = {
  /** The strip changed by hand: paint it. */
  readonly repaint: () => void;
  readonly show: (path: string) => void;
  readonly close: (path: string) => void;
  readonly closeAll: () => void;
  readonly menu: (path: string, at: { x: number; y: number }, byPointer: boolean) => void;
};

let hooks: TabStripHooks | null = null;
let scrollLeft = 0;
let shownKey = "";
let shownLane: HTMLElement | null = null;
let shownActive: string | null = null;
let glidingUntil = 0;
let watcher: ResizeObserver | null = null;

const laneNow = (): HTMLElement | null => document.querySelector<HTMLElement>(LANE);
const tabsIn = (lane: HTMLElement): HTMLElement[] => [...lane.querySelectorAll<HTMLElement>(TAB)];
const pathKey = (): string => openTabs().map((tab) => tab.path).sort().join("|");

/* ---- paint: scroll place, fit and glide ---------------------------------------------------------- */

/**
 * Before a paint. The strip may be made anew, so its places are read now if a tab came or went, or a
 * glide is still running. Returns what to do after the paint, before the browser draws.
 */
export function aroundTabPaint(): () => void {
  const moving = shownLane !== null && (pathKey() !== shownKey || performance.now() < glidingUntil);
  const before = moving && shownLane?.isConnected ? glide.snapshotTabs(shownLane) : null;
  // The desk takes the keys back on a paint; a row closed from the list hands them to the next row instead.
  const row = list ? [...list.querySelectorAll(".tab-list-row")].findIndex((each) => each.contains(document.activeElement)) : -1;
  return () => settleStrip(before, row);
}

function settleStrip(before: TabPlaces | null, listRow: number): void {
  const lane = laneNow();
  if (!lane) {
    shownLane = null;
    closeTabList();
    return;
  }
  const active = lane.querySelector<HTMLElement>(`${TAB}[aria-current="page"]`)?.dataset.appTab ?? null;
  const key = pathKey();
  if (lane === shownLane && key === shownKey && active === shownActive) return;
  if (drag && !drag.tab.isConnected) dropDrag();
  const fresh = lane !== shownLane;
  // The list button takes its room before the scroll place is put back, or the browser cuts it short.
  fit(lane);
  if (fresh) {
    lane.scrollLeft = scrollLeft;
    lane.addEventListener("scroll", () => (scrollLeft = lane.scrollLeft), { passive: true });
    watcher ??= typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => fit());
    watcher?.disconnect();
    watcher?.observe(lane);
  }
  if (key !== shownKey || active !== shownActive) keepInView(lane, active);
  shownLane = lane;
  shownKey = key;
  shownActive = active;
  scrollLeft = lane.scrollLeft;
  if (before) {
    glide.playTabFlip(lane, before);
    if (performance.now() >= glidingUntil || fresh) glidingUntil = performance.now() + (MOTION_MS.panel ?? 200);
  }
  paintTabList();
  if (listRow >= 0 && list && !list.contains(document.activeElement)) {
    const names = list.querySelectorAll<HTMLElement>(".tab-list-open");
    names[Math.min(listRow, names.length - 1)]?.focus({ preventScroll: true });
  }
}

/** Home's width and the list button follow the room there is. */
function fit(lane: HTMLElement | null = laneNow()): void {
  if (!lane) return;
  const count = tabsIn(lane).length;
  const more = lane.parentElement?.querySelector<HTMLElement>("[data-app-tabs-more]");
  const room = lane.clientWidth + (more && !more.hidden ? more.offsetWidth : 0);
  if (!room) return;
  lane.querySelector("[data-app-tab-home]")?.classList.toggle("is-compact", count > 2 && room < HOME_WIDTH + count * ROOMY_TAB);
  if (!more) return;
  // Against the room without the button. Hiding it to measure would cut the scroll place short.
  more.hidden = !(count > 0 && lane.scrollWidth > room + 1);
  if (more.hidden) closeTabList();
}

/** The tab on screen is always in view. */
function keepInView(lane: HTMLElement, path: string | null): void {
  const tab = path === null ? null : tabsIn(lane).find((node) => node.dataset.appTab === path);
  if (!tab) return;
  // Home stays at the left, over the jobs that scroll: a job behind it is not in view.
  const start = tab.offsetLeft - (lane.querySelector<HTMLElement>("[data-app-tab-home]")?.offsetWidth ?? 0);
  const end = tab.offsetLeft + tab.offsetWidth;
  if (start < lane.scrollLeft) lane.scrollLeft = start;
  else if (end > lane.scrollLeft + lane.clientWidth) lane.scrollLeft = end - lane.clientWidth;
}

/* ---- drag to reorder ----------------------------------------------------------------------------- */

type Drag = {
  readonly tab: HTMLElement;
  readonly path: string;
  readonly lane: HTMLElement;
  readonly tabs: HTMLElement[];
  readonly slots: Slot[];
  readonly from: number;
  readonly startX: number;
  readonly scroll0: number;
  readonly byKeys: boolean;
  to: number;
  x: number;
  frame: number;
  last: number;
};

let pending: { tab: HTMLElement; x: number; y: number; at: number; target: Element; pointerId: number; touch: boolean; hold: number } | null = null;
let drag: Drag | null = null;
let settling = false;
let swallowClick = false;

/** Pure: the slot whose middle is nearest the held tab's middle, as Survey picks it. */
export function nearestSlot(slots: readonly Slot[], from: number, dx: number): number {
  const self = slots[from]!;
  const middle = self.start + dx + self.size / 2;
  let best = from;
  let gap = Infinity;
  slots.forEach((slot, index) => {
    const away = Math.abs(slot.start + slot.size / 2 - middle);
    if (away < gap) {
      gap = away;
      best = index;
    }
  });
  return best;
}

function lift(tab: HTMLElement, x: number, byKeys: boolean): void {
  const lane = tab.closest<HTMLElement>(LANE);
  if (!lane) return;
  glide.cancelTabFlip(lane);
  glidingUntil = 0;
  const tabs = tabsIn(lane);
  const from = tabs.indexOf(tab);
  if (from < 0) return;
  const slots = tabs.map((node) => {
    const box = node.getBoundingClientRect();
    return { start: box.left, size: box.width };
  });
  drag = { tab, path: tab.dataset.appTab ?? "", lane, tabs, slots, from, to: from, startX: x, x, scroll0: lane.scrollLeft, byKeys, frame: 0, last: 0 };
  readyGlide(tabs, byKeys ? null : tab);
  tab.classList.add("is-lifted");
}

function follow(d: Drag): void {
  const first = d.slots[0]!;
  const last = d.slots[d.slots.length - 1]!;
  const self = d.slots[d.from]!;
  const raw = d.x - d.startX + d.lane.scrollLeft - d.scroll0;
  const dx = Math.min(Math.max(raw, first.start - self.start), last.start + last.size - self.size - self.start);
  d.tab.style.transform = `translateX(${dx}px)`;
  openTo(d, nearestSlot(d.slots, d.from, dx));
}

function openTo(d: Drag, to: number): void {
  if (to === d.to) return;
  d.to = to;
  openGap(d.tabs, d.from, to, d.slots[d.from]!.size, "x");
}

/** Near the strip's ends, it scrolls under the held tab. */
function edgeScroll(now: number): void {
  const d = drag;
  if (!d || d.byKeys) return;
  const elapsed = d.last ? Math.min(now - d.last, 50) : 16;
  d.last = now;
  const box = d.lane.getBoundingClientRect();
  const band = box.width * EDGE_SHARE;
  const left = Math.min((box.left + band - d.x) / band, 1);
  const right = Math.min((d.x - (box.right - band)) / band, 1);
  const step = left > 0 ? -left : right > 0 ? right : 0;
  if (step && d.lane.scrollWidth > d.lane.clientWidth) {
    d.lane.scrollLeft += step * EDGE_PX_PER_MS * elapsed;
    follow(d);
  }
  d.frame = requestAnimationFrame(edgeScroll);
}

/** The strip was made anew under the hand: the drag is over, with nothing moved. */
function dropDrag(): void {
  if (drag?.frame) cancelAnimationFrame(drag.frame);
  drag = null;
}

function settle(keep: boolean): void {
  const d = drag;
  if (!d) return;
  dropDrag();
  const to = keep ? d.to : d.from;
  if (!keep && d.to !== d.from) openGap(d.tabs, d.from, d.from, d.slots[d.from]!.size, "x");
  d.tab.style.transition = GLIDE;
  d.tab.style.transform = `translateX(${landingStart(d.slots, d.from, to) - d.slots[d.from]!.start}px)`;
  settling = true;
  window.setTimeout(() => {
    settling = false;
    d.tab.classList.remove("is-lifted");
    clearGlide(d.tabs);
    if (to === d.from) return;
    if (!moveTab(d.path, to)) return;
    hooks?.repaint();
    // The keys stay on the tab they moved.
    if (d.byKeys) laneNow()?.querySelector<HTMLElement>(`${TAB}[data-app-tab="${CSS.escape(d.path)}"] [data-app-tab-open]`)?.focus({ preventScroll: true });
  }, GLIDE_MS);
}

function forgetPress(): void {
  if (pending) window.clearTimeout(pending.hold);
  pending = null;
}

function onDown(event: PointerEvent): void {
  if (event.button !== 0 || settling || drag || !(event.target instanceof Element)) return;
  const tab = event.target.closest<HTMLElement>(`${LANE} ${TAB}`);
  if (!tab) return;
  const touch = event.pointerType === "touch";
  const x = event.clientX;
  const start = (): void => {
    if (pending?.tab !== tab) return;
    lift(tab, x, false);
    if (drag) drag.frame = requestAnimationFrame(edgeScroll);
  };
  forgetPress();
  pending = { tab, x, y: event.clientY, at: performance.now(), target: event.target, pointerId: event.pointerId, touch, hold: touch ? window.setTimeout(start, TOUCH_HOLD_MS) : 0 };
}

function onMove(event: PointerEvent): void {
  if (!pending || event.pointerId !== pending.pointerId) return;
  if (!drag) {
    const gone = Math.hypot(event.clientX - pending.x, event.clientY - pending.y);
    if (pending.touch) {
      if (gone > TOUCH_SLOP_PX) forgetPress();
      return;
    }
    if (gone < MOUSE_ACTIVATE_PX) return;
    lift(pending.tab, pending.x, false);
    if (!drag) return forgetPress();
    (drag as Drag).frame = requestAnimationFrame(edgeScroll);
  }
  event.preventDefault();
  drag!.x = event.clientX;
  follow(drag!);
}

function onUp(event: PointerEvent): void {
  if (!pending || event.pointerId !== pending.pointerId) return;
  const still = pending.touch && event.type === "pointerup" && Math.hypot(event.clientX - pending.x, event.clientY - pending.y) <= TOUCH_SLOP_PX;
  const { target, at } = pending;
  forgetPress();
  if (!drag || drag.byKeys) return;
  const { tab, path } = drag;
  // The click that ends a drag opens nothing.
  swallowClick = true;
  window.setTimeout(() => {
    swallowClick = false;
    if (!still || !tab.isConnected) return;
    // A finger that lifted a tab and never moved it: a tap that rested a moment too long, or the hold that stands for
    // a right-click, which an iPad never sends (Survey's src/tabs/heldTab.js).
    if (performance.now() - at < HELD_MS) (target.closest("button") ?? tab.querySelector<HTMLElement>("[data-app-tab-open]"))?.click();
    else hooks?.menu(path, { x: event.clientX, y: event.clientY }, true);
  }, 0);
  settle(event.type === "pointerup");
}

function onKeys(event: KeyboardEvent): void {
  if (drag) {
    const used = (): void => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    if (event.key === "Escape") {
      used();
      forgetPress();
      return settle(false);
    }
    if (!drag.byKeys) return;
    if (event.key === " " || event.key === "Enter") {
      used();
      return settle(true);
    }
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    used();
    openTo(drag, Math.min(Math.max(drag.to + step, 0), drag.tabs.length - 1));
    drag.tab.style.transform = `translateX(${landingStart(drag.slots, drag.from, drag.to) - drag.slots[drag.from]!.start}px)`;
    return;
  }
  const from = event.target instanceof Element ? event.target : null;
  const open = from?.closest<HTMLElement>("[data-app-tab-open]");
  const tab = open?.closest<HTMLElement>(TAB);
  if (!tab) return;
  if (event.key === " " && !settling) {
    event.preventDefault();
    event.stopImmediatePropagation();
    lift(tab, 0, true);
  } else if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
    event.preventDefault();
    event.stopImmediatePropagation();
    keyMenuAt = performance.now();
    const box = tab.getBoundingClientRect();
    hooks?.menu(tab.dataset.appTab ?? "", { x: box.left + 8, y: box.bottom }, false);
  }
}

let keyMenuAt = -Infinity;

/* ---- the list of every open job ------------------------------------------------------------------ */

let list: HTMLElement | null = null;
let listHtml = "";

const esc = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** The list's inside: how many, Close all, then a row a job with its X. */
export function tabListHtml(tabs: ReturnType<typeof openTabs>, active: string | null): string {
  const rows = tabs
    .map((tab) => {
      const path = esc(tab.path);
      const name = esc(tab.name);
      return `<div role="listitem" class="tab-list-row" ${tab.path === active ? 'aria-current="page"' : ""}>
        <button type="button" class="tab-list-open" data-tab-list-open="${path}"><span>${name}</span></button>
        <button type="button" class="tab-list-x" data-tab-list-close="${path}" aria-label="Close ${name}">${icon("x", 11)}</button>
      </div>`;
    })
    .join("");
  return `<div class="tab-list-head"><span>Open jobs (${tabs.length})</span><button type="button" class="tab-list-all" data-tab-list-all>Close all</button></div>
    <div class="tab-list-rows" role="list">${rows}</div>`;
}

function paintTabList(): void {
  if (!list) return;
  const more = document.querySelector<HTMLElement>("[data-app-tabs-more]:not([hidden])");
  if (!more || !openTabs().length) return closeTabList();
  more.setAttribute("aria-expanded", "true");
  const html = tabListHtml(openTabs(), shownActive);
  if (listHtml === html) return;
  listHtml = html;
  const scroll = list.querySelector(".tab-list-rows")?.scrollTop ?? 0;
  list.innerHTML = html;
  const rows = list.querySelector(".tab-list-rows");
  if (rows) rows.scrollTop = scroll;
}

export function closeTabList(): void {
  if (!list) return;
  const hadKeys = list.contains(document.activeElement);
  list.remove();
  list = null;
  listHtml = "";
  const more = document.querySelector<HTMLElement>("[data-app-tabs-more]");
  more?.setAttribute("aria-expanded", "false");
  if (hadKeys && more && !more.hidden) more.focus({ preventScroll: true });
}

function openTabList(more: HTMLElement): void {
  const box = more.getBoundingClientRect();
  list = document.createElement("div");
  list.className = "tab-list";
  list.setAttribute("role", "dialog");
  list.setAttribute("aria-label", "Open jobs");
  list.style.left = `${Math.max(8, Math.min(box.right - 300, window.innerWidth - 308))}px`;
  list.style.top = `${box.bottom + 4}px`;
  document.body.append(list);
  paintTabList();
  const current = list?.querySelector<HTMLElement>('[aria-current="page"] .tab-list-open') ?? list?.querySelector<HTMLElement>(".tab-list-open");
  current?.scrollIntoView({ block: "nearest" });
  current?.focus({ preventScroll: true });
}

function onListClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  const more = from?.closest<HTMLElement>("[data-app-tabs-more]");
  if (more) {
    event.preventDefault();
    if (list) closeTabList();
    else openTabList(more);
    return;
  }
  if (!list || !from || !list.contains(from)) return;
  const open = from.closest<HTMLElement>("[data-tab-list-open]");
  const shut = from.closest<HTMLElement>("[data-tab-list-close]");
  if (open) {
    closeTabList();
    hooks?.show(open.dataset.tabListOpen ?? "");
  } else if (shut) hooks?.close(shut.dataset.tabListClose ?? "");
  else if (from.closest("[data-tab-list-all]")) {
    closeTabList();
    hooks?.closeAll();
  }
}

function onListKeys(event: KeyboardEvent): void {
  if (!list) return;
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    closeTabList();
    return;
  }
  const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
  if (!step || !list.contains(document.activeElement)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const rows = [...list.querySelectorAll<HTMLElement>(".tab-list-open")];
  const at = rows.findIndex((row) => row.parentElement!.contains(document.activeElement));
  rows[(at + step + rows.length) % rows.length]?.focus();
}

/* ---- bind ---------------------------------------------------------------------------------------- */

/** One set of listeners for the whole page, so a repaint never drops them. */
export function bindTabStrip(next: TabStripHooks): void {
  const first = hooks === null;
  hooks = next;
  if (!first) return;
  document.addEventListener("pointerdown", (event) => {
    if (list && event.target instanceof Element && !list.contains(event.target) && !event.target.closest("[data-app-tabs-more]")) closeTabList();
  }, true);
  document.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove, { passive: false });
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("blur", () => {
    forgetPress();
    settle(false);
  });
  window.addEventListener("resize", closeTabList);
  document.addEventListener("focusout", (event) => {
    if (drag?.byKeys && drag.tab.contains(event.target as Node)) settle(false);
  });
  window.addEventListener("click", (event) => {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  document.addEventListener("click", onListClick);
  document.addEventListener("auxclick", (event) => {
    const row = event.button === 1 && event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tab-list-open]") : null;
    if (row) hooks?.close(row.dataset.tabListOpen ?? "");
  });
  window.addEventListener("keydown", onListKeys, true);
  window.addEventListener("keydown", onKeys, true);
  document.addEventListener("contextmenu", (event) => {
    const tab = event.target instanceof Element ? event.target.closest<HTMLElement>(`${LANE} ${TAB}`) : null;
    if (!tab) return;
    event.preventDefault();
    // Shift+F10 opened it on its keydown; the browser's own event after it is not a second open.
    if (performance.now() - keyMenuAt < 600) return;
    closeTabList();
    hooks?.menu(tab.dataset.appTab ?? "", { x: event.clientX, y: event.clientY }, true);
  });
}
