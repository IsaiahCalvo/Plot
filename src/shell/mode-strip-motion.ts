import { afterGrow } from "./command-line.ts";

/**
 * The mode strip (src/sheet/edit-mode.ts) drops down out of the Sheet tab card
 * when a mode starts and folds back up when it ends, the way search grows out
 * of the dock. The whole app repaints often while a mode is on, so this runs
 * after every paint (`applyChromeState`) and moves only on the start and the
 * end: the first paint with a strip plays the drop; the first paint without
 * one puts a copy of the old strip (no hooks, not focusable) back under the
 * card and folds it away. A switch between modes (Viewport to Move plan)
 * keeps the strip still.
 */

let shown: { html: string; width: number } | null = null;

function calmMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function animateModeStrip(frame: HTMLElement): void {
  const strip = frame.querySelector<HTMLElement>("[data-sheet-tabs-host] > .mode-strip[data-edit-crumbs]");
  const calm = calmMotion();
  if (strip) {
    if (!shown && !calm) {
      strip.classList.add("is-opening");
      afterGrow(strip, () => strip.classList.remove("is-opening"));
    }
    shown = { html: strip.outerHTML.replace(" is-opening", ""), width: strip.getBoundingClientRect().width };
    return;
  }
  const was = shown;
  shown = null;
  const host = frame.querySelector<HTMLElement>("[data-sheet-tabs-host]");
  if (!was || calm || !host || host.getClientRects().length === 0) return;
  const holder = document.createElement("div");
  holder.innerHTML = was.html;
  const ghost = holder.firstElementChild as HTMLElement | null;
  if (!ghost) return;
  for (const node of [ghost, ...ghost.querySelectorAll<HTMLElement>("*")]) {
    for (const name of node.getAttributeNames()) {
      if (name.startsWith("data-") || name === "role" || name === "aria-label") node.removeAttribute(name);
    }
  }
  ghost.classList.add("is-ghost", "is-closing");
  ghost.setAttribute("aria-hidden", "true");
  ghost.setAttribute("inert", "");
  ghost.style.width = `${was.width}px`;
  host.append(ghost);
  afterGrow(ghost, () => ghost.remove());
}
