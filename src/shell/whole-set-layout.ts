import { PX_PER_IN, clampZoom } from "../sheet/camera.ts";

/** The board zooms out further than the desk's 4%, so "show every page" fits a set of 100 Sheets in the window. */
export const BOARD_MIN_ZOOM = 0.01;

function clampBoard(zoom: number): number {
  return zoom < clampZoom(0) ? Math.max(BOARD_MIN_ZOOM, zoom) : clampZoom(zoom);
}

/**
 * The whole set view's pure model (docs/ui/whole-set/DESIGN.md): where each
 * page sits on the board, which pages are near the view, which page is the
 * current one, and the camera that shows a page. Board units are paper pixels
 * (96 a paper inch at 100%); the camera is the desk's: screen px per board px
 * plus where the board's origin sits in the window.
 */

export type Arrange = "column" | "grid";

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

/** The grid's left margin, where each Section's name sits beside its first row. */
export const SECTION_GUTTER = 4 * PX_PER_IN;
/** The grid is laid out to fill a window about this wide for its height. */
const GRID_ASPECT = 1.6;

/** Where a Section's name goes in the grid: in the margin left of its first page, board px. */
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
 * order, A, B, C..., and each Section starts at its own name; short Sections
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

function gridSize(rows: readonly SetPageInput[][][], w: number, h: number): { width: number; height: number } {
  const width = Math.max(...rows.map((row) => row.reduce((sum, run) => sum + SECTION_GUTTER + run.length * (w + PAGE_GAP), 0)));
  return { width, height: rows.length * (h + PAGE_GAP + GRID_LABEL_ROOM) };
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

/** The grid: pages in rows of Sections, and where each Section's name goes. */
export function layoutGrid(pages: readonly SetPageInput[], aspect = GRID_ASPECT): { rects: PageRect[]; sections: SectionSpot[] } {
  const rects: PageRect[] = [];
  const sections: SectionSpot[] = [];
  let y = LABEL_ROOM;
  sectionRows(pages, sectionAcross(pages, aspect)).forEach((runs, row) => {
    let x = 0;
    let tallest = 0;
    for (const run of runs) {
      // A wrapped Section's next row goes on under its one name.
      if (sections.at(-1)?.section !== run[0]!.section) sections.push({ section: run[0]!.section, x, y, w: SECTION_GUTTER });
      x += SECTION_GUTTER;
      for (const page of run) {
        const w = page.widthIn * PX_PER_IN;
        const h = page.heightIn * PX_PER_IN;
        rects.push({ sheetId: page.sheetId, x, y, w, h, room: GRID_LABEL_ROOM + PAGE_GAP });
        x += w + PAGE_GAP;
        tallest = Math.max(tallest, h);
      }
    }
    y += tallest + PAGE_GAP + GRID_LABEL_ROOM;
  });
  return { rects, sections };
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
  return layoutGrid(pages).rects;
}

/** Pages across in the grid: a square-ish overview, five across for the Sample School's 21 Sheets. */
export function gridAcross(count: number): number {
  return Math.max(2, Math.ceil(Math.sqrt(count)));
}

/** The whole board, for the fit that shows every page. */
export function boardBounds(rects: readonly PageRect[]): { x: number; y: number; w: number; h: number } {
  if (rects.length === 0) return { x: 0, y: 0, w: 0, h: 0 };
  // From 0: the grid's Section names sit in the margin left of the pages.
  const x0 = Math.min(0, ...rects.map((r) => r.x));
  const y0 = Math.min(...rects.map((r) => r.y - LABEL_ROOM));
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

/** Fit one page in the window, centered, with a margin. */
export function camToFitPage(rect: PageRect, view: View, pad = 48): BoardCam {
  const zoom = clampZoom(Math.min((view.width - pad * 2) / rect.w, (view.height - pad * 2) / rect.h));
  return camForPagePlace(rect, zoom, (view.width - rect.w * zoom) / 2, (view.height - rect.h * zoom) / 2);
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
 * little below the window's top, centered across. A page that would be smaller
 * than a third of the window is fitted instead.
 */
export function camToShowPage(rect: PageRect, cam: BoardCam, view: View, pad = 24): BoardCam {
  if (rect.h * cam.zoom < view.height / 3 && rect.w * cam.zoom < view.width / 3) return camToFitPage(rect, view);
  const left = rect.w * cam.zoom <= view.width ? (view.width - rect.w * cam.zoom) / 2 : pad;
  return camForPagePlace(rect, cam.zoom, left, pad + LABEL_ROOM * cam.zoom);
}

/** The page after or before one, in set order; null past the ends. */
export function stepPage(rects: readonly PageRect[], from: string | null, direction: 1 | -1): string | null {
  const at = rects.findIndex((rect) => rect.sheetId === from);
  const to = at < 0 ? 0 : at + direction;
  return rects[to]?.sheetId ?? null;
}

// --- kept per job, per browser ---------------------------------------------

export type WholeSetState = { on: boolean; arrange: Arrange };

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
    const value = JSON.parse(raw) as { on?: unknown; arrange?: unknown };
    if (typeof value !== "object" || value === null || typeof value.on !== "boolean") return null;
    return { on: value.on, arrange: value.arrange === "grid" ? "grid" : "column" };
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
    if (!state.on && state.arrange === "column") storage?.removeItem(wholeSetKey(jobPath));
    else storage?.setItem(wholeSetKey(jobPath), JSON.stringify(state));
  } catch {
    // Storage blocked: the view still works now; next time starts at one view.
  }
}
