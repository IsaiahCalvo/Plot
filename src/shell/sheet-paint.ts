/**
 * A Sheet switch, painted as a desk swap (BUGHUNT-1, finding 11). A full
 * paint rebuilt all of `#app`, about 4,800 nodes, and bound it again: 130 to
 * 470 ms. Between two Sheets the chrome around the desk differs only in a few
 * attributes and words (which tab is current, Place or Replace floor plan),
 * so those are written onto the nodes already on screen, the desk alone is
 * built new, and only the desk is bound again. Rayon switches pages the same
 * way: the canvas changes, the frame holds still.
 *
 * The chrome is matched start tag by start tag against the last paint's
 * skeleton. Any change in its shape (a button that only one Sheet has), or a
 * node on screen that the skeleton does not explain, returns null, and the
 * caller paints in full as before.
 */

const DESK_OPEN = '<div class="region region-desk" data-region="desk">';
const DESK_CLOSE = '</div>\n    <div class="region region-tool-bar" data-region="tool-bar">';

/** The skeleton with the desk region's inside cut out, and that inside. */
export function splitDesk(html: string): { chrome: string; desk: string } | null {
  const open = html.indexOf(DESK_OPEN);
  const close = html.indexOf(DESK_CLOSE, open);
  if (open < 0 || close < 0 || html.indexOf(DESK_OPEN, open + 1) >= 0) return null;
  const from = open + DESK_OPEN.length;
  return { chrome: html.slice(0, from) + html.slice(close), desk: html.slice(from, close) };
}

/** `depth`: how many start tags hold it. Two skeletons whose tags run in the same order can still nest them differently. */
type Tag = { readonly name: string; readonly attrs: string; readonly depth: number; text: string; hasChildren: boolean };

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const TOKEN = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g;

/**
 * The last few skeletons read, by their markup: one paint reads the last
 * skeleton and the new one two or three times over (chromeEdits, caughtUp,
 * applyChromeEdits), 3 to 5 ms a read on the Sample School (2026-10-21).
 */
const tagsRead = new Map<string, readonly Tag[] | null>();

/** Every start tag in order, with the text directly inside it. Null on markup it does not follow. */
function tags(html: string): readonly Tag[] | null {
  const hit = tagsRead.get(html);
  if (hit !== undefined) return hit;
  const read = readTags(html);
  tagsRead.set(html, read);
  if (tagsRead.size > 4) tagsRead.delete(tagsRead.keys().next().value!);
  return read;
}

function readTags(html: string): Tag[] | null {
  const out: Tag[] = [];
  const open: Tag[] = [];
  for (const match of html.matchAll(TOKEN)) {
    const [, close, name, attrs, text] = match;
    if (close) {
      if (open.at(-1)?.name !== close.toLowerCase()) return null;
      open.pop();
    } else if (name) {
      const tag: Tag = { name: name.toLowerCase(), attrs: attrs ?? "", depth: open.length, text: "", hasChildren: false };
      if (open.length > 0) open.at(-1)!.hasChildren = true;
      out.push(tag);
      if (!VOID.has(tag.name) && !tag.attrs.trimEnd().endsWith("/")) open.push(tag);
    } else if (text !== undefined && open.length > 0) {
      open.at(-1)!.text += text;
    }
  }
  return open.length === 0 ? out : null;
}

export type ChromeEdit = { readonly index: number; readonly attrs?: string; readonly text?: { readonly was: string; readonly now: string } };

/** What changes between two chrome skeletons of the same shape, or null when the shape differs. */
export function chromeEdits(before: string, after: string): ChromeEdit[] | null {
  const a = tags(before);
  const b = tags(after);
  if (!a || !b || a.length !== b.length) return null;
  const edits: ChromeEdit[] = [];
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]!;
    const y = b[i]!;
    if (x.name !== y.name) return null;
    // Same tags in the same order, nested otherwise: an edit in place leaves the old nesting on screen.
    // A Schedule's empty note (a div holding a p) and its grid slot with the hint under it (a div, then
    // a p) lined up, so a Redo to its first row put the hint inside an empty slot and no grid (#968).
    if (x.depth !== y.depth) return null;
    const textChanged = x.text !== y.text;
    // Words change only in a leaf: setting text on a node with children would drop them.
    if (textChanged && (x.hasChildren || y.hasChildren)) return null;
    if (x.attrs !== y.attrs || textChanged) {
      edits.push({ index: i, ...(x.attrs !== y.attrs ? { attrs: y.attrs } : {}), ...(textChanged ? { text: { was: x.text, now: y.text } } : {}) });
    }
  }
  return edits;
}

/** Where two chrome skeletons first differ in shape, for `__plotPaintWhy`. */
export function chromeShapeDiff(before: string, after: string): string {
  const a = tags(before);
  const b = tags(after);
  if (!a || !b) return "markup it cannot follow";
  const at = (list: readonly Tag[], i: number): string => list.slice(Math.max(0, i - 2), i + 2).map((tag) => `<${tag.name}${tag.attrs.slice(0, 70)}>`).join(" ");
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    if (a[i]!.name !== b[i]!.name) return `tag ${i}: ${at(a, i)} -> ${at(b, i)}`;
    if (a[i]!.depth !== b[i]!.depth) return `nesting at ${i}: ${at(a, i)} -> ${at(b, i)}`;
    if (a[i]!.text !== b[i]!.text && (a[i]!.hasChildren || b[i]!.hasChildren)) return `words in a parent at ${i}: ${at(a, i)}`;
  }
  return `${a.length} tags -> ${b.length}`;
}

const ATTR = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;

function decode(text: string, scratch: HTMLTextAreaElement): string {
  if (!text.includes("&")) return text;
  scratch.innerHTML = text;
  return scratch.value;
}

/**
 * The chrome's elements on screen in skeleton order: slot contents, the desk's
 * inside, and nodes kept across paints that no skeleton draws (the Library's
 * cards, `data-paint-kept`) left out. A kept node marked "inside" takes the
 * place of one the skeleton draws, so it counts and only its inside is left out.
 */
function chromeElements(app: Element): Element[] {
  const out: Element[] = [];
  const walker = app.ownerDocument.createTreeWalker(app, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT);
  let slot: string | null = null;
  let desk: Element | null = null;
  let kept: Element | null = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.COMMENT_NODE) {
      const data = (node as Comment).data;
      if (slot === null && data.startsWith("[")) slot = data.slice(1);
      else if (slot !== null && data === `${slot}]`) slot = null;
      continue;
    }
    if (slot !== null || (desk && desk.contains(node)) || (kept && kept.contains(node))) continue;
    if ((node as Element).hasAttribute("data-paint-kept")) {
      kept = node as Element;
      // "inside": the node stands in for one the skeleton draws (the strip's grid for its empty slot), so it counts.
      if (kept.getAttribute("data-paint-kept") === "inside") out.push(kept);
      continue;
    }
    const el = node as Element;
    out.push(el);
    if (el.matches('[data-region="desk"]')) desk = el;
  }
  return out;
}

/** Write the edits onto the chrome on screen. False, with nothing written, when it does not line up. */
export function applyChromeEdits(app: Element, skeleton: string, edits: readonly ChromeEdit[]): boolean {
  const all = tags(skeleton);
  const live = chromeElements(app);
  if (!all || all.length !== live.length || all.some((tag, i) => live[i]!.localName.toLowerCase() !== tag.name)) return false;
  const scratch = app.ownerDocument.createElement("textarea");
  for (const edit of edits) {
    const el = live[edit.index]!;
    if (edit.text && (el.childElementCount > 0 || el.textContent !== decode(edit.text.was, scratch))) return false;
    // A node standing in for the skeleton's has its own attributes: the skeleton's are not its to take.
    if (edit.attrs !== undefined && el.hasAttribute("data-paint-kept")) return false;
  }
  for (const edit of edits) {
    const el = live[edit.index]!;
    if (edit.attrs !== undefined) {
      const next = new Map<string, string>();
      for (const [, name, dq, sq, bare] of edit.attrs.matchAll(ATTR)) {
        if (name && name !== "/") next.set(name, decode(dq ?? sq ?? bare ?? "", scratch));
      }
      // Only what the last skeleton wrote comes off. What the page wrote since
      // stays: the frame's inline insets and its `data-desk-inset` came off on
      // a Sheet switch after the rail had opened a panel, and putting them back
      // restyled the whole page and fitted the Sheet again (Detach, 2026-10-21).
      const had = new Set<string>();
      for (const [, name] of all[edit.index]!.attrs.matchAll(ATTR)) if (name) had.add(name.toLowerCase());
      for (const attr of [...el.attributes]) if (!next.has(attr.name) && had.has(attr.name)) el.removeAttribute(attr.name);
      for (const [name, value] of next) if (el.getAttribute(name) !== value) el.setAttribute(name, value);
      if (el instanceof HTMLInputElement) {
        el.value = el.getAttribute("value") ?? "";
        el.checked = el.hasAttribute("checked");
      }
    }
    if (edit.text) el.textContent = decode(edit.text.now, scratch);
  }
  return true;
}

/**
 * What a paint may also write on the strip by the zoom: its Snap and Lock buttons and their ticks. Nothing but the
 * strip shows them, and every press on it is heard further up. A press on Lock view built the whole page again:
 * 250 ms, and with both panels open the bars jumped 78px and back (KAL-1016).
 */
const STRIP_ATTRS: ReadonlySet<string> = new Set(["aria-pressed", "aria-checked", "href"]);

/**
 * True when each edit only brings the skeleton up to what is on screen already:
 * every attribute it changes the live node has now, or is one of `allowed`.
 * The rail opens and closes the left panel in place (bind-chrome.ts), so the
 * next paint's skeleton differs from the last in the frame's `is-left-open`,
 * a rail button's `aria-pressed` and a pane's `hidden`, though nothing on
 * screen does: that rebuilt the app on the first Library card after opening
 * the Stencil (300 ms, 2026-10-21). Writing such edits changes nothing a
 * listener could have read.
 */
export function caughtUp(app: Element, before: string, edits: readonly ChromeEdit[], allowed: ReadonlySet<string>): boolean {
  const all = tags(before);
  const live = chromeElements(app);
  if (!all || all.length !== live.length) return false;
  const scratch = app.ownerDocument.createElement("textarea");
  const norm = (name: string, value: string | null | undefined): string | null => (value == null ? null : name === "class" ? value.split(/\s+/).filter(Boolean).sort().join(" ") : value);
  return edits.every((edit) => {
    if (edit.text) return false;
    if (edit.attrs === undefined) return true;
    const el = live[edit.index]!;
    if (el.localName.toLowerCase() !== all[edit.index]!.name) return false;
    const inStrip = el.closest("[data-bottom-strip]") !== null;
    const was = attrMap(all[edit.index]!.attrs, scratch);
    const now = attrMap(edit.attrs, scratch);
    const names = new Set([...was.keys(), ...now.keys()]);
    return [...names].every((name) => norm(name, was.get(name)) === norm(name, now.get(name)) || allowed.has(name) || (inStrip && STRIP_ATTRS.has(name)) || norm(name, now.get(name)) === norm(name, el.getAttribute(name)));
  });
}

const STRIP_OPEN = '<div class="title-strip ';

/** The desk's skeleton with the title strip's inside cut out, and that inside. Null unless there is exactly one strip. */
export function splitStrip(desk: string): { rest: string; strip: string } | null {
  const open = desk.indexOf(STRIP_OPEN);
  if (open < 0 || desk.indexOf(STRIP_OPEN, open + 1) >= 0) return null;
  const from = desk.indexOf(">", open) + 1;
  let depth = 1;
  const div = /<div\b|<\/div\s*>/g;
  div.lastIndex = from;
  for (let match = div.exec(desk); match; match = div.exec(desk)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return { rest: desk.slice(0, from) + desk.slice(match.index), strip: desk.slice(from, match.index) };
  }
  return null;
}

function attrMap(attrs: string, scratch: HTMLTextAreaElement): Map<string, string> {
  const out = new Map<string, string>();
  for (const [, name, dq, sq, bare] of attrs.matchAll(ATTR)) {
    if (name && name !== "/") out.set(name, decode(dq ?? sq ?? bare ?? "", scratch));
  }
  return out;
}

/**
 * The title strip's half of a words paint: its words and attributes, written in
 * place. Only what the skeleton changed is touched, so Title block mode's own
 * attributes on a field (title-block-fields.ts) stay, and a field that already
 * shows the words he typed is left alone, caret and all.
 */
export function applyStripEdits(strip: Element, before: string, edits: readonly ChromeEdit[]): boolean {
  const all = tags(before);
  const live = [...strip.querySelectorAll("*")].filter((el) => !el.closest(".title-edit"));
  if (!all || all.length !== live.length || all.some((tag, i) => live[i]!.localName.toLowerCase() !== tag.name)) return false;
  const scratch = strip.ownerDocument.createElement("textarea");
  for (const edit of edits) {
    const el = live[edit.index]!;
    if (!edit.text) continue;
    const shown = el.textContent;
    if (el.childElementCount > 0 || (shown !== decode(edit.text.was, scratch) && shown !== decode(edit.text.now, scratch))) return false;
  }
  for (const edit of edits) {
    const el = live[edit.index]!;
    if (edit.attrs !== undefined) {
      const was = attrMap(all[edit.index]!.attrs, scratch);
      const now = attrMap(edit.attrs, scratch);
      for (const name of was.keys()) if (!now.has(name)) el.removeAttribute(name);
      for (const [name, value] of now) if (was.get(name) !== value && el.getAttribute(name) !== value) el.setAttribute(name, value);
    }
    if (edit.text) {
      const now = decode(edit.text.now, scratch);
      if (el.textContent !== now) el.textContent = now;
    }
  }
  return true;
}

/**
 * Attributes that only say something, or only style: a words paint may write
 * them, as a Sheet's title shows in each. `data-slot-shows` says what the dock's
 * slot holds (the dock, Search, a placing bar) for the CSS; nothing reads it
 * at bind time, so Search and an armed Library card patch (2026-10-21).
 */
// `aria-checked` ticks a menu row (the Snap menu's checks show from it, chrome.css); nothing reads it at bind time, so F10 and F11 patch.
export const WORD_ATTRS = new Set(["title", "data-tip", "aria-label", "value", "data-tip-key", "data-slot-shows", "aria-checked"]);

/** True when every edit changes only words, so no listener bound to the old node can have read anything stale. */
export function onlyWords(before: string, edits: readonly ChromeEdit[]): boolean {
  return onlyAttrs(before, edits, WORD_ATTRS, true);
}

/** True when every edit changes only these attributes (and, with `words`, the words in a leaf). */
export function onlyAttrs(before: string, edits: readonly ChromeEdit[], allowed: ReadonlySet<string>, words = false): boolean {
  const all = tags(before);
  if (!all) return false;
  const scratch = typeof document === "undefined" ? null : document.createElement("textarea");
  if (!scratch) return false;
  return edits.every((edit) => {
    if (edit.text && !words) return false;
    if (edit.attrs === undefined) return true;
    const was = attrMap(all[edit.index]!.attrs, scratch);
    const now = attrMap(edit.attrs, scratch);
    const names = new Set([...was.keys(), ...now.keys()]);
    return [...names].every((name) => was.get(name) === now.get(name) || allowed.has(name));
  });
}

/** A class list read as its set of names, so `"a  b"` and `"a b"` match. */
function sameAttrs(was: Map<string, string>, now: Map<string, string>, skip: string): boolean {
  const names = new Set([...was.keys(), ...now.keys()]);
  names.delete(skip);
  const norm = (name: string, value: string | undefined) => (name === "class" && value !== undefined ? value.split(/\s+/).filter(Boolean).sort().join(" ") : value);
  return [...names].every((name) => norm(name, was.get(name)) === norm(name, now.get(name)));
}

/**
 * True when two skeletons of the desk differ only in the desk's own
 * `data-tool`: arming a tool, so the nodes on screen can stay (main.ts toolPaint).
 */
export function onlyToolDiffers(before: string, after: string): boolean {
  const a = tags(before);
  const b = tags(after);
  if (!a || !b || a.length !== b.length || typeof document === "undefined") return false;
  const scratch = document.createElement("textarea");
  return a.every((x, i) => {
    const y = b[i]!;
    if (x.name !== y.name || x.text.trim() !== y.text.trim()) return false;
    if (x.attrs === y.attrs) return true;
    const was = attrMap(x.attrs, scratch);
    return sameAttrs(was, attrMap(y.attrs, scratch), was.has("data-desk") ? "data-tool" : "");
  });
}
