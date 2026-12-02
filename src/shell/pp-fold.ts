import { motionMs } from "./motion-time.ts";
import { muteFoldScroll } from "./scroll-area.ts";

/**
 * A right panel section folds and unfolds instead of snapping: its body grows
 * or shrinks, the gap under its title goes with it, and the rows below slide
 * up or down. It snapped shut in one frame (readiness list, 2026-10-21). It
 * takes a fold's time, --motion-collapse, opening on ease out and shutting on
 * ease in, as the shared fold does (fold.css; KAL-864). With reduced motion
 * the time is 0 and the fold is instant.
 */

const running = new WeakMap<HTMLElement, Animation>();

function curve(name: "--ease-out" | "--ease-in", fallback: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

/** Fold `sect` (a `.pp-sect`) shut or open, and set its class. */
export function foldSection(sect: HTMLElement, open: boolean): void {
  const body = sect.querySelector<HTMLElement>(":scope > .pp-body");
  running.get(sect)?.cancel();
  running.delete(sect);
  const ms = motionMs("--motion-collapse");
  if (!body || ms <= 0 || !sect.getClientRects().length) {
    sect.classList.toggle("is-folded", !open);
    return;
  }
  // The body's height, and the flex gap that goes when it is hidden.
  sect.classList.remove("is-folded");
  const height = body.getBoundingClientRect().height;
  const gap = parseFloat(getComputedStyle(sect).rowGap) || 0;
  const shut = { height: "0px", marginTop: `${-gap}px`, opacity: 0, overflow: "hidden" };
  const shown = { height: `${height}px`, marginTop: "0px", opacity: 1, overflow: "hidden" };
  const easing = open ? curve("--ease-out", "cubic-bezier(0.33, 1, 0.68, 1)") : curve("--ease-in", "cubic-bezier(0.32, 0, 0.67, 0)");
  // Shutting near the foot of a scrolled panel pulls its scroll back: that is the fold's, not his, so no bar flashes.
  muteFoldScroll(sect, ms);
  const animation = body.animate(open ? [shut, shown] : [shown, shut], { duration: ms, easing, fill: "forwards" });
  running.set(sect, animation);
  animation.finished.then(
    () => {
      if (running.get(sect) !== animation) return;
      running.delete(sect);
      sect.classList.toggle("is-folded", !open);
      animation.cancel();
    },
    () => undefined,
  );
}
