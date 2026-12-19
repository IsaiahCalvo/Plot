/**
 * Excel's Sort box (Custom Sort) for the Schedule grid. Source: Microsoft,
 * "Sort data in a range or table": "Under Column, in the Sort by box, select
 * the first column you want to sort"; "Under Order, select how you want to
 * sort"; "To add another column to sort by, select Add Level, and then repeat";
 * "To copy a column to sort by, select the entry and then select Copy Level";
 * "To delete a column to sort by, select the entry and then select Delete
 * Level"; levels after the first read "Then by". Blank cells go last either
 * way, as Excel puts them. A schedule's first row is its header, so the box has
 * no "My data has headers" choice to make.
 */

export type SortLevel = { readonly col: number; readonly dir: 0 | 1 };

export type SortBoxInput = {
  readonly columns: readonly string[];
  readonly levels: readonly SortLevel[];
  readonly onOk: (levels: SortLevel[]) => void;
  readonly onCancel: () => void;
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

/** Each column once: a later level that repeats an earlier column adds nothing, so it is dropped. */
export function cleanLevels(levels: readonly SortLevel[]): SortLevel[] {
  const seen = new Set<number>();
  return levels.filter((level) => !seen.has(level.col) && (seen.add(level.col), true));
}

export function askSort(input: SortBoxInput): void {
  window.document.querySelector("[data-grid-sort]")?.remove();
  const wrap = window.document.createElement("div");
  wrap.className = "dialog-backdrop";
  wrap.dataset.gridSort = "";
  wrap.innerHTML = `
    <form class="dialog sc-sort-box" role="dialog" aria-modal="true" aria-labelledby="grid-sort-title">
      <div class="dialog-head"><h2 id="grid-sort-title">Sort</h2></div>
      <div class="sc-sort-tools">
        <button type="button" class="secondary" data-sort-add>Add Level</button>
        <button type="button" class="secondary" data-sort-delete>Delete Level</button>
        <button type="button" class="secondary" data-sort-copy>Copy Level</button>
      </div>
      <div class="sc-sort-head" aria-hidden="true"><span></span><span>Column</span><span>Order</span></div>
      <div class="sc-sort-levels" data-sort-levels role="list"></div>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-sort-cancel>Cancel</button>
        <button type="submit" data-sort-ok>OK</button>
      </div>
    </form>`;
  window.document.body.append(wrap);
  const form = wrap.querySelector<HTMLFormElement>("form")!;
  const list = form.querySelector<HTMLElement>("[data-sort-levels]")!;
  let levels: SortLevel[] = input.levels.length > 0 ? [...input.levels] : [{ col: 0, dir: 0 }];
  let at = 0;
  const options = input.columns.map((title, col) => `<option value="${col}">${escapeHtml(title)}</option>`).join("");
  const paint = (): void => {
    list.innerHTML = levels
      .map(
        (level, index) => `
        <div class="sc-sort-level${index === at ? " is-current" : ""}" role="listitem" data-sort-level="${index}">
          <span class="sc-sort-word">${index === 0 ? "Sort by" : "Then by"}</span>
          <select data-sort-col aria-label="${index === 0 ? "Sort by" : "Then by"} column">${options}</select>
          <select data-sort-dir aria-label="Order"><option value="0">A to Z</option><option value="1">Z to A</option></select>
        </div>`,
      )
      .join("");
    list.querySelectorAll<HTMLElement>("[data-sort-level]").forEach((row, index) => {
      row.querySelector<HTMLSelectElement>("[data-sort-col]")!.value = String(levels[index]!.col);
      row.querySelector<HTMLSelectElement>("[data-sort-dir]")!.value = String(levels[index]!.dir);
    });
    form.querySelector<HTMLButtonElement>("[data-sort-add]")!.disabled = levels.length >= input.columns.length;
    form.querySelector<HTMLButtonElement>("[data-sort-copy]")!.disabled = levels.length >= input.columns.length;
    form.querySelector<HTMLButtonElement>("[data-sort-delete]")!.disabled = levels.length === 0;
  };
  paint();
  // A level is the current one once its row is pressed or focused, as Excel's list picks an entry.
  list.addEventListener("focusin", (event) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-sort-level]") : null;
    if (!row) return;
    at = Number(row.dataset.sortLevel);
    list.querySelectorAll("[data-sort-level]").forEach((node, index) => node.classList.toggle("is-current", index === at));
  });
  list.addEventListener("change", (event) => {
    const field = event.target as HTMLSelectElement;
    const row = field.closest<HTMLElement>("[data-sort-level]");
    if (!row) return;
    const index = Number(row.dataset.sortLevel);
    const level = levels[index]!;
    levels[index] = field.matches("[data-sort-col]") ? { col: Number(field.value), dir: level.dir } : { col: level.col, dir: Number(field.value) as 0 | 1 };
  });
  const focusLevel = (): void => list.querySelector<HTMLSelectElement>(`[data-sort-level="${at}"] [data-sort-col]`)?.focus();
  form.querySelector("[data-sort-add]")!.addEventListener("click", () => {
    const used = new Set(levels.map((level) => level.col));
    const col = input.columns.findIndex((_, index) => !used.has(index));
    levels.push({ col: Math.max(0, col), dir: 0 });
    at = levels.length - 1;
    paint();
    focusLevel();
  });
  form.querySelector("[data-sort-copy]")!.addEventListener("click", () => {
    const level = levels[at];
    if (!level) return;
    levels.splice(at + 1, 0, { ...level });
    at += 1;
    paint();
    focusLevel();
  });
  form.querySelector("[data-sort-delete]")!.addEventListener("click", () => {
    levels.splice(at, 1);
    at = Math.max(0, Math.min(at, levels.length - 1));
    paint();
    if (levels.length > 0) focusLevel();
  });
  const done = (go: boolean): void => {
    wrap.remove();
    if (go) input.onOk(cleanLevels(levels));
    else input.onCancel();
  };
  form.querySelector("[data-sort-cancel]")!.addEventListener("click", () => done(false));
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
}
