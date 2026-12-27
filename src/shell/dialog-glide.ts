import { reducedMotion } from "./dialog-fade.ts";
import { motionMs } from "./motion-time.ts";

/**
 * A dialog that gains or loses a line (a new field, a warning, a list that
 * came in) grew in one frame, and as it sits in the middle of the page all of
 * it jumped. Now it glides to its new size, on the fold's time (KAL-1016).
 * As in fold.ts one grid row eases, on the scrim, and the card fills that row;
 * nothing writes a height. Returns what stops the watch.
 */
export function glideDialog(scrim: HTMLElement, card: HTMLElement): () => void {
  if (typeof MutationObserver === "undefined" || typeof card.animate !== "function") return () => {};
  let settled = 0;
  let running: Animation | null = null;
  const stop = (): void => {
    running?.cancel();
    running = null;
    scrim.classList.remove("is-gliding");
  };
  const check = (): void => {
    if (!settled || scrim.classList.contains("is-leaving")) return;
    const from = running ? card.offsetHeight : settled;
    const left = running ? Math.max(0, Number(running.effect?.getComputedTiming().endTime ?? 0) - Number(running.currentTime ?? 0)) : 0;
    const going = running ? settled : 0;
    stop();
    const to = card.offsetHeight;
    settled = to;
    // The same end as before (a word changed mid-glide): only the time that was left.
    const ms = reducedMotion() ? 0 : to === going ? left : motionMs("--motion-collapse");
    if (!to || ms <= 0 || Math.abs(from - to) < 2) return;
    scrim.classList.add("is-gliding");
    const glide = scrim.animate([{ gridTemplateRows: `${from}px` }, { gridTemplateRows: `${to}px` }],
      { duration: ms, easing: getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || "ease-out", fill: "forwards" });
    running = glide;
    glide.onfinish = () => { if (running === glide) stop(); };
  };
  // A change is seen before the next paint, so the new size never shows first.
  const watch = new MutationObserver(check);
  watch.observe(card, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden", "class", "open"] });
  // Its opener fills it in the same turn: that is its first size, not a change.
  const first = requestAnimationFrame(() => { settled = card.offsetHeight; });
  return () => {
    cancelAnimationFrame(first);
    watch.disconnect();
  };
}
