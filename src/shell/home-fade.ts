/**
 * Home paints its page again on every pick, so a new row carried the picked
 * fill from its first frame and the old one lost it at once. Survey's rows
 * fade between the two over the state time (hub.css .documents-ledger-row,
 * KAL-988). This remembers the fills before a paint and eases each row that
 * changed from the old fill to the new one after it. The paint itself is
 * untouched: the row's own fill is what stays once the fade ends.
 */

const PARTS: readonly (readonly [selector: string, key: string])[] = [
  [".home-row-main[data-home-pick]", "data-home-pick"],
  [".home-row-main[data-home-archive-pick]", "data-home-archive-pick"],
  [".home-tile[data-home-doc]", "data-home-doc"],
  [".home-nav-row[data-home-view]", "data-home-view"],
  [".home-nav-item[data-home-docs-view]", "data-home-docs-view"],
  ["[data-home-label-pick]", "data-home-label-pick"],
  [".home-list-row[data-home-project]", "data-home-project"],
  ["[data-home-template-pick]", "data-home-template-pick"],
  ["[data-library-category]", "data-library-category"],
  [".home-check[data-home-check] > .home-check-box", "data-home-check"],
];

type Fills = Map<string, string>;

/**
 * Only what he can see fades. A row's tick box is hidden until Select mode, and the browser works out a hidden
 * element's fill from nothing on every ask: 1,000 documents made one click take 13 seconds.
 */
function onScreen(el: HTMLElement): boolean {
  // The row first: asking for the box of a part of a row the browser left out (home.css content-visibility) lays that row out.
  const row = el.closest("[data-home-doc], [data-home-archived]")?.getBoundingClientRect();
  if (row && (row.bottom <= 0 || row.top >= window.innerHeight)) return false;
  const box = el.getClientRects()[0];
  return box !== undefined && box.bottom > 0 && box.top < window.innerHeight;
}

function read(root: ParentNode): Map<string, { el: HTMLElement; fill: string }> {
  const found = new Map<string, { el: HTMLElement; fill: string }>();
  for (const [selector, key] of PARTS) {
    for (const el of root.querySelectorAll<HTMLElement>(selector)) {
      const id = el.getAttribute(key) ?? el.closest(`[${key}]`)?.getAttribute(key);
      if (id === null || id === undefined || !onScreen(el)) continue;
      found.set(`${selector}|${id}`, { el, fill: getComputedStyle(el).backgroundColor });
    }
  }
  return found;
}

/** The fills of Home's rows now; null when Home is not on screen. */
export function homeFills(): Fills | null {
  if (!document.querySelector(".home-shell") || typeof Element.prototype.animate !== "function") return null;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return null;
  return new Map([...read(document)].map(([key, { fill }]) => [key, fill]));
}

/** After the paint: a row whose fill changed eases to its new one. A row that is new on the page does not. */
export function fadeHomeFills(before: Fills | null): void {
  if (!before || !document.querySelector(".home-shell")) return;
  for (const [key, { el, fill }] of read(document)) {
    const from = before.get(key);
    if (from === undefined || from === fill) continue;
    el.animate([{ backgroundColor: from }, { backgroundColor: fill }], { duration: 150, easing: "cubic-bezier(0.33, 1, 0.68, 1)" });
  }
}
