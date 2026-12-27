import { searchedFor } from "../shell/home-docs.ts";

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * What a side panel's list says when a search finds nothing: the same three
 * parts as Home and Survey (SUITE-RULES, Five versions of every screen): what
 * did not match, the words typed, and the one button that ends the search.
 */
export function searchNoneHtml(line: string, query: string): string {
  if (!query.trim()) return escapeHtml(line);
  return `${escapeHtml(line)}<span class="search-none-words">${escapeHtml(searchedFor(query))}</span><button type="button" class="p-btn" data-clear-panel-search>Clear search</button>`;
}

/** Empties the search field of the list the button sits in, as typing would, and puts the caret back in it. */
function clearPanelSearch(button: Element): void {
  const list = button.closest(".ty-lib, [data-left-pane], [data-stencil]");
  const field = [...(list?.querySelectorAll<HTMLInputElement>('input[type="search"]') ?? [])].find((input) => input.value && input.getClientRects().length > 0);
  if (!field) return;
  field.value = "";
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.focus({ preventScroll: true });
}

// One listener for every such list: they repaint as you type, so none binds its own.
if (typeof document !== "undefined") {
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-clear-panel-search]") : null;
    if (button) clearPanelSearch(button);
  });
}
