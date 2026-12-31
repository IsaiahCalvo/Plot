import { fromFirstFrame } from "../vendor/survey-feel/utils/motion.js";
import { reducedMotion } from "./dialog-fade.ts";
import { laidOutBox } from "./flip-glide.ts";
import { settleEase, settleMs } from "./paint-slots.ts";

/**
 * A row added to a list, or taken out of it, moves the rows under it: they glide to their new places instead of jumping
 * (a copied job on Home moved every row under it 43px in one frame, a copied Page 30px, KAL-1016).
 *
 * Each list by the attribute that keeps a row's name from one paint to the next, and the headings that stand between its rows.
 */
const LISTS = [
  { name: "data-home-doc", heads: "" },
  { name: "data-home-project-row", heads: "" },
  { name: "data-sheet-row", heads: ".sl-head" },
  { name: "data-layer-id", heads: ".layer-fold" },
  { name: "data-markup", heads: ".ml-group-head" },
] as const;
type List = (typeof LISTS)[number];

/** More rows than this coming or going at once is another list, or a search: it shows at once. */
const MOST = 12;

const count = (html: string, name: string): number => html.split(` ${name}="`).length - 1;

/** The lists whose number of rows differs between two paints. Counted in the words that changed, so a paint that touches no list reads no layout. */
export function listsThatGrew(before: ReadonlyMap<string, string>, after: ReadonlyMap<string, string>): List[] {
  const changed = [...after].filter(([slot, html]) => before.has(slot) && before.get(slot) !== html);
  if (changed.length === 0) return [];
  return LISTS.filter(({ name }) => {
    let old = 0;
    let fresh = 0;
    for (const [slot, html] of changed) {
      old += count(before.get(slot)!, name);
      fresh += count(html, name);
    }
    return old > 0 && fresh > 0 && old !== fresh && Math.abs(old - fresh) <= MOST;
  });
}

const rowsOf = (app: ParentNode, name: string): Map<string, HTMLElement> => {
  const rows = new Map<string, HTMLElement>();
  for (const row of app.querySelectorAll<HTMLElement>(`[${name}]`)) {
    const key = row.getAttribute(name);
    if (key && !rows.has(key)) rows.set(key, row);
  }
  return rows;
};

/** The headings by their words, less the count in them. */
const headsOf = (app: ParentNode, heads: string): Map<string, HTMLElement> =>
  new Map(heads ? [...app.querySelectorAll<HTMLElement>(heads)].map((head) => [(head.textContent ?? "").replace(/[\d()]+/g, "").trim(), head]) : []);

const topsOf = (rows: ReadonlyMap<string, HTMLElement>): Map<string, number> => new Map([...rows].map(([key, row]) => [key, row.getBoundingClientRect().top]));

/** The rows both paints hold, in one order: only then is it a row that came or went, not a list sorted anew. */
export function sameOrder(before: readonly string[], after: readonly string[]): boolean {
  const old = new Set(before);
  const fresh = new Set(after);
  const kept = after.filter((key) => old.has(key));
  return kept.length > 0 && before.filter((key) => fresh.has(key)).every((key, i) => key === kept[i]);
}

/** The lists on their way, and when they get there. */
let live: { readonly lists: readonly List[]; readonly until: number } = { lists: [], until: 0 };

/** Read before a paint; the call it returns, run after, glides what moved. Null when no list grew or shrank. */
export function captureListRows(app: ParentNode, grown: readonly List[]): (() => void) | null {
  // A second paint on the way (a save's date, a page's picture) puts new rows there: they go on from where the old ones were.
  const going = performance.now() < live.until ? live.lists : [];
  const lists = [...new Set([...grown, ...going])];
  if (lists.length === 0 || typeof Element.prototype.animate !== "function" || reducedMotion()) return null;
  const before = lists.map((list) => ({ list, rows: topsOf(rowsOf(app, list.name)), heads: topsOf(headsOf(app, list.heads)) }));
  return () => {
    const full = settleMs();
    if (full <= 0) return;
    const start = performance.now();
    const easing = settleEase();
    const moves: { el: HTMLElement; dy: number; duration: number }[] = [];
    if (grown.length > 0) live = { lists, until: start + full };
    for (const { list, rows, heads } of before) {
      const now = rowsOf(app, list.name);
      if (!sameOrder([...rows.keys()], [...now.keys()])) continue;
      const duration = grown.includes(list) ? full : live.until - start;
      if (duration <= 0) continue;
      for (const [was, els] of [[rows, now], [heads, headsOf(app, list.heads)]] as const) {
        for (const [key, el] of els) {
          const top = was.get(key);
          if (top === undefined) continue;
          const box = laidOutBox(el);
          // The same row, still on its way to the same place.
          if (el.getAnimations().length > 0 && Math.abs(el.getBoundingClientRect().top - top) < 1) continue;
          const seen = (at: number): boolean => at + box.height > 0 && at < window.innerHeight;
          if (box.height > 0 && Math.abs(top - box.top) > 1 && (seen(top) || seen(box.top))) moves.push({ el, dy: top - box.top, duration });
        }
      }
    }
    for (const { el, dy, duration } of moves) fromFirstFrame(el.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], { duration, easing }));
  };
}
