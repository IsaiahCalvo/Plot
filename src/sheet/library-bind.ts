import type { PlotDocument } from "../document/model.ts";
import { applyLibraryFilter, libraryCardsNode, libraryView, type StencilTab } from "./library-panel.ts";
import { setLibraryTab, syncLibraryRoom } from "../shell/panel-resize.ts";
import { slidePaneTab } from "../shell/pane-tab-slide.ts";
import { armSymbol, setPlaceCtx, startCardDrag } from "./library-place.ts";

/**
 * Wires the Stencil's tabs and the Libraries pane after each paint. The tab
 * swap only flips attributes and glides the panel to its width, so the Blocks list, its search
 * and its folds are untouched underneath.
 */

function showTab(stencil: HTMLElement, tab: StencilTab): void {
  libraryView.tab = tab;
  stencil.dataset.stencilView = tab;
  const panel = stencil.closest<HTMLElement>(".left-panel");
  panel?.classList.toggle("is-library", tab === "libraries");
  setLibraryTab(tab === "libraries");
  const pane = stencil.closest<HTMLElement>("[data-left-pane]");
  if (panel && !panel.hidden && !pane?.hidden && !panel.closest(".is-phone")) syncLibraryRoom(true);
  stencil.querySelectorAll<HTMLButtonElement>("[data-stencil-tab]").forEach((button) => {
    button.setAttribute("aria-selected", String(button.dataset.stencilTab === tab));
  });
  if (tab === "libraries") {
    mountCards(stencil);
  }
}

function mountCards(stencil: HTMLElement): void {
  const host = stencil.querySelector<HTMLElement>("[data-library-cards-host]");
  const cards = libraryCardsNode();
  if (host && cards.parentElement !== host) {
    const scroll = cards.scrollTop;
    host.append(cards);
    cards.scrollTop = scroll;
  }
  applyLibraryFilter();
}

let cardsBound = false;

function bindCards(): void {
  if (cardsBound) {
    return;
  }
  cardsBound = true;
  // The cards node outlives repaints, so its listener is bound once.
  libraryCardsNode().addEventListener("pointerdown", (event) => {
    const card = event.target instanceof Element ? event.target.closest<HTMLElement>(".lib-card") : null;
    const id = card?.dataset.symbolId;
    if (!id || event.button !== 0) {
      return;
    }
    event.preventDefault();
    startCardDrag(id, event);
  });
  libraryCardsNode().addEventListener("keydown", (event) => {
    const card = event.target instanceof Element ? event.target.closest<HTMLElement>(".lib-card") : null;
    const id = card?.dataset.symbolId;
    if (id && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      armSymbol(libraryView.armed === id ? null : id);
    }
  });
}

export function bindLibrary(input: {
  root: HTMLElement;
  document: PlotDocument;
  getZoom: () => number;
  onRejected: (message: string) => void;
  onArmed: (message: string) => void;
}): void {
  setPlaceCtx({ document: input.document, getZoom: input.getZoom, onRejected: input.onRejected, onArmed: input.onArmed });
  const stencil = input.root.querySelector<HTMLElement>("[data-stencil]");
  if (!stencil) {
    return;
  }
  bindCards();
  showTab(stencil, libraryView.tab);
  stencil.querySelectorAll<HTMLButtonElement>("[data-stencil-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      const tab = button.dataset.stencilTab === "libraries" ? "libraries" : "blocks";
      slidePaneTab(() => showTab(stencil, tab));
      // The cursor goes to that tab's search, so typing "door" searches and
      // never opens the command line (critique 3, finding 11).
      if (!window.matchMedia?.("(pointer: coarse)").matches) {
        stencil.querySelector<HTMLInputElement>(tab === "libraries" ? "[data-library-search]" : "[data-stencil-search]")?.focus({ preventScroll: true });
      }
    });
  });
  // The search box is bindStencil's: one query for both tabs. A second Escape handler here emptied the box first,
  // so the shared query kept the old words and the next paint put them back over an unfiltered list.
  stencil.querySelector<HTMLSelectElement>("[data-library-set]")?.addEventListener("change", (event) => {
    libraryView.set = (event.target as HTMLSelectElement).value;
    applyLibraryFilter();
  });
  stencil.querySelectorAll<HTMLInputElement>("[data-library-cat]").forEach((box) => {
    box.addEventListener("change", () => {
      const cat = box.dataset.libraryCat ?? "";
      if (box.checked) {
        libraryView.categories.add(cat);
      } else {
        libraryView.categories.delete(cat);
      }
      applyLibraryFilter();
    });
  });
}
