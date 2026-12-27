import "../styles/library.css";
import { filterLibrary, LIBRARY_CATEGORIES, LIBRARY_SETS, LIBRARY_SYMBOLS, type LibrarySymbol } from "../library/catalog.ts";
import { icon } from "../shell/icons.ts";
import { symbolPreviewSvg } from "./symbol-svg.ts";
import { isWallSymbol, openingFactFor } from "./library-opening.ts";
import { searchNoneHtml } from "./search-none.ts";
import { OPENING_WORD } from "../document/walls.ts";

/**
 * Rayon's Blocks panel has two tabs, My blocks and Libraries. Plot's Stencil
 * does the same: Blocks are the Template's own (they make Devices, with tags
 * and Schedule rows); Libraries are free plan symbols (desks, sinks, doors,
 * racks) that are drawing only. Libraries widens the panel and adds a filter
 * column, as Rayon's does, with cards on the soft fill.
 */

export type StencilTab = "blocks" | "libraries";

/** What he picked survives a repaint. */
export const libraryView = {
  tab: "blocks" as StencilTab,
  query: "",
  set: "all",
  categories: new Set<string>(),
  armed: null as string | null,
};

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function eighths(inches: number): string {
  const total = Math.round(inches * 8);
  const whole = Math.floor(total / 8);
  const frac = total % 8;
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  if (frac === 0) {
    return `${whole}`;
  }
  const d = gcd(frac, 8);
  return `${whole ? `${whole}-` : ""}${frac / d}/${8 / d}`;
}

/** Real size the way Rayon's card says it: `2' 7-5/8"`. */
export function feetInches(inches: number): string {
  const feet = Math.floor(inches / 12 + 1e-9);
  let rest = eighths(inches - feet * 12);
  if (rest === "12") {
    return `${feet + 1}' 0"`;
  }
  rest = rest || "0";
  return feet > 0 ? `${feet}' ${rest}"` : `${rest}"`;
}

export function stencilTabsHtml(): string {
  const tab = (id: StencilTab, label: string): string =>
    `<button type="button" class="stencil-tab" role="tab" data-stencil-tab="${id}" aria-selected="${libraryView.tab === id}">${label}</button>`;
  return `<div class="stencil-tabs" role="tablist" aria-label="Template">${tab("blocks", "Blocks")}${tab("libraries", "Libraries")}</div>`;
}

/** N9: what a door or window card does on a Wall, said on the card. */
function wallTip(symbol: LibrarySymbol): string {
  if (!isWallSymbol(symbol)) {
    return "";
  }
  const fact = openingFactFor(symbol);
  return fact
    ? ` On a Wall it becomes a ${OPENING_WORD[fact.kind]} that cuts the Wall, like the Opening tool (H). Off a Wall it stays a symbol.`
    : " It has no Opening kind, so it stays a symbol even on a Wall. To cut a Wall, use the Opening tool (H).";
}

function cardHtml(symbol: LibrarySymbol): string {
  const size = `${feetInches(symbol.worldW)} × ${feetInches(symbol.worldH)}`;
  const search = esc(`${symbol.name} ${symbol.category} ${symbol.words}`.toLowerCase());
  const tip = `${symbol.name}. Drag it onto the Viewport, or click it and then click the Viewport.${wallTip(symbol)}`;
  return `<button type="button" class="lib-card" data-symbol-id="${esc(symbol.id)}" data-symbol-set="${esc(symbol.set)}" data-symbol-cat="${esc(symbol.category)}" data-search="${search}" aria-pressed="false" title="${esc(tip)}">
      <span class="lib-prev">${symbolPreviewSvg(symbol)}</span>
      <span class="lib-name">${esc(symbol.name)}</span>
      <span class="lib-size num">${size}</span>
    </button>`;
}

let cardsNode: HTMLElement | null = null;

/**
 * The 84 cards are built once and moved into each repaint's pane, so a repaint
 * does not re-parse every preview and the list keeps its scroll.
 */
export function libraryCardsNode(): HTMLElement {
  if (!cardsNode) {
    cardsNode = document.createElement("div");
    cardsNode.className = "lib-cards";
    cardsNode.dataset.libraryCards = "";
    // Not in any paint's markup: a paint that writes the chrome in place passes over it (sheet-paint.ts).
    cardsNode.dataset.paintKept = "";
    cardsNode.innerHTML = `${LIBRARY_SYMBOLS.map(cardHtml).join("")}<p class="lib-none" data-library-none hidden></p>`;
  }
  return cardsNode;
}

function filterHtml(): string {
  // UI audit 38: no counts beside the categories, as Rayon's Category column shows none.
  // A fixed count read wrong while a search left fewer cards ("Furniture 20" over 4 desks).
  const used = new Set(LIBRARY_SYMBOLS.map((symbol) => symbol.category));
  const boxes = LIBRARY_CATEGORIES.filter((cat) => used.has(cat))
    .map((cat) => {
      const on = libraryView.categories.has(cat);
      return `<label class="lib-check"><input type="checkbox" data-library-cat="${esc(cat)}" ${on ? "checked" : ""} /><span class="lib-check-name">${esc(cat)}</span></label>`;
    })
    .join("");
  // The license credits live in About Plot, in the main menu.
  return `<div class="lib-filters" data-library-filters>
      <p class="lib-filter-head">Category</p>
      <div class="lib-checks">${boxes}</div>
    </div>`;
}

export function renderLibraryPaneHtml(): string {
  const sets = [{ value: "all", label: "All libraries" }, ...LIBRARY_SETS.map((set) => ({ value: set.id, label: set.name }))]
    .map((o) => `<option value="${esc(o.value)}" ${o.value === libraryView.set ? "selected" : ""}>${esc(o.label)}</option>`)
    .join("");
  return `<div class="lib" data-library>
      <div class="lib-top">
        <span class="pp-select lib-set"><select data-library-set aria-label="Library">${sets}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>
        <label class="search p-search lib-search">${icon("search", 14)}<span class="sr-only">Search libraries</span>
          <input type="search" data-library-search placeholder="Search" value="${esc(libraryView.query)}" autocomplete="off" spellcheck="false" />
        </label>
      </div>
      <div class="lib-main">${filterHtml()}<div class="lib-cards-host" data-library-cards-host></div></div>
    </div>`;
}

/** Hide the cards that do not match; say so when nothing does. */
export function applyLibraryFilter(root: ParentNode = libraryCardsNode()): void {
  const shown = new Set(filterLibrary(libraryView.query, libraryView.categories).filter((s) => libraryView.set === "all" || s.set === libraryView.set).map((s) => s.id));
  root.querySelectorAll<HTMLElement>(".lib-card").forEach((card) => {
    card.hidden = !shown.has(card.dataset.symbolId ?? "");
    card.setAttribute("aria-pressed", String(card.dataset.symbolId === libraryView.armed));
  });
  const none = root.querySelector<HTMLElement>("[data-library-none]");
  if (none) {
    none.hidden = shown.size > 0;
    none.innerHTML = searchNoneHtml(libraryView.query.trim() ? "Nothing in the libraries matches your search" : "Nothing in the libraries matches those filters.", libraryView.query);
  }
}
