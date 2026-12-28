import { moreHtml } from "./rail-more.ts";

/**
 * The right rail never scrolls (right-rail redesign, 2026-10-07). Each state
 * is laid out to fit a 1366 x 768 laptop. When it still does not fit (a
 * shorter window, a long description, every override showing), the sections
 * marked `data-spill` move into More, highest number first, until it fits.
 * They keep their own markup, so their fields work there the same way.
 *
 * The section he is working in stays put (KAL-1016): aiming a radio adds two
 * lines under Aim at, and the whole Coverage section he had just used went
 * into More. The other sections go first; if it still does not fit, the rail
 * scrolls until he picks something else.
 *
 * Runs after every paint of the rail, before the browser draws it. The phone
 * shows the rail as a sheet that slides up, so it is left alone there.
 */

function titleOf(section: Element): string {
  return section.querySelector(".pp-title span")?.textContent?.trim() ?? "";
}

function spillHost(selection: HTMLElement): HTMLElement | null {
  let host = selection.querySelector<HTMLElement>("[data-more-spill]");
  if (host) return host;
  const pop = selection.querySelector<HTMLElement>("[data-rail-more-pop] .pp-more-body");
  if (pop) {
    pop.insertAdjacentHTML("afterbegin", `<div data-more-spill></div>`);
    return pop.querySelector<HTMLElement>("[data-more-spill]");
  }
  selection.insertAdjacentHTML("beforeend", moreHtml("fit", "More", ["the rest"], `<div data-more-spill></div>`));
  return selection.querySelector<HTMLElement>("[data-more-spill]");
}

/** Adds the moved sections' names to the front of the More row's words. */
function nameSpilled(selection: HTMLElement, names: readonly string[]): void {
  const words = selection.querySelector<HTMLElement>("[data-rail-more] .pp-more-words");
  if (!words || names.length === 0) return;
  const was = (words.dataset.was ??= (words.textContent ?? "").replace(/^More\s*/, ""));
  const rest = was === "the rest" ? "" : `, ${was}`;
  words.innerHTML = `<b>More</b> ${names.join(", ")}${rest}`;
}

/** The section in use, and the pick it was used on. */
let inUse: { key: string; pick: string } | null = null;

function pickWords(): string {
  return document.querySelector("[data-panel-title]")?.textContent?.trim() ?? "";
}

/** Highest number first; among equals, the one lower in the rail. Never the one in use. */
export function nextToSpill<T extends { order: number; key: string }>(marked: readonly T[], held: string | null): T | null {
  return marked.filter((item) => item.key !== held).reduce<T | null>((best, item) => (best === null || item.order >= best.order ? item : best), null);
}

export function fitRail(): void {
  const body = document.querySelector<HTMLElement>("[data-props-body]");
  const selection = body?.querySelector<HTMLElement>("[data-selection-section]");
  if (!body || !selection || document.querySelector(".is-phone") || body.clientHeight === 0) return;
  const moved: string[] = [];
  const held = inUse && inUse.pick === pickWords() ? inUse.key : null;
  for (let guard = 0; guard < 12 && body.scrollHeight > body.clientHeight + 1; guard += 1) {
    const marked = [...selection.querySelectorAll<HTMLElement>(":scope > [data-spill]")];
    const next = nextToSpill(marked.map((item) => ({ item, order: Number(item.dataset.spill), key: item.dataset.ppSect ?? "" })), held)?.item;
    if (!next) break;
    const host = spillHost(selection);
    if (!host) break;
    host.append(next);
    moved.push(titleOf(next));
  }
  nameSpilled(selection, moved);
  body.dataset.spilled = String(selection.querySelectorAll("[data-more-spill] > [data-spill]").length);
}

/** Once: fit the rail whenever its contents or its height change. */
export function installRailFit(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || typeof MutationObserver === "undefined" || marks.__plotRailFit) return;
  marks.__plotRailFit = true;
  let busy = false;
  const run = (): void => {
    if (busy) return;
    busy = true;
    try {
      fitRail();
    } finally {
      busy = false;
    }
  };
  const using = (event: Event): void => {
    const from = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-selection-section] > [data-spill]") : null;
    if (from?.dataset.ppSect) inUse = { key: from.dataset.ppSect, pick: pickWords() };
  };
  document.addEventListener("pointerdown", using, true);
  document.addEventListener("focusin", using, true);
  // Only a change in the rail matters; a drag on the desk must not pay for a layout read.
  const inRail = (record: MutationRecord): boolean =>
    record.target instanceof Element &&
    (record.target.closest("[data-props-body]") !== null || [...record.addedNodes].some((node) => node instanceof Element && (node.matches("[data-props-body], .props-panel") || node.querySelector(".props-panel") !== null)));
  new MutationObserver((records) => {
    if (!busy && records.some(inRail)) run();
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", () => window.requestAnimationFrame(run));
}
