import { ghostOf, reducedMotion } from "./dialog-fade.ts";
import { motionMs } from "./motion-time.ts";
import { beforeSlotPatch } from "./paint-slots.ts";

/**
 * The dock and the command bar that takes its place cross-fade (KAL-864). Arming
 * a tool swapped the 2 x 2 dock for the command cards in one frame, and Done
 * swapped them back. Both share the "dock" slot (tool-bar.ts), so the patch
 * that swaps them is the one place to see it: the bar that goes stays as a
 * still copy over the spot it held, fading and sinking 4px, while the new one
 * fades in and rises 4px, both on --motion-panel. Neither changes size, and
 * the copy takes no clicks and no keys.
 */

export type BarKind = "dock" | "command";

/** Search's strip rides on the dock (command-line.ts plays its own grow), so it counts as the dock. */
export function barKind(el: Element | null): BarKind | null {
  if (!el) return null;
  if (el.matches(".dock, .dock-search-host")) return "dock";
  if (el.matches(".command-stack")) return "command";
  return null;
}

/** Only a real swap fades: a tool switched inside the command bar, or a pressed dock button, does not. */
export function crossFades(from: BarKind | null, to: BarKind | null): boolean {
  return from !== null && to !== null && from !== to;
}

function barIn(slot: Node): HTMLElement | null {
  for (const node of slot.childNodes) {
    if (node instanceof HTMLElement && !node.classList.contains("is-swap-leaving") && barKind(node)) return node;
  }
  return null;
}

/** The swap under way: a patch that redraws the new bar inside it picks its fade up where it was. */
let swapping: { readonly to: BarKind; readonly start: number; readonly ms: number } | null = null;

function fadeIn(bar: HTMLElement, at: number): void {
  bar.classList.add("is-swap-entering");
  if (at > 0) bar.style.animationDelay = `-${Math.round(at)}ms`;
  const done = (): void => {
    bar.classList.remove("is-swap-entering");
    bar.style.removeProperty("animation-delay");
  };
  bar.addEventListener("animationend", (event) => event.target === bar && done(), { once: true });
  window.setTimeout(done, 400);
}

function leaveCopy(old: HTMLElement, rect: DOMRect, slot: HTMLElement): void {
  const ghost = ghostOf(old);
  ghost.classList.remove("is-leaving", "is-swap-entering");
  ghost.classList.add("is-swap-leaving");
  ghost.style.removeProperty("animation-delay");
  // Not the app's own chrome: a paint while it fades lines the screen up without it (sheet-paint.ts).
  ghost.setAttribute("data-paint-kept", "");
  // Fixed, not absolute: the slot and the region round it resize for the new
  // bar after this patch (the command bar's min width), which moved an
  // absolute copy 150px off the spot it left.
  ghost.style.position = "fixed";
  ghost.style.left = "0px";
  ghost.style.top = "0px";
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  slot.append(ghost);
  // Whatever box the copy is placed against, put it back on the spot the bar held.
  const at = ghost.getBoundingClientRect();
  ghost.style.left = `${rect.left - at.left}px`;
  ghost.style.top = `${rect.top - at.top}px`;
  const done = (): void => ghost.remove();
  ghost.addEventListener("animationend", (event) => event.target === ghost && done());
  window.setTimeout(done, 400);
}

/**
 * Where the old bar stood on screen. The slot's `data-slot-shows` is written
 * before its markup is swapped, and the command bar's width reads it
 * (chrome.css), so it is put back for the one read: the copy of the command
 * bar was 278px wide, not 578.
 */
function rectAsShown(slot: HTMLElement, old: HTMLElement, from: BarKind): { rect: DOMRect; panel: HTMLElement | null; panelWas: DOMRect | null } {
  const shows = slot.dataset.slotShows;
  const stale = shows !== undefined && (shows === "command") !== (from === "command");
  if (stale) slot.dataset.slotShows = from;
  const rect = old.getBoundingClientRect();
  // The overlaid left panel's foot stands on the bar (chrome.css, 768 to 1279), read in the same old state.
  const panel = document.querySelector<HTMLElement>(".is-medium .left-panel, .is-narrow .left-panel");
  const panelWas = panel ? panel.getBoundingClientRect() : null;
  if (stale) slot.dataset.slotShows = shows;
  return { rect, panel, panelWas };
}

/** Room round the panel the clip leaves open, so its shadow is never cut. */
const SHADOW_ROOM = 40;
let footGlide: Animation | null = null;

/**
 * The overlaid left panel's foot moves 48px when the command bar takes the
 * dock's place, and back after. Its box takes the new place at once; a clip on
 * its bottom edge eases from the old foot to the new one on --motion-panel, in
 * step with the cross-fade. Growing, the new rows are uncovered; shrinking, the
 * panel keeps its old box under the clip and takes the new one at the end.
 * Clip and opacity only: nothing is laid out again during the glide.
 */
export function glidePanelFoot(panel: HTMLElement, was: DOMRect, ms: number): void {
  if (footGlide) {
    footGlide.cancel();
    footGlide = null;
  }
  const now = panel.getBoundingClientRect();
  const d = was.bottom - now.bottom;
  if (ms <= 0 || typeof panel.animate !== "function" || Math.abs(d) < 1 || now.height <= 0) return;
  const ease = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || "cubic-bezier(0.33, 1, 0.68, 1)";
  const open = `inset(-${SHADOW_ROOM}px -${SHADOW_ROOM}px -${SHADOW_ROOM}px -${SHADOW_ROOM}px)`;
  const cut = (px: number): string => `inset(-${SHADOW_ROOM}px -${SHADOW_ROOM}px ${px}px -${SHADOW_ROOM}px)`;
  if (d < 0) {
    footGlide = panel.animate([{ clipPath: cut(-d) }, { clipPath: open }], { duration: ms, easing: ease });
    return;
  }
  const keep = panel.style.bottom;
  const heldBottom = parseFloat(getComputedStyle(panel).bottom) - d;
  if (!Number.isFinite(heldBottom)) return;
  panel.style.bottom = `${heldBottom}px`;
  const glide = panel.animate([{ clipPath: open }, { clipPath: cut(d) }], { duration: ms, easing: ease, fill: "forwards" });
  footGlide = glide;
  const land = (): void => {
    panel.style.bottom = keep;
    glide.cancel();
    if (footGlide === glide) footGlide = null;
  };
  glide.finished.then(land, () => {
    panel.style.bottom = keep;
  });
}

let bound = false;

/** Called once from `main.ts`. */
export function bindDockSwap(): void {
  if (bound) return;
  bound = true;
  beforeSlotPatch("dock", (parent) => {
    if (!(parent instanceof HTMLElement) || reducedMotion() || parent.closest(".is-phone")) return null;
    const old = barIn(parent);
    const from = barKind(old);
    if (!old || !from) return null;
    const { rect, panel, panelWas } = rectAsShown(parent, old, from);
    return () => {
      const now = barIn(parent);
      const to = barKind(now);
      if (!now || !to) return;
      const elapsed = swapping ? performance.now() - swapping.start : Infinity;
      if (!crossFades(from, to)) {
        // Redrawn mid-fade (a typed distance, a mode picked): the new copy carries on from there.
        if (swapping && swapping.to === to && elapsed < swapping.ms) fadeIn(now, elapsed);
        return;
      }
      if (rect.width > 0 && rect.height > 0) leaveCopy(old, rect, parent);
      fadeIn(now, 0);
      swapping = { to, start: performance.now(), ms: motionMs("--motion-panel") };
      if (panel && panelWas) glidePanelFoot(panel, panelWas, swapping.ms);
    };
  });
}
