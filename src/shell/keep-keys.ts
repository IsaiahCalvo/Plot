/**
 * A control pressed with the keys keeps them through the paint that rebuilds it.
 * The paint drops the old button and hands the keys to the desk, so a second
 * Enter or Space went to the plan, not to the toggle he was on (keys-only walk,
 * fault 51). For a second and a half after the press: while the keys sit on the desk or
 * on nothing, they go back to the control. Once he moves them, this lets go.
 */
export function keepKeysOn(selector: string, frames = 90): void {
  if (typeof requestAnimationFrame !== "function") return;
  watch(selector, frames, untilHeActs());
}

/** A token that turns off at his next key or press: from then on the keys are his to place. */
export function untilHeActs(): { on: boolean } {
  const token = { on: true };
  // The key or press being handled now made this watch; it is not his next one.
  const making = window.event;
  const stop = (event: Event): void => {
    if (event === making) return;
    token.on = false;
    window.removeEventListener("keydown", stop, true);
    window.removeEventListener("pointerdown", stop, true);
  };
  // Listening at once, not from a timer: the browser hands a waiting key to the page ahead of a
  // waiting timer, so Esc pressed straight after the key that opened a panel slipped past the watch.
  window.addEventListener("keydown", stop, true);
  window.addEventListener("pointerdown", stop, true);
  return token;
}

function watch(selector: string, frames: number, token: { on: boolean }): void {
  requestAnimationFrame(() => {
    if (!token.on) return;
    const control = document.querySelector<HTMLElement>(selector);
    const active = document.activeElement;
    // The save answers with a second paint some frames on: keep watching while the keys are on the control.
    if (control && active === control) {
      if (frames > 0) watch(selector, frames - 1, token);
      return;
    }
    const lost = !(active instanceof HTMLElement) || active === document.body || !active.isConnected || active.matches("[data-desk]") || active.getClientRects().length === 0;
    if (!lost) return;
    control?.focus({ preventScroll: true });
    if (frames > 0) watch(selector, frames - 1, token);
  });
}
