/*
 * A bar or a pair of buttons that stays with a thing on the page is placed again in every frame
 * while something moves: a wheel zoom, a pan, a glide, a panel that opens, a box that grows. Once
 * all has been still for half a second it sleeps, so an open box costs nothing at rest.
 */

/** A little longer than the longest glide (300ms) after the press or change that started it. */
const STILL_MS = 500;

const WAKES = ["wheel", "pointerdown", "pointermove", "pointerup", "keydown", "input", "scroll", "transitionrun", "animationstart"] as const;

/**
 * Runs `step` in every frame while something moves, and at once when the camera scales what holds
 * `target`, so the two are never a frame apart. Gives back the way to stop.
 */
export function followMoves(target: () => Element | null, step: () => void): () => void {
  if (typeof requestAnimationFrame !== "function") return () => {};
  let frame = 0;
  let until = 0;
  const run = (now: number): void => {
    frame = 0;
    step();
    if (now < until) frame = requestAnimationFrame(run);
  };
  const wake = (): void => {
    until = performance.now() + STILL_MS;
    if (!frame) frame = requestAnimationFrame(run);
  };
  // The mouse going by with no button down moves nothing on the page.
  const onEvent = (event: Event): void => {
    if (event.type === "pointermove" && (event as PointerEvent).buttons === 0) return;
    wake();
  };
  const watch = typeof MutationObserver === "function" ? new MutationObserver((changes) => {
    // This runs after the camera's own step and before the frame is drawn.
    const node = target();
    if (node && changes.some((change) => change.type === "attributes" && change.target !== node && change.target.contains(node))) step();
    wake();
  }) : null;
  watch?.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "class", "hidden", "transform"] });
  for (const type of WAKES) document.addEventListener?.(type, onEvent, { capture: true, passive: true });
  if (typeof window !== "undefined") window.addEventListener?.("resize", wake);
  wake();
  return () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    watch?.disconnect();
    for (const type of WAKES) document.removeEventListener?.(type, onEvent, { capture: true });
    if (typeof window !== "undefined") window.removeEventListener?.("resize", wake);
  };
}
