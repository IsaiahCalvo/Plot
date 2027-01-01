/**
 * The one scroll area. Rayon's ScrollArea, measured live
 * (docs/research/rayon-live-study.md §11, docs/ui/design-system.md "Scroll area"):
 * no bar at rest; the first scroll paints an 8px track holding a 4px gray pill;
 * hovering the track tints it; the bar leaves, with no fade, about 700ms after
 * the scroll stops unless the pointer is on it or dragging it.
 *
 * It is one listener on the document, not a wrapper. Every element that scrolls
 * gets the bar the moment it scrolls, so a new panel cannot forget it.
 * `scroll.css` hides the browser's own bars everywhere. The desk paints its own
 * pair from the same numbers and classes (`src/sheet/scrollbars.ts`).
 *
 * The rails are `position: fixed` children of the scroller: they hold still on
 * the compositor while the content moves, and they stay inside the scroller's
 * DOM, so a menu's "pointer down outside closes me" check never sees a drag on
 * its own bar as outside.
 */
import { HOLD_MS, RAIL, offsetFromThumbDrag, scrollbarPlan, type AxisPlan } from "../sheet/scrollbars.ts";
import { motionMs } from "./motion-time.ts";

type Axis = "horizontal" | "vertical";
type Rail = { rail: HTMLElement; thumb: HTMLElement; plan: AxisPlan };
type Bar = { el: HTMLElement; host: HTMLElement; rails: Record<Axis, Rail>; timer: number; hover: boolean; drag: boolean };

const AXES: Axis[] = ["vertical", "horizontal"];
const bars = new WeakMap<HTMLElement, Bar>();
let bound = false;

/**
 * The desk paints its own pair; what is on the Sheet keeps the browser's bar
 * (scroll.css); the 30px Sheet tab strip scrolls bare, as before.
 */
const OWN = "[data-desk='sheet'], [data-desk='sheet'] *, .sheet-tab-strip, [data-scroll='none']";

export function bindScrollAreas(): void {
  if (bound || typeof document === "undefined") return;
  bound = true;
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  // A <details> folding near the foot of a scrolled panel pulls the scroll back as it shuts (fold.css).
  document.addEventListener("toggle", (event) => {
    if (event.target instanceof HTMLDetailsElement) muteFoldScroll(event.target, motionMs("--motion-collapse"));
  }, { capture: true });
}

/** Panels a repaint handed their old scroll (keep-scroll.ts): that scroll is not his, so it shows no bar. */
const muted = new WeakSet<Element>();

/** The next scroll event on `el` comes from Plot putting its place back; it paints no bar. */
export function muteNextScroll(el: Element): void {
  muted.add(el);
}

/** Until when each scroller's scroll is Plot's own fold, not his (`muteFoldScroll`). */
const foldingUntil = new WeakMap<Element, number>();

/**
 * Plot folds a section open or shut inside `el`. A fold near the foot of a
 * scrolled panel pulls its scroll back a little each frame as it shuts; for
 * `ms` that scroll paints no bar, on `el` or any panel round it (jump hunt
 * 2026-12-02, finding 19: the bar flashed for 700ms after a fold).
 */
export function muteFoldScroll(el: Element, ms: number): void {
  if (ms <= 0 || typeof performance === "undefined") return;
  const until = performance.now() + ms + 50;
  for (let at: Element | null = el; at; at = at.parentElement) foldingUntil.set(at, until);
  if (document.scrollingElement) foldingUntil.set(document.scrollingElement, until);
}

function onScroll(event: Event): void {
  const target = event.target === document ? document.scrollingElement : event.target;
  if (target instanceof Element && muted.delete(target)) return;
  if (target instanceof Element && (foldingUntil.get(target) ?? 0) > performance.now()) return;
  if (!(target instanceof HTMLElement) || target.matches(OWN)) return;
  showScrollArea(target);
}

/** Paint the bar over `el` now and arm the hide. Safe to call on anything. */
export function showScrollArea(el: HTMLElement): void {
  const bar = bars.get(el) ?? makeBar(el);
  if (!bar) return;
  mount(bar);
  refresh(bar);
  arm(bar);
}

function makeBar(el: HTMLElement): Bar | null {
  const host = el === document.scrollingElement ? document.body : el instanceof HTMLTextAreaElement ? el.parentElement : el;
  if (!host) return null;
  const rails = {} as Record<Axis, Rail>;
  const bar: Bar = { el, host, rails, timer: 0, hover: false, drag: false };
  for (const axis of AXES) {
    const rail = document.createElement("div");
    rail.className = "scroll-rail is-floating";
    rail.dataset.scrollRail = axis;
    rail.setAttribute("aria-hidden", "true");
    // Not the paint's: a patch that writes words in place reads past it. A bar
    // left in a pane made every such patch after a scroll there a full repaint.
    rail.dataset.paintKept = "";
    const thumb = document.createElement("div");
    thumb.className = "scroll-thumb";
    thumb.dataset.scrollThumb = axis;
    rail.append(thumb);
    rails[axis] = { rail, thumb, plan: { on: false, track: 0, start: 0, size: 0, travel: 0, maxScroll: 0 } };
    wire(bar, axis);
  }
  bars.set(el, bar);
  return bar;
}

function mount(bar: Bar): void {
  for (const axis of AXES) {
    const { rail } = bar.rails[axis];
    if (rail.parentElement !== bar.host) bar.host.append(rail);
  }
}

function unmount(bar: Bar): void {
  for (const axis of AXES) bar.rails[axis].rail.remove();
  bars.delete(bar.el);
}

function arm(bar: Bar): void {
  window.clearTimeout(bar.timer);
  if (bar.hover || bar.drag) return;
  bar.timer = window.setTimeout(() => unmount(bar), HOLD_MS);
}

function refresh(bar: Bar): void {
  const { el } = bar;
  if (!el.isConnected) return unmount(bar);
  const root = el === document.scrollingElement;
  const box = root ? new DOMRect(0, 0, window.innerWidth, window.innerHeight) : el.getBoundingClientRect();
  const left = box.left + (root ? 0 : el.clientLeft);
  const top = box.top + (root ? 0 : el.clientTop);
  // A scroller with a header row that stays put (a schedule grid's titles) runs its
  // vertical bar beside the rows only, as Excel's does, so the bar never covers the
  // last column's filter button. The rows scroll under the header: their own view.
  const headSelector = root ? undefined : el.dataset.scrollHead;
  const head = headSelector ? (el.querySelector<HTMLElement>(headSelector)?.offsetHeight ?? 0) : 0;
  const plan = scrollbarPlan({
    viewportWidth: el.clientWidth,
    viewportHeight: el.clientHeight - head,
    contentWidth: el.scrollWidth,
    contentHeight: el.scrollHeight - head,
    scrollLeft: el.scrollLeft,
    scrollTop: el.scrollTop,
  });
  for (const axis of AXES) {
    const entry = bar.rails[axis];
    const next = plan[axis];
    entry.plan = next;
    entry.rail.classList.toggle("is-off", !next.on);
    if (!next.on) continue;
    const vertical = axis === "vertical";
    place(entry.rail, vertical ? left + el.clientWidth - RAIL : left, vertical ? top + head : top + el.clientHeight - RAIL);
    entry.rail.style[vertical ? "height" : "width"] = `${next.track}px`;
    entry.thumb.style[vertical ? "top" : "left"] = `${next.start}px`;
    entry.thumb.style[vertical ? "height" : "width"] = `${next.size}px`;
  }
}

/** Put a fixed rail at viewport (x, y), correcting for a transformed ancestor. */
function place(rail: HTMLElement, x: number, y: number): void {
  rail.style.left = `${x}px`;
  rail.style.top = `${y}px`;
  const got = rail.getBoundingClientRect();
  if (Math.abs(got.left - x) > 0.5) rail.style.left = `${2 * x - got.left}px`;
  if (Math.abs(got.top - y) > 0.5) rail.style.top = `${2 * y - got.top}px`;
}

/** Hover keeps the bar; a press on the thumb drags; a press on the track jumps there first. */
function wire(bar: Bar, axis: Axis): void {
  const { rail, thumb } = bar.rails[axis];
  const vertical = axis === "vertical";
  const offset = (): number => (vertical ? bar.el.scrollTop : bar.el.scrollLeft);
  const setOffset = (value: number): void => {
    if (vertical) bar.el.scrollTop = value;
    else bar.el.scrollLeft = value;
  };
  rail.addEventListener("pointerenter", () => {
    bar.hover = true;
    window.clearTimeout(bar.timer);
  });
  rail.addEventListener("pointerleave", () => {
    bar.hover = false;
    arm(bar);
  });
  rail.addEventListener("click", (event) => event.stopPropagation());
  rail.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    const { plan } = bar.rails[axis];
    const pointer = vertical ? event.clientY : event.clientX;
    if (event.target !== thumb) {
      const box = rail.getBoundingClientRect();
      const along = pointer - (vertical ? box.top : box.left) - plan.start - plan.size / 2;
      setOffset(offsetFromThumbDrag({ grabOffset: offset(), deltaPx: along, travel: plan.travel, maxScroll: plan.maxScroll }));
    }
    const grabOffset = offset();
    bar.drag = true;
    rail.classList.add("is-dragging");
    thumb.classList.add("is-dragging");
    rail.setPointerCapture?.(event.pointerId);
    const move = (next: PointerEvent): void => {
      const deltaPx = (vertical ? next.clientY : next.clientX) - pointer;
      const { travel, maxScroll } = bar.rails[axis].plan;
      setOffset(offsetFromThumbDrag({ grabOffset, deltaPx, travel, maxScroll }));
    };
    const up = (): void => {
      bar.drag = false;
      rail.classList.remove("is-dragging");
      thumb.classList.remove("is-dragging");
      rail.removeEventListener("pointermove", move);
      rail.removeEventListener("pointerup", up);
      rail.removeEventListener("pointercancel", up);
      arm(bar);
    };
    rail.addEventListener("pointermove", move);
    rail.addEventListener("pointerup", up);
    rail.addEventListener("pointercancel", up);
  });
}
