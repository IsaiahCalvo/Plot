/**
 * A right panel section folds and unfolds on the left panel's timing
 * (pane-slide.ts) instead of snapping: its body grows or shrinks, the gap
 * under its title goes with it, and the rows below slide up or down. It
 * snapped shut in one frame (readiness list, 2026-10-21). With reduced motion
 * `--dur-grow` is 0 and the fold is instant.
 */

const running = new WeakMap<HTMLElement, Animation>();

function growMs(): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--dur-grow").trim();
  const ms = raw.endsWith("ms") ? parseFloat(raw) : parseFloat(raw) * 1000;
  return Number.isFinite(ms) ? ms : 200;
}

/** Fold `sect` (a `.pp-sect`) shut or open, and set its class. */
export function foldSection(sect: HTMLElement, open: boolean): void {
  const body = sect.querySelector<HTMLElement>(":scope > .pp-body");
  running.get(sect)?.cancel();
  running.delete(sect);
  const ms = growMs();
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
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-grow").trim() || "cubic-bezier(0.33, 1, 0.68, 1)";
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
