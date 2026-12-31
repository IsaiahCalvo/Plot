import { fromFirstFrame } from "../vendor/survey-feel/utils/motion.js";
import { reducedMotion } from "./dialog-fade.ts";
import { motionMs } from "./motion-time.ts";
import { settleEase } from "./paint-slots.ts";

/**
 * A window that gets taller or shorter while it is open (an error under a field, a part that shows for one choice) grows to its
 * new size, and what stands under the change moves with its lower edge. It took the new size in one frame: the buttons jumped
 * down from under the mouse the moment an error showed (KAL-1016). dialog-glide.ts does this for the windows of Home.
 *
 * One watcher covers every window, as dialog-fade.ts does for closing: they are built all over the app, many inside a repaint
 * that swaps the window for a new copy of itself.
 */

const CARD = '.dialog, [role="dialog"], [role="alertdialog"]';

type Held = { readonly width: number; readonly height: number; readonly tops: ReadonlyMap<string, number>; readonly view: string };

const held = new Map<Element, Held>();
const growing = new Set<Element>();
/** What a window taken off the page looked like, by what tells it from another: a repaint puts its copy there in the same task. */
const left = new Map<string, { readonly was: Held; readonly at: number }>();

const nameOf = (card: Element): string => {
  const hooks = (el: Element | null): string => (el ? [...el.attributes].map((attr) => attr.name).filter((name) => name.startsWith("data-")).sort().join(" ") : "");
  return `${card.className}|${hooks(card)}|${hooks(card.parentElement)}`;
};

const DEEP = 4;

/** The parts of the window, and the parts of those, each named by its way down: tag, first class and which one of those it is. */
function partsOf(card: Element, way = "", deep = 1, into = new Map<string, HTMLElement>()): Map<string, HTMLElement> {
  const seen = new Map<string, number>();
  for (const part of card.children) {
    if (!(part instanceof HTMLElement)) continue;
    const kind = `${way}/${part.tagName}.${part.classList[0] ?? ""}`;
    const nth = (seen.get(kind) ?? 0) + 1;
    seen.set(kind, nth);
    into.set(`${kind}#${nth}`, part);
    if (deep < DEEP) partsOf(part, `${kind}#${nth}`, deep + 1, into);
  }
  return into;
}

function look(card: HTMLElement): Held {
  const top = card.getBoundingClientRect().top;
  const tops = new Map<string, number>();
  for (const [key, part] of partsOf(card)) {
    const box = part.getBoundingClientRect();
    if (box.height > 0) tops.set(key, box.top - top);
  }
  return { width: card.offsetWidth, height: card.offsetHeight, tops, view: `${window.innerWidth}x${window.innerHeight}` };
}

let pressed = false;

function grow(card: HTMLElement, was: Held, now: Held): void {
  // A hand that drags the corner of a text field sets the size itself.
  if (pressed || reducedMotion() || was.view !== now.view || was.width !== now.width || Math.abs(was.height - now.height) < 2 || was.height === 0 || now.height === 0) return;
  const duration = motionMs("--motion-collapse");
  if (duration <= 0 || typeof card.animate !== "function") return;
  const easing = settleEase();
  growing.add(card);
  const overflow = card.style.overflow;
  card.style.overflow = "clip";
  // `is-growing` keeps each part at its full height (chrome.css): the parts of a shorter window would squeeze.
  card.classList.add("is-growing");
  const run = fromFirstFrame(card.animate([{ height: `${was.height}px`, minHeight: "0px" }, { height: `${now.height}px`, minHeight: "0px" }], { duration, easing }));
  // A part moves with the part that holds it, so each takes only what is left over.
  const moved = new Map<string, number>();
  for (const [key, part] of partsOf(card)) {
    const carried = moved.get(key.slice(0, key.lastIndexOf("/"))) ?? 0;
    const top = was.tops.get(key);
    const whole = top === undefined || !now.tops.has(key) ? carried : top - now.tops.get(key)!;
    moved.set(key, whole);
    const dy = whole - carried;
    if (Math.abs(dy) > 1) fromFirstFrame(part.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], { duration, easing }));
  }
  const done = (): void => {
    growing.delete(card);
    card.classList.remove("is-growing");
    card.style.overflow = overflow;
    if (!card.isConnected) return;
    // It changed again while it grew: on to that size from here.
    const rest = look(card);
    held.set(card, rest);
    grow(card, now, rest);
  };
  run.addEventListener("finish", done);
  run.addEventListener("cancel", done);
}

/** Called once from `main.ts`. */
export function bindDialogGrow(): void {
  if (typeof ResizeObserver === "undefined" || typeof MutationObserver === "undefined") return;
  window.addEventListener("pointerdown", () => { pressed = true; }, { capture: true, passive: true });
  for (const type of ["pointerup", "pointercancel", "blur"] as const) window.addEventListener(type, () => { pressed = false; }, { capture: true, passive: true });
  // It speaks after the layout and before the paint, so the first frame already shows the old size.
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      if (!(target instanceof HTMLElement) || !target.isConnected || growing.has(target)) continue;
      const was = held.get(target);
      const now = look(target);
      held.set(target, now);
      if (was) grow(target, was, now);
    }
  });
  const backdrops = document.getElementsByClassName("dialog-backdrop");
  new MutationObserver(() => {
    if (backdrops.length === 0 && held.size === 0) return;
    for (const [card, was] of held) {
      if (card.isConnected) continue;
      sizes.unobserve(card);
      held.delete(card);
      left.set(nameOf(card), { was, at: performance.now() });
    }
    for (const backdrop of backdrops) {
      if (backdrop.classList.contains("is-leaving")) continue;
      const card = backdrop.querySelector<HTMLElement>(CARD);
      if (!card || held.has(card)) continue;
      const gone = left.get(nameOf(card));
      left.delete(nameOf(card));
      held.set(card, gone && performance.now() - gone.at < 100 ? gone.was : look(card));
      sizes.observe(card);
    }
  }).observe(document.body, { childList: true, subtree: true });
}
