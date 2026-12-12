/**
 * Excel's Remove Duplicates for a table he makes himself. Sources: Microsoft,
 * "Filter for unique values or remove duplicate values": pick a range (or a
 * cell in the table), choose the columns that must match (Select All,
 * Unselect All), and "the first occurrence of the value in the list is kept,
 * but other identical values are deleted"; the whole row goes, "even if you
 * don't select all the columns". Excel's reply: "482 duplicate values found
 * and removed; 81 unique values remain." (MrExcel, "Remove Duplicates").
 * Text matches as it shows, ignoring case, as Excel's does.
 */

export const NO_DUPLICATES = "No duplicate values found.";

/** The rows to take out: each row whose picked cells match an earlier row's, first one kept. */
export function duplicateRows(rows: readonly (readonly string[])[], cols: readonly number[]): number[] {
  const seen = new Set<string>();
  const out: number[] = [];
  rows.forEach((row, at) => {
    const key = cols.map((col) => (row[col] ?? "").toLocaleLowerCase()).join("\u0000");
    if (seen.has(key)) out.push(at);
    else seen.add(key);
  });
  return out;
}

export function duplicatesWords(removed: number, remain: number): string {
  return removed === 0 ? NO_DUPLICATES : `${removed} duplicate ${removed === 1 ? "value" : "values"} found and removed; ${remain} unique ${remain === 1 ? "value remains" : "values remain"}.`;
}

const esc = (text: string): string => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** The Remove Duplicates box: every column ticked, Select All and Unselect All, OK only while one is ticked. */
export function askRemoveDuplicates(columns: readonly string[], onOk: (cols: number[]) => void, onCancel: () => void): void {
  window.document.querySelector("[data-grid-dupes]")?.remove();
  const wrap = window.document.createElement("div");
  wrap.className = "dialog-backdrop";
  wrap.dataset.gridDupes = "";
  wrap.innerHTML = `
    <form class="dialog sc-paste-special" role="dialog" aria-modal="true" aria-labelledby="grid-dupes-title">
      <div class="dialog-head"><h2 id="grid-dupes-title">Remove Duplicates</h2></div>
      <p>To delete duplicate values, select one or more columns that contain duplicates.</p>
      <div class="dialog-actions sc-dupes-all" style="justify-content: flex-start">
        <button type="button" class="secondary" data-dupes-all>Select All</button>
        <button type="button" class="secondary" data-dupes-none>Unselect All</button>
      </div>
      <fieldset class="sc-paste-group">
        <legend>Columns</legend>
        ${columns.map((title, at) => `<label><input type="checkbox" name="dupes-col" value="${at}" checked /> ${esc(title)}</label>`).join("")}
      </fieldset>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-dupes-cancel>Cancel</button>
        <button type="submit" data-dupes-ok>OK</button>
      </div>
    </form>`;
  window.document.body.append(wrap);
  const form = wrap.querySelector<HTMLFormElement>("form")!;
  const boxes = [...form.querySelectorAll<HTMLInputElement>('input[name="dupes-col"]')];
  const ok = form.querySelector<HTMLButtonElement>("[data-dupes-ok]")!;
  const sync = (): void => {
    ok.disabled = !boxes.some((box) => box.checked);
  };
  const setAll = (on: boolean): void => {
    boxes.forEach((box) => (box.checked = on));
    sync();
  };
  form.addEventListener("change", sync);
  form.querySelector("[data-dupes-all]")?.addEventListener("click", () => setAll(true));
  form.querySelector("[data-dupes-none]")?.addEventListener("click", () => setAll(false));
  const done = (go: boolean): void => {
    const cols = boxes.filter((box) => box.checked).map((box) => Number(box.value));
    wrap.remove();
    if (go && cols.length > 0) onOk(cols);
    else onCancel();
  };
  form.querySelector("[data-dupes-cancel]")?.addEventListener("click", () => done(false));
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
  ok.focus();
}
