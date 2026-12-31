import { fromFirstFrame } from "../vendor/survey-feel/utils/motion.js";
import { reducedMotion } from "./dialog-fade.ts";
import { motionMs } from "./motion-time.ts";

/**
 * Where it is laid out, whatever glide it is in: its box on screen less how far that glide holds it off. A spot worked out
 * from the box alone was wrong by that much, and the tools came to rest on the left rail in a small window (KAL-1016).
 */
export function laidOutBox(el: HTMLElement): { left: number; right: number; top: number; bottom: number; width: number; height: number } {
  const { left, right, top, bottom, width, height } = el.getBoundingClientRect();
  if (typeof el.getAnimations !== "function" || !el.getAnimations().some((one) => one.playState === "running" || one.playState === "paused")) return { left, right, top, bottom, width, height };
  const { m41, m42 } = new DOMMatrixReadOnly(getComputedStyle(el).transform);
  return { left: left - m41, right: right - m41, top: top - m42, bottom: bottom - m42, width, height };
}

/**
 * Something that moved to a new spot glides there from the spot it held, by a
 * transform, instead of jumping (KAL-864): read where it stood, move it, then
 * call this. Only `transform` animates; its new place is already laid out.
 * Returns the animation, or null when there was nothing to glide.
 */
export function glideFrom(el: HTMLElement, was: { left: number; top: number }, time: "--motion-panel" | "--motion-toast" = "--motion-panel"): Animation | null {
  if (reducedMotion() || typeof el.animate !== "function") return null;
  const ms = motionMs(time);
  const now = laidOutBox(el);
  const dx = was.left - now.left;
  const dy = was.top - now.top;
  if (ms <= 0 || now.width <= 0 || (Math.abs(dx) < 1 && Math.abs(dy) < 1)) return null;
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || "cubic-bezier(0.33, 1, 0.68, 1)";
  return fromFirstFrame(el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], { duration: ms, easing }));
}
