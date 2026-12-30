import { ghostOf, reducedMotion } from "./dialog-fade.ts";
import { standPanelOnBars } from "./dock-fit.ts";
import { motionMs } from "./motion-time.ts";
import { beforeSlotPatch } from "./paint-slots.ts";

/**
 * The command bar fades in above the dock and out again (KAL-864). The dock
 * itself stays put, as Survey's tool bar does under a tool's settings
 * (KAL-989). Both share the "dock" slot (tool-bar.ts), so the patch that draws
 * them is the one place to see it: a command bar that goes stays as a still
 * copy over the spot it held, fading and sinking 4px, and a new one fades in
 * and rises 4px, both on --motion-panel. Neither changes size, and the copy
 * takes no clicks and no keys.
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
type Shown = { readonly rect: DOMRect; readonly panelWas: DOMRect | null };

/** The left panel when it stands over the desk (chrome.css, 768 to 1279); its foot stands on the bar. */
function overlaidPanel(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".is-medium .left-panel:not([hidden]), .is-narrow .left-panel:not([hidden])");
}

function rectAsShown(slot: HTMLElement, old: HTMLElement, from: BarKind): Shown {
  const shows = slot.dataset.slotShows;
  const stale = shows !== undefined && (shows === "command") !== (from === "command");
  if (stale) slot.dataset.slotShows = from;
  const rect = old.getBoundingClientRect();
  // The overlaid panel's foot, read in the same old state.
  const panelWas = overlaidPanel()?.getBoundingClientRect() ?? null;
  if (stale) slot.dataset.slotShows = shows;
  return { rect, panelWas };
}

/** The glide under way: its clip, the shade's squash, and the shade itself. */
let footGlide: { readonly stop: () => void } | null = null;

/**
 * The panel's shadow and rim for the glide (chrome.css `.panel-foot-shade`).
 * The clip that eases the foot keeps the panel's round corners, but it cuts
 * off everything drawn outside the box, the shadow and the 1px rim with it,
 * so a plain box of the panel's corner and shadow stands under it and follows
 * the foot by a squash from the top. It takes no clicks and is gone at the end.
 */
function footShade(panel: HTMLElement, height: number): HTMLElement {
  const shade = document.createElement("div");
  shade.className = "panel-foot-shade";
  shade.setAttribute("aria-hidden", "true");
  // Not the app's own chrome: a paint while it glides lines the screen up without it (sheet-paint.ts).
  shade.setAttribute("data-paint-kept", "");
  shade.style.left = `${panel.offsetLeft}px`;
  shade.style.top = `${panel.offsetTop}px`;
  shade.style.width = `${panel.offsetWidth}px`;
  shade.style.height = `${height}px`;
  const z = getComputedStyle(panel).zIndex;
  if (z && z !== "auto") shade.style.zIndex = z;
  panel.before(shade);
  return shade;
}

/**
 * The overlaid left panel's foot moves 48px when the command bar takes the
 * dock's place, and back on Done. Its box takes the new place at once; a clip
 * on its bottom edge, with the panel's own round corners, eases from the old
 * foot to the new one on --motion-panel, in step with the cross-fade, and the
 * shade under it (above) carries the shadow along. Growing, the new rows are
 * uncovered; shrinking, the panel keeps its old box under the clip and takes
 * the new one at the end. Clip and transform only: nothing is laid out again
 * during the glide.
 */
export function glidePanelFoot(panel: HTMLElement, was: DOMRect, ms: number): void {
  footGlide?.stop();
  footGlide = null;
  const now = panel.getBoundingClientRect();
  const d = was.bottom - now.bottom;
  if (ms <= 0 || typeof panel.animate !== "function" || Math.abs(d) < 1 || now.height <= 0) return;
  const look = getComputedStyle(panel);
  const ease = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || "cubic-bezier(0.33, 1, 0.68, 1)";
  const round = parseFloat(look.borderBottomLeftRadius) || 0;
  const cut = (px: number): string => `inset(0px 0px ${px}px 0px round ${round}px)`;
  const timing: KeyframeAnimationOptions = { duration: ms, easing: ease, fill: "forwards" };
  const keep = panel.style.bottom;
  let box = now.height;
  if (d > 0) {
    const heldBottom = parseFloat(look.bottom) - d;
    if (!Number.isFinite(heldBottom)) return;
    panel.style.bottom = `${heldBottom}px`;
    box = now.height + d;
  }
  const from = (d > 0 ? box : was.bottom - now.top) / box;
  const to = (d > 0 ? now.height : box) / box;
  const shade = footShade(panel, box);
  const squash = shade.animate([{ transform: `scaleY(${from})` }, { transform: `scaleY(${to})` }], timing);
  const glide = panel.animate(d > 0 ? [{ clipPath: cut(0) }, { clipPath: cut(d) }] : [{ clipPath: cut(-d) }, { clipPath: cut(0) }], timing);
  const stop = (): void => {
    panel.style.bottom = keep;
    glide.cancel();
    squash.cancel();
    shade.remove();
    if (footGlide === entry) footGlide = null;
  };
  const entry = { stop };
  footGlide = entry;
  glide.finished.then(stop, stop);
}

/** A bar's swap seen: the old one's copy fades out, the new one fades in, and the panel's foot follows. */
function swapSeen(parent: HTMLElement, old: HTMLElement, from: BarKind, shown: Shown): void {
  const now = barIn(parent);
  const to = barKind(now);
  if (!now || !to) return;
  const elapsed = swapping ? performance.now() - swapping.start : Infinity;
  if (!crossFades(from, to)) {
    // Redrawn mid-fade (a typed distance, a mode picked): the new copy carries on from there.
    if (to === "command" && swapping && swapping.to === to && elapsed < swapping.ms) fadeIn(now, elapsed);
    return;
  }
  if (from === "command" && shown.rect.width > 0 && shown.rect.height > 0) leaveCopy(old, shown.rect, parent);
  if (to === "command") fadeIn(now, 0);
  swapping = { to, start: performance.now(), ms: motionMs("--motion-panel") };
  // A whole paint built the panel anew: the one on screen now is the one to glide.
  const panel = overlaidPanel();
  if (panel) standPanelOnBars();
  if (panel && shown.panelWas) glidePanelFoot(panel, shown.panelWas, swapping.ms);
}

function swapWatched(slot: Element | null): { readonly old: HTMLElement; readonly from: BarKind; readonly shown: Shown } | null {
  if (!(slot instanceof HTMLElement) || reducedMotion() || slot.closest(".is-phone")) return null;
  const old = barIn(slot);
  const from = barKind(old);
  if (!old || !from) return null;
  return { old, from, shown: rectAsShown(slot, old, from) };
}

/**
 * Done goes back to Select by a whole paint (main.ts: the mode flip finds no
 * patch), which builds the dock's slot anew, so no slot patch sees the swap:
 * the bar and the panel's foot snapped back in one frame. main.ts calls this
 * just before such a paint, and the function it gives back just after.
 */
export function aroundWholePaint(app: ParentNode): () => void {
  const watched = swapWatched(app.querySelector("[data-dock-slot]"));
  if (!watched) return () => undefined;
  return () => {
    const parent = app.querySelector<HTMLElement>("[data-dock-slot]");
    if (parent) swapSeen(parent, watched.old, watched.from, watched.shown);
  };
}

/** What dock-fit.ts puts on the dock to fit its room. */
const FOLDS = ["is-fold", "is-snug", "is-wrap", "is-tall"] as const;

let bound = false;

/** Called once from `main.ts`. */
export function bindDockSwap(): void {
  if (bound) return;
  bound = true;
  beforeSlotPatch("dock", (parent) => {
    const had = (parent as Element).querySelector(":scope > [data-dock]");
    const fold = FOLDS.filter((name) => had?.classList.contains(name));
    const watched = swapWatched(parent as Element);
    return () => {
      // The new dock starts as folded as the one it takes the place of, so fitting it changes nothing.
      (parent as Element).querySelector(":scope > [data-dock]")?.classList.add(...fold);
      if (watched) swapSeen(parent as HTMLElement, watched.old, watched.from, watched.shown);
    };
  });
}
