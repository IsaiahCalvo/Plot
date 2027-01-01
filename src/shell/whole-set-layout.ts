import { PX_PER_IN, clampZoom } from "../sheet/camera.ts";

/** The board zooms out further than the desk's 4%, so "show every page" fits a set of 100 Sheets in the window. */
export const BOARD_MIN_ZOOM = 0.01;

export function clampBoard(zoom: number): number {
  return zoom < clampZoom(0) ? Math.max(BOARD_MIN_ZOOM, zoom) : clampZoom(zoom);
}

/**
 * The whole set view's pure model (docs/ui/whole-set/DESIGN.md): where each
 * page sits on the board, which pages are near the view, which page is the
 * current one, and the camera that shows a page. Board units are paper pixels
 * (96 a paper inch at 100%); the camera is the desk's: screen px per board px
 * plus where the board's origin sits in the window.
 */

/** Survey's Pages row: Single, Double, Cover and Grid (KAL-1001). */
export type Arrange = "column" | "double" | "cover" | "grid";

/** Survey's Scroll row: down, across, or one page (or pair) at a time. */
export type Flow = "down" | "across" | "page";

export type SetPageInput = { sheetId: string; section: string; widthIn: number; heightIn: number };

/** A page on the board; `room` is the free board px above it, where its name goes. The first row has nothing above it, so it gets the same room as every other row and its names never turn into chips while later rows show theirs above (UI audit 9). */
export type PageRect = { sheetId: string; x: number; y: number; w: number; h: number; room: number };

export type BoardCam = { zoom: number; x: number; y: number };

export type View = { width: number; height: number };

/** One inch between pages. */
export const PAGE_GAP = PX_PER_IN;
/**
 * Room above a page for its name. The name hugs its own page and the rest of
 * the room keeps it clear of the page above (UI audit 6: with 0.6 in, at 15 %
 * a name sat 3 px under the page above and read as that page's caption).
 */
export const LABEL_ROOM = 1.2 * PX_PER_IN;
/** The grid is looked at zoomed far out: more room between rows, so a name still fits, clear of the row above, at 6%. */
export const GRID_LABEL_ROOM = 4.8 * PX_PER_IN;

/** More room above a row where a Section starts, for the Section's name over the name of its first page. */
export const SECTION_ROOM = 5 * PX_PER_IN;
/** The grid is laid out to fill a window about this wide for its height. */
const GRID_ASPECT = 1.6;

/** Where a Section's name goes in the grid: over its first page, board px. `y` is that page's top; `w` runs to the next Section in the row. */
export type SectionSpot = { section: string; x: number; y: number; w: number };

/** A Section's pages, cut into runs no longer than `across` (a long Section wraps). */
function sectionRuns(pages: readonly SetPageInput[], across: number): SetPageInput[][] {
  const runs: SetPageInput[][] = [];
  for (const page of pages) {
    const run = runs.at(-1);
    if (run && run[0]!.section === page.section && run.length < across) run.push(page);
    else runs.push([page]);
  }
  return runs;
}

/**
 * The grid's rows, each a list of runs of one Section. The set keeps its bound
 * order, A, B, C..., and each Section starts under its own name; short Sections
 * share a row, so a set of many one-page Sections still fits the window (UI
 * audit 8: one row each put L to T below the fold). A Section breaks across
 * rows only when it is longer than a row.
 */
export function sectionRows(pages: readonly SetPageInput[], across: number): SetPageInput[][][] {
  const rows: SetPageInput[][][] = [];
  let row: SetPageInput[][] = [];
  let used = 0;
  for (const run of sectionRuns(pages, across)) {
    if (row.length > 0 && used + run.length > across) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(run);
    used += run.length;
  }
  if (row.length > 0) rows.push(row);
  return rows;
}

/** Whether a new Section starts in each row; a row that only goes on with a long Section has no name over it. */
function rowsWithNames(rows: readonly SetPageInput[][][]): boolean[] {
  let last: string | null = null;
  return rows.map((row) => {
    const starts = row.some((run) => run[0]!.section !== last);
    last = row.at(-1)![0]!.section;
    return starts;
  });
}

function gridSize(rows: readonly SetPageInput[][][], w: number, h: number): { width: number; height: number } {
  const across = Math.max(...rows.map((row) => row.reduce((sum, run) => sum + run.length, 0)));
  const named = rowsWithNames(rows).filter(Boolean).length;
  return { width: across * (w + PAGE_GAP), height: rows.length * (h + PAGE_GAP + GRID_LABEL_ROOM) + named * SECTION_ROOM };
}

/**
 * Pages across for the Section grid: the row length that shows the pages
 * largest in a window `aspect` times as wide as tall; fewer across on a tie.
 */
export function sectionAcross(pages: readonly SetPageInput[], aspect = GRID_ASPECT): number {
  if (pages.length === 0) return 2;
  const w = Math.max(...pages.map((page) => page.widthIn)) * PX_PER_IN;
  const h = Math.max(...pages.map((page) => page.heightIn)) * PX_PER_IN;
  let best = 2;
  let bestZoom = 0;
  for (let across = 2; across <= Math.max(2, pages.length); across += 1) {
    const size = gridSize(sectionRows(pages, across), w, h);
    const zoom = Math.min(aspect / size.width, 1 / size.height);
    if (zoom > bestZoom * (1 + 1e-9)) {
      best = across;
      bestZoom = zoom;
    }
  }
  return best;
}

/**
 * The grid: pages in rows of Sections, and where each Section's name goes. The
 * pages stand in columns, the same from row to row, so a Section that starts
 * partway along a row still lines up with the pages above it.
 */
export function layoutGrid(pages: readonly SetPageInput[], aspect = GRID_ASPECT, across = sectionAcross(pages, aspect)): { rects: PageRect[]; sections: SectionSpot[] } {
  const rects: PageRect[] = [];
  const sections: SectionSpot[] = [];
  const column = Math.max(0, ...pages.map((page) => page.widthIn * PX_PER_IN)) + PAGE_GAP;
  const rows = sectionRows(pages, across);
  const named = rowsWithNames(rows);
  let y = LABEL_ROOM;
  rows.forEach((runs, row) => {
    if (named[row]) y += SECTION_ROOM;
    let at = 0;
    let tallest = 0;
    for (const run of runs) {
      // A wrapped Section's next row goes on under its one name.
      if (sections.at(-1)?.section !== run[0]!.section) sections.push({ section: run[0]!.section, x: at * column, y, w: run.length * column - PAGE_GAP });
      for (const page of run) {
        const w = page.widthIn * PX_PER_IN;
        const h = page.heightIn * PX_PER_IN;
        rects.push({ sheetId: page.sheetId, x: at * column, y, w, h, room: GRID_LABEL_ROOM + PAGE_GAP });
        at += 1;
        tallest = Math.max(tallest, h);
      }
    }
    y += tallest + PAGE_GAP + GRID_LABEL_ROOM;
  });
  return { rects, sections };
}

/** How a name over a page is sized on screen: full height, the least it can be read at, and the gap it keeps from the page above. */
export const NAME_PX = { full: 18, least: 12, clear: 10 } as const;

/**
 * A Section's name on screen: how far its bottom sits above its first page, and
 * its height. It stands on that page's own name; zoomed so far out that page
 * names have left, it takes their place. Null when there is no room to read it.
 */
export function sectionNameAt(zoom: number): { up: number; height: number } | null {
  const pageRoom = Math.floor((GRID_LABEL_ROOM + PAGE_GAP) * zoom - NAME_PX.clear / 2);
  const up = pageRoom >= NAME_PX.least ? Math.min(pageRoom, NAME_PX.full) : 0;
  const height = Math.min(NAME_PX.full, Math.floor((GRID_LABEL_ROOM + PAGE_GAP + SECTION_ROOM) * zoom - NAME_PX.clear / 2) - up);
  return height >= NAME_PX.least ? { up, height } : null;
}

/** The pages that stand side by side: one, two, or (Cover) the first alone and then two. */
export function spreadsOf<T>(pages: readonly T[], arrange: Arrange): T[][] {
  if (arrange !== "double" && arrange !== "cover") return pages.map((page) => [page]);
  const spreads: T[][] = [];
  let at = 0;
  if (arrange === "cover" && pages.length > 0) {
    spreads.push([pages[0]!]);
    at = 1;
  }
  for (; at < pages.length; at += 2) spreads.push(pages.slice(at, at + 2));
  return spreads;
}

/** One spread's pages side by side, their tops in line. A cover stands on the right, as a book's first page does. */
function placeSpread(spread: readonly SetPageInput[], x: number, y: number, room: number, onRight: boolean): { rects: PageRect[]; width: number; height: number } {
  const rects: PageRect[] = [];
  let at = onRight ? x + spread[0]!.widthIn * PX_PER_IN + PAGE_GAP : x;
  const from = x;
  let height = 0;
  for (const page of spread) {
    const w = page.widthIn * PX_PER_IN;
    const h = page.heightIn * PX_PER_IN;
    rects.push({ sheetId: page.sheetId, x: at, y, w, h, room });
    at += w + PAGE_GAP;
    height = Math.max(height, h);
  }
  return { rects, width: at - PAGE_GAP - from, height };
}

/** Spreads one under the other, or one beside the other. */
function layoutSpreads(pages: readonly SetPageInput[], arrange: Arrange, flow: "down" | "across"): PageRect[] {
  const spreads = spreadsOf(pages, arrange).map((spread, i) => ({ spread, onRight: arrange === "cover" && i === 0 && pages.length > 1 }));
  const rects: PageRect[] = [];
  if (flow === "across") {
    let x = 0;
    for (const { spread, onRight } of spreads) {
      const placed = placeSpread(spread, x, LABEL_ROOM, LABEL_ROOM, onRight);
      rects.push(...placed.rects);
      x += placed.width + PAGE_GAP;
    }
    return rects;
  }
  const widths = spreads.map(({ spread, onRight }) => placeSpread(spread, 0, 0, 0, onRight).width);
  const widest = Math.max(0, ...widths);
  let y = LABEL_ROOM;
  spreads.forEach(({ spread, onRight }, i) => {
    const placed = placeSpread(spread, (widest - widths[i]!) / 2, y, LABEL_ROOM + PAGE_GAP, onRight);
    rects.push(...placed.rects);
    y += placed.height + PAGE_GAP + LABEL_ROOM;
  });
  return rects;
}

/** The grid read across: pages go down each column of `down` rows, then on to the next column. */
function layoutGridAcross(pages: readonly SetPageInput[], down: number): PageRect[] {
  const column = Math.max(0, ...pages.map((page) => page.widthIn * PX_PER_IN)) + PAGE_GAP;
  const row = Math.max(0, ...pages.map((page) => page.heightIn * PX_PER_IN)) + PAGE_GAP + GRID_LABEL_ROOM;
  return pages.map((page, i) => ({
    sheetId: page.sheetId,
    x: Math.floor(i / down) * column,
    y: LABEL_ROOM + (i % down) * row,
    w: page.widthIn * PX_PER_IN,
    h: page.heightIn * PX_PER_IN,
    room: GRID_LABEL_ROOM + PAGE_GAP,
  }));
}

/** The pages on the board for a state. Page by page, that is only the spread the open Sheet is in. */
export function layoutSet(
  pages: readonly SetPageInput[],
  state: Pick<WholeSetState, "arrange" | "columns" | "flow">,
  view: { readonly aspect?: number; readonly open?: string | null } = {},
): { rects: PageRect[]; sections: SectionSpot[] } {
  if (state.arrange === "grid") {
    const auto = sectionAcross(pages, view.aspect);
    if (state.flow !== "across") return layoutGrid(pages, view.aspect, state.columns ?? auto);
    return { rects: layoutGridAcross(pages, state.columns ?? Math.max(1, Math.ceil(pages.length / auto))), sections: [] };
  }
  if (state.flow !== "page") {
    return { rects: state.arrange === "column" && !state.flow ? layoutPages(pages, "column") : layoutSpreads(pages, state.arrange, state.flow ?? "down"), sections: [] };
  }
  const spreads = spreadsOf(pages, state.arrange);
  const at = Math.max(0, spreads.findIndex((spread) => spread.some((page) => page.sheetId === view.open)));
  const spread = spreads[at];
  if (!spread) return { rects: [], sections: [] };
  return { rects: placeSpread(spread, 0, LABEL_ROOM, LABEL_ROOM, state.arrange === "cover" && at === 0 && pages.length > 1).rects, sections: [] };
}

/** The first Sheet of the pair after or before the one a Sheet is in; null past the ends. */
export function stepSpread(ids: readonly string[], arrange: Arrange, from: string | null, direction: 1 | -1): string | null {
  const spreads = spreadsOf(ids, arrange);
  const at = spreads.findIndex((spread) => from !== null && spread.includes(from));
  return spreads[at < 0 ? 0 : at + direction]?.[0] ?? null;
}

export function layoutPages(pages: readonly SetPageInput[], arrange: Arrange): PageRect[] {
  const rects: PageRect[] = [];
  if (arrange === "column") {
    const widest = Math.max(0, ...pages.map((page) => page.widthIn * PX_PER_IN));
    let y = LABEL_ROOM;
    for (const page of pages) {
      const w = page.widthIn * PX_PER_IN;
      const h = page.heightIn * PX_PER_IN;
      rects.push({ sheetId: page.sheetId, x: (widest - w) / 2, y, w, h, room: LABEL_ROOM + PAGE_GAP });
      y += h + PAGE_GAP + LABEL_ROOM;
    }
    return rects;
  }
  if (arrange !== "grid") return layoutSpreads(pages, arrange, "down");
  return layoutGrid(pages).rects;
}

/** Pages across in the grid: a square-ish overview, five across for the Sample School's 21 Sheets. */
export function gridAcross(count: number): number {
  return Math.max(2, Math.ceil(Math.sqrt(count)));
}

/** The whole board, for the fit that shows every page. */
export function boardBounds(rects: readonly PageRect[]): { x: number; y: number; w: number; h: number } {
  if (rects.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  const x0 = Math.min(0, ...rects.map((r) => r.x));
  // From 0: the grid's Section names sit over the names of the first row.
  const y0 = Math.min(0, ...rects.map((r) => r.y - LABEL_ROOM));
  const x1 = Math.max(...rects.map((r) => r.x + r.w));
  const y1 = Math.max(...rects.map((r) => r.y + r.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** A page's box on screen, in px from the board view's top left. */
export function screenRect(rect: PageRect, cam: BoardCam): { left: number; top: number; width: number; height: number } {
  return { left: cam.x + rect.x * cam.zoom, top: cam.y + rect.y * cam.zoom, width: rect.w * cam.zoom, height: rect.h * cam.zoom };
}

/** How much of the window a page covers, in square screen px. */
export function shownArea(rect: PageRect, cam: BoardCam, view: View): number {
  const s = screenRect(rect, cam);
  const w = Math.min(view.width, s.left + s.width) - Math.max(0, s.left);
  const h = Math.min(view.height, s.top + s.height) - Math.max(0, s.top);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Pages within `margin` windows of the view: 1 brings a page alive, 2 lets it
 * go back to blank (the gap between the two stops a page flickering).
 */
export function pagesNear(rects: readonly PageRect[], cam: BoardCam, view: View, margin: number): Set<string> {
  const padX = view.width * margin;
  const padY = view.height * margin;
  const near = new Set<string>();
  for (const rect of rects) {
    const s = screenRect(rect, cam);
    if (s.left + s.width >= -padX && s.left <= view.width + padX && s.top + s.height >= -padY && s.top <= view.height + padY) near.add(rect.sheetId);
  }
  return near;
}

/**
 * Acrobat's rule: the current page is the one that fills most of the window.
 * The page already current stays unless another fills clearly more (a quarter
 * more), so a page on the edge does not flip back and forth.
 */
export function currentPage(rects: readonly PageRect[], cam: BoardCam, view: View, current: string | null): string | null {
  let best: string | null = null;
  let bestArea = 0;
  let currentArea = 0;
  for (const rect of rects) {
    const area = shownArea(rect, cam, view);
    if (rect.sheetId === current) currentArea = area;
    if (area > bestArea) {
      best = rect.sheetId;
      bestArea = area;
    }
  }
  if (!best) return current;
  if (current && currentArea > 0 && bestArea <= currentArea * 1.25) return current;
  return best;
}

/** Keep the point under the cursor still while the zoom changes. */
export function zoomAbout(cam: BoardCam, nextZoom: number, px: number, py: number): BoardCam {
  const zoom = clampBoard(nextZoom);
  const f = zoom / cam.zoom;
  return { zoom, x: px - (px - cam.x) * f, y: py - (py - cam.y) * f };
}

/** The camera that puts a page's top left at a screen point, at a zoom. */
export function camForPagePlace(rect: PageRect, zoom: number, left: number, top: number): BoardCam {
  return { zoom, x: left - rect.x * zoom, y: top - rect.y * zoom };
}

/** Fit one page in the window, centered, with a margin, clear of what floats over its top and bottom. */
export function camToFitPage(rect: PageRect, view: View, pad = 48, cover: Cover = { top: 0, bottom: 0 }): BoardCam {
  const top = Math.max(pad, cover.top + pad / 4);
  const tall = view.height - top - Math.max(pad, cover.bottom + pad / 4);
  const zoom = clampZoom(Math.min((view.width - pad * 2) / rect.w, tall / rect.h));
  return camForPagePlace(rect, zoom, (view.width - rect.w * zoom) / 2, top + (tall - rect.h * zoom) / 2);
}

/** The box round a few pages, as one page: a pair is fitted as one. */
export function rectAround(rects: readonly PageRect[]): PageRect | null {
  if (rects.length === 0) return null;
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return {
    sheetId: rects[0]!.sheetId,
    x,
    y,
    w: Math.max(...rects.map((r) => r.x + r.w)) - x,
    h: Math.max(...rects.map((r) => r.y + r.h)) - y,
    room: rects[0]!.room,
  };
}

/** Fit a page's width or height in the window. The other way it is centered, or starts at the page's top left when it is longer than the window. */
export function camToFitAxis(rect: PageRect, view: View, axis: "width" | "height", cover: Cover = { top: 0, bottom: 0 }, pad = 24): BoardCam {
  const top = cover.top + pad;
  const tall = Math.max(1, view.height - top - cover.bottom - pad);
  const wide = Math.max(1, view.width - pad * 2);
  const zoom = clampZoom(axis === "width" ? wide / rect.w : tall / rect.h);
  const w = rect.w * zoom;
  const h = rect.h * zoom;
  return camForPagePlace(rect, zoom, w > wide + 0.5 ? pad : (view.width - w) / 2, h > tall + 0.5 ? top : top + (tall - h) / 2);
}

/** Window px covered by the floating page tabs (top) and the dock (bottom). */
export type Cover = { top: number; bottom: number };

/** Fit the whole board in the window, clear of what floats over its top and bottom. */
export function camToFitAll(rects: readonly PageRect[], view: View, pad = 48, cover: Cover = { top: 0, bottom: 0 }): BoardCam {
  const b = boardBounds(rects);
  if (b.w <= 0 || b.h <= 0) return { zoom: 1, x: 0, y: 0 };
  const top0 = Math.max(pad, cover.top + pad / 2);
  const tall = view.height - top0 - Math.max(pad, cover.bottom + pad / 2);
  const zoom = clampBoard(Math.min((view.width - pad * 2) / b.w, tall / b.h));
  // A set too big to fit even at the smallest zoom starts at its first page.
  const top = b.h * zoom > tall ? top0 : top0 + (tall - b.h * zoom) / 2;
  const left = b.w * zoom > view.width - pad * 2 ? pad : (view.width - b.w * zoom) / 2;
  return { zoom, x: left - b.x * zoom, y: top - b.y * zoom };
}

/**
 * Go to a page from the page list, at the zoom he has: its top (and name) a
 * little below the page tabs, centered across. A page that would be smaller
 * than a third of the window is fitted instead. `middle`: nothing stands over
 * or under the page (Page by page, Across), so one that fits stands in the middle.
 */
export function camToShowPage(rect: PageRect, cam: BoardCam, view: View, pad = 24, cover: Cover = { top: 0, bottom: 0 }, middle = false): BoardCam {
  if (rect.h * cam.zoom < view.height / 3 && rect.w * cam.zoom < view.width / 3) return camToFitPage(rect, view, 48, cover);
  const left = rect.w * cam.zoom <= view.width ? (view.width - rect.w * cam.zoom) / 2 : pad;
  const top = cover.top + pad + LABEL_ROOM * cam.zoom;
  const spare = view.height - cover.bottom - pad - top - rect.h * cam.zoom;
  return camForPagePlace(rect, cam.zoom, left, middle && spare > 0 ? top + spare / 2 : top);
}

/**
 * The window got wider or narrower (a side panel): the middle of his view stays in the middle. What stood
 * whole across the old window still stands whole in a narrower one, so the board shrinks about that middle
 * by just as much as it takes. A page he has zoomed into past the window's sides keeps its zoom.
 */
export function camForWidth(kept: PageRect | null, cam: BoardCam, from: View, to: View): BoardCam {
  let zoom = cam.zoom;
  if (kept && to.width < from.width) {
    const s = screenRect(kept, cam);
    const reach = Math.max(from.width / 2 - s.left, s.left + s.width - from.width / 2);
    const spare = from.width / 2 - reach;
    if (reach > 0 && spare >= 0) zoom = clampBoard(cam.zoom * Math.min(1, Math.max(1, to.width / 2 - Math.min(spare, 24)) / reach));
  }
  const f = zoom / cam.zoom;
  return { zoom, x: to.width / 2 - (from.width / 2 - cam.x) * f, y: to.height / 2 - (to.height / 2 - cam.y) * f };
}

/** Part of the way from one camera to another, for a glide. */
export function camBetween(from: BoardCam, to: BoardCam, t: number): BoardCam {
  const mix = (a: number, b: number): number => a + (b - a) * t;
  return { zoom: mix(from.zoom, to.zoom), x: mix(from.x, to.x), y: mix(from.y, to.y) };
}

/** The page after or before one, in set order; null past the ends. */
export function stepPage(rects: readonly PageRect[], from: string | null, direction: 1 | -1): string | null {
  const at = rects.findIndex((rect) => rect.sheetId === from);
  const to = at < 0 ? 0 : at + direction;
  return rects[to]?.sheetId ?? null;
}

// --- kept per job, per browser ---------------------------------------------

/** `columns` and `flow` are kept only when he picked them: no columns is Auto, no flow is Down. */
export type WholeSetState = { on: boolean; arrange: Arrange; columns?: number; flow?: "across" | "page" };

/** Survey's Columns row after Auto. */
export const COLUMN_CHOICES: readonly number[] = [2, 3, 4, 5, 6];

export const WHOLE_SET_OFF: WholeSetState = { on: false, arrange: "column" };

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStore(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export function wholeSetKey(jobPath: string): string {
  return `plot.wholeSet.v1:${jobPath}`;
}

export function parseWholeSet(raw: string | null | undefined): WholeSetState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { on?: unknown; arrange?: unknown; columns?: unknown; flow?: unknown };
    if (typeof value !== "object" || value === null || typeof value.on !== "boolean") return null;
    const arrange = value.arrange === "grid" || value.arrange === "double" || value.arrange === "cover" ? value.arrange : "column";
    const flow = value.flow === "across" || (value.flow === "page" && (arrange === "double" || arrange === "cover")) ? value.flow : null;
    return {
      on: value.on,
      arrange,
      ...(typeof value.columns === "number" && COLUMN_CHOICES.includes(value.columns) ? { columns: value.columns } : {}),
      ...(flow ? { flow } : {}),
    };
  } catch {
    return null;
  }
}

/** What he left this job in, in this browser. Never throws. */
export function readWholeSet(jobPath: string, storage: Store | null = browserStore()): WholeSetState {
  try {
    return parseWholeSet(storage?.getItem(wholeSetKey(jobPath))) ?? WHOLE_SET_OFF;
  } catch {
    return WHOLE_SET_OFF;
  }
}

export function writeWholeSet(jobPath: string, state: WholeSetState, storage: Store | null = browserStore()): void {
  try {
    if (!state.on && state.arrange === "column" && !state.flow && !state.columns) storage?.removeItem(wholeSetKey(jobPath));
    else storage?.setItem(wholeSetKey(jobPath), JSON.stringify(state));
  } catch {
    // Storage blocked: the view still works now; next time starts at one view.
  }
}

// --- the View card's Pages, Columns and Scroll rows (Survey's AppShell.jsx viewCardBody) ------------

/** With the whole set off, the desk shows one Sheet at a time: Single, Page by page. */
export function pagesNow(state: WholeSetState): Arrange {
  return state.on ? state.arrange : "column";
}

export function scrollNow(state: WholeSetState): Flow {
  return state.on ? (state.flow ?? "down") : "page";
}

function withScroll(state: WholeSetState, arrange: Arrange, scroll: Flow): WholeSetState {
  const columns = state.columns ? { columns: state.columns } : {};
  if (arrange === "column" && scroll === "page") return { on: false, arrange, ...columns };
  // A grid has no page by page: it scrolls down.
  const flow = scroll === "across" ? { flow: "across" as const } : scroll === "page" && arrange !== "grid" ? { flow: "page" as const } : {};
  return { on: true, arrange, ...columns, ...flow };
}

export function pickPages(state: WholeSetState, arrange: Arrange): WholeSetState {
  return withScroll(state, arrange, scrollNow(state));
}

export function pickScroll(state: WholeSetState, scroll: Flow): WholeSetState {
  return withScroll(state, pagesNow(state), scroll);
}

/** `null` is Auto. The row is for a grid alone. */
export function pickColumns(state: WholeSetState, columns: number | null): WholeSetState {
  const { columns: _was, ...rest } = state;
  return columns ? { ...rest, columns } : rest;
}
