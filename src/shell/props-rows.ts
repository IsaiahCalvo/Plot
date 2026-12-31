/**
 * A tick or a pick in the Properties panel can bring rows in or take some away: "In the set" off puts a note and a
 * button under it, and every row below stood 109px lower in one frame (KAL-1016). The rows and the sections under them
 * glide to their new places, and what is new fades in once they are off it.
 *
 * Rows are known by their section and their label, since a paint may turn one row's element into the next one's.
 */

/** More rows than this moving is another pick's panel, shown at once. */
const MOST = 40;

interface Place {
  readonly el: HTMLElement;
  readonly top: number;
  /** The section a row stands in, which carries it along. */
  readonly within: string | null;
}

const words = (row: Element): string =>
  (row.querySelector(".pp-label, label, button, span")?.textContent ?? row.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40);

function placesIn(panel: HTMLElement): Map<string, Place> {
  const places = new Map<string, Place>();
  for (const sect of panel.querySelectorAll<HTMLElement>("[data-pp-sect]")) {
    if (sect.getClientRects().length === 0) continue;
    const name = sect.dataset.ppSect ?? "";
    places.set(name, { el: sect, top: sect.getBoundingClientRect().top, within: null });
    for (const row of sect.querySelectorAll<HTMLElement>(":scope > .pp-body > *")) {
      if (row.getClientRects().length === 0) continue;
      const key = `${name} ${row.className.replace(/ is-\S+/g, "")} ${words(row)}`;
      if (!places.has(key)) places.set(key, { el: row, top: row.getBoundingClientRect().top, within: name });
    }
  }
  return places;
}

/** What the panel shows: another pick's rows are not this one's on the move. */
const subjectOf = (panel: HTMLElement): string => panel.querySelector(".props-head-text")?.textContent ?? "";

/** Read before a paint; the call it returns, run after, glides what moved. `time` gives the glide's length and curve. */
export function capturePanelRows(panel: HTMLElement, skip: string, time: () => { readonly ms: number; readonly easing: string }): (() => void) | null {
  // Rows that carry a key of their own slide by it (paint-slots.ts `captureRowMoves`).
  if (panel.querySelector(skip)) return null;
  const subject = subjectOf(panel);
  const before = placesIn(panel);
  if (before.size === 0) return null;
  return () => {
    if (panel.querySelector(skip) || subjectOf(panel) !== subject) return;
    const now = placesIn(panel);
    const fresh = [...now].filter(([key]) => !before.has(key));
    const gone = [...before.keys()].some((key) => !now.has(key));
    if ((fresh.length === 0 && !gone) || fresh.length > MOST) return;
    const { ms: duration, easing } = time();
    if (duration <= 0) return;
    const shift = (key: string): number => {
      const was = before.get(key);
      const is = now.get(key);
      return was && is ? was.top - is.top : 0;
    };
    for (const [key, { el, within }] of now) {
      if (!before.has(key)) {
        el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration, easing: "linear" });
        continue;
      }
      const dy = shift(key) - (within === null ? 0 : shift(within));
      if (Math.abs(dy) > 1) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], { duration, easing });
    }
  };
}
