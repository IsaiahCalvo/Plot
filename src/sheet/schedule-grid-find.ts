/**
 * Excel's Find and Replace for the Schedule grid: plain functions and one box.
 * Sources:
 * - Microsoft, "Find or replace text and numbers on a worksheet": "To replace
 *   text or numbers, press Ctrl+H" (Control+H on a Mac); Find Next moves to the
 *   next match; "Replace updates one occurrence at a time"; with Replace All
 *   "every occurrence ... is replaced"; Search "By Rows (default)"; "Match
 *   case"; "Match entire cell contents: ... cells that contain only the
 *   characters that you typed"; "?" finds any single character, "*" any number
 *   of characters, "~" before ?, * or ~ finds that character itself. The Mac
 *   Search bar: "select a specific range of cells to search".
 * - Microsoft, "Keyboard shortcuts in Excel": "Shift+F4 Repeat the last Find";
 *   Ctrl+F opens the box on its Find tab, Ctrl+H on its Replace tab.
 * - Excel's own replies: "All done. We made N replacements." and "We couldn't
 *   find what you were looking for."
 * The box is modeless, as Excel's is: the grid stays live under it.
 */

export type FindHow = { readonly matchCase: boolean; readonly whole: boolean };

/** Excel's Find what, as a pattern: ? and * are wildcards, ~ makes the next one plain. */
export function findPattern(what: string, how: FindHow, global = false): RegExp | null {
  if (what === "") return null;
  let source = "";
  for (let at = 0; at < what.length; at += 1) {
    const ch = what[at]!;
    if (ch === "~" && at + 1 < what.length && "?*~".includes(what[at + 1]!)) {
      source += `\\${what[at + 1]}`;
      at += 1;
    } else if (ch === "?") source += ".";
    else if (ch === "*") source += ".*";
    else source += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  // Without Match entire cell contents a leading or trailing * changes nothing; Replace takes the match only.
  const body = how.whole ? `^(?:${source})$` : source;
  return new RegExp(body, `${how.matchCase ? "" : "i"}${global ? "g" : ""}s`);
}

/** The cell's words after Replace: the whole cell, or every match inside it. Null when nothing matches. */
export function replaceIn(value: string, what: string, withText: string, how: FindHow): string | null {
  const test = findPattern(what, how);
  if (!test || !test.test(value)) return null;
  if (how.whole) return withText;
  const all = findPattern(what, how, true)!;
  return value.replace(all, () => withText);
}

export type FindCell = { readonly x: number; readonly y: number };

/**
 * The next cell after `from` whose words match, by rows, wrapping round to the
 * first. `cells` are the searched cells in row order; `from` may be outside them.
 */
export function nextMatch(cells: readonly FindCell[], valueAt: (x: number, y: number) => string, what: string, how: FindHow, from: FindCell | null): FindCell | null {
  const re = findPattern(what, how);
  if (!re || cells.length === 0) return null;
  const after = from ? cells.findIndex((cell) => cell.y > from.y || (cell.y === from.y && cell.x > from.x)) : 0;
  const start = after < 0 ? 0 : after;
  for (let step = 0; step < cells.length; step += 1) {
    const cell = cells[(start + step) % cells.length]!;
    if (re.test(valueAt(cell.x, cell.y))) return cell;
  }
  return null;
}

export function replacedWords(count: number): string {
  if (count === 0) return "We couldn't find anything to replace.";
  return `All done. We made ${count} replacement${count === 1 ? "" : "s"}.`;
}

export const NOT_FOUND = "We couldn't find what you were looking for.";

export type FindBoxInput = {
  /** Open on the Replace tab (Ctrl+H) or the Find tab (Ctrl+F). */
  readonly replace: boolean;
  readonly at: { readonly right: number; readonly top: number };
  readonly what: string;
  readonly how: FindHow;
  /** Each returns the note to show, or "" for none. */
  readonly onFindNext: (what: string, how: FindHow) => string;
  readonly onReplace: (what: string, withText: string, how: FindHow) => string;
  readonly onReplaceAll: (what: string, withText: string, how: FindHow) => string;
  readonly onClose: () => void;
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

/** The Find and Replace box at the grid's top right: Find what, Replace with, the two options, four buttons. */
export function openFindBox(input: FindBoxInput): HTMLElement {
  window.document.querySelectorAll("[data-grid-find]").forEach((node) => node.remove());
  const box = window.document.createElement("div");
  box.className = "sc-find-box";
  box.dataset.gridFind = "";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Find and Replace");
  box.innerHTML = `
    <div class="sc-find-tabs" role="tablist" aria-label="Find and Replace">
      <button type="button" role="tab" class="sc-find-tab" data-find-tab="find">Find</button>
      <button type="button" role="tab" class="sc-find-tab" data-find-tab="replace">Replace</button>
    </div>
    <label class="sc-find-field"><span>Find what</span><input type="text" class="p-input" data-find-what data-kind="name" autocomplete="off" spellcheck="false" value="${escapeHtml(input.what)}" /></label>
    <label class="sc-find-field" data-find-replace-only><span>Replace with</span><input type="text" class="p-input" data-find-with data-kind="name" autocomplete="off" spellcheck="false" /></label>
    <div class="sc-find-options">
      <label><input type="checkbox" data-find-case ${input.how.matchCase ? "checked" : ""} /> Match case</label>
      <label><input type="checkbox" data-find-whole ${input.how.whole ? "checked" : ""} /> Match entire cell contents</label>
    </div>
    <p class="sc-find-note" data-find-note aria-live="polite"></p>
    <div class="sc-find-actions">
      <button type="button" class="p-btn" data-find-all data-find-replace-only>Replace All</button>
      <button type="button" class="p-btn" data-find-replace data-find-replace-only>Replace</button>
      <button type="button" class="p-btn is-primary" data-find-next>Find Next</button>
      <button type="button" class="p-btn" data-find-close>Close</button>
    </div>`;
  window.document.body.append(box);
  // The grid engine drops its pick on any press outside a grid: the box's presses stay the box's.
  box.addEventListener("mousedown", (event) => event.stopPropagation());
  const what = box.querySelector<HTMLInputElement>("[data-find-what]")!;
  const withText = box.querySelector<HTMLInputElement>("[data-find-with]")!;
  const matchCase = box.querySelector<HTMLInputElement>("[data-find-case]")!;
  const whole = box.querySelector<HTMLInputElement>("[data-find-whole]")!;
  const note = box.querySelector<HTMLElement>("[data-find-note]")!;
  const how = (): FindHow => ({ matchCase: matchCase.checked, whole: whole.checked });
  const say = (words: string): void => {
    if (note.textContent !== words) note.textContent = words;
  };
  const showTab = (replace: boolean): void => {
    box.querySelectorAll<HTMLElement>("[data-find-replace-only]").forEach((node) => (node.hidden = !replace));
    box.querySelectorAll<HTMLButtonElement>("[data-find-tab]").forEach((tab) => tab.setAttribute("aria-selected", String((tab.dataset.findTab === "replace") === replace)));
  };
  showTab(input.replace);
  box.querySelectorAll<HTMLButtonElement>("[data-find-tab]").forEach((tab) => tab.addEventListener("click", () => {
    showTab(tab.dataset.findTab === "replace");
    say("");
    what.focus({ preventScroll: true });
  }));
  const w = box.offsetWidth;
  box.style.left = `${Math.round(Math.max(8, Math.min(input.at.right - w, window.innerWidth - w - 8)))}px`;
  box.style.top = `${Math.round(Math.max(8, input.at.top))}px`;
  const close = (): void => {
    box.remove();
    input.onClose();
  };
  const run = (act: "next" | "one" | "all"): void => {
    if (what.value === "") {
      what.focus();
      return;
    }
    if (act === "next") say(input.onFindNext(what.value, how()));
    else if (act === "one") say(input.onReplace(what.value, withText.value, how()));
    else say(input.onReplaceAll(what.value, withText.value, how()));
  };
  box.querySelector("[data-find-next]")!.addEventListener("click", () => run("next"));
  box.querySelector("[data-find-replace]")!.addEventListener("click", () => run("one"));
  box.querySelector("[data-find-all]")!.addEventListener("click", () => run("all"));
  box.querySelector("[data-find-close]")!.addEventListener("click", close);
  for (const field of [what, withText, matchCase, whole]) field.addEventListener("input", () => say(""));
  box.addEventListener("keydown", (event) => {
    // The box's keys are its own; the grid's Excel keys wait until it closes.
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
      // Find Next is the box's default button, as in Excel.
      event.preventDefault();
      run("next");
    }
  });
  what.focus({ preventScroll: true });
  what.select();
  return box;
}
