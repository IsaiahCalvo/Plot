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
 * - Microsoft, "Filter by using advanced criteria" and "Filter data in a range
 *   or table": Text Filters offers Equals, Does Not Equal, Begins With, Ends
 *   With, Contains, Does Not Contain and Custom Filter; the Custom AutoFilter
 *   box takes two conditions joined by And or Or; "Use ? to represent any
 *   single character. Use * to represent any series of characters."
 * - Microsoft, "Filter data in a range or table": right-click a cell, Filter,
 *   "Filter by Selected Cell's Value".
 */

import { findPattern } from "./schedule-grid-find.ts";

export type TextOp = "equals" | "notEquals" | "begins" | "notBegins" | "ends" | "notEnds" | "contains" | "notContains";

export const TEXT_OPS: readonly { readonly op: TextOp; readonly words: string }[] = [
  { op: "equals", words: "equals" },
  { op: "notEquals", words: "does not equal" },
  { op: "begins", words: "begins with" },
  { op: "notBegins", words: "does not begin with" },
  { op: "ends", words: "ends with" },
  { op: "notEnds", words: "does not end with" },
  { op: "contains", words: "contains" },
  { op: "notContains", words: "does not contain" },
];

/** The Text Filters list's items, in Excel's words and order. */
const MENU_OPS: readonly (readonly [TextOp, string])[] = [
  ["equals", "Equals..."],
  ["notEquals", "Does Not Equal..."],
  ["begins", "Begins With..."],
  ["ends", "Ends With..."],
  ["contains", "Contains..."],
  ["notContains", "Does Not Contain..."],
];

export type TextCondition = { readonly op: TextOp; readonly text: string };

/** A Text Filters rule: one condition, or two joined by And or Or. */
export type TextRule = { readonly first: TextCondition; readonly join: "and" | "or"; readonly second: TextCondition | null };

/** One condition against a cell's words: case is ignored and ? and * are wildcards, as in Excel. */
export function meets(value: string, condition: TextCondition): boolean {
  const key = filterKey(value);
  const how = { matchCase: false, whole: true };
  const pattern = (text: string): RegExp => findPattern(text, how) ?? /^$/;
  switch (condition.op) {
    case "equals":
      return pattern(condition.text).test(key);
    case "notEquals":
      return !pattern(condition.text).test(key);
    case "begins":
      return pattern(`${condition.text}*`).test(key);
    case "notBegins":
      return !pattern(`${condition.text}*`).test(key);
    case "ends":
      return pattern(`*${condition.text}`).test(key);
    case "notEnds":
      return !pattern(`*${condition.text}`).test(key);
    case "contains":
      return pattern(`*${condition.text}*`).test(key);
    case "notContains":
      return !pattern(`*${condition.text}*`).test(key);
  }
}

export function rulePasses(rule: TextRule, value: string): boolean {
  const one = meets(value, rule.first);
  if (!rule.second) return one;
  const two = meets(value, rule.second);
  return rule.join === "and" ? one && two : one || two;
}

export function isRule(filter: ColumnFilter): filter is TextRule {
  return "first" in filter;
}

/** What a filtered column shows: the values left checked, or a Text Filters rule. */
export type ColumnFilter = ReadonlySet<string> | TextRule;

/** What each filtered column shows, by column index. */
export type Filters = ReadonlyMap<number, ColumnFilter>;

/** A cell's value as the filter compares it: trimmed; "" is (Blanks). */
export function filterKey(value: string): string {
  return value.trim();
}

/** True when a row's values pass every column's filter. */
export function rowPasses(filters: Filters, valueAt: (x: number) => string): boolean {
  for (const [x, shown] of filters) {
    const value = valueAt(x);
    if (isRule(shown) ? !rulePasses(shown, value) : !shown.has(filterKey(value))) return false;
  }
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
  /** A Text Filters item: the Custom AutoFilter box, opened on that operator. */
  readonly onTextFilter: (op: TextOp | null) => void;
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
    <button type="button" class="sc-filter-row" data-filter-text aria-expanded="false"><u>T</u>ext Filters</button>
    <div class="sc-filter-sub" data-filter-text-list hidden>
      ${MENU_OPS.map(([op, words]) => `<button type="button" class="sc-filter-row" data-filter-op="${op}">${words}</button>`).join("")}
      <button type="button" class="sc-filter-row" data-filter-op="">Custom Filter...</button>
    </div>
    <div class="sc-filter-rule" role="separator"></div>
    <input type="search" class="sc-filter-search p-input" data-filter-search placeholder="Search" aria-label="Search" autocomplete="off" spellcheck="false" />
    <div class="sc-filter-list" role="group" aria-label="Values">
      <label class="sc-filter-check" data-filter-all><input type="checkbox" /><span>(Select All)</span></label>
      ${items.map((item, at) => `<label class="sc-filter-check" data-filter-item="${at}"><input type="checkbox" ${!input.shown || input.shown.has(item.value) ? "checked" : ""} /><span>${escapeHtml(item.label)}</span></label>`).join("")}
    </div>
    <div class="sc-filter-actions">
      <button type="button" class="p-btn" data-filter-cancel>Cancel</button>
      <button type="button" class="p-btn is-primary" data-filter-ok>OK</button>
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
  const placeMenu = (): void => {
    const w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = `${Math.round(Math.max(8, Math.min(input.at.left, window.innerWidth - w - 8)))}px`;
    menu.style.top = `${Math.round(Math.max(8, Math.min(input.at.top, window.innerHeight - h - 8)))}px`;
  };
  placeMenu();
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
  const textList = menu.querySelector<HTMLElement>("[data-filter-text-list]")!;
  const textButton = menu.querySelector<HTMLButtonElement>("[data-filter-text]")!;
  const openText = (): void => {
    textList.hidden = !textList.hidden;
    textButton.setAttribute("aria-expanded", String(!textList.hidden));
    // The longer list stays inside the window, as the menu did when it opened.
    placeMenu();
    if (!textList.hidden) textList.querySelector<HTMLButtonElement>("button")?.focus();
  };
  textButton.addEventListener("click", openText);
  textList.querySelectorAll<HTMLButtonElement>("[data-filter-op]").forEach((button) => button.addEventListener("click", () => {
    close();
    input.onTextFilter((button.dataset.filterOp || null) as TextOp | null);
  }));
  menu.querySelector("[data-filter-ok]")!.addEventListener("click", apply);
  menu.querySelector("[data-filter-cancel]")!.addEventListener("click", close);
  menu.addEventListener("keydown", (event) => {
    // Every key pressed in the list is the list's. The table under it took Tab and Space as its own:
    // Tab walked its cells and Space opened one, with the list still up (keys-only walk, fault 63).
    event.stopPropagation();
    if (event.key === "Tab") {
      // Tab stays in the list, as in any open box: past Cancel it went out to the page behind.
      const stops = [...menu.querySelectorAll<HTMLElement>("button, input")].filter((el) => !(el as HTMLButtonElement).disabled && el.getClientRects().length > 0);
      const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
      if (edge && window.document.activeElement === edge) {
        event.preventDefault();
        (event.shiftKey ? stops[stops.length - 1] : stops[0])?.focus();
      }
      return;
    }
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
    else if (key === "t") {
      event.preventDefault();
      event.stopPropagation();
      openText();
    }
  });
  const onOutside = (event: PointerEvent): void => {
    if (event.target instanceof Node && !menu.contains(event.target)) close();
  };
  window.addEventListener("pointerdown", onOutside, true);
  (menu.querySelector<HTMLElement>("[data-filter-sort]"))?.focus({ preventScroll: true });
  return menu;
}

export type CustomFilterInput = {
  readonly title: string;
  readonly rule: TextRule;
  readonly onOk: (rule: TextRule | null) => void;
  readonly onCancel: () => void;
};

/** Excel's Custom AutoFilter box: "Show rows where:" two conditions joined by And or Or. */
export function askCustomFilter(input: CustomFilterInput): void {
  window.document.querySelector("[data-grid-custom-filter]")?.remove();
  const wrap = window.document.createElement("div");
  wrap.className = "dialog-backdrop";
  wrap.dataset.gridCustomFilter = "";
  const ops = TEXT_OPS.map((item) => `<option value="${item.op}">${item.words}</option>`).join("");
  wrap.innerHTML = `
    <form class="dialog sc-custom-filter" role="dialog" aria-modal="true" aria-labelledby="grid-custom-filter-title">
      <div class="dialog-head"><h2 id="grid-custom-filter-title">Custom AutoFilter</h2></div>
      <p class="sc-custom-lead">Show rows where: ${escapeHtml(input.title)}</p>
      <div class="sc-custom-row"><select data-custom-op="1" aria-label="First condition">${ops}</select><input type="text" data-kind="name" data-custom-text="1" aria-label="First value" autocomplete="off" spellcheck="false" /></div>
      <div class="sc-custom-join" role="radiogroup" aria-label="Join">
        <label><input type="radio" name="custom-join" value="and" /> And</label>
        <label><input type="radio" name="custom-join" value="or" /> Or</label>
      </div>
      <div class="sc-custom-row"><select data-custom-op="2" aria-label="Second condition"><option value="">(none)</option>${ops}</select><input type="text" data-kind="name" data-custom-text="2" aria-label="Second value" autocomplete="off" spellcheck="false" /></div>
      <p class="sc-custom-note">Use ? to represent any single character. Use * to represent any series of characters.</p>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-custom-cancel>Cancel</button>
        <button type="submit" data-custom-ok>OK</button>
      </div>
    </form>`;
  window.document.body.append(wrap);
  const form = wrap.querySelector<HTMLFormElement>("form")!;
  const op1 = form.querySelector<HTMLSelectElement>('[data-custom-op="1"]')!;
  const op2 = form.querySelector<HTMLSelectElement>('[data-custom-op="2"]')!;
  const text1 = form.querySelector<HTMLInputElement>('[data-custom-text="1"]')!;
  const text2 = form.querySelector<HTMLInputElement>('[data-custom-text="2"]')!;
  op1.value = input.rule.first.op;
  text1.value = input.rule.first.text;
  op2.value = input.rule.second?.op ?? "";
  text2.value = input.rule.second?.text ?? "";
  form.querySelector<HTMLInputElement>(`input[name="custom-join"][value="${input.rule.join}"]`)!.checked = true;
  const done = (go: boolean): void => {
    const join = form.querySelector<HTMLInputElement>('input[name="custom-join"]:checked')?.value === "or" ? "or" : "and";
    const first = { op: op1.value as TextOp, text: text1.value };
    const second = op2.value ? { op: op2.value as TextOp, text: text2.value } : null;
    wrap.remove();
    if (!go) {
      input.onCancel();
      return;
    }
    // An empty first value with no second condition filters nothing: the column's filter goes.
    input.onOk(first.text === "" && !second ? null : { first, join, second });
  };
  form.querySelector("[data-custom-cancel]")!.addEventListener("click", () => done(false));
  wrap.addEventListener("click", (event) => {
    if (event.target === wrap) done(false);
  });
  form.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      done(false);
    }
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    done(true);
  });
  text1.focus();
}
