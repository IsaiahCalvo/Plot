import { applyDarkPages, loadDarkPages } from "../vendor/survey-feel/darkPages.js";
import { applyPageGrid, applyPageGridSettings, loadPageGrid, loadPageGridSettings, pageGridBaseStepPt, pageGridUsesDrawingScale, type PageGridSettings } from "../vendor/survey-feel/pageGrid.js";
import { watchScreenDensity } from "../sheet/screen-density.ts";
import { applyThinLines, ensureThinLinesFilters, loadThinLines } from "../vendor/survey-feel/thinLines.js";
import { bottomBarsInset, barsSize } from "./bottom-bars.ts";
import { camera, repaintApp, selectItems } from "./contracts.ts";
import { marksHidden, uniformLines } from "./view-store.ts";

/**
 * How a Page looks on screen: Survey's Paper, Thin PDF lines, Page grid, Dark pages and Hide all marks, with
 * Survey's own files for the values (src/vendor/survey-feel) and view-looks.css for Plot's Pages (KAL-1001).
 * None of it is in the job, a print or an export.
 */

/** Real feet in one unit of the grid's drawing sizes. */
const FEET: Readonly<Record<string, number>> = { ft: 1, m: 1 / 0.3048 };

/** The grid as it shows now, a slider's glide too: its step in points, and in real feet for a drawing size. */
let gridNow: { readonly base: number; readonly feet: number | null } = { base: 36, feet: null };
export const gridShowing = (): typeof gridNow => gridNow;

/** Told of every change to the grid, the paper and the slider's glide, for what is painted and not styled (the whole set). */
export const looksChanged = new Set<() => void>();
const tell = (): void => looksChanged.forEach((run) => run());

/** A drawing size (ft, m) follows each Page's own Drawing Scale: view-looks.css multiplies it by the Page's points in a foot. */
export function applyGridStep(settings: PageGridSettings): void {
  const root = document.documentElement;
  applyPageGridSettings(settings);
  const feet = pageGridUsesDrawingScale(settings) ? settings.customValue * (FEET[settings.customUnit] ?? 1) : null;
  if (feet === null) root.style.removeProperty("--page-grid-feet");
  else root.style.setProperty("--page-grid-feet", String(feet));
  gridNow = { base: pageGridBaseStepPt(settings), feet };
  tell();
}

/**
 * Survey's filter makes a line grow by screen pixels. Plot's plan is drawn once and scaled, which scales the
 * filter with it, so the filter is made again for the zoom the page rests at.
 */
let filterTimer = 0;
export function syncThinLines(): void {
  if (!document.documentElement.hasAttribute("data-thin-lines")) return;
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  const plan = desk?.querySelector<HTMLElement>("[data-viewport-world]");
  const number = (el: HTMLElement | null | undefined, name: string): number => Number.parseFloat(el?.style.getPropertyValue(name) ?? "") || 1;
  const zoom = number(desk, "--desk-zoom") * number(plan, "--plan-zoom");
  ensureThinLinesFilters(document, Math.max(0.05, (window.devicePixelRatio || 1) * zoom));
}

function thinLinesSoon(): void {
  window.clearTimeout(filterTimer);
  filterTimer = window.setTimeout(syncThinLines, 120);
}

let chip: HTMLElement | null = null;

/** Survey's "Marks hidden · Show" notice, over the bars along the bottom. */
function syncChip(): void {
  const hidden = marksHidden.get();
  document.documentElement.toggleAttribute("data-marks-hidden", hidden);
  if (!hidden) {
    chip?.remove();
    chip = null;
    return;
  }
  if (!chip) {
    chip = document.createElement("div");
    chip.className = "marks-hidden-chip";
    chip.setAttribute("role", "status");
    chip.innerHTML = `<span>Marks hidden</span><button type="button" class="marks-hidden-show">Show</button>`;
    chip.querySelector("button")!.addEventListener("click", () => marksHidden.set(false));
    document.body.append(chip);
  }
  chip.style.bottom = `${bottomBarsInset() + 8}px`;
}

/** Once, at start, before the first paint: what he left on is on. */
export function installViewLooks(): void {
  watchScreenDensity();
  applyDarkPages(loadDarkPages());
  applyPageGrid(loadPageGrid());
  applyGridStep(loadPageGridSettings());
  applyThinLines(loadThinLines());
  camera.onChange(thinLinesSoon);
  window.addEventListener("resize", thinLinesSoon);
  window.addEventListener("survey:thin-lines-change", syncThinLines);
  window.addEventListener("survey:page-grid-settings-change", (event) => applyGridStep((event as CustomEvent<PageGridSettings>).detail));
  window.addEventListener("survey:dark-pages-change", tell);
  window.addEventListener("survey:page-grid-change", tell);
  window.addEventListener("survey:paper-overlay-change", tell);
  thinLinesSoon();
  barsSize.onChange(syncChip);
  marksHidden.onChange((hidden) => {
    // Nothing he can't see stays picked.
    if (hidden) selectItems.peek()?.([]);
    syncChip();
    repaintApp.peek()?.();
  });
  uniformLines.onChange(() => repaintApp.peek()?.());
}
