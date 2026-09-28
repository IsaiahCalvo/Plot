/**
 * Rayon's dock is as wide as its groups. When the canvas between the panels is
 * narrower than that (a small window, or a wide left panel such as Libraries),
 * each group folds to its lead face plus caret menu, the same fold `.is-narrow`
 * gives the 768–1023 frame. This measures the real space rather than the window,
 * so the dock never runs past its own edge.
 */
import { clampFlyouts } from "../sheet/chrome-ui.ts";

let queued = false;

function fitDock(): void {
  queued = false;
  const dock = document.querySelector<HTMLElement>("[data-dock]");
  if (!dock) {
    return;
  }
  dock.classList.remove("is-fold");
  if (dock.scrollWidth > dock.clientWidth + 1) {
    dock.classList.add("is-fold");
  }
  // Folding moves the carets, so an open group menu is re-clamped after it.
  clampFlyouts(dock);
}

function queueFit(): void {
  if (!queued) {
    queued = true;
    requestAnimationFrame(fitDock);
  }
}

export function installDockFit(): void {
  new MutationObserver(queueFit).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", queueFit);
  queueFit();
}
