import { inDeskScope } from "./bind-scope.ts";

/**
 * Patch painting. `main.ts` builds the whole app as one HTML string, and until
 * now it replaced all of `#app` with it on every write: 1,800 nodes parsed, laid
 * out and bound again, 50 to 90 ms after each drag (feel audit, finding 14).
 *
 * Parts that change on a small edit are wrapped in a named slot: two comment
 * markers around them. Everything outside the slots is the skeleton. When the
 * skeleton of the new paint equals the last one, only the slots whose HTML
 * changed are swapped, in place, and every listener outside them survives.
 * Rayon keeps its chrome still the same way while the canvas repaints.
 *
 * Comments are not elements, so they change no layout and no CSS selector.
 */

const SLOT = /<!--\[([\w-]+)-->([\s\S]*?)<!--\1\]-->/g;

/** Wrap `html` in the named slot. Slot names are unique in one paint and never nest. */
export function slot(name: string, html: string): string {
  return `<!--[${name}-->${html}<!--${name}]-->`;
}

export type SplitPaint = { skeleton: string; slots: Map<string, string> };

/** The paint with every slot emptied, and what each slot held. */
export function splitSlots(html: string): SplitPaint {
  const slots = new Map<string, string>();
  const skeleton = html.replace(SLOT, (_all, name: string, inner: string) => {
    slots.set(name, inner);
    return `<!--[${name}--><!--${name}]-->`;
  });
  return { skeleton, slots };
}

/** Slots whose DOM a gesture changed by hand since the last paint (a drag frame, a hover mark). */
const dirty = new Set<string>();

/** A live gesture wrote into these slots' DOM directly; the next paint swaps them whatever their HTML. */
export function markSlotDirty(...names: string[]): void {
  for (const name of names) {
    dirty.add(name);
  }
}

/** The slots whose HTML differs between two paints of the same skeleton, plus any a gesture touched. */
export function changedSlots(before: ReadonlyMap<string, string>, after: ReadonlyMap<string, string>): string[] {
  const names: string[] = [];
  for (const [name, html] of after) {
    if (before.get(name) !== html || dirty.has(name)) {
      names.push(name);
    }
  }
  dirty.clear();
  return names;
}

/** A full paint rebuilt everything, so nothing is dirty any more. */
export function clearDirtySlots(): void {
  dirty.clear();
}

type Markers = { start: Comment; end: Comment };

function findMarkers(root: Node): Map<string, Markers> {
  const found = new Map<string, Markers>();
  const open = new Map<string, Comment>();
  const walker = root.ownerDocument!.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = (node as Comment).data;
    if (text.startsWith("[")) {
      open.set(text.slice(1), node as Comment);
    } else if (text.endsWith("]")) {
      const name = text.slice(0, -1);
      const start = open.get(name);
      if (start) {
        found.set(name, { start, end: node as Comment });
      }
    }
  }
  return found;
}

/**
 * A slot whose contents carry their own listeners (a left panel list) names a
 * binder here. After a patch swaps it, the binder runs on the slot's parent
 * element, which holds only that slot, so nothing is bound twice.
 */
const binders = new Map<string, { readonly bind: (root: HTMLElement) => void; readonly desk: boolean }>();

/**
 * `desk`: the desk's own bind registered it (the Layers list). Its listeners
 * belong to that desk bind (bind-scope.ts), and a desk swap that binds the
 * desk again skips it rather than bind the list twice.
 */
export function onSlotPatched(name: string, bind: (root: HTMLElement) => void, options: { readonly desk?: boolean } = {}): void {
  binders.set(name, { bind, desk: options.desk === true });
}

/** Swap the named slots' contents under `root`. False when a slot is missing, so the caller paints in full. */
export function patchSlots(root: HTMLElement, html: ReadonlyMap<string, string>, names: readonly string[], options: { readonly skipDeskBinders?: boolean } = {}): boolean {
  if (names.length === 0) {
    return true;
  }
  const markers = findMarkers(root);
  if (names.some((name) => !markers.has(name))) {
    return false;
  }
  for (const name of names) {
    const { start, end } = markers.get(name)!;
    const parent = start.parentNode;
    if (!parent || end.parentNode !== parent) {
      return false;
    }
    while (start.nextSibling && start.nextSibling !== end) {
      start.nextSibling.remove();
    }
    const range = root.ownerDocument.createRange();
    range.selectNode(start);
    parent.insertBefore(range.createContextualFragment(html.get(name) ?? ""), end);
    const binder = binders.get(name);
    if (binder && parent instanceof HTMLElement && !(binder.desk && options.skipDeskBinders)) {
      if (binder.desk) inDeskScope(root, () => binder.bind(parent));
      else binder.bind(parent);
    }
  }
  return true;
}
