/**
 * Excel's AutoFilter for the Schedule grid, as plain functions and one menu.
 * Sources:
 * - Microsoft, "Filter data in a range or table": the header arrow; "Uncheck
 *   (Select All) and select the boxes you want to show"; "(Blanks)"; the arrow
 *   "changes to a Filter button" on a filtered column; "Clear Filter from
 *   <Column Name>"; turning Filter off "will remove the filters from all the
 *   columns".
 * - Excel Campus, "Filter Drop-down Menu Shortcuts": "Ctrl+Shift+L is the
 *   keyboard shortcut to turn the filters on/off"; in the menu, E jumps to the
 *   search box, S sorts A to Z, O sorts Z to A, C clears the column's filter.
 * - Exceljet, "How to filter a list": filtering "hides rows that don't match";
 *   "blue row numbers"; the status bar says how many records are visible.
 * - BetterSolutions, "Number of Rows": the count shows right after filtering,
 *   then the status bar says "Filter mode".
 */

/** What each filtered column shows: column index to the values left checked. */
export type Filters = ReadonlyMap<number, ReadonlySet<string>>;

/** A cell's value as the filter compares it: trimmed; "" is (Blanks). */
export function filterKey(value: string): string {
  return value.trim();
}

/** True when a row's values pass every column's filter. */
export function rowPasses(filters: Filters, valueAt: (x: number) => string): boolean {
  for (const [x, shown] of filters) if (!shown.has(filterKey(valueAt(x)))) return false;
  return true;
}

/**
 * The column's entries for its list, each once: A to Z as Excel lists them,
 * numbers in number order, with (Blanks) last. `rows` are the rows the other
 * columns' filters leave, so the list offers only what can show.
 */
export function filterEntries(values: readonly string[]): { entries: string[]; blanks: boolean } {
  const seen = new Set<string>();
  let blanks = false;
  for (const value of values) {
    const key = filterKey(value);
    if (key) seen.add(key);
    else blanks = true;
  }
  return { entries: [...seen].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })), blanks };
}

/** The status line's words: the count right after a filter, then Filter Mode. */
export function filterWords(shown: number, total: number, fresh: boolean): string {
  return fresh ? `${shown} of ${total} records found` : "Filter Mode";
}

export type FilterMenuInput = {
  readonly title: string;
  readonly entries: readonly string[];
  readonly blanks: boolean;
  /** The values checked now; null when the column has no filter (all checked). */
  readonly shown: ReadonlySet<string> | null;
  readonly at: { readonly left: number; readonly top: number };
  readonly onSort: (dir: 0 | 1) => void;
  /** The values to show, or null to clear the column's filter. */
  readonly onApply: (shown: Set<string> | null) => void;
  readonly onClose: () => void;
};

const BLANKS = "(Blanks)";

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

/** Excel's filter list under a header: sort, clear, search, the checklist, OK and Cancel. */
export function openFilterMenu(input: FilterMenuInput): HTMLElement {
  window.document.querySelectorAll("[data-grid-filter-menu]").forEach((node) => node.remove());
  const menu = window.document.createElement("div");
  menu.className = "sc-filter-menu";
  menu.dataset.gridFilterMenu = "";
  menu.setAttribute("role", "dialog");
  menu.setAttribute("aria-label", `Filter ${input.title}`);
  const items = [...input.entries.map((value) => ({ value, label: value })), ...(input.blanks ? [{ value: "", label: BLANKS }] : [])];
  menu.innerHTML = `
    <button type="button" class="sc-filter-row" data-filter-sort="0"><u>S</u>ort A to Z</button>
    <button type="button" class="sc-filter-row" data-filter-sort="1">S<u>o</u>rt Z to A</button>
    <button type="button" class="sc-filter-row" data-filter-clear ${input.shown ? "" : "disabled"}><u>C</u>lear Filter From "${escapeHtml(input.title)}"</button>
    <div class="sc-filter-rule" role="separator"></div>
    <input type="search" class="sc-filter-search p-input" data-filter-search placeholder="Search" aria-label="Search" autocomplete="off" spellcheck="false" />
    <div class="sc-filter-list" role="group" aria-label="Values">
      <label class="sc-filter-check" data-filter-all><input type="checkbox" /> (Select All)</label>
      ${items.map((item, at) => `<label class="sc-filter-check" data-filter-item="${at}"><input type="checkbox" ${!input.shown || input.shown.has(item.value) ? "checked" : ""} /> ${escapeHtml(item.label)}</label>`).join("")}
    </div>
    <div class="sc-filter-actions">
      <button type="button" class="p-btn is-primary" data-filter-ok>OK</button>
      <button type="button" class="p-btn" data-filter-cancel>Cancel</button>
    </div>`;
  window.document.body.append(menu);
  // The grid engine drops its pick on any press outside a grid: the list's presses stay the list's.
  menu.addEventListener("mousedown", (event) => event.stopPropagation());
  const search = menu.querySelector<HTMLInputElement>("[data-filter-search]")!;
  const allBox = menu.querySelector<HTMLInputElement>("[data-filter-all] input")!;
  const rows = [...menu.querySelectorAll<HTMLLabelElement>("[data-filter-item]")];
  const boxOf = (row: HTMLLabelElement): HTMLInputElement => row.querySelector("input")!;
  const seen = (): HTMLLabelElement[] => rows.filter((row) => !row.hidden);
  const paintAll = (): void => {
    const now = seen().map(boxOf);
    const on = now.filter((box) => box.checked).length;
    allBox.checked = now.length > 0 && on === now.length;
    allBox.indeterminate = on > 0 && on < now.length;
  };
  paintAll();
  // Inside the window, then against the card it opened from.
  const w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = `${Math.round(Math.max(8, Math.min(input.at.left, window.innerWidth - w - 8)))}px`;
  menu.style.top = `${Math.round(Math.max(8, Math.min(input.at.top, window.innerHeight - h - 8)))}px`;
  const close = (): void => {
    menu.remove();
    window.removeEventListener("pointerdown", onOutside, true);
    input.onClose();
  };
  const apply = (): void => {
    // A search left in the box keeps only what it found, as Excel's "Select All Search Results".
    const kept = new Set(seen().filter((row) => boxOf(row).checked).map((row) => items[Number(row.dataset.filterItem)]!.value));
    const all = kept.size === items.length;
    close();
    input.onApply(all ? null : kept);
  };
  allBox.addEventListener("change", () => {
    for (const row of seen()) boxOf(row).checked = allBox.checked;
    paintAll();
  });
  for (const row of rows) boxOf(row).addEventListener("change", paintAll);
  search.addEventListener("input", () => {
    const want = search.value.trim().toLowerCase();
    for (const row of rows) {
      const item = items[Number(row.dataset.filterItem)]!;
      row.hidden = want !== "" && !item.label.toLowerCase().includes(want);
      if (want) boxOf(row).checked = !row.hidden;
    }
    paintAll();
  });
  menu.querySelectorAll<HTMLButtonElement>("[data-filter-sort]").forEach((button) => button.addEventListener("click", () => {
    close();
    input.onSort(Number(button.dataset.filterSort) as 0 | 1);
  }));
  menu.querySelector("[data-filter-clear]")?.addEventListener("click", () => {
    close();
    input.onApply(null);
  });
  menu.querySelector("[data-filter-ok]")!.addEventListener("click", apply);
  menu.querySelector("[data-filter-cancel]")!.addEventListener("click", close);
  menu.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      event.stopPropagation();
      apply();
      return;
    }
    // The underlined letters, while the search box is not taking typing.
    if (event.target === search || event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    const press = (selector: string): void => {
      event.preventDefault();
      event.stopPropagation();
      const button = menu.querySelector<HTMLButtonElement>(selector);
      if (button && !button.disabled) button.click();
    };
    if (key === "e") {
      event.preventDefault();
      search.focus();
    } else if (key === "s") press('[data-filter-sort="0"]');
    else if (key === "o") press('[data-filter-sort="1"]');
    else if (key === "c") press("[data-filter-clear]");
  });
  const onOutside = (event: PointerEvent): void => {
    if (event.target instanceof Node && !menu.contains(event.target)) close();
  };
  window.addEventListener("pointerdown", onOutside, true);
  (menu.querySelector<HTMLElement>("[data-filter-sort]"))?.focus({ preventScroll: true });
  return menu;
}
