/**
 * A long table lays out only the rows he has come near. The engine makes every row at once, and a Cable Schedule of
 * 1,900 rows (27,000 cells, two in each row held still while it scrolls) then stopped the page for half a second as the
 * browser placed them all (KAL-1016). Every row is in the table from the start, so sort, find, copy and the checks see
 * them all. Only its place on screen waits: a blank of the same height stands under the table until he scrolls near.
 */
const LONG = 300;
/** Rows laid out past the last one in the window; fewer than NEAR left brings the next ones. */
const AHEAD = 60;
const NEAR = 25;
const FIRST = 100;
/** A row's height, as in panels.css. */
const ROW = 32;
const LATER = "is-later";

export type LaterRows = {
  /** Call after the rows are made, sorted or hidden. */
  settle(rows: readonly HTMLElement[], hidden: ReadonlySet<number>): void;
  /** Lay out down to this row now: it is about to be picked, read or scrolled to (every key and pick comes through here). */
  until(y: number): void;
  /** The table is gone. */
  stop(): void;
};

export function laterRows(host: HTMLElement): LaterRows {
  /** Rows before this one are laid out. */
  let shown = 0;
  let state: "new" | "on" | "off" = "new";
  let rows: readonly HTMLElement[] = [];
  let hidden: ReadonlySet<number> = new Set();

  /** The row after the first `count` that no filter hides. */
  const past = (count: number): number => {
    let left = count;
    for (let y = 0; y < rows.length; y += 1) {
      if (left <= 0) return y;
      if (!hidden.has(y)) left -= 1;
    }
    return rows.length;
  };
  const blank = (): void => {
    let left = 0;
    for (let y = shown; y < rows.length; y += 1) if (!hidden.has(y)) left += 1;
    // Written on the one box, never as a custom property: that would restyle every cell inside.
    const box = host.querySelector<HTMLElement>(".jss_content");
    if (box) box.style.paddingBottom = left > 0 ? `${left * ROW}px` : "";
  };
  const until = (y: number): void => {
    if (state !== "on" || y < shown) return;
    const from = shown;
    shown = Math.min(rows.length, y + 1);
    for (let at = from; at < shown; at += 1) rows[at]!.classList.remove(LATER);
    blank();
    if (shown >= rows.length) stop();
  };
  const onScroll = (event: Event): void => {
    const wrap = event.target;
    if (!(wrap instanceof HTMLElement) || !wrap.contains(host)) return;
    const seen = (wrap.scrollTop + wrap.clientHeight) / ROW;
    if (past(seen + NEAR) > shown) until(past(seen + AHEAD));
  };
  const watch = { capture: true, passive: true } as const;
  function stop(): void {
    state = "off";
    rows = [];
    window.removeEventListener("scroll", onScroll, watch);
  }

  return {
    settle(nextRows, nextHidden) {
      if (state === "off" || (state === "new" && nextRows.length <= LONG)) return;
      rows = nextRows;
      hidden = nextHidden;
      shown = Math.min(rows.length, Math.max(shown, past(FIRST)));
      rows.forEach((row, y) => row.classList.toggle(LATER, y >= shown));
      blank();
      if (state === "on") return;
      state = "on";
      window.addEventListener("scroll", onScroll, watch);
    },
    until,
    stop,
  };
}
