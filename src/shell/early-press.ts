/**
 * A press on a rail, a tab or Home's side list in the moments before the app is up. The first
 * frame draws them (public/rail-paint.js), so they look ready, but nothing answered: the press
 * was thrown away. boot-page.js keeps the last one, and the real thing in that spot gets it as
 * soon as it stands. Only what opens or shows something: never a close, a delete or a file.
 */
type EarlyPress = { readonly x: number; readonly y: number; readonly wide: number; readonly high: number; readonly at: number };

const HOME_ROWS = ".home-side .home-nav-row, .home-side .home-nav-fold-toggle";
/** These need the job that is still opening. */
const ONCE_UP = ".icon-rail .rail-btn, [data-top-bar] .app-tab-open, [data-top-bar] [data-app-tab-home]";
/** After this long he has moved on. */
const KEPT_MS = 20_000;

type Holder = { plotEarlyPress?: EarlyPress | null };

/** What stands at the spot now and may take the press. */
function takerOf(press: EarlyPress): HTMLElement | null {
  const found = document.elementFromPoint(press.x, press.y);
  // While a job reopens Home may stand behind the drawing: his press was for the job's own rail.
  const home = document.documentElement.dataset.bootPage === "doc" ? null : found?.closest<HTMLElement>(HOME_ROWS);
  if (home) return home;
  return document.documentElement.dataset.booted === "true" ? found?.closest<HTMLElement>(ONCE_UP) ?? null : null;
}

export function giveEarlyPress(): void {
  const holder = globalThis as Holder;
  const look = (): void => {
    const press = holder.plotEarlyPress;
    const booted = document.documentElement.dataset.booted === "true";
    if (press) {
      const moved = press.wide !== window.innerWidth || press.high !== window.innerHeight;
      const taker = moved || Date.now() - press.at > KEPT_MS ? null : takerOf(press);
      if (taker) {
        holder.plotEarlyPress = null;
        // Already the one on show: a press on it does nothing by hand either.
        if (taker.getAttribute("aria-current") !== "page" && taker.closest(".app-tab")?.getAttribute("aria-current") !== "page") taker.click();
      }
    }
    if (booted) {
      holder.plotEarlyPress = null;
      return;
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
