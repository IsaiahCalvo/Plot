import { icon } from "./icons.ts";
import { fitNow, type Fit } from "./fit-now.ts";
import { tipAttrs } from "./tooltip.ts";
import { viewGlyph, type ViewGlyph } from "./view-glyphs.ts";
import { pagesNow, scrollNow, type Arrange, type Flow, type WholeSetState } from "./whole-set-layout.ts";

/** What the View card's rows offer and say, and the right strip's two buttons that lead to it (view-card.ts). */
export const FITS: readonly (readonly [Fit, string, ViewGlyph])[] = [
  ["fit-sheet", "Page", "fitPage"],
  ["fit-width", "Width", "fitWidth"],
  ["fit-height", "Height", "fitHeight"],
];
export const PAGES: readonly (readonly [Arrange, string, ViewGlyph])[] = [
  ["column", "Single", "pagesSingle"],
  ["double", "Double", "pagesDouble"],
  ["cover", "Cover", "pagesCover"],
  ["grid", "Grid", "pagesGrid"],
];
export const SCROLLS: readonly (readonly [Flow, string, ViewGlyph])[] = [
  ["down", "Down", "scrollDown"],
  ["across", "Across", "scrollAcross"],
  ["page", "Page by page", "scrollPage"],
];
/** What the strip's View button and the card's rows show for a state. Pure, for tests. */
export function viewRows(state: WholeSetState, fit: Fit | null): { fit: string; pages: string; columnsLabel: string; columns: string; scroll: string; grid: boolean } {
  const pages = pagesNow(state);
  const scroll = scrollNow(state);
  const grid = pages === "grid";
  const across = grid && scroll === "across";
  return {
    fit: FITS.find(([id]) => id === fit)?.[1] ?? "Custom",
    pages: PAGES.find(([id]) => id === pages)![1],
    columnsLabel: across ? "Rows" : "Columns",
    columns: grid ? (state.columns ? `${state.columns} ${across ? "down" : "across"}` : "Auto") : "Grid only",
    scroll: SCROLLS.find(([id]) => id === scroll)![1],
    grid,
  };
}

/** Whether the card is open, for the button's own paint. */
let open = false;
export function setViewCardOpen(now: boolean): void {
  open = now;
}

export const fullWords = (): string => (typeof document !== "undefined" && document.fullscreenElement ? "Exit full screen" : "Full screen");

/** The two buttons at the foot of the right strip: View, and Full screen under it. */
export function stripFootHtml(): string {
  const fit = FITS.find(([id]) => id === fitNow()) ?? FITS[0]!;
  const full = typeof document !== "undefined" && Boolean(document.fullscreenElement);
  return `<div class="right-strip-foot">
        <button type="button" class="rail-btn view-btn" data-view-open aria-haspopup="dialog" aria-expanded="${open}" ${tipAttrs("View", null, "left")}><span class="view-btn-caret">${icon("chevLeft", 10)}</span><span data-view-fit="${fit[0]}">${viewGlyph(fit[2])}</span></button>
        <button type="button" class="rail-btn" data-full-screen aria-pressed="${full}" ${tipAttrs(fullWords(), null, "left")}><span data-full-glyph>${viewGlyph(full ? "exitFullScreen" : "fullScreen")}</span></button>
      </div>`;
}

