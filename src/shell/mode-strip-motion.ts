import { afterGrow } from "./command-line.ts";

/**
 * The mode strip (src/sheet/edit-mode.ts) drops down out of the Sheet tab card
 * when a mode starts and folds back up when it ends, the way search grows out
 * of the dock. The whole app repaints often while a mode is on, so this runs
 * after every paint (`applyChromeState`) and moves only on the start and the
 * end: the first paint with a strip plays the drop; the first paint without
 * one puts a copy of the old strip (no hooks, not focusable) back under the
 * card and folds it away. A switch between modes (Viewport to Move plan)
 * keeps the strip still. Both happen inside the one card that clips the tabs
 * and the strip to its round corners, so no corner ever shows a notch.
 *
 * How it stays seamless (Isaiah, 2026-10-06: "no visual distinction ... it
 * should just merge"): the outer shape is one element, the tab card. Its
 * border-radius never changes; only its height moves, because the strip
 * inside it grows from 0 to a row. The strip draws no corners, border or
 * shadow of its own: its blue sits inside the card's clip, so the blue's
 * bottom corners are the card's corners at every frame. The card's width
 * moves on the same curve, out from the resting width (--tabs-rest) to the
 * strip's whole line (--strip-need) and back, so the last frame of a close is
 * the resting card, pixel for pixel, and so is the first frame of an open.
 * The dock search row works the same way (chrome.css .dock-search-host): one
 * shape paints the white and the corners, and its divider fades with the
 * height. Check: scripts/tab-card-smooth-look.mjs steps both 10 frames each
 * way at 4x and diffs the end frames against the resting shapes (0 px).
 */

let shown: { html: string; need: number; rest: number; tabs: string } | null = null;

/**
 * The strip's whole line at its natural width: its name, the line, the tools
 * and Done, with the gaps and padding between them. The line itself is
 * measured by its scrollWidth, which counts the words its "…" hides.
 */
function stripNeed(strip: HTMLElement): number {
  const style = getComputedStyle(strip);
  const kids = [...strip.children] as HTMLElement[];
  const gap = Number.parseFloat(style.columnGap) || 0;
  const pad = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0);
  const sum = kids.reduce((total, kid) => total + Math.max(kid.scrollWidth, kid.getBoundingClientRect().width), 0);
  return Math.ceil(pad + sum + gap * Math.max(0, kids.length - 1));
}

/** The card's two widths, on the tabs host the CSS reads them from (edit-mode.css). */
function setWidths(host: HTMLElement | null, need: number, rest: number): void {
  host?.style.setProperty("--strip-need", `${need}px`);
  host?.style.setProperty("--tabs-rest", `${rest}px`);
}

function calmMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function animateModeStrip(frame: HTMLElement): void {
  const strip = frame.querySelector<HTMLElement>("[data-sheet-tab-card] > .mode-strip[data-edit-crumbs]");
  const calm = calmMotion();
  if (strip) {
    // The resting card is as wide as its row of tabs; the strip may need more.
    const rail = strip.parentElement?.querySelector<HTMLElement>(":scope > [data-sheet-tab-rail]");
    // Nothing on the strip or the tabs changed (a pick, a drag): measuring
    // again only forced a layout, 20 ms of every patch in Viewport mode.
    const html = strip.outerHTML.replace(" is-opening", "");
    const tabs = rail?.textContent ?? "";
    if (shown && shown.html === html && shown.tabs === tabs) {
      // A paint of the tabs drops their inline widths: arming a tool shut the card to its tabs and cut Done off.
      const host = strip.closest<HTMLElement>(".sheet-tabs");
      if (host && host.style.getPropertyValue("--strip-need") === "") setWidths(host, shown.need, shown.rest);
      return;
    }
    const rest = rail?.getBoundingClientRect().width ?? 0;
    const need = stripNeed(strip);
    setWidths(strip.closest<HTMLElement>(".sheet-tabs"), need, rest);
    // The last mode's copy still folding (the first click of a double-click from the
    // Viewport into the title block left the Viewport): this is a switch between modes,
    // so the strip stays still. Folding one while the next dropped showed both, stacked.
    const folding = strip.parentElement?.querySelector<HTMLElement>(":scope > .mode-strip.is-ghost");
    if (folding) {
      folding.remove();
      shown = { html, need, rest, tabs };
      return;
    }
    if (!shown && !calm) {
      strip.classList.add("is-opening");
      afterGrow(strip, () => strip.classList.remove("is-opening"));
    }
    shown = { html, need, rest, tabs };
    return;
  }
  const was = shown;
  shown = null;
  const card = frame.querySelector<HTMLElement>("[data-sheet-tab-card]");
  if (!was || calm || !card || card.getClientRects().length === 0) return;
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
  // The card narrows back to its resting width as the copy folds (edit-mode.css tabs-narrow).
  const rail = card.querySelector<HTMLElement>(":scope > [data-sheet-tab-rail]");
  setWidths(card.closest<HTMLElement>(".sheet-tabs"), was.need, rail?.getBoundingClientRect().width ?? was.rest);
  card.append(ghost);
  afterGrow(ghost, () => ghost.remove());
}
