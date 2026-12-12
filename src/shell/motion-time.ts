/** A CSS time ("200ms", "0.3s") in milliseconds; anything else is 0. */
export function timeMs(text: string): number {
  const value = Number.parseFloat(text);
  if (!Number.isFinite(value) || value < 0) return 0;
  return text.trim().endsWith("ms") ? value : text.trim().endsWith("s") ? value * 1000 : 0;
}

/** One of the shared motion times (tokens.css) as it stands now: 0 under reduced motion. */
export function motionMs(name: "--motion-panel" | "--motion-collapse" | "--motion-menu-exit" | "--motion-toast"): number {
  if (typeof document === "undefined" || typeof getComputedStyle !== "function") return 0;
  return timeMs(getComputedStyle(document.documentElement).getPropertyValue(name));
}
