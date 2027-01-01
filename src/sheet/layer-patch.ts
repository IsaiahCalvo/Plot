/**
 * An svg layer changed in place, mark by mark. Each step of a drag used to throw the whole layer
 * away and read all of it again: 170 ms a step on a page with 1,500 marks. Now only the marks whose
 * drawing changed are made again, and the rest stay as they are.
 *
 * The desk also writes on a mark by hand (a hover's halo, a pick's class, the eraser's light). Such
 * a mark no longer looks as it was drawn, so it counts as changed and is made again, as before.
 */

/** Stands between two parts of a layer, so each part finds its own nodes. */
const BETWEEN = "<!--|-->";

/** `each`: every item is one element, or nothing. Otherwise the part is one run of markup. */
export type LayerPart = { readonly items: readonly string[]; readonly each: boolean };
export type LayerMarkup = { readonly open: string; readonly parts: readonly LayerPart[]; readonly close: string };

export function layerHtml(markup: LayerMarkup): string {
  return `${markup.open}${markup.parts.map((part) => part.items.join("")).join(BETWEEN)}${markup.close}`;
}

type Shown = {
  markup: LayerMarkup;
  /** The nodes of each item of each part. */
  nodes: ChildNode[][][];
  /** The mark between a part and the next; null after the last. */
  ends: (ChildNode | null)[];
  /** Nodes the desk wrote on since they were drawn. */
  written: Set<Node>;
  /** The layer itself was written on: draw it all again. */
  stale: boolean;
  watch: MutationObserver;
};

const shownIn = new WeakMap<Element, Shown>();

function note(layer: Element, shown: Shown, records: readonly MutationRecord[]): void {
  for (const record of records) {
    let node: Node | null = record.target;
    if (node === layer) {
      shown.stale = true;
      continue;
    }
    while (node && node.parentNode !== layer) node = node.parentNode;
    if (node) shown.written.add(node);
  }
}

/** Remember how this layer was drawn, so the next paint can change it in place. */
export function keepLayer(layer: Element, markup: LayerMarkup): void {
  shownIn.get(layer)?.watch.disconnect();
  shownIn.delete(layer);
  const runs: ChildNode[][] = [[]];
  const ends: (ChildNode | null)[] = [];
  for (const node of layer.childNodes) {
    if (node.nodeType === Node.COMMENT_NODE && (node as Comment).data === "|") {
      ends.push(node);
      runs.push([]);
    } else {
      runs.at(-1)!.push(node);
    }
  }
  ends.push(null);
  if (runs.length !== markup.parts.length) return;
  const nodes: ChildNode[][][] = [];
  for (const [index, part] of markup.parts.entries()) {
    const run = runs[index]!;
    if (!part.each) {
      nodes.push([run]);
      continue;
    }
    if (run.length !== part.items.filter(Boolean).length) return;
    let at = 0;
    nodes.push(part.items.map((item) => (item ? [run[at++]!] : [])));
  }
  const shown: Shown = { markup, nodes, ends, written: new Set(), stale: false, watch: new MutationObserver((records) => note(layer, shown, records)) };
  shown.watch.observe(layer, { subtree: true, childList: true, attributes: true, characterData: true });
  shownIn.set(layer, shown);
}

/** Change the layer to `markup` in place. False when it can't be: the caller draws it whole. */
export function patchLayer(layer: Element, markup: LayerMarkup): boolean {
  const shown = shownIn.get(layer);
  if (!shown) return false;
  note(layer, shown, shown.watch.takeRecords());
  if (shown.stale || shown.markup.open !== markup.open || shown.markup.parts.length !== markup.parts.length) return false;
  const range = layer.ownerDocument.createRange();
  range.selectNodeContents(layer);
  for (const [index, part] of markup.parts.entries()) {
    const was = shown.markup.parts[index]!;
    if (was.each !== part.each) return false;
    const nodes = shown.nodes[index]!;
    const same = (from: number, to: number): boolean => was.items[from] === part.items[to] && !nodes[from]!.some((node) => shown.written.has(node));
    const swap = (from: number, count: number, items: readonly string[]): boolean => {
      const old = nodes.slice(from, from + count).flat();
      const before = old[0] ?? nodes.slice(from + count).find((run) => run.length > 0)?.[0] ?? shown.ends[index]!;
      const fresh = range.createContextualFragment(items.join(""));
      const made = [...fresh.childNodes];
      if (part.each && made.length !== items.filter(Boolean).length) return false;
      layer.insertBefore(fresh, before);
      for (const node of old) node.remove();
      let at = 0;
      nodes.splice(from, count, ...(part.each ? items.map((item) => (item ? [made[at++]!] : [])) : [made]));
      return true;
    };
    if (was.items.length === part.items.length) {
      for (let i = 0; i < part.items.length; i += 1) {
        const from = i;
        while (i < part.items.length && !same(i, i)) i += 1;
        if (i > from && !swap(from, i - from, part.items.slice(from, i))) return fail(layer, shown);
      }
      continue;
    }
    // A mark was drawn or erased: the ones before and after it stay.
    const short = Math.min(was.items.length, part.items.length);
    let head = 0;
    while (head < short && same(head, head)) head += 1;
    let tail = 0;
    while (tail < short - head && same(was.items.length - 1 - tail, part.items.length - 1 - tail)) tail += 1;
    if (!swap(head, was.items.length - head - tail, part.items.slice(head, part.items.length - tail))) return fail(layer, shown);
  }
  shown.markup = markup;
  shown.written.clear();
  shown.watch.takeRecords();
  return true;
}

function fail(layer: Element, shown: Shown): false {
  shown.watch.disconnect();
  shownIn.delete(layer);
  return false;
}

/** Bring a layer on screen to `markup`: in place when it can be, whole when not. */
export function paintLayer(layer: Element, markup: LayerMarkup): void {
  if (patchLayer(layer, markup)) return;
  const parent = layer.parentElement;
  const before = layer.previousSibling;
  layer.outerHTML = layerHtml(markup);
  const next = before ? before.nextSibling : parent?.firstChild;
  if (next instanceof Element) keepLayer(next, markup);
}
