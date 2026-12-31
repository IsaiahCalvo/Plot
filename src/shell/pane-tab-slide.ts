import { holdTab } from "../vendor/survey-feel/mobile/tabSlide.js";
import { reducedMotion } from "./dialog-fade.ts";
import { motionMs } from "./motion-time.ts";

/**
 * A tab in a left panel's head (Blocks, Libraries, Typicals; Closets, Links; Keynotes, Annotations): the fill
 * glides to the pressed tab and what is under the head slides in from that side, as in Survey and Walkthru
 * (owner 2026-12-31, KAL-1064). The head stands still.
 */
const TAB = "[data-pane-tab], [data-stencil-tab]";
/** A longer list is not copied for the slide out: the copy would cost a frame. */
const MOST_NODES = 4000;

const openPane = (host: ParentNode): HTMLElement | null => host.querySelector<HTMLElement>("[data-left-pane]:not([hidden])");
const chosen = (pane: ParentNode): HTMLElement | undefined =>
  [...pane.querySelectorAll<HTMLElement>(TAB)].find((tab) => tab.getAttribute("aria-pressed") === "true" || tab.getAttribute("aria-selected") === "true");

/** What stands under the head: that is what slides. */
function underHead(pane: HTMLElement): HTMLElement[] {
  const holder = pane.querySelector<HTMLElement>(".panel-head")?.parentElement ?? pane;
  return [...holder.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !el.matches(".panel-head") && el.getClientRects().length > 0);
}

/** The chosen tab's fill, drawn once over the whole row and cut to the tab: the cut moves, so nothing is laid out. */
function glideFill(tab: HTMLElement, from: DOMRect): void {
  const row = tab.parentElement;
  if (!row) return;
  const box = row.getBoundingClientRect();
  const to = tab.getBoundingClientRect();
  const radius = getComputedStyle(tab).borderTopLeftRadius;
  const cut = (rect: DOMRect): string => `inset(0 ${box.right - rect.right}px 0 ${rect.left - box.left}px round ${radius})`;
  row.querySelector(":scope > .tab-fill")?.remove();
  const fill = document.createElement("span");
  fill.className = "tab-fill";
  fill.setAttribute("aria-hidden", "true");
  row.prepend(fill);
  const glide = fill.animate([{ clipPath: cut(from) }, { clipPath: cut(to) }], { duration: motionMs("--motion-panel"), easing: "cubic-bezier(0.33, 1, 0.68, 1)", fill: "forwards" });
  glide.finished.catch(() => undefined).then(() => fill.remove());
}

let sliding = false;

/** Runs `change`, the tab's own work, and slides from what was there to what is there now. */
export function slidePaneTab(change: () => void): void {
  // One tab's press can press another: the outer one slides for both.
  const host = sliding ? null : document.querySelector<HTMLElement>("[data-left-panel-host]:not([hidden])");
  const was = host && openPane(host);
  const wasTab = was && chosen(was);
  if (!host || !wasTab || reducedMotion() || host.closest(".is-phone")) {
    change();
    return;
  }
  const from = wasTab.getBoundingClientRect();
  const play = was.getElementsByTagName("*").length > MOST_NODES
    ? null
    : holdTab(was, (still) => {
        still.removeAttribute("data-left-pane");
        still.querySelector<HTMLElement>(".panel-head")?.style.setProperty("visibility", "hidden");
      });
  sliding = true;
  try {
    change();
  } finally {
    sliding = false;
  }
  const now = host.isConnected ? openPane(host) : null;
  const tab = now && chosen(now);
  if (!tab) return;
  const to = tab.getBoundingClientRect();
  const direction = Math.sign(Math.round(to.left - from.left));
  if (direction === 0) return;
  glideFill(tab, from);
  play?.(direction, underHead(now), null);
}
