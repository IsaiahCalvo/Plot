import { calibrate, type CalibrateSession } from "./calibrate-ui.ts";

/** The session whose Length field was already focused once, so a repaint never steals the caret back. */
let focusedFor: CalibrateSession | null = null;
let reclaimCleanup: (() => void) | null = null;

/** Reset module focus tracking (tests). */
export function resetCalibrateFocus(): void {
  focusedFor = null;
  reclaimCleanup?.();
  reclaimCleanup = null;
}

/**
 * Bluebeam's Calibrate: after the second point the caret waits in Length, so
 * typing 120' and Enter is the whole step (#604).
 *
 * Only marks `focusedFor` once the field actually holds focus, and reclaims
 * focus after the releasing `pointerup` / animation frame / next tick in case
 * the second-point click steals focus back to the sheet.
 */
export function focusLength(root: { querySelector: <T extends Element = Element>(sel: string) => T | null }): void {
  const session = calibrate.session;
  const field = root.querySelector<HTMLInputElement>("[data-calibrate-length]");
  if (!session || session.step !== "length" || !field || focusedFor === session) {
    return;
  }
  const put = (fromReclaim = false): void => {
    if (calibrate.session !== session || session.step !== "length") return;
    const live = root.querySelector<HTMLInputElement>("[data-calibrate-length]") ?? field;
    if (!live.isConnected) return;
    const active = document.activeElement as { closest?: (sel: string) => Element | null } | null;
    if (fromReclaim && active && active !== live && typeof active.closest === "function" && active.closest("[data-calibrate-form]")) {
      return;
    }
    if (document.activeElement !== live) {
      live.focus({ preventScroll: true });
      live.setSelectionRange(live.value.length, live.value.length);
    }
    if (document.activeElement === live) {
      focusedFor = session;
    }
  };
  put();
  // The press that set the second point ends on pointerup after this paint; reclaim focus from it.
  reclaimCleanup?.();
  const onPointerUp = (): void => {
    reclaimCleanup = null;
    window.setTimeout(() => put(true), 0);
  };
  window.addEventListener("pointerup", onPointerUp, { once: true, capture: true });
  reclaimCleanup = () => window.removeEventListener("pointerup", onPointerUp, true);
  if (typeof window.requestAnimationFrame === "function") window.requestAnimationFrame(() => put(true));
  window.setTimeout(() => put(true), 0);
}
