import type { PlotDocument } from "../document/model.ts";
import { librarySymbol } from "../library/catalog.ts";
import { searchAll, searchHost } from "./block-search.ts";
import { armSymbol, startCardDrag } from "./library-place.ts";
import { symbolPreviewSvg } from "./symbol-svg.ts";

/**
 * The Stencil's one search reaching into the Libraries: under the matching
 * Blocks, the best library symbols for the same words, each one a card you
 * can drag or click to arm, and a jump to the full Libraries tab. Enter arms
 * whatever ranks first, in Loop, so "wap" Enter click click places two.
 */

const SHOWN = 6;

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Paint the library part of a search; returns how many library symbols match. */
export function paintLibraryHits(stencil: Element, query: string): number {
  const host = stencil.querySelector<HTMLElement>("[data-lib-hits]");
  const document = searchHost.document;
  if (!host || !document) return 0;
  const hits = query.trim() ? searchAll({ document, query, shownName: searchHost.shownName }) : [];
  const top = hits[0];
  host.dataset.topBlock = top?.kind === "block" ? top.id : "";
  const symbols = hits.filter((hit) => hit.kind === "symbol");
  host.hidden = symbols.length === 0;
  if (symbols.length === 0) {
    host.innerHTML = "";
    return 0;
  }
  const rows = symbols.slice(0, SHOWN).map((hit) => {
    const symbol = librarySymbol(hit.id);
    const isTop = top?.kind === "symbol" && top.id === hit.id;
    return `<button type="button" class="lib-hit ${isTop ? "is-top" : ""}" data-lib-hit="${esc(hit.id)}" title="${esc(`${hit.name}. Drag it onto the Viewport, or click it and then click the Viewport.`)}">
        <span class="lib-hit-prev">${symbol ? symbolPreviewSvg(symbol) : ""}</span>
        <span class="lib-hit-name">${esc(hit.name)}</span>
        <span class="lib-hit-cat">${esc(symbol?.category ?? "")}</span>
      </button>`;
  }).join("");
  const more = symbols.length > SHOWN ? `<button type="button" class="lib-hits-more" data-lib-hits-all>All ${symbols.length} in Libraries</button>` : "";
  host.innerHTML = `<h3 class="cat-head"><span class="cat-fold">From Libraries</span><span class="cat-count num">${symbols.length}</span></h3><div class="lib-hit-list">${rows}</div>${more}`;
  return symbols.length;
}

/** Enter in the search: arm the first hit, a Block or a library symbol. */
export function armTopHit(document: PlotDocument, query: string, pickBlock: (blockId: string) => void): boolean {
  const top = searchAll({ document, query, shownName: searchHost.shownName, limit: 1 })[0];
  if (!top) return false;
  (globalThis.document.activeElement as HTMLElement | null)?.blur();
  if (top.kind === "block") {
    armSymbol(null);
    pickBlock(top.id);
  } else {
    armSymbol(top.id);
  }
  return true;
}

function install(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotStencilSearch) return;
  marks.__plotStencilSearch = true;
  document.addEventListener("pointerdown", (event) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-lib-hit]") : null;
    const id = row?.dataset.libHit;
    if (!id || event.button !== 0) return;
    event.preventDefault();
    startCardDrag(id, event);
  });
  // Closing the Stencil from its rail icon lets go of the search, so it
  // opens next time with every tile showing (audit 16).
  document.addEventListener("click", (event) => {
    const rail = event.target instanceof Element ? event.target.closest<HTMLElement>('.icon-rail [data-left-panel="stencil"]') : null;
    if (rail?.getAttribute("aria-pressed") !== "true") return;
    const box = document.querySelector<HTMLInputElement>("[data-stencil-search]");
    if (box?.value) {
      box.value = "";
      box.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, true);
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-lib-hits-all]")) {
      document.querySelector<HTMLElement>("[data-stencil-tab='libraries']")?.click();
    }
  });
}

install();
