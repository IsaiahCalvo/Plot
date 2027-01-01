import type jspreadsheet from "jspreadsheet-ce";
import { keyText } from "../shell/keymap.ts";
import { customRowKey, type CustomTable } from "../document/tables/custom.ts";
import type { CustomTableAction } from "../document/tables/custom-actions.ts";
import { boxesTouch, boxOf, snapBox, withMerge, withoutMergesIn, wordsLost, type CellBox } from "../document/tables/custom-merges.ts";

/**
 * Merge cells in a custom table's grid (Rayon's right-click Merge, Excel's
 * Merge & Center). The table owns its merges; the engine only draws them
 * (setMerge), and Plot sets them again after every paint of the rows.
 * Generated schedules never offer it: their rows come from the model.
 */

type Edit = Extract<CustomTableAction, { type: "editCustomTable" }>;
type Merges = Record<string, [number, number]>;
export type MergeMenuItem = { title: string; onclick?: () => void; type?: string };

export const MERGED_SORT = "You can't sort a table with merged cells. Unmerge them first.";

function columnName(index: number): string {
  let n = index + 1;
  let name = "";
  while (n > 0) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

/** True while the grid shows the table's rows in the table's own order, so a row on screen is that row of the table. */
export function inTableOrder(ids: readonly string[]): boolean {
  return ids.every((id, y) => id === customRowKey(y));
}

/** The merges the engine should draw, by top-left cell name ("A3": [columns, rows]). None while the rows show in another order. */
export function gridMerges(table: CustomTable | undefined, ids: readonly string[]): Merges {
  if (!table?.merges?.length || !inTableOrder(ids)) return {};
  return Object.fromEntries(table.merges.map((merge) => [`${columnName(merge.col)}${merge.row + 1}`, [merge.cols, merge.rows]]));
}

const keyOf = (merges: Merges): string => JSON.stringify(Object.entries(merges).map(([name, [cols, rows]]) => `${name}:${cols}x${rows}`).sort());

function engineMerges(sheet: jspreadsheet.WorksheetInstance): Merges {
  const now = sheet.getMerge() as Merges | null;
  return now && typeof now === "object" ? now : {};
}

/** True when the engine draws other merges than these. */
export function mergesDiffer(sheet: jspreadsheet.WorksheetInstance, want: Merges): boolean {
  return keyOf(engineMerges(sheet)) !== keyOf(want);
}

/**
 * The engine's merges set to `want`. With `setData`, the rows are painted
 * afresh too: the engine merges again from its options as it paints, so the
 * list goes in first. The caller restores the pick, which a merge moves.
 */
export function syncEngineMerges(sheet: jspreadsheet.WorksheetInstance, want: Merges, setData: (() => void) | null): void {
  const had = Object.keys(engineMerges(sheet)).length > 0;
  if (setData) {
    if (had) sheet.destroyMerge();
    (sheet.options as { mergeCells?: Record<string, unknown[]> }).mergeCells = Object.fromEntries(Object.entries(want).map(([name, [cols, rows]]) => [name, [cols, rows, []]]));
    setData();
    return;
  }
  if (!mergesDiffer(sheet, want)) return;
  if (had) sheet.destroyMerge();
  for (const [name, [cols, rows]] of Object.entries(want)) sheet.setMerge(name, cols, rows);
}

/**
 * Every sort the grid runs goes through the engine's orderBy (a header's
 * arrow, a double-click, the filter list): with merged cells it is refused,
 * as Excel refuses, before the engine asks its own question.
 */
export function guardSort(sheet: jspreadsheet.WorksheetInstance, merged: () => boolean, refuse: () => void): void {
  const orderBy = sheet.orderBy.bind(sheet);
  sheet.orderBy = ((col: number, dir: 0 | 1) => {
    if (merged()) {
      refuse();
      return false;
    }
    return orderBy(col, dir);
  }) as typeof sheet.orderBy;
}

/** "Merge cells" and "Unmerge cells" for the picked block; none when the pick is one plain cell or below the last row. */
export function mergeMenuItems(input: {
  table: CustomTable | undefined;
  box: { x1: number; y1: number; x2: number; y2: number } | null;
  ids: readonly string[];
  send: (action: Edit) => void;
  onError: (message: string) => void;
  onUnsort: () => void;
}): MergeMenuItem[] {
  const { table, box } = input;
  if (!table || !box) return [];
  const pick: CellBox = { row1: box.y1, col1: box.x1, row2: Math.min(box.y2, table.rows.length - 1), col2: Math.min(box.x2, table.columns.length - 1) };
  if (pick.row2 < pick.row1 || pick.col2 < pick.col1) return [];
  const merges = table.merges ?? [];
  const block = snapBox(merges, pick);
  const touched = merges.filter((merge) => boxesTouch(boxOf(merge), pick));
  const single = block.row1 === block.row2 && block.col1 === block.col2;
  const already = touched.length === 1 && JSON.stringify(boxOf(touched[0]!)) === JSON.stringify(block);
  const items: MergeMenuItem[] = [];
  if (!single && !already) {
    items.push({
      title: "Merge cells",
      onclick: () => {
        if (!inTableOrder(input.ids)) {
          input.onUnsort();
          input.onError("The rows are back in the table's order. Pick the cells again, then merge them.");
          return;
        }
        const go = (): void => {
          pickBlock(block);
          input.send({ type: "editCustomTable", table: table.id, merges: withMerge(merges, block), what: `Merge cells in ${table.title}` });
        };
        const lost = wordsLost(table.rows, block);
        if (lost > 0) askMerge(lost, go);
        else go();
      },
    });
  }
  if (touched.length > 0) {
    items.push({
      title: "Unmerge cells",
      onclick: () => {
        pickBlock(block);
        input.send({ type: "editCustomTable", table: table.id, merges: withoutMergesIn(merges, pick), what: `Unmerge cells in ${table.title}` });
      },
    });
  }
  return items.length > 0 ? [...items, { type: "line", title: "" }] : [];
}

/** The block a menu merge or unmerge picks once the grid paints it: the menu's click took the engine's own pick away. */
let nextPick: [number, number, number, number] | null = null;

function pickBlock(block: CellBox): void {
  nextPick = [block.col1, block.row1, block.col2, block.row2];
}

export function takeMergePick(): [number, number, number, number] | null {
  const pick = nextPick;
  nextPick = null;
  return pick;
}

/** Excel's warning before a merge drops words: only the top-left cell's words stay. Enter merges, Esc cancels. */
function askMerge(lost: number, onMerge: () => void): void {
  window.document.querySelector("[data-grid-merge]")?.remove();
  const wrap = window.document.createElement("div");
  wrap.className = "dialog-backdrop";
  wrap.dataset.gridMerge = "";
  const cells = `The words in ${lost === 1 ? "1 other cell go" : `${lost} other cells go`}`;
  wrap.innerHTML = `
    <form class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="grid-merge-title">
      <div class="dialog-head"><h2 id="grid-merge-title">Merging keeps only the top-left cell's words.</h2></div>
      <p class="dialog-sub">${cells}. ${keyText("undo")} puts them back.</p>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-grid-merge-cancel>Cancel</button>
        <button type="submit" data-grid-merge-go>Merge</button>
      </div>
    </form>`;
  window.document.body.append(wrap);
  const form = wrap.querySelector<HTMLFormElement>("form")!;
  const done = (go: boolean): void => {
    wrap.remove();
    if (go) onMerge();
  };
  wrap.querySelector("[data-grid-merge-cancel]")?.addEventListener("click", () => done(false));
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
  wrap.querySelector<HTMLButtonElement>("[data-grid-merge-go]")?.focus();
}
