import { fromFirstFrame } from "../vendor/survey-feel/utils/motion.js";
import { capturePanelRows } from "./props-rows.ts";
import { inDeskScope } from "./bind-scope.ts";
import { screenMatrix } from "../sheet/screen-matrix.ts";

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

export type SplitPaint = { skeleton: string; slots: Map<string, string>; cam?: string };

/**
 * The plan camera's style on the Viewport's world (desk.ts). A pan or a zoom
 * writes it straight onto the node, so the next paint's skeleton differed from
 * the last and every pick after a pan rebuilt the whole app (a 400 ms stall).
 * It is held out of the skeleton and written onto the node on a patch.
 */
const CAM = /(<div class="viewport-world" data-viewport-world[^>]*? style=")([^"]*)(")/;
export const CAM_HOLE = "{{plan-cam}}";

/** The paint with every slot emptied, and what each slot held. */
export function splitSlots(html: string): SplitPaint {
  const slots = new Map<string, string>();
  let cam: string | undefined;
  const skeleton = html
    .replace(SLOT, (_all, name: string, inner: string) => {
      slots.set(name, inner);
      return `<!--[${name}--><!--${name}]-->`;
    })
    .replace(CAM, (_all, head: string, style: string, tail: string) => {
      cam = style;
      return `${head}${CAM_HOLE}${tail}`;
    });
  return cam === undefined ? { skeleton, slots } : { skeleton, slots, cam };
}

/** Put the plan camera back into a filled paint. */
export function fillCam(html: string, cam: string | undefined): string {
  return cam === undefined ? html : html.replace(CAM_HOLE, cam);
}

/** Write the plan camera onto the world on screen, when the patched paint's differs from it. */
export function patchCam(root: ParentNode, cam: string | undefined): void {
  if (cam === undefined) return;
  const world = root.querySelector<HTMLElement>("[data-desk] [data-viewport-world]");
  if (!world) return;
  const probe = world.ownerDocument.createElement("div");
  probe.setAttribute("style", cam);
  for (let i = 0; i < probe.style.length; i += 1) {
    const name = probe.style.item(i);
    const value = probe.style.getPropertyValue(name);
    if (world.style.getPropertyValue(name) !== value) world.style.setProperty(name, value);
  }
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

const beforePatch = new Map<string, (parent: Node) => (() => void) | null>();

/**
 * Read a slot just before it is patched and act on it just after, in the same task, before the browser paints:
 * the riser glides its boxes from where they were to where the change put them (riser-glide.ts).
 */
export function beforeSlotPatch(name: string, look: (parent: Node) => (() => void) | null): void {
  beforePatch.set(name, look);
}

const inPlace = new Map<string, (first: Element, html: string) => boolean>();

/**
 * A slot that can bring what is on screen to its new markup by itself, and so skip the swap (the
 * Shape layer, mark by mark: layer-patch.ts). `paint` says whether it did.
 */
export function onSlotPaint(name: string, paint: (first: Element, html: string) => boolean): void {
  inPlace.set(name, paint);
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
  // The right panel is measured before any slot is swapped, and settled after
  // all are, so a patch reads the layout twice, not once per slot it crosses
  // (each read after a swap forced a full layout: 25 ms apiece on a pick).
  const propsParent = names.includes("props") ? markers.get("props")!.start.parentNode : null;
  const settle = propsParent instanceof HTMLElement ? takeAhead(propsParent) ?? measureForSettle(propsParent) : null;
  for (const name of names) {
    const { start, end } = markers.get(name)!;
    const parent = start.parentNode;
    if (!parent || end.parentNode !== parent) {
      return false;
    }
    const shown = inPlace.has(name) ? start.nextSibling : null;
    if (shown instanceof Element && shown.nextSibling === end && inPlace.get(name)!(shown, html.get(name) ?? "")) continue;
    const range = root.ownerDocument.createRange();
    range.selectNode(start);
    const fresh = range.createContextualFragment(html.get(name) ?? "");
    const after = beforePatch.get(name)?.(parent) ?? null;
    if (MORPHED.has(name)) {
      morphBetween(start, end, fresh);
    } else {
      while (start.nextSibling && start.nextSibling !== end) {
        takeOut(start.nextSibling);
      }
      parent.insertBefore(fresh, end);
    }
    after?.();
    const binder = binders.get(name);
    if (binder && parent instanceof HTMLElement && !(binder.desk && options.skipDeskBinders)) {
      if (binder.desk) inDeskScope(root, () => binder.bind(parent));
      else binder.bind(parent);
    }
  }
  settle?.();
  return true;
}

/**
 * Slots changed in place, not swapped (Isaiah, 2026-10-20: a Color or Line
 * pick in the Legend rows window flashed the whole window). A swap made every
 * node new, so an open window's fade-in played again and the panel blinked.
 * Changing in place keeps each element that is still there, as morphdom and
 * idiomorph do: only the words, attributes and rows that differ change, focus
 * stays put and nothing replays its opening animation. "made" is a page Plot
 * draws (the Legend, a riser): a pick there changes one symbol, not the page.
 * The Sheet tabs and the Sheets list change in place too, so a Sheet added or
 * dropped (a Device deleted with its generated page) moves no tab he is on.
 */
// The Typicals pane too: a swap took away the button or field he had just used, so the desk took the
// keys (a forced layout, 40 ms) before the pane's field took them back (control check, 2026-10-22).
const MORPHED = new Set(["props", "made", "sheet-tab-groups", "sheets-list", "typicals-pane"]);

const MATCH_KEYS = ["data-flip-key", "data-front-legend-row", "data-rail-window-pop", "data-rail-more-pop", "id"] as const;

function matchKey(node: Node): string | null {
  if (!(node instanceof Element)) return null;
  for (const name of MATCH_KEYS) {
    const value = node.getAttribute(name);
    if (value !== null) return `${name}=${value}`;
  }
  return null;
}

function sameKind(a: Node, b: Node): boolean {
  return a.nodeType === b.nodeType && a.nodeName === b.nodeName && matchKey(a) === matchKey(b);
}

function morphAttributes(old: Element, next: Element): void {
  // Indexed, not spread: a Typical's detail Sheet morphs thousands of SVG nodes, and copying each
  // node's attributes into arrays was 25 ms of an Add terminal (control check, 2026-10-22).
  const had = old.attributes;
  for (let at = had.length - 1; at >= 0; at -= 1) {
    const name = had[at]!.name;
    if (!next.hasAttribute(name)) old.removeAttribute(name);
  }
  const wants = next.attributes;
  for (let at = 0; at < wants.length; at += 1) {
    const { name, value } = wants[at]!;
    if (old.getAttribute(name) !== value) old.setAttribute(name, value);
  }
  // A field's live value is a property, not its attribute: set it, unless he is typing in it.
  if (old instanceof HTMLInputElement && next instanceof HTMLInputElement) {
    if (old.ownerDocument.activeElement !== old && old.value !== next.value) old.value = next.value;
    if (old.checked !== next.checked) old.checked = next.checked;
  } else if (old instanceof HTMLTextAreaElement && next instanceof HTMLTextAreaElement) {
    if (old.ownerDocument.activeElement !== old && old.value !== next.value) old.value = next.value;
  } else if (old instanceof HTMLOptionElement && next instanceof HTMLOptionElement) {
    if (old.selected !== next.selected) old.selected = next.selected;
  }
}

function morphNode(old: Node, next: Node): void {
  if (old.nodeType === Node.TEXT_NODE || old.nodeType === Node.COMMENT_NODE) {
    if (old.nodeValue !== next.nodeValue) old.nodeValue = next.nodeValue;
    return;
  }
  if (old instanceof Element && next instanceof Element) {
    // Drawing that did not change is left alone: the browser compares it faster than a walk does. SVG
    // only, where no field holds a live value its attributes do not show.
    if (old instanceof SVGElement && old.isEqualNode(next)) return;
    // Read before the children move over: a list with other choices takes its options out of `next`, chosen
    // one included, and the field then showed the first choice (Dash read "By layer" on a dashed Circle, KAL-972).
    const chosen = next instanceof HTMLSelectElement ? next.value : null;
    morphAttributes(old, next);
    morphChildren(old, next.childNodes);
    if (old instanceof HTMLSelectElement && chosen !== null && old.value !== chosen) old.value = chosen;
  }
}

/**
 * Takes a node off the page. The field he is typing in is closed first: it saves its words, and one that then takes
 * itself away (a page's name on its tab, sheet-rename.ts) stopped the paint halfway, with an error, when the browser
 * closed it in the middle of the removal (KAL-1016). Safari and Firefox don't close it at all, so its words were lost.
 */
function takeOut(node: ChildNode): void {
  const on = node.ownerDocument?.activeElement;
  if (on instanceof HTMLElement && node.contains(on)) on.blur();
  if (node.parentNode) node.remove();
}

/** Make the children of `parent` match `nextNodes`, keeping what matches. */
function morphChildren(parent: Node, nextNodes: NodeListOf<ChildNode>): void {
  morphRun(parent, parent.firstChild, null, [...nextNodes]);
}

function morphRun(parent: Node, first: ChildNode | null, end: Node | null, wanted: readonly ChildNode[]): void {
  let cursor = first;
  for (const next of wanted) {
    if (cursor && cursor !== end && sameKind(cursor, next)) {
      morphNode(cursor, next);
      cursor = cursor.nextSibling;
      continue;
    }
    // A keyed row further on moves here, so a reorder keeps its elements.
    const key = matchKey(next);
    let found: ChildNode | null = null;
    if (key) {
      for (let probe = cursor; probe && probe !== end; probe = probe.nextSibling) {
        if (sameKind(probe, next)) {
          found = probe;
          break;
        }
      }
    }
    if (found) {
      parent.insertBefore(found, cursor);
      morphNode(found, next);
    } else {
      parent.insertBefore(next, cursor && cursor !== end ? cursor : end);
    }
  }
  while (cursor && cursor !== end) {
    const gone = cursor;
    cursor = cursor.nextSibling;
    // A popover a gesture added (legend-symbol-pick.ts) stays until it closes itself.
    if (gone instanceof HTMLElement && gone.dataset.morphKeep !== undefined) continue;
    takeOut(gone);
  }
}

/**
 * Make an element's children match `html` in place, the way a morphed slot changes (above): what is
 * still there keeps its node, its focus and any trap or listener on it. For a window drawn outside
 * the app's slots (the terminal editor), so an edit does not rebuild it.
 */
export function morphInner(el: Element, html: string): void {
  const range = document.createRange();
  range.selectNodeContents(el);
  morphChildren(el, range.createContextualFragment(html).childNodes);
}

function morphBetween(start: Comment, end: Comment, fresh: DocumentFragment): void {
  morphRun(start.parentNode!, start.nextSibling, end, [...fresh.childNodes]);
}

/** Rows a change may move: the panel slides them to their new places. */
const SETTLE_ROWS = "[data-flip-key], [data-front-legend-row]";
/** The panel's own height settle only (measureForSettle); the rows slide on --motion-panel. */
const SETTLE_MS = 180;

export function settleMs(): number {
  if (typeof getComputedStyle !== "function" || typeof document === "undefined") return 200;
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--motion-panel").trim();
  const ms = raw.endsWith("ms") ? parseFloat(raw) : parseFloat(raw) * 1000;
  return Number.isFinite(ms) ? ms : 200;
}

export function settleEase(): string {
  if (typeof getComputedStyle !== "function" || typeof document === "undefined") return "cubic-bezier(0.33, 1, 0.68, 1)";
  return getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || "cubic-bezier(0.33, 1, 0.68, 1)";
}

function rowKey(el: Element): string | null {
  return el.getAttribute("data-flip-key") ?? el.getAttribute("data-front-legend-row");
}

/**
 * Rows that moved slide to their new places instead of jumping (Isaiah,
 * 2026-10-20): a Legend row's arrows in the panel and on the Legend sheet.
 * Read the rows under `root` before a paint; the returned call, run after it,
 * finds them again by key (under `root`, or a fresh `again()` root after a
 * full paint) and plays the slide. SVG rows move in their own user units.
 */
let rowMovesHeldUntil = 0;

/**
 * The next paint swaps its rows in place instead of sliding them: a whole list
 * re-sorted (Abbreviations A to Z, Z to A) sent every row flying across the
 * window and the sheet at once, rows coming in from out of view (2026-10-21).
 */
export function holdRowMoves(ms = 400): void {
  rowMovesHeldUntil = performance.now() + ms;
}

export function captureRowMoves(root: ParentNode | null, again: () => ParentNode | null = () => root): (() => void) | null {
  if (performance.now() < rowMovesHeldUntil) return null;
  if (!root || typeof Element.prototype.animate !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return null;
  const tops = new Map<string, { readonly left: number; readonly top: number }>();
  for (const row of root.querySelectorAll(SETTLE_ROWS)) {
    const key = rowKey(row);
    if (key) {
      const box = row.getBoundingClientRect();
      tops.set(key, { left: box.left, top: box.top });
    }
  }
  if (tops.size === 0) return null;
  return () => {
    const now = again();
    if (!now) return;
    for (const row of now.querySelectorAll<HTMLElement | SVGGraphicsElement>(SETTLE_ROWS)) {
      const key = rowKey(row);
      const was = key ? tops.get(key) : undefined;
      if (was === undefined) continue;
      const rect = row.getBoundingClientRect();
      let dy = was.top - rect.top;
      // A row of a list printed two up can change column, so it slides across as well (2026-10-21).
      let dx = was.left - rect.left;
      if (Math.abs(dx) <= 1) dx = 0;
      if (Math.abs(dy) <= 1 && dx === 0) continue;
      // A transform on an SVG row moves it in its parent's units. A symbol is a
      // nested <svg> whose own box is in its viewBox units, so its bbox gave the
      // wrong scale and sent the symbols far off the sheet mid-slide.
      if (row instanceof SVGElement) {
        const ctm = screenMatrix(row.parentNode as SVGGraphicsElement | null);
        if (ctm?.d) dy /= ctm.d;
        if (ctm?.a) dx /= ctm.a;
      }
      const from = dx ? `translate(${dx}px, ${dy}px)` : `translateY(${dy}px)`;
      const duration = settleMs();
      if (duration > 0) fromFirstFrame(row.animate([{ transform: from }, { transform: dx ? "translate(0, 0)" : "translateY(0)" }], { duration, easing: settleEase() }));
    }
  };
}

/**
 * The right panel after a change grows, shrinks and reorders smoothly instead
 * of snapping (Isaiah, 2026-10-20): its height eases from the old to the new,
 * and its rows slide (captureRowMoves). Read before the swap; the returned
 * call plays it after.
 */
function measureForSettle(panel: HTMLElement): (() => void) | null {
  if (typeof panel.animate !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return null;
  const height = panel.getBoundingClientRect().height;
  const rows = captureRowMoves(panel);
  const panelRows = capturePanelRows(panel, SETTLE_ROWS, () => ({ ms: settleMs(), easing: settleEase() }));
  return () => {
    // Read on the next frame, before it is drawn: the browser lays the page
    // out for that frame anyway, so the read costs nothing extra. Read here,
    // it laid the page out once more mid-paint (5 to 10 ms a click).
    const settle = (): void => {
      if (!panel.isConnected) return;
      const next = panel.getBoundingClientRect().height;
      // Put back as it was before the token sweep (KAL-864 review): this one eases a height, which
      // the suite never animates, and no transform can stand in for it. It shows only on the phone's
      // Properties drawer (on a desk the body fills a full-height panel and keeps its height); there a
      // translate pushes the drawer over the bottom bar or opens a gap above it, and a scale stretches
      // its rows. It stays a layout ease until that drawer is reworked.
      if (Math.abs(next - height) > 1) {
        panel.animate([{ height: `${height}px`, overflow: "hidden" }, { height: `${next}px`, overflow: "hidden" }], { duration: SETTLE_MS, easing: "ease-out" });
      }
      rows?.();
      panelRows?.();
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(settle);
    else settle();
  };
}

/** The right panel measured before a paint wrote anything (`measureSettleAhead`). */
let ahead: { panel: HTMLElement; settle: (() => void) | null } | null = null;

/**
 * Measure the right panel for its settle before the paint writes anything,
 * while the page's layout is still the last frame's and a read is free. Read
 * after the chrome's edits, the same read laid the page out first: 10 to 14 ms
 * of each tool button (2026-10-21). The paint that follows takes it; `render`
 * drops what it did not take.
 */
export function measureSettleAhead(root: HTMLElement): void {
  if (early && ahead) return;
  ahead = null;
  const start = findMarkers(root).get("props")?.start;
  const panel = start?.parentNode;
  if (panel instanceof HTMLElement) ahead = { panel, settle: measureForSettle(panel) };
}

/** Measured first thing in a drop's own handler, before it takes its drag off the page: the paint in that handler uses it. */
let early = false;
export function measureSettleEarly(root: HTMLElement | null): void {
  if (!root) return;
  measureSettleAhead(root);
  early = true;
  queueMicrotask(() => {
    early = false;
    ahead = null;
  });
}

export function dropSettleAhead(): void {
  ahead = null;
}

function takeAhead(panel: HTMLElement): (() => void) | null | undefined {
  const taken = ahead;
  ahead = null;
  return taken?.panel === panel ? taken.settle : undefined;
}
