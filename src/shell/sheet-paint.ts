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

type Tag = { readonly name: string; readonly attrs: string; text: string; hasChildren: boolean };

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const TOKEN = /<!--[\s\S]*?-->|<\/([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/g;

/** Every start tag in order, with the text directly inside it. Null on markup it does not follow. */
function tags(html: string): Tag[] | null {
  const out: Tag[] = [];
  const open: Tag[] = [];
  for (const match of html.matchAll(TOKEN)) {
    const [, close, name, attrs, text] = match;
    if (close) {
      if (open.at(-1)?.name !== close.toLowerCase()) return null;
      open.pop();
    } else if (name) {
      const tag: Tag = { name: name.toLowerCase(), attrs: attrs ?? "", text: "", hasChildren: false };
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
  const at = (list: Tag[], i: number): string => list.slice(Math.max(0, i - 2), i + 2).map((tag) => `<${tag.name}${tag.attrs.slice(0, 70)}>`).join(" ");
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    if (a[i]!.name !== b[i]!.name) return `tag ${i}: ${at(a, i)} -> ${at(b, i)}`;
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

/** The chrome's elements on screen in skeleton order: slot contents and the desk's inside left out. */
function chromeElements(app: Element): Element[] {
  const out: Element[] = [];
  const walker = app.ownerDocument.createTreeWalker(app, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT);
  let slot: string | null = null;
  let desk: Element | null = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.COMMENT_NODE) {
      const data = (node as Comment).data;
      if (slot === null && data.startsWith("[")) slot = data.slice(1);
      else if (slot !== null && data === `${slot}]`) slot = null;
      continue;
    }
    if (slot !== null || (desk && desk.contains(node))) continue;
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
  }
  for (const edit of edits) {
    const el = live[edit.index]!;
    if (edit.attrs !== undefined) {
      const next = new Map<string, string>();
      for (const [, name, dq, sq, bare] of edit.attrs.matchAll(ATTR)) {
        if (name && name !== "/") next.set(name, decode(dq ?? sq ?? bare ?? "", scratch));
      }
      for (const attr of [...el.attributes]) if (!next.has(attr.name)) el.removeAttribute(attr.name);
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
