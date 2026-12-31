import { reducedMotion } from "./dialog-fade.ts";
import { holdBarsForPanelSlide } from "./bind-chrome.ts";
import { leftPaneGone } from "./chrome-state.ts";
import { placePanes } from "./contracts.ts";

/**
 * The left panel slides in and out from behind the rail instead of popping:
 * it pushes the canvas, so the plan jumped sideways by the panel's width in
 * one frame each time a rail icon opened or shut it (jump hunt, 2026-10-21).
 * Finder, Mail and Notes slide their sidebars the same way.
 *
 * The panel keeps its width and slides on a negative left margin, so its rows
 * never wrap mid-slide and its grid column grows with it; a clip keeps it off
 * the rail while it is still behind it. Closing, the panel is already hidden
 * by the paint: it is shown again, inline, for the slide out, and the pane it
 * held with it. Anything that opens it again mid-slide ends the slide.
 */

const HOST = "[data-left-panel-host]";

/**
 * Said on the window for the length of a slide: the desk holds its fits
 * (desk.ts `holdDeskFits`), moving a fitted paper as a picture and fitting it
 * once at the end. Each frame of the slide was a real fit, about 150 ms a
 * frame on a big plan, so the slide dropped to a frame or two (KAL-864).
 */
const HOLD_FITS_EVENT = "plot:hold-desk-fits";

type Slide = { host: HTMLElement; pane: HTMLElement | null; animation: Animation; riders: Animation[]; release: () => void };
let current: Slide | null = null;

function duration(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--dur-grow").trim();
  const ms = raw.endsWith("ms") ? parseFloat(raw) : parseFloat(raw) * 1000;
  return Number.isFinite(ms) ? ms : 200;
}

function easing(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--ease-grow").trim() || "cubic-bezier(0.33, 1, 0.68, 1)";
}

function endSlide(): void {
  if (!current) return;
  const { host, pane, animation, riders, release } = current;
  current = null;
  animation.cancel();
  riders.forEach((rider) => rider.cancel());
  host.style.removeProperty("display");
  pane?.style.removeProperty("display");
  // Not when he shuts it part way in: that one is only now leaving.
  if (pane) leftPaneGone();
  release();
  window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: false }));
}

function px(name: string): number {
  return Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
}

/**
 * How far the strip's left edge moves as the panel takes `taken` px of its room. It stands in the middle of the
 * room it has, so a short strip moves half of that and one that fills the canvas all of it.
 */
export function stripShift(pane: number, natural: number, taken: number, inset: number): number {
  const leftIn = (room: number): number => Math.max(0, room - natural) / 2;
  const whole = pane - 2 * inset;
  return taken + leftIn(whole - taken) - leftIn(whole);
}

function tabsShift(strip: HTMLElement | null, taken: number, inset: number): number {
  const pane = strip?.parentElement?.clientWidth ?? 0;
  if (!strip || !pane) return taken;
  const scroller = strip.querySelector<HTMLElement>("[data-sheet-tabs]");
  const hidden = scroller ? Math.max(0, scroller.scrollWidth - scroller.clientWidth) : 0;
  return stripShift(pane, strip.offsetWidth + hidden, taken, inset);
}

/**
 * 768 to 1279 the panel stands over the canvas, and the Sheet tabs and the
 * toast step out from under it (chrome.css): they leapt the panel's width in
 * one frame while it was still sliding in (KAL-864). They glide over in step
 * with it now, by a transform from where they stood.
 */
function slideRiders(host: HTMLElement, opening: boolean, width: number, timing: KeyframeAnimationOptions): Animation[] {
  const stack = host.closest(".desk-stack");
  if (!stack || !stack.matches(".is-medium, .is-narrow")) return [];
  // In a slim split pane the panel opens under the strip, which stays where it is (split-view.css).
  if (document.documentElement.classList.contains("has-slim-pane")) return [];
  // The class has moved them already; how far is what the rules add (chrome.css `.is-left-open`).
  const shifts: Array<[string, number]> = [
    [".sheet-tabs", tabsShift(stack.querySelector<HTMLElement>(".sheet-tabs"), width + px("--sp-2"), px("--sp-2"))],
    [".toast-stack", (width + px("--sp-4")) / 2],
  ];
  const riders: Animation[] = [];
  for (const [selector, shift] of shifts) {
    const el = stack.querySelector<HTMLElement>(selector);
    if (!el || !el.getClientRects().length) continue;
    const from = opening ? -shift : shift;
    riders.push(el.animate([{ transform: `translateX(${from}px)` }, { transform: "translateX(0)" }], { duration: timing.duration, easing: timing.easing }));
  }
  return riders;
}

function slide(host: HTMLElement, opening: boolean, pane: HTMLElement | null): void {
  endSlide();
  if (reducedMotion() || host.closest(".is-phone")) {
    leftPaneGone();
    return;
  }
  const timing = { duration: duration(), easing: easing() };
  // The chrome stands where the slide ends: the dock's shift is set for there now, before the slide puts the panel back (#854).
  const frame = host.closest<HTMLElement>("[data-app-frame]");
  const release = frame ? holdBarsForPanelSlide(frame, opening, timing) : () => undefined;
  // Shut, the desk stands at its end width until the panel is put back.
  const endWidth = frame?.querySelector<HTMLElement>("[data-desk='sheet']")?.clientWidth ?? 0;
  if (!opening) {
    // Back on screen for the slide out; the paint has hidden it already, and
    // base.css hides [hidden] with !important.
    host.style.setProperty("display", "flex", "important");
    pane?.style.setProperty("display", "flex", "important");
  }
  const width = host.getBoundingClientRect().width;
  if (width <= 0) {
    host.style.removeProperty("display");
    pane?.style.removeProperty("display");
    release();
    return;
  }
  const desk = frame?.querySelector<HTMLElement>("[data-desk='sheet']") ?? null;
  const shut = { marginLeft: `${-width}px`, clipPath: `inset(0 0 0 ${width}px)` };
  const open = { marginLeft: "0px", clipPath: "inset(0 0 0 0)" };
  // The desk's width at both ends, so the page's size and place go straight from one fit to the other
  // (desk.ts `holdDeskFits`). Fitted to each frame's room alone, a page held by its height was first
  // shoved the panel's width aside at full size, then shrunk (owner 2026-12-27).
  const settled = desk?.clientWidth ?? 0;
  const animation = host.animate(opening ? [shut, open] : [open, shut], { ...timing, fill: opening ? "none" : "forwards" });
  const from = desk?.clientWidth ?? 0;
  // Shutting, the panel stands at its open spot here: the room to come is wider by the panel.
  const to = opening ? settled : endWidth;
  const known = from > 0 && to > 0 && !document.documentElement.classList.contains("has-split");
  window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: known ? { from, to } : true }));
  // The chrome was read where the slide ends; a split's panes go back to where it starts.
  placePanes.peek()?.();
  current = { host, pane: opening ? null : pane, animation, riders: slideRiders(host, opening, width, timing), release };
  animation.finished.then(
    () => {
      if (current?.animation === animation) endSlide();
    },
    () => undefined,
  );
  // A backstop: a slide whose panel left the page never ends by itself, and held the page's fits.
  window.setTimeout(() => {
    if (current?.animation === animation) endSlide();
  }, timing.duration + 1000);
}

/** The drawer each phone stop shows (chrome.css `.is-phone[data-phone-open]`). */
function phoneDrawer(frame: HTMLElement, stop: string): HTMLElement | null {
  if (stop === "sheets" || stop === "stencil" || stop === "layers") return frame.querySelector<HTMLElement>(HOST);
  if (stop === "props") return frame.querySelector<HTMLElement>(".region-right-rail");
  if (stop === "tools") return frame.querySelector<HTMLElement>(".phone-tools");
  if (stop === "file") return frame.querySelector<HTMLElement>('.phone-drawer[data-phone-drawer="file"]');
  return null;
}

/**
 * On the phone a drawer rises from the bottom bar on --motion-panel
 * (chrome.css) and, shut, sinks back the same way. It vanished in one frame
 * (KAL-864). The drawer the paint has just hidden is shown again, inline,
 * for the slide down, with the pane it held; its place comes from
 * `.is-drawer-leaving`, as the open drawers' does.
 */
function phoneLeave(frame: HTMLElement, was: string, now: string, pane: HTMLElement | null): void {
  const drawer = phoneDrawer(frame, was);
  if (!drawer || drawer === phoneDrawer(frame, now) || drawer.classList.contains("is-drawer-leaving")) return;
  drawer.classList.add("is-drawer-leaving");
  drawer.style.setProperty("display", "flex", "important");
  const shownPane = drawer.matches(HOST) ? pane : null;
  shownPane?.style.setProperty("display", "flex", "important");
  let over = false;
  const done = (): void => {
    if (over) return;
    over = true;
    drawer.classList.remove("is-drawer-leaving");
    drawer.style.removeProperty("display");
    shownPane?.style.removeProperty("display");
  };
  drawer.addEventListener("animationend", function onEnd(event) {
    if (event.target !== drawer) return;
    drawer.removeEventListener("animationend", onEnd);
    done();
  });
  // A backstop if the animation never runs (a hidden tab).
  window.setTimeout(done, 400);
}

function onMutations(records: MutationRecord[]): void {
  let host: HTMLElement | null = null;
  let opening = false;
  let pane: HTMLElement | null = null;
  let phone: { frame: HTMLElement; was: string } | null = null;
  for (const record of records) {
    const el = record.target as HTMLElement;
    if (record.attributeName === "data-phone-open") {
      if (el.matches("[data-app-frame].is-phone") && !reducedMotion()) phone ??= { frame: el, was: record.oldValue ?? "" };
      continue;
    }
    if (el.matches(HOST)) {
      const shownBefore = record.oldValue === null;
      const shownNow = !el.hasAttribute("hidden");
      if (shownBefore === shownNow) continue;
      host = el;
      opening = shownNow;
    } else if (el.matches("[data-left-pane]") && record.oldValue === null && el.hasAttribute("hidden")) {
      // The pane that was showing as the panel shut.
      pane = el;
    }
  }
  if (phone) {
    const now = phone.frame.dataset.phoneOpen ?? "";
    if (phone.was && phone.was !== now) phoneLeave(phone.frame, phone.was, now, pane);
  }
  if (!host) {
    // The panel opened again over a slide out, or a paint drew it anew.
    if (current && !current.host.isConnected) endSlide();
    return;
  }
  slide(host, opening, opening ? null : pane);
}

let bound = false;

/** Called once from `main.ts`. */
export function bindPaneSlide(): void {
  if (bound || typeof MutationObserver === "undefined") return;
  bound = true;
  new MutationObserver(onMutations).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden", "data-phone-open"], attributeOldValue: true });
}
