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

/** Read the scrolled panels under `root` before a paint; the returned call puts each scroll back on its new element. */
export function keepScroll(root: Element): () => void {
  listen();
  const kept: { path: string[]; top: number; left: number; el: Element }[] = [];
  for (const el of scrolled) {
    if (!el.isConnected) {
      scrolled.delete(el);
      continue;
    }
    if ((el.scrollTop === 0 && el.scrollLeft === 0) || el.closest("[data-desk]")) continue;
    const path = pathOf(root, el);
    if (path) kept.push({ path, top: el.scrollTop, left: el.scrollLeft, el });
  }
  if (kept.length === 0) return () => {};
  return () => {
    for (const item of kept) {
      if (item.el.isConnected) continue;
      const now = find(root, item.path);
      if (!now) continue;
      if (now.scrollTop === item.top && now.scrollLeft === item.left) continue;
      muteNextScroll(now);
      now.scrollTop = item.top;
      now.scrollLeft = item.left;
      scrolled.add(now);
    }
  };
}
