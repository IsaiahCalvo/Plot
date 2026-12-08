import { reducedMotion } from "./dialog-fade.ts";
import { motionMs } from "./motion-time.ts";

/**
 * Something that moved to a new spot glides there from the spot it held, by a
 * transform, instead of jumping (KAL-864): read where it stood, move it, then
 * call this. Only `transform` animates; its new place is already laid out.
 * Returns the animation, or null when there was nothing to glide.
 */
export function glideFrom(el: HTMLElement, was: { left: number; top: number }, time: "--motion-panel" | "--motion-toast" = "--motion-panel"): Animation | null {
  if (reducedMotion() || typeof el.animate !== "function") return null;
  const ms = motionMs(time);
  const now = el.getBoundingClientRect();
  const dx = was.left - now.left;
  const dy = was.top - now.top;
  if (ms <= 0 || now.width <= 0 || (Math.abs(dx) < 1 && Math.abs(dy) < 1)) return null;
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || "cubic-bezier(0.33, 1, 0.68, 1)";
  return el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], { duration: ms, easing });
}
