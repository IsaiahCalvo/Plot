import { icon } from "./icons.ts";
import { marksHidden, setUniformLines, uniformLines } from "./view-store.ts";
import { applyGridStep } from "./view-looks.ts";
import { reducedMotion } from "./dialog-fade.ts";
import { loadDarkPages, setDarkPages } from "../vendor/survey-feel/darkPages.js";
import {
  PAGE_GRID_DENSITIES,
  PAGE_GRID_UNITS,
  animateNextPageGridChange,
  loadPageGrid,
  loadPageGridSettings,
  pageGridPresetValue,
  pageGridSliderPosition,
  pageGridSliderRawValue,
  pageGridSliderValue,
  pageGridUsesDrawingScale,
  setPageGrid,
  setPageGridSettings,
  type PageGridSettings,
} from "../vendor/survey-feel/pageGrid.js";
import { PAPER_NONE, PAPER_OVERLAY_GROUPS, getPaperOverlay, paperOverlayVars, setPaperOverlay } from "../vendor/survey-feel/paperOverlays.js";
import { THIN_LINE_LEVELS, loadThinLines, setThinLines } from "../vendor/survey-feel/thinLines.js";

/** The View card's own small cards: Survey's PaperOverlayMenu.jsx, ThinLinesMenu.jsx and PageGridSettings.jsx. */
export type Look = "paper" | "lines" | "grid" | "dark" | "hide";

export const looksOn = Object.assign(
  (): Readonly<Record<Look, boolean>> => ({
    paper: getPaperOverlay() !== PAPER_NONE,
    lines: loadThinLines() !== "off" || uniformLines.get(),
    grid: loadPageGrid(),
    dark: loadDarkPages(),
    hide: marksHidden.get(),
  }),
  {
    toggle(id: "dark" | "hide"): void {
      if (id === "dark") setDarkPages(!loadDarkPages());
      else marksHidden.set(!marksHidden.get());
    },
  },
);

const head = (title: string, end = ""): string => `<div class="view-flyout-head"><span>${title}</span>${end}</div>`;
const knob = `<span class="view-knob" aria-hidden="true"></span>`;

export function paperCardHtml(): string {
  const tile = (kind: { id: string; label: string }): string => {
    const vars = Object.entries(paperOverlayVars(kind.id)).map(([name, value]) => `${name}:${value}`).join(";").replaceAll('"', "&quot;");
    return `<button type="button" role="radio" class="paper-swatch" data-paper-kind="${kind.id}" aria-checked="false"><span class="paper-swatch-page" aria-hidden="true" style="${vars}"></span><span class="paper-swatch-name">${kind.label}</span></button>`;
  };
  return `${head("Paper")}<div class="paper-scroll">${PAPER_OVERLAY_GROUPS.map((group) => `<div class="paper-group" role="radiogroup" aria-label="${group.label}"><div class="paper-group-title">${group.label}</div><div class="paper-tiles">${group.kinds.map(tile).join("")}</div></div>`).join("")}</div>`;
}

export function linesCardHtml(): string {
  const rows = THIN_LINE_LEVELS.map((level) => `<button type="button" role="radio" class="view-flyout-row" data-thin-level="${level.id}" aria-checked="false"><span>${level.label}</span><span class="view-flyout-tick">${icon("check", 14)}</span></button>`).join("");
  return `${head("Thin PDF lines")}<div role="radiogroup" aria-label="Line boost">${rows}</div>
    <button type="button" role="switch" class="view-switch is-two" data-uniform-lines aria-checked="false"><span class="view-switch-text"><span>Ignore line weight</span><span class="view-switch-sub">Every PDF line one pixel wide</span></span>${knob}</button>
    <p class="view-hint">Makes faint lines easier to see. Only on your screen.</p>`;
}

export function gridCardHtml(): string {
  const presets = PAGE_GRID_DENSITIES.map((d) => `<button type="button" role="radio" class="view-cell" data-grid-density="${d.id}" aria-checked="false" aria-label="${d.label}, ${d.hint}">${d.label}</button>`).join("");
  const units = PAGE_GRID_UNITS.map((u) => `<option value="${u.id}">${u.label}</option>`).join("");
  return `${head("Page grid", `<button type="button" role="switch" class="view-switch is-head" data-grid-show aria-checked="false" aria-label="Show grid">${knob}</button>`)}
    <div class="grid-body" data-grid-body>
      <div class="view-seg" role="radiogroup" aria-label="Grid spacing preset" style="--cells:3">${presets}</div>
      <div class="grid-spacing"><span>Spacing</span><input type="text" inputmode="decimal" class="grid-value" data-kind="number" data-grid-value aria-label="Grid spacing value" autocomplete="off"><span class="pp-select grid-unit"><select data-grid-unit aria-label="Grid unit">${units}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></div>
      <input type="range" class="grid-slider" min="0" max="1000" step="1" data-grid-slider aria-label="Grid spacing">
      <p class="view-hint" data-grid-hint>Follows each page's scale. Pages with no scale keep a 1/2 in grid.</p>
    </div>`;
}

/** What the grid card shows: a preset is a paper size, so with a drawing unit saved it reads in inches. */
export function gridShown(settings: PageGridSettings): { value: number; unit: string } {
  if (settings.density === "custom") return { value: settings.customValue, unit: settings.customUnit };
  const paper = PAGE_GRID_UNITS.find((u) => u.id === settings.customUnit)?.paper;
  const unit = paper ? settings.customUnit : "in";
  return { value: pageGridPresetValue(settings.density, unit) ?? settings.customValue, unit };
}

/** The slider's thumb is being dragged: the value it stands at, not saved yet. */
let sliding: number | null = null;
let typing = false;

export function syncViewSettings(root: ParentNode): void {
  const checked = (selector: string, of: (el: HTMLElement) => boolean): void => root.querySelectorAll<HTMLElement>(selector).forEach((el) => el.setAttribute("aria-checked", String(of(el))));
  checked("[data-paper-kind]", (el) => el.dataset.paperKind === getPaperOverlay());
  checked("[data-thin-level]", (el) => el.dataset.thinLevel === loadThinLines());
  checked("[data-uniform-lines]", () => uniformLines.get());
  const body = root.querySelector<HTMLElement>("[data-grid-body]");
  if (!body) return;
  const settings = loadPageGridSettings();
  const shown = gridShown(settings);
  const value = sliding ?? shown.value;
  checked("[data-grid-show]", () => loadPageGrid());
  body.classList.toggle("is-off", !loadPageGrid());
  checked("[data-grid-density]", (el) => sliding === null && el.dataset.gridDensity === settings.density);
  const field = body.querySelector<HTMLInputElement>("[data-grid-value]")!;
  if (!typing) field.value = String(value);
  body.querySelector<HTMLSelectElement>("[data-grid-unit]")!.value = shown.unit;
  const slider = body.querySelector<HTMLInputElement>("[data-grid-slider]")!;
  const at = pageGridSliderPosition(value, shown.unit);
  if (sliding === null) slider.value = String(at);
  slider.style.setProperty("--fill-to", `${at / 10}%`);
  slider.setAttribute("aria-valuetext", `${value} ${shown.unit}`);
  body.querySelector<HTMLElement>("[data-grid-hint]")!.hidden = !pageGridUsesDrawingScale(settings);
}

const PT: Readonly<Record<string, number>> = { in: 72, mm: 72 / 25.4 };

/** in and mm hold the same size on paper; a drawing size starts from the value he had. */
export function gridUnitPick(settings: PageGridSettings, unit: string): PageGridSettings {
  const shown = gridShown(settings);
  const from = PT[shown.unit];
  const to = PT[unit];
  if (!from || !to) return { ...settings, customUnit: unit, density: "custom" };
  const value = Math.round(((shown.value * from) / to) * 100) / 100;
  return { ...settings, customUnit: unit, customValue: value > 0 ? value : settings.customValue };
}

/**
 * The grid follows the thumb by an eased, unrounded value, so it grows and shrinks smoothly; only the number
 * shown is tidy (Survey's useSmoothedSpacing, 60 ms in log space).
 */
const EASE_MS = 60;
let glide = { frame: 0, now: 0, to: 0, last: 0, unit: "in" };

function drawStep(value: number, unit: string): void {
  applyGridStep({ density: "custom", customValue: value, customUnit: unit });
}

function stopGlide(): void {
  cancelAnimationFrame(glide.frame);
  glide.frame = 0;
  glide.now = 0;
}

function glideTo(to: number, from: number, unit: string): void {
  glide.to = to;
  glide.unit = unit;
  if (!glide.now) glide.now = from > 0 ? from : to;
  if (reducedMotion()) {
    glide.now = to;
    drawStep(to, unit);
    return;
  }
  if (glide.frame) return;
  glide.last = 0;
  const step = (time: number): void => {
    const dt = glide.last ? Math.min(64, time - glide.last) : 16;
    glide.last = time;
    const next = glide.now * (glide.to / glide.now) ** (1 - Math.exp(-dt / EASE_MS));
    const done = Math.abs(Math.log(glide.to / next)) < 0.002;
    glide.now = done ? glide.to : next;
    drawStep(glide.now, glide.unit);
    glide.frame = done ? 0 : requestAnimationFrame(step);
  };
  glide.frame = requestAnimationFrame(step);
}

function save(next: PageGridSettings): void {
  stopGlide();
  setPageGridSettings(next);
}

function commitField(field: HTMLInputElement): void {
  typing = false;
  const value = Number(field.value);
  const settings = loadPageGridSettings();
  const shown = gridShown(settings);
  if (Number.isFinite(value) && value > 0 && value !== shown.value) save({ density: "custom", customValue: value, customUnit: shown.unit });
}

function endSlide(): void {
  if (sliding === null) return;
  const value = sliding;
  const unit = gridShown(loadPageGridSettings()).unit;
  sliding = null;
  animateNextPageGridChange();
  save({ density: "custom", customValue: value, customUnit: unit });
}

/** The small cards' presses and typing, for one View card. `done` writes the card again. */
export function bindViewSettings(card: HTMLElement, done: () => void): void {
  sliding = null;
  typing = false;
  card.addEventListener("click", (event) => {
    const hit = (selector: string): HTMLElement | null => (event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null);
    const paper = hit("[data-paper-kind]");
    const level = hit("[data-thin-level]");
    const density = hit("[data-grid-density]");
    if (paper) setPaperOverlay(paper.dataset.paperKind!);
    else if (level) setThinLines(level.dataset.thinLevel!);
    else if (hit("[data-uniform-lines]")) setUniformLines(!uniformLines.get());
    else if (hit("[data-grid-show]")) setPageGrid(!loadPageGrid());
    else if (density) {
      const settings = loadPageGridSettings();
      const id = density.dataset.gridDensity!;
      if (id === settings.density) return;
      const { unit } = gridShown(settings);
      const paperUnit = PT[unit] ? unit : "in";
      animateNextPageGridChange();
      save({ density: id, customUnit: paperUnit, customValue: pageGridPresetValue(id, paperUnit) ?? settings.customValue });
    } else return;
    done();
  });
  card.addEventListener("input", (event) => {
    const el = event.target;
    if (!(el instanceof HTMLInputElement)) return;
    if (el.matches("[data-grid-value]")) {
      typing = true;
      const clean = el.value.replace(/[^0-9.]/g, "");
      if (clean !== el.value) el.value = clean;
    }
    if (el.matches("[data-grid-slider]")) {
      const { value, unit } = gridShown(loadPageGridSettings());
      const from = sliding ?? value;
      sliding = pageGridSliderValue(Number(el.value), unit);
      glideTo(pageGridSliderRawValue(Number(el.value), unit), from, unit);
      done();
    }
  });
  card.addEventListener("change", (event) => {
    const el = event.target;
    if (el instanceof HTMLSelectElement && el.matches("[data-grid-unit]")) save(gridUnitPick(loadPageGridSettings(), el.value));
    else if (el instanceof HTMLInputElement && el.matches("[data-grid-slider]")) endSlide();
    else return;
    done();
  });
  card.addEventListener("focusout", (event) => {
    if (!(event.target instanceof HTMLInputElement) || !event.target.matches("[data-grid-value]")) return;
    commitField(event.target);
    done();
  });
  card.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement) || !event.target.matches("[data-grid-value]")) return;
    commitField(event.target);
    done();
  });
}
