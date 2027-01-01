/**
 * Panels keep their scroll across a repaint (flash hunt, 2026-10-21). A paint
 * that rebuilt a list (a Sheet of another kind, a menu opening, a tool armed)
 * made every element new, so a list scrolled halfway down jumped to its top
 * under the pointer: press C01 low in the Sheets list and the list leapt up.
 * Browsers keep scroll only on the same element; morphdom and idiomorph keep
 * it by keeping the element. Here the new element is found again by its path
 * of tags and classes from the paint root, and handed the old offsets.
 *
 * Only elements he scrolled are tracked (one capture listener), so a paint per
 * drag frame reads nothing it does not need. The desk keeps its own camera.
 */

import { muteNextScroll } from "./scroll-area.ts";

const scrolled = new Set<Element>();
let listening = false;

function listen(): void {
  if (listening || typeof document === "undefined") return;
  listening = true;
  document.addEventListener(
    "scroll",
    (event) => {
      if (event.target instanceof Element) scrolled.add(event.target);
    },
    { capture: true, passive: true },
  );
}

function step(el: Element): string {
  const parent = el.parentElement;
  const own = `${el.tagName}.${[...el.classList].sort().join(".")}`;
  if (!parent) return own;
  let index = 0;
  for (const sibling of parent.children) {
    if (sibling === el) break;
    if (`${sibling.tagName}.${[...sibling.classList].sort().join(".")}` === own) index += 1;
  }
  return `${own}:${index}`;
}

/** The element's path under `root`, or null when it is not inside it. */
export function pathOf(root: Element, el: Element): string[] | null {
  const steps: string[] = [];
  for (let node: Element | null = el; node && node !== root; node = node.parentElement) {
    steps.push(step(node));
    if (node.parentElement === null) return null;
  }
  return steps.reverse();
}

export function find(root: Element, path: readonly string[]): Element | null {
  let node: Element | null = root;
  for (const want of path) {
    node = [...(node?.children ?? [])].find((child) => step(child) === want) ?? null;
    if (!node) return null;
  }
  return node;
}

/** Offsets read before anything on the page changed (`noteScroll`), for the paint that follows in the same handler. */
let noted: Map<Element, { top: number; left: number }> | null = null;

/**
 * Called first thing as he lets go of a drag, while the page is still laid out: the drop then changes the page and paints
 * it, and reading a scrolled panel in between laid the whole page out once more (12 ms of each drop). Good for that one
 * handler only.
 */
export function noteScroll(): void {
  if (scrolled.size === 0) return;
  noted = new Map([...scrolled].filter((el) => el.isConnected).map((el) => [el, { top: el.scrollTop, left: el.scrollLeft }]));
  queueMicrotask(() => {
    noted = null;
  });
}

const ROWS = "[data-home-doc], [data-home-archived]";
const rowId = (row: Element): string => row.getAttribute("data-home-doc") ?? row.getAttribute("data-home-archived") ?? "";
type Read = { readonly ids: readonly string[]; readonly id: string; readonly top: number };

/** The file at the middle of a list on Home, and the order the list is in: what he is reading. */
function readingAt(list: Element): Read | null {
  if (!list.closest(".home-shell")) return null;
  const rows = [...list.querySelectorAll(ROWS)];
  if (rows.length === 0) return null;
  const box = list.getBoundingClientRect();
  const middle = box.top + box.height / 2;
  // The rows stand one under the other (tiles: line by line), so halve the way there.
  let low = 0;
  let high = rows.length - 1;
  while (low < high) {
    const at = (low + high) >> 1;
    if (rows[at]!.getBoundingClientRect().bottom >= middle) high = at;
    else low = at + 1;
  }
  return { ids: rows.map(rowId), id: rowId(rows[low]!), top: rows[low]!.getBoundingClientRect().top - box.top };
}

/** True when the files both lists hold stand in the same order: some came or went, nothing was sorted anew. */
export function sameOrder(before: readonly string[], after: readonly string[]): boolean {
  const now = new Map(after.map((id, at) => [id, at]));
  let last = -1;
  for (const id of before) {
    const at = now.get(id);
    if (at === undefined) continue;
    if (at < last) return false;
    last = at;
  }
  return true;
}

/** A file came in or went above the one he reads: the list goes with it, so the one he reads stays where it is (KAL-1016). */
function stayAt(list: Element, was: Read): void {
  const rows = [...list.querySelectorAll(ROWS)];
  const ids = rows.map(rowId);
  if (ids.length === was.ids.length && ids.every((id, at) => id === was.ids[at])) return;
  const row = rows[ids.indexOf(was.id)];
  if (!row || !sameOrder(was.ids, ids)) return;
  const off = row.getBoundingClientRect().top - list.getBoundingClientRect().top - was.top;
  if (Math.abs(off) >= 1) list.scrollTop += off;
}

/** Which of Home's lists this is: another project, view or filter starts at its top. */
function placeOf(el: Element): string {
  const names: string[] = [];
  for (let at = el.closest("[data-home-place]"); at; at = at.parentElement?.closest("[data-home-place]") ?? null) names.push(at.getAttribute("data-home-place")!);
  return names.join(" ");
}

/** Read the scrolled panels under `root` before a paint; the returned call puts each scroll back on its new element. */
export function keepScroll(root: Element): () => void {
  listen();
  const kept: { path: string[]; top: number; left: number; el: Element; place: string; reading: Read | null }[] = [];
  for (const el of scrolled) {
    if (!el.isConnected) {
      scrolled.delete(el);
      continue;
    }
    // The desk keeps its own camera. Home stands in a desk too, an empty one, and its lists are kept.
    if (el.closest('[data-desk]:not([data-desk="empty"])')) continue;
    const { top, left } = noted?.get(el) ?? { top: el.scrollTop, left: el.scrollLeft };
    if (top === 0 && left === 0) continue;
    const path = pathOf(root, el);
    if (path) kept.push({ path, top, left, el, place: placeOf(el), reading: top > 0 ? readingAt(el) : null });
  }
  if (kept.length === 0) return () => {};
  return () => {
    for (const item of kept) {
      if (item.el.isConnected) continue;
      const now = find(root, item.path);
      if (!now || placeOf(now) !== item.place) continue;
      if (now.scrollTop === item.top && now.scrollLeft === item.left) continue;
      muteNextScroll(now);
      now.scrollTop = item.top;
      now.scrollLeft = item.left;
      if (item.reading) stayAt(now, item.reading);
      scrolled.add(now);
    }
  };
}
