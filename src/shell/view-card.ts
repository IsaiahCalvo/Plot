import { watchLightMenu } from "./menu-away.ts";
import { icon } from "./icons.ts";
import { bottomBarsInset } from "./bottom-bars.ts";
import { camera, cameraApi } from "./contracts.ts";
import { fitNow, type Fit } from "./fit-now.ts";
import { windowKey } from "./keymap.ts";
import { FITS, fullWords, PAGES, SCROLLS, setViewCardOpen, viewRows } from "./view-rows.ts";
import { toggleFullScreen } from "./full-screen.ts";
import { tipAttrs } from "./tooltip.ts";
import { viewGlyph } from "./view-glyphs.ts";
import { bindViewSettings, gridCardHtml, linesCardHtml, looksOn, paperCardHtml, syncViewSettings, type Look } from "./view-settings.ts";
import { COLUMN_CHOICES, pagesNow, pickColumns, pickPages, pickScroll, scrollNow, type Arrange, type Flow, type WholeSetState } from "./whole-set-layout.ts";
import { pickWholeSet, wholeSetState } from "./whole-set.ts";

/**
 * The one View card, Survey's (ViewStripMenu.jsx, KAL-1001): the right strip's View button opens it. Fit, Pages,
 * Columns and Scroll, one row each and always there, then Paper, Lines, Grid, Dark and Hide in one even row. A
 * press changes colors, never places. It is built once a time and written to in place, so no paint of the app
 * takes the keys or the slider out of his hands.
 */
const LOOKS: readonly (readonly [Look, string, string, string])[] = [
  ["paper", "Paper", "Paper", viewGlyph("paper")],
  ["lines", "Lines", "Thin PDF lines", viewGlyph("lines")],
  ["grid", "Grid", "Page grid", viewGlyph("grid")],
  ["dark", "Dark", "Dark pages", viewGlyph("dark")],
  ["hide", "Hide", "Hide all marks", ""],
];

function cell(row: string, id: string, label: string, inner: string): string {
  return `<button type="button" role="radio" class="view-cell" data-view-${row}="${id}" aria-checked="false" tabindex="-1" ${tipAttrs(label)}>${inner}</button>`;
}

function rowHtml(id: string, label: string, cells: readonly string[]): string {
  return `<div class="view-row" data-view-row="${id}"><span class="view-name"><span class="view-label" id="view-${id}">${label}</span><span class="view-value" data-view-value></span></span><div class="view-seg" role="radiogroup" aria-labelledby="view-${id}" style="--cells:${cells.length}">${cells.join("")}</div></div>`;
}

function cardHtml(): string {
  const looks = LOOKS.map(([id, word, name, glyph]) => {
    const menu = id === "paper" || id === "lines" || id === "grid";
    return `<div class="view-look"><button type="button" class="view-toggle" data-view-look="${id}" ${menu ? 'aria-haspopup="dialog" aria-expanded="false"' : 'aria-pressed="false"'} ${tipAttrs(name)}><span class="view-toggle-glyph">${glyph}</span><span class="view-word">${word}</span></button></div>`;
  }).join("");
  return `<div class="view-head">View</div>
    <div class="view-rows">
      ${rowHtml("fit", "Fit", FITS.map(([id, word, glyph]) => cell("fit-pick", id, `Fit ${word.toLowerCase()}`, viewGlyph(glyph))))}
      ${rowHtml("pages", "Pages", PAGES.map(([id, word, glyph]) => cell("pages", id, word, viewGlyph(glyph))))}
      ${rowHtml("columns", "Columns", ["auto", ...COLUMN_CHOICES.map(String)].map((n) => cell("columns", n, n, n === "auto" ? "Auto" : n)))}
      ${rowHtml("scroll", "Scroll", SCROLLS.map(([id, word, glyph]) => cell("scroll", id, word, viewGlyph(glyph))))}
    </div>
    <div class="view-looks" role="toolbar" aria-label="View options">${looks}</div>`;
}

let card: HTMLElement | null = null;
let inner: { readonly id: Look; readonly el: HTMLElement } | null = null;

function text(el: Element | null, words: string): void {
  if (el && el.textContent !== words) el.textContent = words;
}

function check(el: HTMLElement, on: boolean, off = false): void {
  el.setAttribute("aria-checked", String(on));
  if (off) el.setAttribute("aria-disabled", "true");
  else el.removeAttribute("aria-disabled");
}

function tip(el: HTMLElement, words: string): void {
  el.setAttribute("aria-label", words);
  el.dataset.tip = words;
}

/** The card and the strip's two buttons say what is so now. Called after every paint and camera move. */
export function syncViewCard(): void {
  const state = wholeSetState();
  const fit = fitNow();
  document.querySelectorAll<HTMLElement>("[data-view-fit]").forEach((el) => {
    const now = FITS.find(([id]) => id === fit) ?? FITS[0]!;
    if (el.dataset.viewFit === now[0]) return;
    el.dataset.viewFit = now[0];
    el.innerHTML = viewGlyph(now[2]);
  });
  document.querySelectorAll<HTMLElement>("[data-view-open]").forEach((el) => el.setAttribute("aria-expanded", String(card !== null)));
  if (!card) return;
  const rows = viewRows(state, fit);
  const value = (row: string, words: string): void => text(card!.querySelector(`[data-view-row="${row}"] [data-view-value]`), words);
  value("fit", rows.fit);
  value("pages", rows.pages);
  value("columns", rows.columns);
  value("scroll", rows.scroll);
  text(card.querySelector("#view-columns"), rows.columnsLabel);
  card.querySelector('[data-view-row="columns"]')?.toggleAttribute("data-off", !rows.grid);
  card.querySelectorAll<HTMLElement>("[data-view-fit-pick]").forEach((el) => check(el, el.dataset.viewFitPick === fit));
  card.querySelectorAll<HTMLElement>("[data-view-pages]").forEach((el) => check(el, el.dataset.viewPages === pagesNow(state)));
  card.querySelectorAll<HTMLElement>("[data-view-scroll]").forEach((el) => check(el, el.dataset.viewScroll === scrollNow(state), el.dataset.viewScroll === "page" && rows.grid));
  card.querySelectorAll<HTMLElement>("[data-view-columns]").forEach((el) => {
    const n = el.dataset.viewColumns!;
    const word = rows.columnsLabel;
    tip(el, n === "auto" ? `${word} from the page count` : `${n} ${word.toLowerCase()}`);
    check(el, rows.grid && n === String(state.columns ?? "auto"), !rows.grid);
  });
  const on = looksOn();
  card.querySelectorAll<HTMLElement>("[data-view-look]").forEach((el) => {
    const id = el.dataset.viewLook as Look;
    el.toggleAttribute("data-on", on[id] || inner?.id === id);
    if (el.hasAttribute("aria-pressed")) el.setAttribute("aria-pressed", String(on[id]));
    else el.setAttribute("aria-expanded", String(inner?.id === id));
    if (id === "dark") tip(el, on.dark ? "Light pages" : "Dark pages");
    if (id === "hide") {
      tip(el, on.hide ? "Show all marks" : "Hide all marks");
      const glyph = el.querySelector<HTMLElement>(".view-toggle-glyph")!;
      const want = on.hide ? "eyeoff" : "eye";
      if (glyph.dataset.glyph !== want) {
        glyph.dataset.glyph = want;
        glyph.innerHTML = icon(want, 18);
      }
    }
  });
  // One stop for Tab in each row, then the arrows (a radio group).
  card.querySelectorAll<HTMLElement>("[role=radiogroup]").forEach((group) => {
    const cells = [...group.querySelectorAll<HTMLElement>("[role=radio]")];
    const stop = cells.find((el) => el.getAttribute("aria-checked") === "true") ?? cells.find((el) => el.getAttribute("aria-disabled") !== "true") ?? cells[0];
    cells.forEach((el) => (el.tabIndex = el === stop ? 0 : -1));
  });
  syncViewSettings(card);
}

function openInner(id: Look): void {
  closeInner();
  const el = document.createElement("div");
  el.className = `view-flyout is-${id}`;
  el.setAttribute("role", "dialog");
  el.dataset.viewFlyout = id;
  el.innerHTML = id === "paper" ? paperCardHtml() : id === "lines" ? linesCardHtml() : gridCardHtml();
  el.setAttribute("aria-label", id === "paper" ? "Paper" : id === "lines" ? "Thin PDF lines" : "Page grid");
  card!.append(el);
  inner = { id, el };
  // Never off the top or the left of a small window.
  const box = el.getBoundingClientRect();
  if (box.top < 8) el.style.bottom = `${Math.round(box.top)}px`;
  if (box.left < 8) el.style.right = `calc(100% + 8px - ${Math.round(8 - box.left)}px)`;
  syncViewCard();
}

function closeInner(focus = false): void {
  if (!inner) return;
  const button = card?.querySelector<HTMLElement>(`[data-view-look="${inner.id}"]`);
  inner.el.remove();
  inner = null;
  if (focus) button?.focus({ preventScroll: true });
  syncViewCard();
}

export function closeViewCard(focus = false): void {
  if (!card) return;
  inner = null;
  card.remove();
  card = null;
  setViewCardOpen(false);
  if (focus) document.querySelector<HTMLElement>("[data-view-open]")?.focus({ preventScroll: true });
  syncViewCard();
}

export function openViewCard(): void {
  if (card) return;
  card = document.createElement("div");
  setViewCardOpen(true);
  card.className = "view-card";
  card.dataset.viewCard = "";
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "View");
  card.innerHTML = cardHtml();
  card.style.bottom = `${bottomBarsInset()}px`;
  document.body.append(card);
  // The card's own keys never reach the drawing's, but for Ctrl+0 and the other view keys.
  card.addEventListener("keydown", (event) => windowKey(event) || event.stopPropagation());
  bindViewSettings(card, () => syncViewCard());
  syncViewCard();
}

/** A pick of pages keeps the fit he had: the new layout stands at it too. */
function layOut(next: WholeSetState): void {
  const fit = fitNow();
  pickWholeSet(next);
  if (fit) requestAnimationFrame(() => requestAnimationFrame(() => cameraApi.peek()?.apply(fit)));
  syncViewCard();
}

function pick(el: HTMLElement): void {
  if (el.getAttribute("aria-disabled") === "true") return;
  const { viewFitPick, viewPages, viewColumns, viewScroll } = el.dataset;
  // The fit already on still brings the page back.
  if (viewFitPick) {
    cameraApi.peek()?.apply(viewFitPick as Fit);
    syncViewCard();
    return;
  }
  if (el.getAttribute("aria-checked") === "true") return;
  const state = wholeSetState();
  if (viewPages) layOut(pickPages(state, viewPages as Arrange));
  else if (viewScroll) layOut(pickScroll(state, viewScroll as Flow));
  else if (viewColumns) layOut(pickColumns(state, viewColumns === "auto" ? null : Number(viewColumns)));
}

const ARROWS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** Once, from bindChrome. */
export function installViewCard(): void {
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest("[data-view-open]")) {
      if (card) closeViewCard();
      else {
        openViewCard();
        // Opened with keys: the card hangs at the end of the page, far from its button in the Tab order.
        if (event.detail === 0) card!.querySelector<HTMLElement>("button:not([aria-disabled=true])")?.focus({ preventScroll: true });
      }
      return;
    }
    if (target.closest("[data-full-screen]")) {
      void toggleFullScreen();
      return;
    }
    if (!card?.contains(target)) return;
    const choice = target.closest<HTMLElement>(".view-cell");
    if (choice) {
      pick(choice);
      return;
    }
    const look = target.closest<HTMLElement>("[data-view-look]");
    if (!look) return;
    const id = look.dataset.viewLook as Look;
    if (id === "dark" || id === "hide") {
      looksOn.toggle(id);
      closeInner();
      syncViewCard();
    } else if (inner?.id === id) closeInner();
    else openInner(id);
  });
  watchLightMenu({
    isOpen: () => Boolean(card),
    holds: (target) => Boolean(card?.contains(target) || target.closest("[data-view-open], .marks-hidden-chip, .list-card")),
    close: () => closeViewCard(),
  });
  // A press on the rest of the window; one on the page is menu-away.ts's.
  document.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!card || !target || target.closest("[data-view-open], .marks-hidden-chip, .list-card")) return;
    if (inner && !inner.el.contains(target) && !target.closest("[data-view-look]")) closeInner();
    if (!card.contains(target)) closeViewCard();
  }, true);
  document.addEventListener("keydown", (event) => {
    if (!card) return;
    const at = event.target instanceof Element ? event.target : null;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (inner) closeInner(true);
      else closeViewCard(true);
      return;
    }
    if (!at || !card.contains(at)) return;
    const group = at.closest<HTMLElement>("[role=radiogroup]");
    const step = ARROWS[event.key];
    if (group && step && at.matches("[role=radio]")) {
      const cells = [...group.querySelectorAll<HTMLElement>("[role=radio]:not([aria-disabled=true])")];
      const next = cells[(cells.indexOf(at as HTMLElement) + step + cells.length) % cells.length];
      event.preventDefault();
      next?.focus({ preventScroll: true });
      next?.click();
    }
  }, true);
  document.addEventListener("fullscreenchange", () => {
    const full = Boolean(document.fullscreenElement);
    document.querySelectorAll<HTMLElement>("[data-full-screen]").forEach((el) => {
      el.setAttribute("aria-pressed", String(full));
      tip(el, fullWords());
      el.querySelector("[data-full-glyph]")!.innerHTML = viewGlyph(full ? "exitFullScreen" : "fullScreen");
    });
  });
  let frame = 0;
  camera.onChange(() => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      syncViewCard();
    });
  });
}
