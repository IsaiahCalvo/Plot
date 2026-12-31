import { bindGridZoom } from "./grid-zoom.ts";
import { armed } from "../shell/armed.ts";
import type jss from "jspreadsheet-ce";
import { gridEngineReady, jspreadsheet, loadGridEngine } from "./grid-engine.ts";
import { wordMeasurer } from "./grid-measure.ts";
import { fitColumnWidth } from "./grid-fit.ts";
// The engine loads late, but its styles stay here: Plot's own come after them and win.
import "jsuites/dist/jsuites.css";
import "jspreadsheet-ce/dist/jspreadsheet.css";
import type { OpenScheduleKind, PlotDocument } from "../document/model.ts";
import { customIdOf, customRowIndex, isCustomKind } from "../document/tables/custom.ts";
import { hideNote, noteCellKey, openNoteEditor, paintNotes, showNote } from "./schedule-grid-notes.ts";
import { REFUSED_KEY } from "../shell/field-guard.ts";
import { PLOTS_CLOSET_PICK, cellKindOf, deviceOfGridRow, gridViewOf, noteColumnKey, planGridPaste, scrollToSee, splitClipboardBlock, type GridEdit, type GridEditAction, type GridPastePlan, type GridView } from "./schedule-grid-map.ts";
import { claimGridKeys, releaseGridKeys, gridSelectMode, installGridKeys, setStatusFigures, setStatusTag, type GridKeyTarget } from "./schedule-grid-keys.ts";
import { laterRows, type LaterRows } from "./schedule-grid-later.ts";
import { installStatusBar } from "./schedule-grid-status.ts";
import { icon } from "../shell/icons.ts";
import { keyText, matchesShortcut } from "../shell/keymap.ts";
import { focusDeskForKeys } from "../shell/tab-start.ts";
import { blockLabel, tileWords } from "./stencil.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { duplicateCells, invalidCells, keptRows, orderedRows, scheduleContextItems } from "./schedule-link.ts";
import { openMenuAt } from "./context-menu-bind.ts";
import { isReadOnlyTab, readOnlyWhy } from "../shell/read-only.ts";
import type { Row } from "./context-menu.ts";
import { headerMenuItems, hiddenColumns, setColumnHidden, showAllColumns, storeColumnWidths, storedColumnWidths } from "./schedule-columns.ts";
import { toTsv } from "../document/delimited.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { notePickFromGrid } from "./selection-bar-pick.ts";
import { caretAtX, cellsReplaced, completeFrom, copyBlock, fillEdits, matchingRuns, moveEdits, pickStats, stepInBox, type Box, type Cell } from "./schedule-grid-excel.ts";
import { askReplace } from "./schedule-grid-replace.ts";
import { askCustomFilter, filterEntries, filterWords, isRule, openFilterMenu, rowPasses, rulePasses, type ColumnFilter } from "./schedule-grid-filter.ts";
import { areaHiddenRows, areaLineWords, paintAreaLine } from "./schedule-grid-area.ts";
import { NO_CELLS, askGoToSpecial, type GoToKind } from "./schedule-grid-goto.ts";
import { askSort } from "./schedule-grid-sort.ts";
import { askPasteSpecial, pasteSpecialBlock } from "./schedule-grid-paste-special.ts";
import { NOT_FOUND, nextMatch, openFindBox, replaceIn, replacedWords, type FindCell, type FindHow } from "./schedule-grid-find.ts";
import { NONE_TEXT, TBD_TEXT } from "../document/device-links.ts";
import { BOM_ITEM_ROW } from "../document/set-schedules/bom.ts";
import { askRemoveDuplicates, duplicateRows, duplicatesWords } from "./schedule-grid-dupes.ts";
import type { CustomColumn } from "../document/tables/custom.ts";
import { nextColumnKey } from "../document/tables/custom-actions.ts";
import { newColumnName } from "./custom-table-ui.ts";
import { gridMerges, guardSort, mergeMenuItems, mergesDiffer, MERGED_SORT, syncEngineMerges, takeMergePick } from "./schedule-grid-merge.ts";

/**
 * The Schedule's editing surface is Jspreadsheet CE (MIT), not a grid of our
 * own: it brings Excel's keys (arrows, Tab, Enter, F2, type-to-overwrite),
 * range selection, the fill handle, column resize and sort. Plot keeps the
 * model: the grid never owns a value. Every change goes out as a Plot action
 * and comes back as fresh rows, and the grid's own history is switched off so
 * Ctrl+Z walks Plot's one timeline.
 *
 * The grid element outlives Plot's innerHTML repaints: `stashScheduleGrid`
 * lifts it out before a paint and `mountScheduleGrid` drops it into the new
 * slot, so the selection and focus survive a commit.
 */

export type GridHandlers = {
  readonly onEdits: (kind: OpenScheduleKind, edits: readonly GridEdit[]) => void;
  readonly onPaste: (kind: OpenScheduleKind, plan: GridPastePlan) => void;
  readonly onError: (message: string) => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  /** Columns took new widths (a drag on a header's edge, a best fit, Paste Special's widths): a step Undo takes back (column-width-steps.ts). */
  readonly onColumnWidths?: (kind: OpenScheduleKind, columns: readonly number[], to: readonly number[], from: readonly number[]) => void;
  /** A grid was made afresh: its columns are at their own widths again, and the width steps before are gone. */
  readonly onGridMade?: (kind: OpenScheduleKind) => void;
  /** A row was picked in the grid: show its Device on the plan (workflow audit 3). */
  readonly onRowPick?: (kind: OpenScheduleKind, deviceId: string) => void;
  /** Several rows were picked at once (slice 16): pick all their Devices, so the selection bar acts on them. */
  readonly onRowsPick?: (kind: OpenScheduleKind, deviceIds: readonly string[]) => void;
  /** Show on plan from the row menu, zooming to it; `all` holds every Device a BOM line counts. */
  readonly onShowOnPlan?: (deviceId: string, all?: readonly string[]) => void;
  /** Delete this row's Device, from the row menu. */
  readonly onDeleteDevice?: (deviceId: string) => void;
  /** A custom table's row menu (slice 17): put rows in or take them out, one step. */
  readonly onTableActions?: (kind: OpenScheduleKind, actions: readonly GridEditAction[]) => void;
};

type Sort = { readonly col: number; readonly dir: 0 | 1 };

type Live = {
  kind: OpenScheduleKind;
  /** The Type column's picks: Blocks of the schedule's kind. */
  types: readonly jss.DropdownSourceItem[];
  host: HTMLDivElement;
  sheet: jss.WorksheetInstance;
  sink: HTMLTextAreaElement;
  view: GridView;
  /** Device id for each drawn row, after sort. */
  ids: string[];
  /** One header sort, or the Sort box's levels ("Sort by", then "Then by"). */
  sort: Sort | readonly Sort[] | null;
  /** The rows' order on screen since the last sort, kept across edits (keptRows); null to sort afresh. */
  shownOrder: string[] | null;
  syncing: boolean;
  focused: boolean;
  handlers: GridHandlers;
  /** The Device picked on the plan, whose row is highlighted. */
  linked: string | null;
  /** Every picked Device: each of their rows wears the wash (slice 16). */
  linkedAll: ReadonlySet<string>;
  /** The last row this grid sent to the plan, so the echo does not scroll. */
  picked: string | null;
  /** The active cell inside a picked range, once Enter or Tab walks it (Excel). Null: the range's first corner. */
  cursor: Cell | null;
  /** Excel's Filter is on: each header's arrow is a filter button (Ctrl+Shift+L). */
  filterOn: boolean;
  /** Each filtered column's values left checked (schedule-grid-filter.ts). */
  filters: Map<number, ColumnFilter>;
  /** The rows the last filter run left out, by row id: an edit since does not hide or show a row until Reapply. */
  filteredOut: Set<string>;
  /** Rows a filter hides, by drawn row. */
  hidden: Set<number>;
  /** True right after a filter changes, while the status line gives the count (then Filter Mode). */
  filterFresh: boolean;
  /** Where a run of Tabs along a row began: Enter then goes to this column of the next row (Excel). */
  tabFrom: Cell | null;
  /** True while Plot itself moves the engine's pick, so the active cell is kept. */
  placing: boolean;
  /** The cells last copied, which wear Excel's moving border until Esc or typing: one block per range. */
  copied: Box[] | null;
  /** Ranges picked before this one with Ctrl held, in the order picked (Excel's nonadjacent pick). The engine holds only the last. */
  others: Box[];
  /** True while a Ctrl or Shift press adds to the pick, so the earlier ranges stay. */
  adding: boolean;
  /** How the open editor was started: "enter" by typing (arrows commit and move), "edit" by F2 or a double-click (arrows move the caret). */
  mode: "enter" | "edit" | null;
  /** A column's width fitted to its header and cells, as made. */
  fit: (x: number) => number;
  /** Fill the cells the fill handle was dragged over (installFillHandle); `flip` is Ctrl held at the drop. */
  fillTo: (target: Box, flip?: boolean) => void;
  /** The rows of a long table are laid out as he comes near them. */
  later: LaterRows;
};

/** What the card says when the engine could not come down. */
export const GRID_NOT_LOADED = "Plot couldn't load this schedule. Check your connection, then open it again.";

let live: Live | null = null;


function sameCells(a: readonly (readonly unknown[])[], b: readonly (readonly string[])[]): boolean {
  return a.length === b.length && a.every((row, y) => row.length === b[y]?.length && row.every((cell, x) => String(cell ?? "") === b[y]?.[x]));
}

function typeSource(document: PlotDocument, kind: OpenScheduleKind): jss.DropdownSourceItem[] {
  if (kind === "patching") {
    return [];
  }
  const category = kind === "camera" ? "cameras" : "doors";
  return document.stencil.blocks
    .filter((block) => block.categoryId === category)
    .map((block) => ({ id: block.name, name: blockLabel(document, block) }));
}

/**
 * The Typical column picks from the Project's current codes, so a new Typical
 * is offered at once. It leads with "Same as its Type": a cell set by hand
 * goes back to its Type's Typical (Isaiah, 2026-10-21, could not tell what a
 * pick here changed). Blank reads None: it means no Typical, not the default.
 */
function typicalPicks(view: GridView): jss.DropdownSourceItem[] {
  return [{ id: "default", name: "Same as its Type" }, ...(view.typicalSource ?? []).map((code) => ({ id: code, name: code || "None" }))];
}

/**
 * The Cable column is a reference to the Cable Types table, so it picks from
 * that table's codes, as Excel's list-validated cells pick from a range
 * (Microsoft, "Apply data validation to cells"). It leads with "Same as its
 * Typical" (the cable the Typical gives), and ends with no cable and TBD.
 * Two or more cables ("L, D1", "(2)E1") are typed in the right panel's Cable.
 */
function cablePicks(view: GridView): jss.DropdownSourceItem[] {
  return [{ id: "default", name: "Same as its Typical" }, ...(view.cableSource ?? []).map((code) => ({ id: code, name: code })), { id: NONE_TEXT, name: NONE_TEXT }, { id: TBD_TEXT, name: TBD_TEXT }];
}

/**
 * A column of fixed answers opens a pick list, as Excel's validated cells do
 * (2026-10-21: the Termination Schedule's Position, the Access and AV
 * schedules' Typical, a door's Termination Enclosure took any typing and only
 * refused it after). `byRow` narrows the list to what that row can take (its
 * panel's board letters). A `raw` column prints each cell as the schedule
 * reads it ("A1(L01)", blank), not as its pick's name.
 */
type ColumnPick = { readonly list: readonly jss.DropdownSourceItem[]; readonly byRow?: ReadonlyMap<string, readonly string[]>; readonly raw: boolean };

/**
 * A typed cell is committed just after the frame that shows it: the cell and
 * the moved pick paint at once, as Excel's do, and the Project's own step
 * (every schedule Sheet, the plan, the panel: 100 ms and more) follows. Any
 * key or press first commits what waits, so Ctrl+Z, a second Enter or a click
 * always lands after the edit it follows.
 */
let pendingCommit: (() => void) | null = null;

function flushCommit(): void {
  const run = pendingCommit;
  pendingCommit = null;
  run?.();
}

/** The page is closing: the cell being typed in goes in the job now, as when he clicks away (#942). */
export function finishScheduleTyping(): void {
  for (const state of [live, ...paneGrids]) {
    const editing = state?.host.isConnected ? editorOf(state) : null;
    if (state && editing) state.sheet.closeEditor(editing, true);
  }
  flushCommit();
}

function commitAfterPaint(run: () => void): void {
  flushCommit();
  pendingCommit = run;
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotGridCommitFlush) {
    marks.__plotGridCommitFlush = true;
    window.addEventListener("keydown", flushCommit, true);
    window.addEventListener("pointerdown", flushCommit, true);
  }
  window.requestAnimationFrame(() => window.setTimeout(flushCommit, 0));
  // A hidden tab paints no frame: the step still lands.
  window.setTimeout(flushCommit, 150);
}

function pickOf(view: GridView, index: number, types: readonly jss.DropdownSourceItem[]): ColumnPick | null {
  const column = view.columns[index];
  const how = view.setEdits?.[index];
  if (!column || column.readOnly) return null;
  if (column.key === "type" && types.length > 0) return { list: types, raw: false };
  if (column.key === "typical" || (how?.kind === "link" && how.field === "typical")) return { list: typicalPicks(view), raw: true };
  if (view.cableSource && (column.key === "cable" || (how?.kind === "link" && how.field === "cable"))) return { list: cablePicks(view), raw: true };
  // Patching's Closet: the job's closets, as the plan's "Send to closet" lists them, then Plot's own pick.
  if (column.key === "closet" && view.closetSource?.length) return { list: [...view.closetSource.map((item) => ({ id: item.label, name: item.label })), { id: PLOTS_CLOSET_PICK, name: PLOTS_CLOSET_PICK }], raw: true };
  // An alarm zone's type, as a Verkada or DMP panel names them (Mantua, hub job 60 gap 6); free text still goes in.
  if (how?.kind === "field" && how.field === "alarmDelay") return { list: ["Instant", "Entry/Exit Delay", "Exit Only", "Interior Follower", "24 Hour"].map((word) => ({ id: word, name: word })), raw: true };
  if (how?.kind === "field" && how.field === "panel" && view.panelTags?.length) return { list: view.panelTags.map((tag) => ({ id: tag, name: tag })), raw: true };
  if (how?.kind === "panelPort" && how.field === "board" && view.boardsByRow) {
    const letters = [...new Set([...view.boardsByRow.values()].flat())].sort();
    return letters.length > 0 ? { list: letters.map((letter) => ({ id: letter, name: letter })), byRow: view.boardsByRow, raw: true } : null;
  }
  return null;
}

/**
 * What the engine reads a pick column's cells by: the picks, then each value
 * the column holds as itself, so a value no pick names still prints (the
 * engine draws a value it can't find as blank). Only the picks open in the list.
 */
function pickSource(view: GridView, index: number, pick: ColumnPick): jss.DropdownSourceItem[] {
  if (!pick.raw) return [...pick.list];
  const values = new Set(view.cells.map((row) => row[index] ?? ""));
  return [...pick.list, ...[...values].map((value) => ({ id: value, name: value }))];
}

/**
 * What a header says on hover, for the two columns that read as project-wide
 * but change one row (Revit's rule: picking a row's Type changes that element
 * only; a type's own values live with the type). Isaiah, 2026-10-21.
 */
const HEADER_TIPS: Partial<Record<string, string>> = {
  type: "The model of this one Block. Pick another to change only this row. Its Typical then follows the new Type's, unless you set one.",
  typical: "The Typical of this one Block. Each Type has its own Typical, set in the Typicals pane. A pick here changes only this row and turns it blue. Pick Same as its Type to go back.",
};

function tipHeaders(host: HTMLElement, view: GridView): void {
  host.querySelectorAll<HTMLElement>("thead td[data-x]").forEach((cell) => {
    const tip = HEADER_TIPS[view.columns[Number(cell.dataset.x)]?.key ?? ""];
    if (tip) cell.title = tip;
  });
}

function sync(state: Live, view: GridView): void {
  state.view = view;
  const options = state.sheet.options as { columns?: { source?: unknown }[] };
  view.columns.forEach((_, index) => {
    const pick = pickOf(view, index, state.types);
    const column = options.columns?.[index];
    if (pick && column) column.source = pickSource(view, index, pick);
  });
  const fresh = orderedRows(view, state.sort);
  const next = state.shownOrder ? keptRows(fresh, state.shownOrder) : fresh;
  state.ids = next.ids;
  state.shownOrder = next.ids;
  const merges = gridMerges(view.customTable, next.ids);
  const same = sameCells(state.sheet.getData(), next.cells);
  if (same && !mergesDiffer(state.sheet, merges)) {
    markRows(state);
    return;
  }
  const selection = state.sheet.getSelection();
  state.syncing = true;
  try {
    const sheet = state.sheet;
    syncEngineMerges(sheet, merges, same ? null : () => sheet.setData(next.cells));
    // A merge moves the engine's pick to its own corner: the block just merged is picked instead, as in Excel.
    const back = takeMergePick() ?? selection;
    if (back && next.cells.length > 0) {
      const last = next.cells.length - 1;
      const [x1, y1, x2, y2] = back;
      state.sheet.updateSelectionFromCoords(x1!, Math.min(y1!, last), x2!, Math.min(y2!, last));
    } else if (Object.keys(merges).length > 0) sheet.resetSelection();
  } finally {
    state.syncing = false;
  }
  growAutoColumns(state);
  markRows(state);
  paintSummary(state);
}

/** True while the grid widens a column on its own: no width to keep, no undo step. */
let autoFitting = false;

/**
 * The rooms the plan gives (auto Location) can arrive after the table opened with blank Location cells, so the
 * column fitted its header alone and cut "Conferenc..." (tester C#23). It grows to fit them once they come, unless
 * he set its width himself. It never shrinks on its own, so nothing jumps while he works.
 */
function growAutoColumns(state: Live): void {
  const x = state.view.columns.findIndex((column) => column.key === "location");
  if (x < 0 || storedColumnWidths(state.kind).has("location")) return;
  const now = Number([state.sheet.getWidth(x)].flat()[0]);
  const want = state.fit(x);
  if (!(want > now + 1)) return;
  autoFitting = true;
  try {
    state.sheet.setWidth(x, want);
  } finally {
    autoFitting = false;
  }
}

/** The Device a drawn row finds on the plan: its own id, or the panel an enclosure or board row names. */
function deviceOfRow(state: Live, y: number): string | null {
  const id = state.ids[y];
  return id ? (state.view.picks?.get(id) ?? id) : null;
}

/**
 * The column that reads medium and stays put as a wide table scrolls sideways:
 * Tag, the Device's name on the plan, or the first column where there is no
 * Tag (a group). The Patching Schedule puts Closet before Tag; Closet scrolls
 * under it there (UI audit 32).
 */
export function keyColumnIndex(view: Pick<GridView, "columns">): number {
  const at = view.columns.findIndex((column) => column.key === "tag");
  return at > 0 ? at : 0;
}

/**
 * The row of the Device picked on the plan wears the accent wash, and an IP
 * or switch port used twice is marked (workflow audit 3 and 5). Classes only:
 * the grid's own selection is left alone, so the two never chase each other.
 */
function markRows(state: Live): void {
  const body = state.host.querySelector("tbody");
  if (!body) return;
  const rows = [...body.children] as HTMLElement[];
  applyFilter(state, rows);
  // The selection bar sits by the linked rows: after an edit moves a row (a door
  // to another port reorders the Termination Schedule) it follows the row.
  queueMicrotask(() => state.host.dispatchEvent(new CustomEvent("plot:grid-rows", { bubbles: true })));
  rows.forEach((row, y) => {
    row.classList.toggle("is-linked", state.linkedAll.has(deviceOfRow(state, y) ?? ""));
    // A row keeps its number through a sort, as Excel's filter keeps row
    // numbers: the number is the Device's place in the Schedule, not the line.
    const index = row.firstElementChild;
    const own = state.view.ids.indexOf(state.ids[y] ?? "") + 1;
    if (index instanceof HTMLElement && own > 0 && index.textContent !== String(own)) {
      index.textContent = String(own);
    }
  });
  body.querySelectorAll("td.is-dup, td.is-bad, td.is-auto").forEach((cell) => {
    cell.classList.remove("is-dup", "is-bad", "is-auto");
    cell.removeAttribute("title");
  });
  const keys = state.view.columns.map((column) => column.key);
  // A cell whose column takes typing but whose row cannot (a composite
  // cable's part, a total) reads like the gray read-only cells.
  if (state.view.locked?.size) {
    rows.forEach((row, y) => {
      keys.forEach((key, x) => {
        if (!state.view.locked?.has(`${state.ids[y]}:${key}`)) return;
        const cell = row.querySelector(`td[data-x="${x}"]`);
        cell?.classList.add("is-auto");
        cell?.setAttribute("title", lockedWords(state, x));
      });
    });
  }
  // A Location the plan gives (a Zone, a room label) reads muted, so it is
  // not mistaken for one he typed; typing over it sets it.
  const at = keys.indexOf("location");
  if (at >= 0 && state.view.autoLocation) {
    rows.forEach((row, y) => {
      if (!state.view.autoLocation?.has(state.ids[y] ?? "")) return;
      const cell = row.querySelector(`td[data-x="${at}"]`);
      cell?.classList.add("is-auto");
      cell?.setAttribute("title", "The room on the plan. Type to set your own.");
    });
  }
  // A Cable or Typical he set by hand, not the default, wears the "on" tint (typicals decision 4).
  // A door's port he picked on the Termination Schedule wears it too (slice 11 leftover).
  const handKeys = new Set([...(state.view.overridden ?? [])].map((item) => item.slice(item.lastIndexOf(":") + 1)).filter((key) => key.startsWith("set-")));
  for (const key of ["cable", "typical", ...handKeys]) {
    const x = keys.indexOf(key as (typeof keys)[number]);
    if (x < 0 || !state.view.overridden) continue;
    rows.forEach((row, y) => {
      const cell = row.querySelector(`td[data-x="${x}"]`);
      const on = state.view.overridden?.has(`${state.ids[y] ?? ""}:${key}`) ?? false;
      cell?.classList.toggle("is-override", on);
      if (on && state.kind === "labor") cell?.setAttribute("title", "This differs from the calculator's number. Right-click it and pick Use the company rate to go back.");
      else if (on) cell?.setAttribute("title", handKeys.has(key) ? "You set this. Right-click it and pick Use Plot's port to go back." : key === "typical" ? "Set for this Block only. Pick Same as its Type to go back." : "Set by hand, not the default");
    });
  }
  paintCursor(state);
  paintCopied(state);
  paintOthers(state);
  paintNotes(body, state.view.notes, state.ids, state.view.columns.map((_, x) => noteColumnKey(state.view, x)));
  const data = state.sheet.getData().map((row) => row.map((value) => String(value ?? "")));
  for (const [y, x] of duplicateCells(keys, data)) {
    const cell = rows[y]?.querySelector(`td[data-x="${x}"]`);
    cell?.classList.add("is-dup");
    cell?.setAttribute("title", "Used by another row");
  }
  for (const [y, x, problem] of invalidCells(keys, data)) {
    const cell = rows[y]?.querySelector(`td[data-x="${x}"]`);
    cell?.classList.add("is-bad");
    cell?.setAttribute("title", problem);
  }
}

function cellAt(state: Live, x: number, y: number): HTMLTableCellElement | null {
  state.later.until(y);
  return state.host.querySelector<HTMLTableCellElement>(`tbody td[data-x="${x}"][data-y="${y}"]`);
}

/**
 * Scrolls the card to a cell, clear of the header row and the frozen first column. The engine scrolls only
 * its own box, and the card is what scrolls here: arrowing down past the last row on screen left the picked
 * cell out of sight.
 */
function showCell(state: Live, x: number, y: number): void {
  const cell = cellAt(state, x, y);
  const wrap = state.host.closest<HTMLElement>(".sc-wrap");
  if (!cell || !wrap || cell.getClientRects().length === 0) return;
  const box = wrap.getBoundingClientRect();
  const left = box.left + wrap.clientLeft;
  const top = box.top + wrap.clientTop;
  const key = Number(state.host.dataset.keyX ?? 0);
  const frozen = cellAt(state, key, y)?.getBoundingClientRect().right ?? left;
  const by = scrollToSee(cell.getBoundingClientRect(), {
    left: frozen,
    top: top + (state.host.querySelector("thead")?.getBoundingClientRect().height ?? 0),
    right: left + wrap.clientWidth,
    bottom: top + wrap.clientHeight,
  });
  if (by.y !== 0) wrap.scrollTop += by.y;
  // The frozen column always shows; going back to it, or to one before it, shows the table's start as Excel does.
  if (x <= key) wrap.scrollLeft = 0;
  else if (by.x !== 0) wrap.scrollLeft += by.x;
}

/** The cell that takes typing: the walked cell inside a range, else the range's first corner. */
function activeCell(state: Live): Cell | null {
  const box = selectionOf(state);
  if (!box) return null;
  const at = state.cursor;
  return at && at.x >= box.x1 && at.x <= box.x2 && at.y >= box.y1 && at.y <= box.y2 ? at : { x: box.x1, y: box.y1 };
}

/** The engine marks its first corner as the active cell; inside a walked range the mark follows the walk. */
function paintCursor(state: Live): void {
  const box = selectionOf(state);
  if (!state.cursor || !box) return;
  const at = activeCell(state);
  if (!at) return;
  state.host.querySelectorAll("tbody td.highlight-selected").forEach((cell) => cell.classList.remove("highlight-selected"));
  cellAt(state, at.x, at.y)?.classList.add("highlight-selected");
}

const COPY_MARKS = ["copying", "copying-top", "copying-bottom", "copying-left", "copying-right"];

/**
 * Excel's moving border round copied cells ("Excel displays an animated
 * moving border around cells that were cut or copied. To cancel a moving
 * border, press Esc." Microsoft, "Move or copy cells and cell contents").
 * Classes on the cells, so a repaint that keeps the cells keeps the border.
 */
function paintCopied(state: Live): void {
  state.host.querySelectorAll("tbody td.copying").forEach((cell) => cell.classList.remove(...COPY_MARKS));
  for (const box of state.copied ?? []) {
    for (let y = box.y1; y <= box.y2; y += 1) {
      for (let x = box.x1; x <= box.x2; x += 1) {
        const cell = cellAt(state, x, y);
        if (!cell) continue;
        cell.classList.add("copying");
        if (y === box.y1) cell.classList.add("copying-top");
        if (y === box.y2) cell.classList.add("copying-bottom");
        if (x === box.x1) cell.classList.add("copying-left");
        if (x === box.x2) cell.classList.add("copying-right");
      }
    }
  }
}

/** Every picked range: the ones picked with Ctrl first, then the engine's own. */
function boxesOf(state: Live): Box[] {
  const box = selectionOf(state);
  return box ? [...state.others, box] : [];
}

/** The earlier Ctrl ranges wear the same wash as the live one, without its ring, as in Excel. */
function paintOthers(state: Live): void {
  state.host.querySelectorAll("tbody td.is-also").forEach((cell) => cell.classList.remove("is-also"));
  for (const box of state.others) {
    for (let y = box.y1; y <= box.y2; y += 1) {
      for (let x = box.x1; x <= box.x2; x += 1) cellAt(state, x, y)?.classList.add("is-also");
    }
  }
}

function dropOthers(state: Live): void {
  if (state.others.length === 0) return;
  state.others = [];
  paintOthers(state);
}

/** Excel's words when an action cannot take a nonadjacent pick. */
const MULTIPLE = "This action won't work on multiple selections.";

function dropCopied(state: Live): void {
  if (!state.copied) return;
  state.copied = null;
  paintCopied(state);
}

/** Pick cells from Plot's side, keeping the walked cell. */
function place(state: Live, box: Box, cursor: Cell | null): void {
  state.later.until(box.y2 + 1);
  state.placing = true;
  try {
    state.sheet.updateSelectionFromCoords(box.x1, box.y1, box.x2, box.y2);
  } finally {
    state.placing = false;
  }
  state.cursor = cursor;
  paintCursor(state);
}

function link(state: Live, picked: string | null | readonly string[]): void {
  const ids = picked === null ? [] : typeof picked === "string" ? [picked] : picked;
  const deviceId = ids[0] ?? null;
  const changed = state.linked !== deviceId;
  state.linked = deviceId;
  state.linkedAll = new Set(ids);
  markRows(state);
  if (!changed || !deviceId || deviceId === state.picked) {
    return;
  }
  state.picked = null;
  const y = state.ids.findIndex((_, at) => deviceOfRow(state, at) === deviceId);
  const row = state.host.querySelector("tbody")?.children[y];
  if (row instanceof HTMLElement) {
    state.later.until(y + 1);
    row.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

let pickTimer: number | undefined;
/** A row's plan pick held while its cell is being typed in. */
let pickAfterEdit: (() => void) | null = null;
/**
 * True while a key that moves the active cell is being handled. The engine
 * passes no origin for a keyboard move, so the plan pick stayed on the old row
 * when Enter, an arrow or Tab moved down (job walk, 2026-10-21); a click and a
 * keyboard move now both walk the plan, as the comment below always meant.
 */
let movingByKey = false;
const MOVE_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", "Tab", "Home", "End", "PageUp", "PageDown"]);

/** Every Device a Bill of Materials line counts ("A6 ×11" is eleven doors), so a pick takes them all; none on other tables. */
function countedDevices(state: Live, rowId: string | undefined): readonly string[] {
  if (state.kind !== "bom" || !rowId) return [];
  const all = state.view.targets?.get(rowId)?.deviceIds ?? [];
  return all.length > 1 ? all : [];
}

/** The Devices of rows y1 to y2, each once, in row order: a board row finds its panel. */
function devicesOfRows(state: Live, y1: number, y2: number): string[] {
  const out: string[] = [];
  for (let y = y1; y <= y2; y += 1) {
    if (state.hidden.has(y)) continue;
    const rowId = state.ids[y];
    for (const id of countedDevices(state, rowId)) if (!out.includes(id)) out.push(id);
    const id = (rowId && state.view.picks?.get(rowId)) || deviceOfGridRow(rowId);
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

/** Blocks of rows picked (drag, Shift+click, Shift+arrow, Ctrl+click): their Devices make one pick, once the keys settle. */
function pickRows(state: Live, spans: readonly (readonly [number, number])[]): void {
  const ids = [...new Set(spans.flatMap(([y1, y2]) => devicesOfRows(state, y1, y2)))];
  if (ids.length === 0 || (ids.length === state.linkedAll.size && ids.every((id) => state.linkedAll.has(id)))) return;
  window.clearTimeout(pickTimer);
  pickTimer = window.setTimeout(() => {
    state.picked = ids[0] ?? null;
    notePickFromGrid(state.host);
    if (ids.length === 1) state.handlers.onRowPick?.(state.kind, ids[0]!);
    else state.handlers.onRowsPick?.(state.kind, ids);
  }, 90);
}

/**
 * A pick opens on a search field, which the engine leaves blank, so the cell
 * looked empty while open. Put the current value in it, selected, the way
 * Excel's list shows its value: typing replaces it and filters the list.
 */
function showPickedType(td: HTMLTableCellElement, source: readonly jss.DropdownSourceItem[], value: string): void {
  window.setTimeout(() => {
    keepListInWindow(td);
    const header = td.querySelector<HTMLInputElement>(".jdropdown-header");
    // A model name is not a word: no red squiggle under it.
    header?.setAttribute("spellcheck", "false");
    // A Typical prints with its Sheet, "A1(L01)": the pick is the code before it.
    const code = value.replace(/\s*\([^)]*\)\s*$/, "");
    const named = source.find((option) => typeof option === "object" && String(option.id) === code) ?? source.find((option) => typeof option === "object" && String(option.id) === value);
    if (!header || !named || typeof named !== "object" || header.value) return;
    header.value = String(named.name);
    header.select();
  }, 0);
}

/**
 * The kit hangs a list from its cell's left edge, at least 144 px wide: in the
 * last column that ran 47 px off the window's right edge (menu sweep,
 * 2026-11-10, Patching Schedule's Typical column at 1440 px). Slide it back
 * in, right edges in line, as Excel does with a list at the sheet's edge.
 */
function keepListInWindow(td: HTMLTableCellElement): void {
  const list = td.querySelector<HTMLElement>(".jdropdown-container");
  if (!list) return;
  list.style.marginLeft = "";
  const box = list.getBoundingClientRect();
  const over = box.right - (window.innerWidth - 6);
  if (box.width > 0 && over > 0) list.style.marginLeft = `${-Math.min(over, Math.max(0, box.left - 6))}px`;
}

let rulerBox: HTMLDivElement | null = null;

/**
 * Words' widths as the grid sets them: hidden spans inside a `.sc-grid`, so
 * they take the grid's face, tracking and tabular figures ("IDF 1 (110)" came
 * out 4 px short off a canvas). All set, then all read: one layout (grid-measure.ts).
 * 1 px spare: a column's width rounds down.
 */
const words = wordMeasurer((list) => {
  if (!rulerBox || !rulerBox.isConnected) {
    rulerBox = window.document.createElement("div");
    rulerBox.className = "sc-grid";
    rulerBox.setAttribute("aria-hidden", "true");
    rulerBox.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none;contain:layout style";
    window.document.body.append(rulerBox);
  }
  const spans = list.map((word) => {
    const span = window.document.createElement("span");
    span.style.cssText = `white-space:pre;display:block;width:max-content${word.medium ? ";font-weight:var(--weight-medium)" : ""}`;
    span.textContent = word.text;
    return span;
  });
  rulerBox.replaceChildren(...spans);
  const widths = spans.map((span) => span.getBoundingClientRect().width + 1);
  rulerBox.replaceChildren();
  return widths;
});

const gridTextWidth = (text: string, medium = false): number => words.width(text, medium);

/** `names` turns a pick cell's id into the words it shows ("CR" reads "Card reader (CR)"). */
function fitWidth(view: GridView, column: GridView["columns"][number], index: number, pick: boolean, names?: ReadonlyMap<string, string>): number {
  const shown = view.cells.map((row) => row[index] ?? "").map((value) => names?.get(value) ?? value);
  // The key column (Tag, or the group) prints medium, as panels.css sets it; its header stays regular.
  return fitColumnWidth(gridTextWidth, column.title, shown, pick, (text) => gridTextWidth(text, index === keyColumnIndex(view)));
}

let freezeBound = false;

/**
 * Tag (or Type) stays put while a wide table scrolls sideways, as Excel's
 * frozen first column does. Excel marks the frozen edge with a darker line;
 * without it the next column slid under Tag and read as cut ("cription",
 * Isaiah, 2026-10-21). The line shows only once the table has scrolled.
 */
function bindFreezeEdge(): void {
  if (freezeBound) return;
  freezeBound = true;
  window.document.addEventListener(
    "scroll",
    (event) => {
      const wrap = event.target;
      if (!(wrap instanceof HTMLElement) || !wrap.classList.contains("sc-wrap")) return;
      const on = wrap.scrollLeft > 0;
      if (wrap.classList.contains("is-scrolled-x") !== on) wrap.classList.toggle("is-scrolled-x", on);
    },
    { capture: true, passive: true },
  );
}

function create(input: { document: PlotDocument; kind: OpenScheduleKind; view: GridView; handlers: GridHandlers }): Live {
  bindFreezeEdge();
  input.handlers.onGridMade?.(input.kind);
  const host = window.document.createElement("div");
  host.className = "sc-grid";
  host.dataset.scheduleGrid = input.kind;
  // The grid outlives paints and no skeleton draws its inside: a patch that
  // writes the chrome in place reads past it. Counted, every Sheet switch with
  // a Schedule open was a full repaint (Go to Sheet, a tab click; 2026-10-22).
  host.dataset.paintKept = "";
  const key = keyColumnIndex(input.view);
  host.dataset.keyX = String(key);
  const source = typeSource(input.document, input.kind);
  const typeNames = new Map(source.flatMap((item) => (typeof item === "object" ? [[String(item.id), String(item.name)] as const] : [])));
  const isPick = (view: GridView, index: number): boolean => pickOf(view, index, source) !== null;
  // Every header and cell measured in one layout before the columns ask (control sweep 6).
  words.measure(
    input.view.columns.flatMap((column, index) => [
      { text: column.title, medium: false },
      ...input.view.cells.map((row) => row[index] ?? "").filter(Boolean).map((value) => ({ text: (column.key === "type" ? typeNames.get(value) : undefined) ?? value, medium: index === key })),
    ]),
  );
  const columnPick = (index: number): Partial<jss.Column> => {
    const pick = pickOf(input.view, index, source);
    if (!pick) return { type: "text" };
    // The list itself: only the picks, and on a row-narrowed column only that row's.
    const filter = (_el: unknown, _cell: unknown, _x: unknown, y: number | string): jss.DropdownSourceItem[] => {
      const now = pickOf(state?.view ?? input.view, index, source) ?? pick;
      const allowed = now.byRow?.get(state?.ids[Number(y)] ?? "");
      return now.byRow ? now.list.filter((item) => typeof item === "object" && allowed?.includes(String(item.id))) : [...now.list];
    };
    return { type: "dropdown", source: pickSource(input.view, index, pick), autocomplete: true, filter } as Partial<jss.Column>;
  };
  // A width he dragged before stays, as Excel keeps it (tester C#23).
  const kept = storedColumnWidths(input.kind);
  const columns: jss.Column[] = input.view.columns.map((column, index) => ({
    title: column.title,
    width: kept.get(column.key) ?? fitWidth(input.view, column, index, isPick(input.view, index), column.key === "type" ? typeNames : undefined),
    readOnly: column.readOnly,
    align: "left",
    ...columnPick(index),
  }));
  let state: Live | null = null;
  const worksheets = jspreadsheet(host, {
    tabs: false,
    toolbar: false,
    about: false,
    parseFormulas: false,
    // Every right-click in the grid opens Plot's canvas menu (context-menu-bind.ts)
    // and the engine's own menu stays shut: it used to open under Plot's.
    contextMenu: (_sheet, x, y, event, _items, role) => {
      const at = event as MouseEvent | undefined;
      const openPlotMenu = (items: readonly MenuLike[]): null => {
        // The engine only stops the browser's menu when it opens its own.
        at?.preventDefault();
        openMenuAt((at?.clientX ?? 0) + 2, at?.clientY ?? 0, menuRows(items), (at?.button ?? 2) === 2);
        if (state) keysBackOnClose(state);
        return false as unknown as null;
      };
      if (state && role === "header") {
        const target = state;
        const indexOf = (key: string): number => target.view.columns.findIndex((column) => column.key === key);
        return openPlotMenu([{ title: target.filterOn ? "Turn off Filter" : "Filter", shortcut: keyText("grid-filter"), onclick: () => setFilterOn(target, !target.filterOn) } as MenuLike, { title: "Reapply", shortcut: keyText("grid-reapply"), disabled: target.filters.size === 0, onclick: () => { target.filterFresh = true; refilter(target); } } as MenuLike, { title: "Custom Sort...", onclick: () => openSortBox(target, Number(x)) } as MenuLike, { type: "line", title: "" } as MenuLike, ...headerMenuItems({
          kind: target.kind,
          column: target.view.columns[Number(x)],
          onHide: (key) => {
            setColumnHidden(target.kind, key, true);
            if (indexOf(key) >= 0) target.sheet.hideColumn(indexOf(key));
          },
          onShowAll: () => {
            const all = hiddenColumns(target.kind).map(indexOf).filter((index) => index >= 0);
            showAllColumns(target.kind);
            if (all.length > 0) target.sheet.showColumn(all);
          },
        })]);
      }
      if (!state || (role !== "cell" && role !== "row")) return false as unknown as null;
      // A right-click outside the pick picks that cell first, as Excel does, so Copy and Clear act on it
      // (control sweep 2: Clear on the row he clicked cleared the cell he had left, below it).
      const cx = Number(x), cy = Number(y);
      const box = selectionOf(state);
      if (role === "cell" && Number.isInteger(cx) && Number.isInteger(cy) && cx >= 0 && cy >= 0 && (!box || cx < box.x1 || cx > box.x2 || cy < box.y1 || cy > box.y2)) {
        state.sheet.updateSelectionFromCoords(cx, cy, cx, cy);
      }
      const notes = role === "cell" ? noteMenuItems(state, cx, cy) : [];
      if (isCustomKind(state.kind)) {
        const target = state;
        const rows = customRowsAt(target, Number(y));
        const merge = role === "cell" ? mergeMenuItems({
          table: target.view.customTable,
          box: selectionOf(target),
          ids: target.ids,
          send: (action) => target.handlers.onTableActions?.(target.kind, [action]),
          onError: (message) => target.handlers.onError(message),
          onUnsort: () => sortGrid(target, []),
        }) : [];
        return openPlotMenu([...notes, ...merge, ...customRowItems(target, rows), ...scheduleContextItems({ deviceId: null, target: menuTarget(target), onShow: () => undefined })]);
      }
      const rowId = state.ids[Number(y)] ?? null;
      if (state.kind === "bom" && rowId?.startsWith(BOM_ITEM_ROW)) {
        // A loose item is no Device: its own verb, not Show on plan or Delete Device.
        const live = state;
        const ids = rowId === `${BOM_ITEM_ROW}new` ? [] : bomItemsAt(live, Number(y));
        const own: MenuLike[] = ids.length > 0 ? [{ title: ids.length === 1 ? "Take this item out" : `Take these ${ids.length} items out`, shortcut: keyText("grid-delete-rows"), onclick: () => live.handlers.onTableActions?.(live.kind, [{ type: "deleteBomItems", ids }]) }, { type: "line", title: "" }] : [];
        return openPlotMenu([...notes, ...own, ...scheduleContextItems({ deviceId: null, target: menuTarget(live), onShow: () => undefined })]);
      }
      const pick = rowId ? state.view.picks?.get(rowId) : undefined;
      const deviceId = pick ?? rowId;
      // An enclosure or board row only finds its panel: deleting it must never delete the ACP.
      // A row that counts many Devices (a Bill of Materials line) is no one Device to delete, and
      // a row that writes its own item (a Cable Type) is none at all: neither offers Delete Device.
      // Nor does any BOM line, even one that counts one Device: the BOM lists what to buy.
      const written = rowId ? state.view.targets?.get(rowId) : undefined;
      const notOne = state.kind === "bom" || (written !== undefined && written.deviceIds.length !== 1);
      const isDevice = !notOne && (!pick || written !== undefined);
      const onDelete = isDevice ? (id: string) => state?.handlers.onDeleteDevice?.(id) : undefined;
      // A cell he set by hand (a door's port) offers Plot's value back, as the door's Port field does.
      const column = state.view.columns[Number(x)];
      const live = state;
      const reset: MenuLike[] = rowId && column && state.view.overridden?.has(`${rowId}:${column.key}`)
        ? [{ title: state.kind === "labor" ? "Use the company rate" : "Use Plot's port", onclick: () => live.handlers.onEdits(live.kind, [{ deviceId: rowId, key: column.key, value: "" }]) }, { type: "line", title: "" }]
        : [];
      // Excel's right-click Filter, "Filter by Selected Cell's Value".
      const cellValue = String(state.sheet.getValueFromCoords(Number(x), Number(y)) ?? "");
      // Excel's cell menu also carries Sort (by this cell's column) and the column's Clear Filter.
      const colTitle = column?.title ?? "";
      const byValue: MenuLike[] = [
        { title: "Sort A to Z", onclick: () => live.sheet.orderBy(cx, 0) },
        { title: "Sort Z to A", onclick: () => live.sheet.orderBy(cx, 1) },
        { title: "Custom Sort...", onclick: () => openSortBox(live, cx) },
        { type: "line", title: "" },
        { title: "Filter by Selected Cell's Value", onclick: () => filterByValue(live, cx, cellValue) },
        // The column's own filter list sat behind the arrow in its header, which only the mouse could
        // press: no key reached the tick boxes, Text Filters or Clear Filter (keys-only walk, fault 63).
        { title: `Filter "${colTitle}"...`, onclick: () => {
          const head = live.host.querySelector<HTMLElement>(`thead td[data-x="${cx}"]`);
          if (!head) return;
          if (!live.filterOn) setFilterOn(live, true);
          openColumnFilter(live, cx, head);
        } },
        ...(live.filters.has(cx) ? [{ title: `Clear Filter From "${colTitle}"`, onclick: () => { live.filters.delete(cx); live.filterFresh = true; refilter(live); } }] : []),
        ...(live.filters.size > 0 ? [{ title: "Reapply", shortcut: keyText("grid-reapply"), onclick: () => { live.filterFresh = true; refilter(live); } }] : []),
        { type: "line", title: "" },
      ];
      return openPlotMenu([...notes, ...reset, ...byValue, ...scheduleContextItems({ deviceId, target: menuTarget(state), onShow: (id) => state?.handlers.onShowOnPlan?.(id, rowId ? countedDevices(state!, rowId) : []), ...(onDelete ? { onDelete } : {}) })]);
    },
    worksheets: [
      {
        data: [],
        columns,
        allowInsertRow: false,
        allowManualInsertRow: false,
        allowInsertColumn: false,
        allowManualInsertColumn: false,
        allowDeleteRow: false,
        allowDeleteColumn: false,
        allowRenameColumn: false,
        allowComments: false,
        columnDrag: false,
        rowDrag: false,
        rowResize: false,
        columnResize: true,
        columnSorting: true,
        selectionCopy: true,
        wordWrap: false,
      },
    ],
    onbeforepaste: () => false,
    onafterchanges: (_sheet, changes) => {
      if (!state || state.syncing) {
        return;
      }
      const target = state;
      const edits = changes.flatMap((change): GridEdit[] => {
        const deviceId = target.ids[Number(change.y)];
        const column = target.view.columns[Number(change.x)];
        // A click on the Type list's current pick clears the cell in the engine; a Device always has a
        // Type, so that click keeps it, instead of saying it "has a Type Plot doesn't know" (control sweep 3).
        if (column?.key === "type" && String(change.value ?? "").trim() === "") return [];
        return deviceId && column ? [{ deviceId, key: column.key, value: String(change.value ?? "") }] : [];
      });
      if (edits.length < changes.length) window.setTimeout(() => sync(target, target.view), 0);
      // Let the grid finish the key that made the change (Enter still moves
      // down) and show it, then Plot commits and repaints.
      noteEntry(edits);
      commitAfterPaint(() => target.handlers.onEdits(target.kind, edits));
    },
    onsort: (_sheet, col, dir) => {
      if (!state) {
        return;
      }
      state.sort = { col, dir };
      state.shownOrder = null;
      const target = state;
      window.setTimeout(() => sync(target, target.view), 0);
    },
    onselection: (_sheet, x1, y1, x2, y2, origin) => {
      if (state && !state.syncing && !state.placing) {
        state.cursor = null;
        if (!state.adding) dropOthers(state);
      }
      if (state && state.filterFresh && !state.syncing && !state.placing) {
        state.filterFresh = false;
        setStatusTag(state.host, "sc-filter-tag", state.filters.size > 0 ? filterWords(0, 0, false) : null);
      }
      if (state) paintSummary(state);
      const held = state ? selectionOf(state) : null;
      if (state && held) lastHeld = { sheet: state.sheet, box: held };
      focusSink();
      // The end that moved: the cell itself, or with Shift the pick's far corner.
      if (state && movingByKey && !state.syncing) showCell(state, x2, y2);
      if (!state || state.syncing || (!origin && !movingByKey)) return;
      const target = state;
      if (target.others.length > 0) {
        paintOthers(target);
        pickRows(target, boxesOf(target).map((box) => [box.y1, box.y2] as const));
        return;
      }
      // A column picked from its header is about cells, not rows: it picks no Devices.
      const wholeColumn = x1 === x2 && Math.min(y1, y2) === 0 && Math.max(y1, y2) === target.ids.length - 1;
      if (y1 !== y2 && wholeColumn) return;
      if (y1 !== y2) {
        pickRows(target, [[Math.min(y1, y2), Math.max(y1, y2)]]);
        return;
      }
      // A schedule with several rows per Device ("id#2") finds the Device
      // itself; an enclosure or board row finds its panel.
      const rowId = target.ids[y1];
      if (countedDevices(target, rowId).length > 0) {
        pickRows(target, [[y1, y1]]);
        return;
      }
      const deviceId = (rowId && target.view.picks?.get(rowId)) || deviceOfGridRow(rowId);
      if (!deviceId || (deviceId === target.linked && target.linkedAll.size <= 1)) return;
      window.clearTimeout(pickTimer);
      // Arrowing down the rows walks the plan with them, after the key settles.
      const send = (): void => {
        target.picked = deviceId;
        notePickFromGrid(target.host);
        target.handlers.onRowPick?.(target.kind, deviceId);
      };
      pickTimer = window.setTimeout(() => {
        // Typing began before the plan caught up: the plan's repaint shut the cell after one
        // letter, so "Corridor" typed fast after a click saved "C". The plan follows once the cell is done.
        if (editorOf(target)) pickAfterEdit = send;
        else send();
      }, 90);
    },
    oneditionstart: (_sheet, td, x, y) => {
      if (state) {
        dropCopied(state);
        // Typing (or Backspace) starts Enter mode; F2 and a double-click start Edit mode (Excel).
        // The engine starts an edit on a gray cell too, then shuts it: no Cell Mode for that.
        if (!td.classList.contains("readonly")) setCellMode(state, pendingMode ?? "edit");
        pendingMode = null;
        placeCaret(state, td, Number(x), Number(y));
      }
      // A number-only column (Qty, Mount Height) refuses a letter as typed; field-guard.ts reads the kind.
      // The engine makes the editor after this call and before the key that opened it types: a microtask lands between.
      const kind = state ? cellKindOf(state.view, Number(x)) : null;
      queueMicrotask(() => {
        const field = textField(td);
        if (field && kind) field.dataset.kind = kind;
        else if (field) delete field.dataset.kind;
        if (!field || !kind) return;
        // Typing over a cell empties it first. When that first key is refused, the old value comes back,
        // picked: Enter then changes nothing, where an empty editor cleared a Tap or a Qty without a word.
        const was = String(worksheets[0]?.getValueFromCoords(Number(x), Number(y)) ?? "");
        let typed = false;
        field.addEventListener("input", () => (typed = true));
        field.addEventListener(REFUSED_KEY, () => {
          if (typed || field.value !== "" || was === "") return;
          field.value = was;
          field.select();
        });
      });
      // Each pick column shows its own value: the Typical pick opened blank, its arrow alone (Isaiah, 2026-10-21).
      const own = (worksheets[0]?.options.columns?.[Number(x)] as { source?: unknown } | undefined)?.source;
      showPickedType(td, Array.isArray(own) ? (own as jss.DropdownSourceItem[]) : source, String(worksheets[0]?.getValueFromCoords(Number(x), Number(y)) ?? ""));
    },
    onresizecolumn: (_sheet: unknown, column: number | number[], width: number | number[], old: number | number[]) => {
      if (!state || autoFitting) return;
      const columns = [column].flat().map(Number);
      const list = (value: number | number[]): number[] => columns.map((_, at) => Number(Array.isArray(value) ? value[at] ?? value[0] : value));
      const now = list(width);
      const view = state.view;
      storeColumnWidths(state.kind, new Map(columns.flatMap((x, at) => (view.columns[x] ? [[view.columns[x]!.key, now[at]!] as const] : []))));
      if (replayingWidths) return;
      state.handlers.onColumnWidths?.(state.kind, columns, list(width), list(old));
    },
    oneditionend: () => {
      if (state) setCellMode(state, null);
      focusSinkSoon();
      const after = pickAfterEdit;
      pickAfterEdit = null;
      if (after) window.setTimeout(after, 0);
    },
  });
  const sheet = worksheets[0];
  if (!sheet) {
    throw new Error("Plot can't show the Schedule grid");
  }
  sheet.ignoreHistory = true;
  guardSort(sheet, () => Boolean(state?.view.customTable?.merges?.length), () => state?.handlers.onError(MERGED_SORT));
  // The card, not the engine, scrolls the rows. Flagging overflow after
  // start only makes the Type pick open as a fixed popup, so a short
  // Schedule does not clip it.
  sheet.options.tableOverflow = true;
  const sink = window.document.createElement("textarea");
  sink.className = "sc-grid-sink";
  sink.setAttribute("aria-label", "Schedule cells");
  sink.tabIndex = -1;
  host.append(sink);
  holdFocus(host);
  const fit = (x: number): number => {
    const view = state?.view ?? input.view;
    const column = view.columns[x];
    return column ? fitWidth(view, column, x, isPick(view, x), column.key === "type" ? typeNames : undefined) : 0;
  };
  state = { kind: input.kind, host, sheet, sink, view: input.view, types: source, ids: [], sort: null, shownOrder: null, syncing: false, focused: false, handlers: input.handlers, linked: null, linkedAll: new Set(), picked: null, cursor: null, tabFrom: null, filterOn: false, filters: new Map(), filteredOut: new Set(), hidden: new Set(), filterFresh: false, placing: false, copied: null, others: [], adding: false, mode: null, fit, fillTo: () => undefined, later: laterRows(host) };
  const hidden = hiddenColumns(input.kind).map((key) => input.view.columns.findIndex((column) => column.key === key)).filter((index) => index >= 0);
  if (hidden.length > 0) sheet.hideColumn(hidden);
  installSortClick(host, sheet);
  tipHeaders(host, input.view);
  bindGridZoom(host, input.kind);
  host.addEventListener(
    "keydown",
    (event) => {
      if (!MOVE_KEYS.has(event.key)) return;
      movingByKey = true;
      window.setTimeout(() => (movingByKey = false), 0);
    },
    true,
  );
  installHeaderDouble(state);
  installCellDouble(state);
  installListArrow(state);
  installFillHandle(state);
  installMoveDrag(state);
  installAddPick(state);
  installAutoComplete(state);
  installWhyHover(state);
  installGridKeys(keyTarget(state));
  installStatusBar();
  installTabWrap();
  return state;
}

/** The column's other cells in the run of filled cells round row y (Excel's current region). */
function regionEntries(state: Live, x: number, y: number): string[] {
  const value = (row: number): string => String(state.sheet.getValueFromCoords(x, row) ?? "");
  const out: string[] = [];
  for (let row = y - 1; row >= 0 && value(row).trim(); row -= 1) out.push(value(row));
  for (let row = y + 1; row < state.ids.length && value(row).trim(); row += 1) out.push(value(row));
  return out;
}

function installAutoComplete(state: Live): void {
  state.host.addEventListener("input", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) || !(event instanceof InputEvent)) return;
    if (event.isComposing || (event.inputType !== "insertText" && event.inputType !== "insertCompositionText")) return;
    const cell = field.closest<HTMLTableCellElement>("tbody td[data-x]");
    if (!cell || textField(cell) !== field) return;
    const x = Number(cell.dataset.x), y = Number(cell.dataset.y);
    const column = state.view.columns[x];
    if (!column || column.readOnly || pickOf(state.view, x, state.types)) return;
    const typed = field.value;
    if (field.selectionStart !== typed.length) return;
    const match = completeFrom(typed, regionEntries(state, x, y));
    if (!match) return;
    // His letters stay as typed while he types; the entry's capitals come in when he takes it.
    field.value = typed + match.slice(typed.length);
    field.setSelectionRange(typed.length, match.length);
    completion = { field, match };
  });
}

/** The entry AutoComplete last offered, and the field it showed in. */
let completion: { field: HTMLInputElement | HTMLTextAreaElement; match: string } | null = null;

/** Enter, Tab or an arrow that keeps the words takes the offered entry with its own capitals. */
function onCompleteAccept(event: KeyboardEvent): void {
  const offer = completion;
  if (!offer || !["Enter", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
  if (!offer.field.isConnected) {
    completion = null;
    return;
  }
  if (offer.field.value.toLowerCase() === offer.match.toLowerCase()) offer.field.value = offer.match;
  completion = null;
}

/**
 * A gray cell says why it takes no typing, on hover, in the table spec's
 * words ("Plot measures this along the Pathways on the plan."). Set when the
 * pointer arrives, so a 500-row table pays nothing until he looks. A cell
 * that already says something (a duplicate, a hand-set Cable) keeps it.
 */
function whyOfCell(state: Live, cell: HTMLElement): string | null {
  const column = state.view.columns[Number(cell.dataset.x)];
  if (!column || !column.readOnly || !column.why) return null;
  return column.why;
}

/** The note at a grid cell, and the keys it is kept by. */
function noteOf(state: Live, x: number, y: number): { row: string; col: string; text: string } | null {
  const row = state.ids[y];
  const col = noteColumnKey(state.view, x);
  if (row === undefined || !col) return null;
  return { row, col, text: state.view.notes?.get(noteCellKey(row, col)) ?? "" };
}

/** Excel's New Note / Edit Note: the note opens beside its cell to type in; one undo step. */
function editNote(state: Live, x: number, y: number): void {
  const at = noteOf(state, x, y);
  const cell = cellAt(state, x, y);
  if (!at || !cell || isReadOnlyTab()) return;
  openNoteEditor(cell, at.text, (text) => {
    if (text !== null && text.trim() !== at.text.trim()) state.handlers.onTableActions?.(state.kind, [{ type: "setCellNote", kind: state.kind, row: at.row, col: at.col, text }]);
    focusSinkSoon();
  });
}

function noteMenuItems(state: Live, x: number, y: number): MenuLike[] {
  const at = noteOf(state, x, y);
  if (!at || !Number.isInteger(x) || !Number.isInteger(y)) return [];
  if (!at.text) return [{ title: "New Note", shortcut: keyText("grid-note"), onclick: () => editNote(state, x, y) }, { type: "line", title: "" }];
  return [
    { title: "Edit Note", shortcut: keyText("grid-note"), onclick: () => editNote(state, x, y) },
    { title: "Delete Note", onclick: () => state.handlers.onTableActions?.(state.kind, [{ type: "setCellNote", kind: state.kind, row: at.row, col: at.col, text: "" }]) },
    { type: "line", title: "" },
  ];
}

function installNoteHover(state: Live): void {
  state.host.addEventListener("mouseover", (event) => {
    const cell = event.target instanceof Element ? event.target.closest<HTMLElement>("td.has-note") : null;
    if (!cell) return hideNote();
    const at = noteOf(state, Number(cell.dataset.x), Number(cell.dataset.y));
    if (at?.text) showNote(cell, at.text);
  });
  state.host.addEventListener("mouseleave", () => hideNote());
}

function installWhyHover(state: Live): void {
  installNoteHover(state);
  state.host.addEventListener("mouseover", (event) => {
    const cell = event.target instanceof Element ? event.target.closest<HTMLElement>("td[data-x]") : null;
    if (!cell || cell.title || !live || live.host !== state.host) return;
    const why = whyOfCell(live, cell);
    if (why) cell.title = why;
  });
}

/**
 * Excel's Tab: at the last column it goes on to the first cell of the next
 * row, and Shift+Tab at the first column goes back to the last cell of the
 * row above. The engine would stop at the edge. A cell being typed in is
 * kept first, as Tab keeps it anywhere else.
 */
function onTabKey(event: KeyboardEvent): void {
  const state = live;
  if (event.key !== "Tab" || event.ctrlKey || event.altKey || event.metaKey || !state || jspreadsheet.current !== state.sheet) return;
  // A dialog over the grid (Replace?) keeps its own Tab.
  if (!state.host.contains(window.document.activeElement)) return;
  const box = selectionOf(state);
  const last = state.view.columns.length - 1;
  if (!box || box.x1 !== box.x2 || box.y1 !== box.y2) return;
  const forward = !event.shiftKey && box.x1 === last && box.y1 < state.ids.length - 1;
  const back = event.shiftKey && box.x1 === 0 && box.y1 > 0;
  if (!forward && !back) return;
  event.preventDefault();
  event.stopPropagation();
  const edition = (state.sheet as unknown as { edition?: unknown[] }).edition;
  if (edition?.[0]) {
    state.sheet.closeEditor(edition[0] as HTMLTableCellElement, true);
  }
  const x = forward ? 0 : last;
  const y = forward ? box.y1 + 1 : box.y1 - 1;
  state.sheet.updateSelectionFromCoords(x, y, x, y);
  focusSinkSoon();
}

/** The column Enter goes back to after a run of Tabs along this row, or null. */
function tabReturn(state: Live, at: Cell): Cell | null {
  const from = state.tabFrom;
  return from && from.y === at.y && from.x !== at.x ? from : null;
}

/** Keys that leave a run of Tabs going: typing in the cells between them. */
const TAB_KEEPS = new Set(["Tab", "Backspace", "Delete", "F2", "Process", "Shift", "Control", "Alt", "Meta", "CapsLock"]);

/**
 * Excel's Tab then Enter: "Starting in B5, you enter a value and press Tab ...
 * After typing Q4 in E5, pressing Enter ... Excel will jump back to cell B6!"
 * (MrExcel, "Return to the First Column After Typing the Last Column"). A
 * click, an arrow or any other move ends the run.
 */
function onTabStart(event: KeyboardEvent): void {
  const state = activeGrid();
  if (!state || !state.host.isConnected) return;
  const box = selectionOf(state);
  const single = box !== null && box.x1 === box.x2 && box.y1 === box.y2 && state.others.length === 0;
  const bare = !event.ctrlKey && !event.altKey && !event.metaKey;
  if (event.key === "Tab" && bare) {
    if (!single || !box) state.tabFrom = null;
    else if (!state.tabFrom || state.tabFrom.y !== box.y1) state.tabFrom = { x: box.x1, y: box.y1 };
    return;
  }
  if (event.key === "Enter" && bare && !event.shiftKey && single && box) {
    const back = tabReturn(state, { x: box.x1, y: box.y1 });
    const editing = editorOf(state);
    // A list cell's words are checked first (typedInList), which reads the run itself.
    if (!back || (editing && !textField(editing))) return;
    stopKey(event);
    if (editing) state.sheet.closeEditor(editing, true);
    state.tabFrom = null;
    let y = Math.min(state.ids.length - 1, box.y1 + 1);
    while (state.hidden.has(y) && y < state.ids.length - 1) y += 1;
    place(state, { x1: back.x, y1: y, x2: back.x, y2: y }, null);
    showCell(state, back.x, y);
    focusSinkSoon();
    return;
  }
  if (!(TAB_KEEPS.has(event.key) || (bare && event.key.length === 1))) state.tabFrom = null;
}

/**
 * Jspreadsheet CE listens for paste on the whole document and, while a cell
 * is picked, takes every paste on the page: it cancels a paste into the phone
 * card's Description or the Find box, and throws on an empty clipboard. The
 * grid's own pastes arrive on its sink and never reach the document, so the
 * engine is kept off every other paste: one into a text field stays that
 * field's, and one anywhere else while a cell is picked (a phone, where the
 * sink never takes focus) goes through Plot's paste, one undo step.
 */
function onPagePaste(event: ClipboardEvent): void {
  const state = live;
  if (!state || jspreadsheet.current !== state.sheet) return;
  // The sink and a cell's own editor are the grid's; leave them to it.
  if (event.target instanceof Node && state.host.contains(event.target)) return;
  const held = state.sheet;
  jspreadsheet.current = null;
  window.setTimeout(() => {
    if (jspreadsheet.current === null && live === state) jspreadsheet.current = held;
  }, 0);
  if (event.target instanceof Element && isTextEntryTarget(event.target)) return;
  event.preventDefault();
  const text = event.clipboardData?.getData("text/plain") ?? "";
  if (text.length > 0 && state.host.isConnected) {
    keyTarget(state).paste(text);
  }
}

/**
 * Excel's Ctrl+Enter: "Fill the selected cell range with the current entry"
 * (Microsoft, Keyboard shortcuts in Excel). What he typed goes into every
 * picked cell that takes typing, as one undo step, and the pick stays.
 */
function onFillEnter(event: KeyboardEvent): void {
  const state = live;
  if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || !state || jspreadsheet.current !== state.sheet) return;
  const edition = (state.sheet as unknown as { edition?: unknown[] }).edition;
  const box = selectionOf(state);
  if (!edition?.[0] || !box || (box.x1 === box.x2 && box.y1 === box.y2 && state.others.length === 0)) return;
  const field = (edition[0] as HTMLElement).querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
  if (!field) return;
  event.preventDefault();
  event.stopPropagation();
  const value = field.value;
  state.sheet.closeEditor(edition[0] as HTMLTableCellElement, false);
  place(state, box, null);
  lastEntry = { value };
  state.handlers.onEdits(state.kind, editsOver(state, () => value));
  focusSinkSoon();
}

/** A fill handle let go: Plot fills, not the engine (installFillHandle). */
function onFillRelease(event: MouseEvent): void {
  const state = activeGrid();
  const engine = state?.sheet as unknown as { selectedCorner?: boolean; selection?: HTMLElement[] } | undefined;
  if (!state || !engine?.selectedCorner || !state.host.isConnected) return;
  const cells = engine.selection ?? [];
  engine.selectedCorner = false;
  engine.selection = [];
  state.host.querySelectorAll("tbody td.selection").forEach((cell) => cell.classList.remove("selection", "selection-top", "selection-bottom", "selection-left", "selection-right"));
  if (cells.length === 0) return;
  const xs = cells.map((cell) => Number(cell.dataset.x)), ys = cells.map((cell) => Number(cell.dataset.y));
  state.fillTo({ x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }, event.ctrlKey || event.metaKey);
}

/** The pick's Count, Average, Sum and the other figures the viewer chose, on the status line (pickStats). */
function paintSummary(state: Live): void {
  if (!state.host.isConnected) return;
  const values: string[] = [];
  const seen = new Set<string>();
  for (const box of boxesOf(state)) {
    for (let y = box.y1; y <= box.y2; y += 1) for (let x = box.x1; x <= box.x2; x += 1) {
      if (seen.has(`${x},${y}`) || state.hidden.has(y)) continue;
      seen.add(`${x},${y}`);
      values.push(String(state.sheet.getValueFromCoords(x, y) ?? ""));
    }
  }
  setStatusFigures(state.host, "sc-sum-tag", pickStats(values));
}

/** The Auto Fill Options button now showing, and how to take it away. */
let fillOptions: { readonly button: HTMLElement; readonly drop: () => void } | null = null;

function dropFillOptions(): void {
  fillOptions?.drop();
  fillOptions = null;
}

/**
 * Excel's Auto Fill Options button: "This smart tag will appear automatically
 * after you release the Fill Handle", offering Copy Cells and Fill Series
 * (BetterSolutions, "Auto Fill Smart Tag"; Plot's cells carry no formatting,
 * so the formatting choices have nothing to do). It sits off the filled
 * block's bottom right corner; picking the other choice rewrites the filled
 * cells, one undo step. The next key or a press elsewhere puts it away.
 */
function showFillOptions(state: Live, box: Box, target: Box, flip: boolean): void {
  dropFillOptions();
  const value = (x: number, y: number): string => String(state.sheet.getValueFromCoords(x, y) ?? "");
  const copyEdits = fillEdits(box, target, value, false, "copy");
  const seriesEdits = fillEdits(box, target, value, false, "series");
  if (copyEdits.length === 0) return;
  const written = fillEdits(box, target, value, flip);
  const same = (a: typeof written, b: typeof written): boolean => a.every((one, at) => one.value === b[at]?.value);
  let chosen: "copy" | "series" = same(written, copyEdits) ? "copy" : "series";
  const all = { x1: Math.min(box.x1, target.x1), y1: Math.min(box.y1, target.y1), x2: Math.max(box.x2, target.x2), y2: Math.max(box.y2, target.y2) };
  const corner = cellAt(state, all.x2, all.y2);
  if (!corner) return;
  const button = window.document.createElement("button");
  button.type = "button";
  button.className = "sc-fill-options";
  button.title = "Auto Fill Options";
  button.setAttribute("aria-label", "Auto Fill Options");
  button.setAttribute("aria-haspopup", "menu");
  button.innerHTML = icon("copy", 14) + icon("chev", 10);
  const hostBox = state.host.getBoundingClientRect(), cellBox = corner.getBoundingClientRect();
  button.style.left = `${cellBox.right - hostBox.left + 4}px`;
  button.style.top = `${cellBox.bottom - hostBox.top + 4}px`;
  const apply = (mode: "copy" | "series"): void => {
    chosen = mode;
    const edits = (mode === "copy" ? copyEdits : seriesEdits).flatMap(({ x, y, value: next }): GridEdit[] => {
      const deviceId = state.ids[y];
      const column = state.view.columns[x];
      return deviceId && column && !column.readOnly && !state.view.locked?.has(`${deviceId}:${column.key}`) && next !== value(x, y) ? [{ deviceId, key: column.key, value: next }] : [];
    });
    place(state, all, null);
    jspreadsheet.current = state.sheet;
    if (edits.length > 0) state.handlers.onEdits(state.kind, edits);
    focusSinkSoon();
  };
  const open = (): void => {
    const r = button.getBoundingClientRect();
    const rows: Row[] = [
      { kind: "item", id: "fill-copy", label: "Copy Cells", ...(chosen === "copy" ? { icon: "check" as const } : {}), run: () => apply("copy") },
      { kind: "item", id: "fill-series", label: "Fill Series", ...(chosen === "series" ? { icon: "check" as const } : {}), run: () => apply("series") },
    ];
    openMenuAt(r.left, r.bottom + 2, rows, false);
    keysBackOnClose(state);
  };
  button.addEventListener("mousedown", (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    open();
  });
  const onKey = (event: KeyboardEvent): void => {
    if (["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
    if (window.document.querySelector(".canvas-menu")) return;
    dropFillOptions();
  };
  const onPress = (event: Event): void => {
    const target = event.target;
    if (target instanceof Node && (button.contains(target) || window.document.querySelector(".canvas-menu")?.contains(target))) return;
    dropFillOptions();
  };
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointerdown", onPress, true);
  state.host.append(button);
  fillOptions = {
    button,
    drop: () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPress, true);
      button.remove();
    },
  };
}

/**
 * Ctrl held during a fill handle drag shows the copy pointer, Excel's cue
 * that "Excel will fill instead of copy" (MrExcel, "Excel Fill Handle 1, 2, 3").
 */
function onFillCtrl(event: KeyboardEvent | MouseEvent): void {
  const state = activeGrid();
  const engine = state?.sheet as unknown as { selectedCorner?: boolean } | undefined;
  const on = Boolean(engine?.selectedCorner) && (event.ctrlKey || event.metaKey) && event.type !== "mouseup";
  window.document.documentElement.classList.toggle("is-grid-fill-flip", on);
}

/**
 * Hides the rows a filter leaves out and marks the headers, the row numbers
 * and the status line (schedule-grid-filter.ts). `run` tests every row (a
 * filter applied, or Reapply); a repaint keeps the rows the last run left out,
 * so a row he edits stays in view until Reapply, as in Excel (Microsoft,
 * "Reapply a filter and sort, or clear a filter": Ctrl+Alt+L, Reapply).
 */
function applyFilter(state: Live, rows: readonly HTMLElement[], run = false): void {
  state.host.classList.toggle("is-filter-on", state.filterOn);
  state.host.classList.toggle("is-filtered-list", state.filters.size > 0);
  state.host.querySelectorAll<HTMLElement>("thead td[data-x]").forEach((cell) => {
    cell.classList.toggle("is-filtered", state.filters.has(Number(cell.dataset.x)));
  });
  if (run) {
    state.filteredOut = new Set();
    if (state.filters.size > 0) {
      for (let y = 0; y < state.ids.length; y += 1) {
        const id = state.ids[y];
        if (id !== undefined && !rowPasses(state.filters, (x) => String(state.sheet.getValueFromCoords(x, y) ?? ""))) state.filteredOut.add(id);
      }
    }
  }
  // The area on the plan (schedule-grid-area.ts) hides rows too: a row shows when both let it through.
  const hidden = areaHiddenRows(state.kind, state.view, state.ids);
  if (state.filters.size > 0) {
    state.ids.forEach((id, y) => {
      if (state.filteredOut.has(id)) hidden.add(y);
    });
  }
  rows.forEach((row, y) => {
    const want = hidden.has(y) ? "none" : "";
    if (row.style.display !== want) row.style.display = want;
  });
  state.hidden = hidden;
  state.later.settle(rows, hidden);
  const total = state.ids.length;
  setStatusTag(state.host, "sc-filter-tag", state.filters.size > 0 ? filterWords(total - hidden.size, total, state.filterFresh) : null);
  paintAreaLine(state.host, areaLineWords(state.kind, total - hidden.size, total));
  // The active cell never sits on a hidden row: it moves to the first row that shows.
  const box = selectionOf(state);
  if (box && hidden.has(box.y1) && box.y1 === box.y2) {
    const y = [...Array(total).keys()].find((row) => !hidden.has(row));
    if (y !== undefined) place(state, { x1: box.x1, y1: y, x2: box.x2, y2: y }, null);
  }
}

function refilter(state: Live): void {
  const body = state.host.querySelector("tbody");
  if (body) applyFilter(state, [...body.children] as HTMLElement[], true);
  paintSummary(state);
}

/**
 * Where the last press landed. The grid keeps the keys after a click on the
 * plan (the plan's pick walks the rows), so the keys the plan also uses ask
 * this: after a press in the schedule Ctrl+F is Excel's Find, Ctrl+0 hides
 * columns and Ctrl+G is Go To; after one on the plan they are Find a Device,
 * Fit sheet and Group.
 */
let pressInSchedule = true;

function onPagePress(event: PointerEvent): void {
  pressInSchedule = event.target instanceof Element && !!event.target.closest("[data-schedule], [data-grid-find], [data-grid-filter-menu], [data-grid-note]");
  // Excel enters what is typed when he clicks away. The desk takes its press before the engine sees a
  // mousedown, so a cell stayed open, empty or half typed, with the keys still in it, after a click on
  // the plan (broken-feel audit, 2026-11-10).
  if (pressInSchedule || !(event.target instanceof Element) || !event.target.closest("[data-desk]")) return;
  for (const state of [live, ...paneGrids]) {
    const editing = state?.host.isConnected ? editorOf(state) : null;
    if (state && editing) state.sheet.closeEditor(editing, true);
    // The press gives the keys back to the plan (draw.css says so of the gray pick). The engine never
    // saw the press, so it kept them: with a Device just clicked on the plan, an arrow moved the active
    // cell and Delete cleared it (broken-feel audit, 2026-11-10). The cell stays marked, as in Excel.
    if (state) {
      if (jspreadsheet.current === state.sheet) jspreadsheet.current = null;
      state.focused = false;
    }
  }
  const active = window.document.activeElement;
  if (active instanceof HTMLElement && active.classList.contains("sc-grid-sink")) {
    active.blur();
    focusDeskForKeys(event.target.closest<HTMLElement>("[data-desk]"));
  }
}

/**
 * Ctrl+Alt+V, Excel's Paste Special (schedule-grid-paste-special.ts). Cells
 * copied in this grid paste from the grid itself, and only they can give their
 * column widths; anything else comes from the clipboard.
 */
function pasteSpecial(state: Live): void {
  const box = selectionOf(state);
  if (!box) return;
  const copied = state.copied;
  const cell = (x: number, y: number): string => cellText(state, x, y);
  const fromGrid = copied ? copyBlock(copied, cell) : null;
  // A press on the box lands outside the grid, and the engine drops its pick there: put it back first.
  const restore = (): void => {
    // The press on the box also let go of the engine's current grid: it takes this one back, and the keys.
    if (state.host.isConnected) jspreadsheet.current = state.sheet;
    if (!selectionOf(state)) place(state, box, null);
    window.setTimeout(() => {
      if (state.host.isConnected && selectionOf(state)) state.sink.focus({ preventScroll: true });
    }, 0);
  };
  const run = (text: string): void => {
    askPasteSpecial(!!copied, (how) => {
      restore();
      if (how.what === "widths" && copied) {
        const xs = [...new Set(copied.flatMap((b) => Array.from({ length: b.x2 - b.x1 + 1 }, (_, at) => b.x1 + at)))].sort((a, b) => a - b);
        // A picked range wider than the copy takes the widths in turn, as a paste tiles.
        const width = Math.max(box.x2 - box.x1 + 1, xs.length);
        for (let at = 0; at < width && box.x1 + at < state.view.columns.length; at += 1) {
          const from = Number(state.sheet.getWidth(xs[at % xs.length]));
          if (from > 0) state.sheet.setWidth(box.x1 + at, from);
        }
      } else {
        const block = pasteSpecialBlock(splitClipboardBlock(text), how, (r, c) => (box.y1 + r < state.ids.length && box.x1 + c < state.view.columns.length ? cell(box.x1 + c, box.y1 + r) : null));
        keyTarget(state).paste(toTsv(block, "\r\n"));
      }
    }, restore);
  };
  if (fromGrid) {
    run(toTsv(fromGrid, "\r\n"));
    return;
  }
  if (copied) {
    state.handlers.onError(MULTIPLE);
    return;
  }
  void navigator.clipboard?.readText?.().then(run, () => state.handlers.onError("Plot can't read the clipboard here. Ctrl+V still pastes."));
}

/**
 * Go To Special's pick (schedule-grid-goto.ts): the matching cells of the
 * picked range, or of the whole list when one cell is picked, as Ctrl ranges.
 * Typing then Ctrl+Enter fills them all, Excel's way to fill every blank.
 */
function goToSpecial(state: Live, kind: GoToKind, from: Box | null): void {
  const whole = { x1: 0, y1: 0, x2: state.view.columns.length - 1, y2: state.ids.length - 1 };
  const area = from && (from.x1 !== from.x2 || from.y1 !== from.y2) ? from : whole;
  const hiddenKeys = new Set(hiddenColumns(state.kind));
  const shown = (x: number): boolean => !hiddenKeys.has(state.view.columns[x]?.key ?? "");
  const filled = (x: number, y: number): boolean => cellText(state, x, y).trim() !== "";
  const match = kind === "blanks" ? (x: number, y: number) => shown(x) && !filled(x, y) : kind === "constants" ? (x: number, y: number) => shown(x) && filled(x, y) : shown;
  const boxes = matchingRuns(area, match, (y) => state.hidden.has(y));
  const last = boxes.pop();
  if (!last) {
    if (from) place(state, from, null);
    state.handlers.onError(NO_CELLS);
    return;
  }
  state.others = boxes;
  place(state, last, null);
  paintOthers(state);
  paintSummary(state);
  pickRows(state, [...boxes, last].map((box) => [box.y1, box.y2] as const));
}

/**
 * Excel's Sort box (schedule-grid-sort.ts): a sort by several columns at once.
 * It opens on the sort in force, or on the column it was asked from. The
 * header arrow marks the first level.
 */
/** The rows sorted by these levels, or back in the table's order with none, the header arrow on the first level. */
function sortGrid(state: Live, levels: readonly Sort[]): void {
  state.sort = levels.length === 0 ? null : levels.length === 1 ? levels[0]! : levels;
  state.shownOrder = null;
  state.host.querySelectorAll("thead td.arrow-up, thead td.arrow-down").forEach((td) => td.classList.remove("arrow-up", "arrow-down"));
  const first = levels[0];
  if (first) state.host.querySelector(`thead td[data-x="${first.col}"]`)?.classList.add(first.dir === 0 ? "arrow-down" : "arrow-up");
  sync(state, state.view);
}

function openSortBox(state: Live, from: number): void {
  if (state.view.customTable?.merges?.length) {
    state.handlers.onError(MERGED_SORT);
    return;
  }
  const now = state.sort === null ? [] : "col" in state.sort ? [state.sort] : [...state.sort];
  const box = selectionOf(state);
  const back = (): void => {
    if (state.host.isConnected) jspreadsheet.current = state.sheet;
    if (box && !selectionOf(state)) place(state, box, null);
    window.setTimeout(() => {
      if (state.host.isConnected && selectionOf(state)) state.sink.focus({ preventScroll: true });
    }, 0);
  };
  askSort({
    columns: state.view.columns.map((column) => column.title),
    levels: now.length > 0 ? now : [{ col: Number.isInteger(from) && from >= 0 ? from : 0, dir: 0 }],
    onOk: (levels) => {
      sortGrid(state, levels);
      back();
    },
    onCancel: back,
  });
}

/** What the last Find looked for, for Shift+F4 and the next time the box opens, as Excel keeps it. */
let lastFind: { what: string; how: FindHow } = { what: "", how: { matchCase: false, whole: false } };

/**
 * The last entry, for F4 (Excel's Repeat Typing): the words he last typed or
 * filled into cells (Enter, Ctrl+Enter, a list pick), or "" after a Delete.
 * Like Excel's, it carries across sheets until the next entry.
 */
let lastEntry: { value: string } | null = null;

function noteEntry(edits: readonly GridEdit[]): void {
  const values = new Set(edits.map((edit) => edit.value));
  if (edits.length > 0 && values.size === 1) lastEntry = { value: edits[0]!.value };
}

type FindScope = { readonly cells: readonly FindCell[]; readonly range: Box | null };

/**
 * The cells Find searches, by rows: the picked cells when more than one is
 * picked (Excel's "select a specific range of cells to search"), else the
 * whole list. Rows a filter hides and hidden columns are left out, as Plot's
 * Delete leaves them (Excel's Replace All would reach filtered rows too).
 */
function findScope(state: Live): FindScope {
  const box = selectionOf(state);
  const hiddenKeys = new Set(hiddenColumns(state.kind));
  const picked = !!box && (state.others.length > 0 || box.x1 !== box.x2 || box.y1 !== box.y2);
  const boxes = picked ? boxesOf(state) : [{ x1: 0, y1: 0, x2: state.view.columns.length - 1, y2: state.ids.length - 1 }];
  const seen = new Set<string>();
  const cells: FindCell[] = [];
  for (const b of boxes) for (let y = b.y1; y <= b.y2; y += 1) {
    if (state.hidden.has(y)) continue;
    for (let x = b.x1; x <= b.x2; x += 1) {
      const column = state.view.columns[x];
      if (!column || hiddenKeys.has(column.key) || seen.has(`${x},${y}`)) continue;
      seen.add(`${x},${y}`);
      cells.push({ x, y });
    }
  }
  cells.sort((a, b) => a.y - b.y || a.x - b.x);
  return { cells, range: picked ? box : null };
}

function cellText(state: Live, x: number, y: number): string {
  return String(state.sheet.getValueFromCoords(x, y) ?? "");
}

/** Why a cell takes no typing: its column's own words, or the plan's for a row Plot fills. */
function lockedWords(state: Live, x: number): string {
  const column = state.view.columns[x];
  // The Bill of Materials' columns take typing on Other Items rows only: a counted row says how it counts.
  return (column?.readOnly || state.kind === "bom") && column?.why ? column.why : "Plot fills this from the plan.";
}

function canEdit(state: Live, x: number, y: number): boolean {
  const rowId = state.ids[y];
  const column = state.view.columns[x];
  return !!rowId && !!column && !column.readOnly && !state.view.locked?.has(`${rowId}:${column.key}`);
}

/** Find Next: the active cell moves to the next match; inside a searched range the range stays picked. */
function findNext(state: Live, scope: FindScope, what: string, how: FindHow): string {
  lastFind = { what, how };
  const hit = nextMatch(scope.cells, (x, y) => cellText(state, x, y), what, how, activeCell(state));
  if (!hit) return NOT_FOUND;
  const range = scope.range;
  if (range && hit.x >= range.x1 && hit.x <= range.x2 && hit.y >= range.y1 && hit.y <= range.y2) place(state, range, hit);
  else {
    place(state, { x1: hit.x, y1: hit.y, x2: hit.x, y2: hit.y }, null);
    // The found cell's row is the pick on the plan, as a click on it makes.
    pickRows(state, [[hit.y, hit.y]]);
  }
  showCell(state, hit.x, hit.y);
  return "";
}

/** Ctrl+F or Ctrl+H: Excel's Find and Replace box over the grid's top right, on its Find or Replace tab. */
function openFindReplace(state: Live, replace: boolean): void {
  const card = state.host.getBoundingClientRect();
  // The pick when the box opens sets what it searches, until it closes.
  let scope = findScope(state);
  const fresh = (): FindScope => (selectionOf(state) ? scope : (scope = findScope(state)));
  openFindBox({
    replace,
    at: { right: card.right - 8, top: card.top + 8 },
    what: lastFind.what,
    how: lastFind.how,
    onFindNext: (what, how) => findNext(state, fresh(), what, how),
    onReplace: (what, withText, how) => {
      // Replace changes the active cell when it matches, then goes on to the next match.
      const at = activeCell(state);
      const next = at && scope.cells.some((cell) => cell.x === at.x && cell.y === at.y) && canEdit(state, at.x, at.y) ? replaceIn(cellText(state, at.x, at.y), what, withText, how) : null;
      const rowId = at ? state.ids[at.y] : undefined;
      const column = at ? state.view.columns[at.x] : undefined;
      if (at && next !== null && rowId && column && next !== cellText(state, at.x, at.y)) state.handlers.onEdits(state.kind, [{ deviceId: rowId, key: column.key, value: next }]);
      return findNext(state, fresh(), what, how);
    },
    onReplaceAll: (what, withText, how) => {
      lastFind = { what, how };
      const edits: GridEdit[] = [];
      for (const { x, y } of fresh().cells) {
        if (!canEdit(state, x, y)) continue;
        const now = cellText(state, x, y);
        const next = replaceIn(now, what, withText, how);
        if (next !== null && next !== now) edits.push({ deviceId: state.ids[y]!, key: state.view.columns[x]!.key, value: next });
      }
      // One undo step, as every grid edit is.
      if (edits.length > 0) state.handlers.onEdits(state.kind, edits);
      return replacedWords(edits.length);
    },
    onClose: () => {
      if (selectionOf(state)) state.sink.focus({ preventScroll: true });
    },
  });
}

/**
 * Excel's Ctrl+0 hides the picked cells' columns, and Ctrl+Shift+0 shows the
 * hidden columns inside the pick (Microsoft, "Keyboard shortcuts in Excel":
 * "Ctrl+0 Hide the selected columns"; "Hide or show rows or columns": select
 * the columns either side of the hidden ones to unhide them). Tag stays shown,
 * as the header menu keeps it. The pick moves to the nearest column that shows.
 */
function showOrHideColumns(state: Live, box: Box, hide: boolean): void {
  const hidden = new Set(hiddenColumns(state.kind));
  const xs: number[] = [];
  for (let x = box.x1; x <= box.x2; x += 1) {
    const column = state.view.columns[x];
    if (!column || column.key === "tag" || hidden.has(column.key) === hide) continue;
    setColumnHidden(state.kind, column.key, hide);
    xs.push(x);
  }
  if (xs.length === 0) return;
  if (!hide) {
    state.sheet.showColumn(xs);
    return;
  }
  state.sheet.hideColumn(xs);
  const shows = (x: number): boolean => {
    const column = state.view.columns[x];
    return !!column && (column.key === "tag" || !hiddenColumns(state.kind).includes(column.key));
  };
  const width = state.view.columns.length;
  let x = box.x2 + 1;
  while (x < width && !shows(x)) x += 1;
  if (x >= width) {
    x = box.x1 - 1;
    while (x >= 0 && !shows(x)) x -= 1;
  }
  if (x >= 0 && x < width) place(state, { x1: x, y1: box.y1, x2: x, y2: box.y2 }, null);
  focusSinkSoon();
}

/** Ctrl+Shift+L or the header menu: Filter on shows the buttons; off takes every filter away. */
function setFilterOn(state: Live, on: boolean): void {
  state.filterOn = on;
  if (!on) state.filters.clear();
  state.filterFresh = false;
  refilter(state);
}

/** Each picked range split into runs of rows that show, for a copy that skips a filter's hidden rows. */
function visibleRuns(state: Live, boxes: readonly Box[]): Box[] {
  if (state.hidden.size === 0) return [...boxes];
  return boxes.flatMap((box) => {
    const runs: Box[] = [];
    let start = -1;
    for (let y = box.y1; y <= box.y2 + 1; y += 1) {
      const shows = y <= box.y2 && !state.hidden.has(y);
      if (shows && start < 0) start = y;
      if (!shows && start >= 0) {
        runs.push({ x1: box.x1, y1: start, x2: box.x2, y2: y - 1 });
        start = -1;
      }
    }
    return runs;
  });
}

/** The list's ticks for a column's filter: a rule ticks the values it lets through. */
function shownOf(filter: ColumnFilter | undefined, entries: readonly string[], blanks: boolean): ReadonlySet<string> | null {
  if (!filter) return null;
  if (!isRule(filter)) return filter;
  return new Set([...entries, ...(blanks ? [""] : [])].filter((value) => rulePasses(filter, value)));
}

/** After a box over the grid: the engine takes this grid back, with its pick and the keys. */
function backToGrid(state: Live, kept: Box | null): void {
  if (!state.host.isConnected) return;
  jspreadsheet.current = state.sheet;
  if (!selectionOf(state) && kept) place(state, kept, null);
  window.setTimeout(() => {
    if (state.host.isConnected && selectionOf(state)) state.sink.focus({ preventScroll: true });
  }, 0);
}

/** Right-click, Filter by Selected Cell's Value: Filter on, the column showing that value only. */
function filterByValue(state: Live, x: number, value: string): void {
  const kept = selectionOf(state);
  if (!state.filterOn) setFilterOn(state, true);
  state.filters.set(x, new Set([value.trim()]));
  state.filterFresh = true;
  refilter(state);
  backToGrid(state, kept);
}

/** A header's filter button: Excel's list under it. */
function openColumnFilter(state: Live, x: number, cell: HTMLElement): void {
  const column = state.view.columns[x];
  if (!column) return;
  // The list offers what the other columns' filters leave, as Excel's does.
  const others = new Map(state.filters);
  others.delete(x);
  const values: string[] = [];
  for (let y = 0; y < state.ids.length; y += 1) {
    if (rowPasses(others, (cx) => String(state.sheet.getValueFromCoords(cx, y) ?? ""))) values.push(String(state.sheet.getValueFromCoords(x, y) ?? ""));
  }
  const { entries, blanks } = filterEntries(values);
  const r = cell.getBoundingClientRect();
  const kept = selectionOf(state);
  openFilterMenu({
    title: column.title,
    entries,
    blanks,
    shown: shownOf(state.filters.get(x), entries, blanks),
    at: { left: r.left, top: r.bottom + 2 },
    onSort: (dir) => state.sheet.orderBy(x, dir),
    onTextFilter: (op) => {
      const now = state.filters.get(x);
      const rule = now && isRule(now) ? now : { first: { op: op ?? "equals", text: "" }, join: "and" as const, second: null };
      askCustomFilter({
        title: column.title,
        rule: op && now && isRule(now) ? { ...rule, first: { ...rule.first, op } } : rule,
        onOk: (next) => {
          if (next) state.filters.set(x, next);
          else state.filters.delete(x);
          state.filterFresh = true;
          refilter(state);
          backToGrid(state, kept);
        },
        onCancel: () => backToGrid(state, kept),
      });
    },
    onApply: (shown) => {
      if (shown) state.filters.set(x, shown);
      else state.filters.delete(x);
      state.filterFresh = true;
      refilter(state);
    },
    onClose: () => {
      if (!state.host.isConnected) return;
      // The pick comes back with the keys, as Excel's cell keeps it under the list.
      if (!selectionOf(state) && kept) place(state, kept, null);
      jspreadsheet.current = state.sheet;
      if (selectionOf(state)) state.sink.focus({ preventScroll: true });
    },
  });
}

/** The engine's resize grip: the last pixels of a header (its `s.width - e.offsetX < 6`). */
const RESIZE_EDGE = 6;

/** How the next editor opens, set by the key that opens it. */
let pendingMode: "enter" | "edit" | null = null;

/** The grid that has the keys: the strip's, or a split view pane's. */
function activeGrid(): Live | null {
  if (live && jspreadsheet.current === live.sheet) return live;
  return [...paneGrids].find((grid) => jspreadsheet.current === grid.sheet) ?? null;
}

function editorOf(state: Live): HTMLTableCellElement | null {
  const edition = (state.sheet as unknown as { edition?: unknown[] }).edition;
  return (edition?.[0] as HTMLTableCellElement | undefined) ?? null;
}

/** A plain text editor, not the Type or Typical list (its arrows walk the list). */
function textField(cell: HTMLTableCellElement): HTMLInputElement | HTMLTextAreaElement | null {
  const field = cell.querySelector<HTMLInputElement | HTMLTextAreaElement>(":scope > input, :scope > textarea");
  return field && !cell.querySelector(".jdropdown") ? field : null;
}

function openAt(state: Live, at: Cell, empty: boolean): void {
  const cell = cellAt(state, at.x, at.y);
  if (cell && !cell.classList.contains("readonly")) state.sheet.openEditor(cell, empty);
}

function stopKey(event: KeyboardEvent): void {
  event.preventDefault();
  event.stopImmediatePropagation();
}

/**
 * Words typed into a list cell, then Enter or Tab: the entry the words name
 * goes in and the pick moves on, as in a list-validated cell in Excel. Words
 * that name no entry are refused and the cell stays open (Excel's Stop alert:
 * "This value doesn't match the data validation restrictions defined for
 * this cell"; Microsoft, "Apply data validation to cells"). Left to the
 * list, Enter wrote whatever line it had under its cursor, often a blank.
 */
function typedInList(state: Live, editing: HTMLTableCellElement, event: KeyboardEvent): boolean {
  const header = editing.querySelector<HTMLInputElement>(".jdropdown-header");
  const typed = header?.value.trim() ?? "";
  const x = Number(editing.dataset.x), y = Number(editing.dataset.y);
  const pick = pickOf(state.view, x, state.types);
  if (!header || !typed || !pick) return false;
  const want = typed.toUpperCase();
  const exact = pick.list.find((one) => typeof one === "object" && (String(one.id).toUpperCase() === want || String(one.name).toUpperCase() === want));
  // "IDF 1" names "IDF 1 (110)": an entry whose words before a closing "(room)" are the typed words, when only one is.
  const bare = (text: string): string => text.replace(/\s*\([^)]*\)\s*$/, "").toUpperCase();
  const loose = exact ? [] : pick.list.filter((one) => typeof one === "object" && bare(String(one.name)) === want);
  const item = exact ?? (loose.length === 1 ? loose[0] : undefined);
  stopKey(event);
  if (!item || typeof item !== "object") {
    state.handlers.onError?.(`${typed} is not on the ${state.view.columns[x]?.title ?? ""} list. Alt+Down shows the list.`);
    header.select();
    return true;
  }
  state.sheet.closeEditor(editing, false);
  const value = String(item.id);
  const rowId = state.ids[y];
  const column = state.view.columns[x];
  lastEntry = { value };
  if (rowId && column && value !== String(state.sheet.getValueFromCoords(x, y) ?? "")) {
    state.handlers.onEdits(state.kind, [{ deviceId: rowId, key: column.key, value }]);
  }
  const step = event.key === "Tab" ? [event.shiftKey ? -1 : 1, 0] : [0, event.shiftKey ? -1 : 1];
  const back = event.key === "Enter" && !event.shiftKey ? tabReturn(state, { x, y }) : null;
  const nx = back?.x ?? Math.min(state.view.columns.length - 1, Math.max(0, x + step[0]!)), ny = Math.min(state.ids.length - 1, Math.max(0, y + step[1]!));
  if (event.key === "Enter") state.tabFrom = null;
  place(state, { x1: nx, y1: ny, x2: nx, y2: ny }, null);
  focusSinkSoon();
  return true;
}

const ARROWS: Record<string, readonly [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/**
 * Excel's Cell Mode on the status bar: "Enter" while typing straight into a
 * cell, "Edit" after F2 or a double-click (Microsoft, "Excel status bar
 * options": Cell Mode shows Ready, Enter, Edit or Point). Plot's line says
 * nothing when the grid is ready, so it reads only while a cell is open.
 */
function setCellMode(state: Live, mode: Live["mode"]): void {
  state.mode = mode;
  setStatusTag(state.host, "sc-cell-mode", mode === "enter" ? "Enter" : mode === "edit" ? "Edit" : null);
}

/**
 * Excel's keys the engine gets wrong, from Microsoft's "Keyboard shortcuts in
 * Excel":
 * - Enter and Tab inside a picked range walk the range and keep it (Shift walks back).
 * - Backspace on a picked cell clears it and starts typing in it; Esc puts the old words back.
 * - Esc first drops the moving border round copied cells.
 * - Typed straight into a cell (Enter mode), an arrow keeps the words and moves; after F2 or a
 *   double-click (Edit mode) it moves the insertion point. F2 switches between the two.
 */
function onExcelKey(event: KeyboardEvent): void {
  const state = activeGrid();
  // The Mac's Cmd+Delete is Excel's Ctrl+Backspace there; Cmd is left alone otherwise.
  const macBack = event.metaKey && !event.ctrlKey && event.key === "Backspace";
  if (state && state.host.isConnected && matchesShortcut(event, "grid-paste-special") && !editorOf(state) && window.document.activeElement === state.sink) {
    stopKey(event);
    pasteSpecial(state);
    return;
  }
  if (state && state.host.isConnected && matchesShortcut(event, "grid-reapply") && state.filters.size > 0 && !editorOf(state)) {
    stopKey(event);
    state.filterFresh = true;
    refilter(state);
    return;
  }
  if (state && state.host.isConnected && matchesShortcut(event, "grid-visible-cells") && !editorOf(state) && window.document.activeElement === state.sink) {
    stopKey(event);
    goToSpecial(state, "visible", selectionOf(state));
    return;
  }
  if (!state || !state.host.isConnected || event.altKey || (event.metaKey && !macBack)) return;
  const editing = editorOf(state);
  const box = selectionOf(state);
  const plain = !event.ctrlKey;
  const range = box !== null && (box.x1 !== box.x2 || box.y1 !== box.y2 || state.others.length > 0);
  if (editing) {
    // Excel: Esc puts the old words back and the cell stays picked. Left to the engine, the key
    // went on to the desk, which let go of the row's Device and swapped the right panel.
    if (event.key === "Escape" && !event.shiftKey && plain) {
      stopKey(event);
      state.sheet.closeEditor(editing, false);
      focusSinkSoon();
      return;
    }
    if (plain && (event.key === "Enter" || event.key === "Tab") && !range && typedInList(state, editing, event)) return;
    if (plain && (event.key === "Enter" || event.key === "Tab") && range && box) {
      const at = activeCell(state) ?? { x: box.x1, y: box.y1 };
      stopKey(event);
      state.sheet.closeEditor(editing, true);
      walk(state, box, at, event.key, event.shiftKey);
      focusSinkSoon();
      return;
    }
    if (plain && event.key === "F2") {
      stopKey(event);
      setCellMode(state, state.mode === "enter" ? "edit" : "enter");
      return;
    }
    const arrow = ARROWS[event.key];
    if (plain && !event.shiftKey && arrow && state.mode === "enter" && textField(editing)) {
      stopKey(event);
      const x = Number(editing.dataset.x), y = Number(editing.dataset.y);
      state.sheet.closeEditor(editing, true);
      const { cols, rows } = { cols: state.view.columns.length, rows: state.ids.length };
      const nx = Math.min(cols - 1, Math.max(0, x + arrow[0])), ny = Math.min(rows - 1, Math.max(0, y + arrow[1]));
      place(state, { x1: nx, y1: ny, x2: nx, y2: ny }, null);
      focusSinkSoon();
    }
    return;
  }
  if (window.document.activeElement !== state.sink) return;
  if (event.key === "Escape" && state.copied) {
    stopKey(event);
    dropCopied(state);
    return;
  }
  if (plain && (event.key === "Enter" || event.key === "Tab") && range && box) {
    stopKey(event);
    walk(state, box, activeCell(state) ?? { x: box.x1, y: box.y1 }, event.key, event.shiftKey);
    return;
  }
  if (matchesShortcut(event, "grid-filter")) {
    stopKey(event);
    setFilterOn(state, !state.filterOn);
    return;
  }
  if (matchesShortcut(event, "grid-replace") || (matchesShortcut(event, "find") && pressInSchedule)) {
    // In a schedule Ctrl+F is Excel's Find, not Find a Device (Isaiah, 2026-11-02).
    stopKey(event);
    openFindReplace(state, matchesShortcut(event, "grid-replace"));
    return;
  }
  if (matchesShortcut(event, "grid-go-to") && (pressInSchedule || event.key === "F5")) {
    stopKey(event);
    const from = selectionOf(state);
    askGoToSpecial((kind) => {
      jspreadsheet.current = state.sheet;
      goToSpecial(state, kind, from);
      window.setTimeout(() => state.sink.focus({ preventScroll: true }), 0);
    }, () => {
      jspreadsheet.current = state.sheet;
      if (from && !selectionOf(state)) place(state, from, null);
      window.setTimeout(() => state.sink.focus({ preventScroll: true }), 0);
    });
    return;
  }
  if (matchesShortcut(event, "grid-repeat") && !editing && box && window.document.activeElement === state.sink) {
    stopKey(event);
    repeatEntry(state);
    return;
  }
  if (matchesShortcut(event, "find-next") && lastFind.what !== "") {
    stopKey(event);
    findNext(state, findScope(state), lastFind.what, lastFind.how);
    return;
  }
  if (box && pressInSchedule && !editing && matchesShortcut(event, "grid-note")) {
    stopKey(event);
    editNote(state, box.x1, box.y1);
    return;
  }
  // Ctrl+0 is also the plan's Fit sheet: after a press on the plan it stays the plan's.
  if (box && pressInSchedule && !editing && (matchesShortcut(event, "grid-delete-rows") || matchesShortcut(event, "grid-insert-rows"))) {
    stopKey(event);
    rowsByKey(state, matchesShortcut(event, "grid-insert-rows"));
    return;
  }
  if (box && pressInSchedule && (matchesShortcut(event, "grid-hide-columns") || matchesShortcut(event, "grid-show-columns"))) {
    stopKey(event);
    showOrHideColumns(state, box, matchesShortcut(event, "grid-hide-columns"));
    return;
  }
  // Delete clears every picked cell, in every Ctrl range (the engine clears only the last range),
  // and in a filtered list only the rows that show.
  // Delete on one cell that takes no typing says why, as typing on it does.
  if (plain && event.key === "Delete" && box && state.others.length === 0 && box.x1 === box.x2 && box.y1 === box.y2 && !canEdit(state, box.x1, box.y1)) {
    stopKey(event);
    state.handlers.onError(lockedWords(state, box.x1));
    return;
  }
  if (plain && event.key === "Delete" && (state.others.length > 0 || state.hidden.size > 0)) {
    stopKey(event);
    lastEntry = { value: "" };
    state.handlers.onEdits(state.kind, editsOver(state, () => ""));
    return;
  }
  // Shift+arrow grows the live range and keeps the earlier Ctrl ranges, as Excel does.
  if (event.shiftKey && ARROWS[event.key] && state.others.length > 0) {
    state.adding = true;
    window.setTimeout(() => (state.adding = false), 0);
  }
  const at = activeCell(state);
  if (!at) return;
  if (((event.key === "F10" && event.shiftKey && plain) || (event.key === "ContextMenu" && !event.shiftKey)) && box) {
    // Shift+F10 or the menu key: "Open the context menu for a selected item" (Microsoft,
    // "Keyboard shortcuts in Excel"), at the active cell.
    stopKey(event);
    const cell = cellAt(state, at.x, at.y);
    if (!cell) return;
    showCell(state, at.x, at.y);
    const r = cell.getBoundingClientRect();
    cell.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + Math.min(r.width / 2, 40), clientY: r.top + r.height / 2, button: 2 }));
    return;
  }
  if (selectionKey(state, event, at, box)) return;
  // Shift+Space picks the row (schedule-grid-keys.ts): it types nothing, so a locked cell has nothing to refuse.
  const typed = plain && (event.key.length === 1 || event.key === "Process") && !(event.key === " " && event.shiftKey);
  if ((typed || (plain && (event.key === "F2" || (event.key === "Backspace" && !event.shiftKey)))) && !canEdit(state, at.x, at.y)) {
    // Excel answers typing on a locked cell instead of doing nothing ("The cell or chart you're
    // trying to change is on a protected sheet"); Plot says why the cell takes no typing.
    stopKey(event);
    state.handlers.onError(lockedWords(state, at.x));
    return;
  }
  if (plain && !event.shiftKey && event.key === "Backspace") {
    stopKey(event);
    pendingMode = "enter";
    openAt(state, at, true);
    return;
  }
  if (typed || (plain && event.key === "F2")) {
    pendingMode = typed ? "enter" : "edit";
    // Inside a walked range the engine would open its first corner: open the walked cell instead.
    // The key is left to fall into the editor, as the engine leaves it.
    if (state.cursor && (at.x !== box?.x1 || at.y !== box?.y1)) {
      event.stopImmediatePropagation();
      if (!typed) event.preventDefault();
      openAt(state, at, typed);
    }
  }
}

/**
 * Excel's keys for the active cell inside a pick (GoSkills, "Navigating and
 * Selecting Cells", and MrExcel):
 * - Shift+Backspace "deselects other cells, leaving only the active cell selected".
 * - Ctrl+Backspace (Cmd+Delete on a Mac) "scrolls the view back to the active cell".
 * - Ctrl+. "will keep your selection, but move the active cell to the next corner", clockwise.
 * - Ctrl+Shift+" "copies the value in the cell above to the selected cell and leaves the cell in
 *   edit mode" (Exceljet); Ctrl+' copies the cell above's formula, and a schedule has only values.
 */
function selectionKey(state: Live, event: KeyboardEvent, at: Cell, box: Box | null): boolean {
  if (event.key === "Backspace" && event.shiftKey && !event.ctrlKey && !event.metaKey) {
    stopKey(event);
    dropOthers(state);
    place(state, { x1: at.x, y1: at.y, x2: at.x, y2: at.y }, null);
    return true;
  }
  if (event.key === "Backspace" && !event.shiftKey && (event.ctrlKey || event.metaKey)) {
    stopKey(event);
    showCell(state, at.x, at.y);
    return true;
  }
  if (event.key === "." && event.ctrlKey && !event.shiftKey && box) {
    stopKey(event);
    if (box.x1 === box.x2 && box.y1 === box.y2) return true;
    const corners: Cell[] = [];
    for (const one of [{ x: box.x1, y: box.y1 }, { x: box.x2, y: box.y1 }, { x: box.x2, y: box.y2 }, { x: box.x1, y: box.y2 }]) {
      if (!corners.some((seen) => seen.x === one.x && seen.y === one.y)) corners.push(one);
    }
    const now = corners.findIndex((one) => one.x === at.x && one.y === at.y);
    const next = corners[(now + 1) % corners.length]!;
    place(state, box, next);
    showCell(state, next.x, next.y);
    return true;
  }
  if (event.code === "Quote" && event.ctrlKey && !event.metaKey) {
    stopKey(event);
    const column = state.view.columns[at.x];
    const id = state.ids[at.y];
    if (at.y === 0 || !column || !id || column.readOnly || state.view.locked?.has(`${id}:${column.key}`)) return true;
    const above = String(state.sheet.getValueFromCoords(at.x, at.y - 1) ?? "");
    const cell = cellAt(state, at.x, at.y);
    if (!cell || cell.classList.contains("readonly")) return true;
    if (pickOf(state.view, at.x, state.types)) {
      // A list cell has no words to edit: the entry goes straight in, as a pick from its list would.
      if (above !== String(state.sheet.getValueFromCoords(at.x, at.y) ?? "")) state.handlers.onEdits(state.kind, [{ deviceId: id, key: column.key, value: above }]);
      return true;
    }
    dropOthers(state);
    place(state, { x1: at.x, y1: at.y, x2: at.x, y2: at.y }, null);
    pendingMode = "edit";
    state.sheet.openEditor(cell, true);
    const field = textField(cell);
    if (field) {
      field.value = above;
      field.setSelectionRange(above.length, above.length);
    }
    return true;
  }
  return false;
}

/**
 * Enter or Tab one cell on through the pick. Past the live range's end it goes
 * on to the next range picked with Ctrl, in the order they were picked, and
 * round again, as Excel walks a nonadjacent pick.
 */
function walk(state: Live, box: Box, at: Cell, by: "Enter" | "Tab", back: boolean): void {
  let next = stepInBox(box, at, by, back);
  // A filter's hidden rows are passed over, as Excel's Enter walks only the cells that show.
  for (let guard = (box.x2 - box.x1 + 1) * (box.y2 - box.y1 + 1); guard > 0 && state.hidden.has(next.y); guard -= 1) next = stepInBox(box, next, by, back);
  // Enter's order and Tab's both start at the top-left cell and end at the bottom-right.
  const wrapped = back ? at.x === box.x1 && at.y === box.y1 : at.x === box.x2 && at.y === box.y2;
  if (!wrapped || state.others.length === 0) {
    place(state, box, next);
    return;
  }
  const others = state.others;
  const to = back ? others[others.length - 1]! : others[0]!;
  state.others = back ? [box, ...others.slice(0, -1)] : [...others.slice(1), box];
  place(state, to, back ? { x: to.x2, y: to.y2 } : { x: to.x1, y: to.y1 });
  paintOthers(state);
}

/**
 * Ctrl+click (or Ctrl+drag) adds a range to the pick and keeps the ones
 * before it ("To select non-adjacent cells and cell ranges, hold Ctrl and
 * select the cells", Microsoft, "Select cell contents in Excel"); on a row
 * number or a column header it adds that row or column. Shift+click grows the
 * live range and keeps the others. A plain click starts over.
 */
function installAddPick(state: Live): void {
  state.host.addEventListener("mousedown", (event) => {
    state.tabFrom = null;
    if (event.button !== 0 || !(event.target instanceof Element) || editorOf(state)) return;
    const cell = event.target.closest<HTMLElement>("tbody td, thead td[data-x]");
    if (!cell || event.target.classList.contains("jss_corner")) return;
    const mode = gridSelectMode();
    const box = selectionOf(state);
    if (mode === "extend" && !event.ctrlKey && !event.metaKey && box && cell.matches("tbody td[data-x]")) {
      // Extend Selection: a click grows the pick from its anchor, as Shift+click does (F8, Excel).
      event.preventDefault();
      event.stopImmediatePropagation();
      const raw = state.sheet.getSelection() as unknown as number[];
      state.adding = true;
      state.sheet.updateSelectionFromCoords(raw[0]!, raw[1]!, Number(cell.dataset.x), Number(cell.dataset.y));
      window.setTimeout(() => (state.adding = false), 0);
      focusSinkSoon();
      return;
    }
    const ctrl = event.ctrlKey || event.metaKey || mode === "add";
    if (!ctrl && !event.shiftKey) return;
    state.adding = true;
    const release = (): void => {
      window.setTimeout(() => (state.adding = false), 0);
      window.removeEventListener("mouseup", release, true);
    };
    window.addEventListener("mouseup", release, true);
    if (!ctrl) return;
    if (box) {
      state.others = [...state.others, box];
      paintOthers(state);
    }
    // The engine reads Ctrl on a header or row number as "grow from the last one": start a new range instead.
    const engine = state.sheet as unknown as { selectedHeader?: unknown; selectedRow?: unknown };
    engine.selectedHeader = null;
    engine.selectedRow = null;
  }, true);
}

/** How near the picked range's outside line the pointer must be to take it (Excel's border). */
const MOVE_EDGE = 4;

/** The picked range on screen, from its corner cells. */
function rangeRect(state: Live, box: Box): { left: number; top: number; right: number; bottom: number } | null {
  const a = cellAt(state, box.x1, box.y1)?.getBoundingClientRect();
  const b = cellAt(state, box.x2, box.y2)?.getBoundingClientRect();
  return a && b ? { left: a.left, top: a.top, right: b.right, bottom: b.bottom } : null;
}

/** True when the pointer is on the picked range's border, clear of the fill handle. */
function onRangeBorder(state: Live, event: MouseEvent): boolean {
  if (editorOf(state) || state.others.length > 0 || !(event.target instanceof Element) || !event.target.closest("tbody td[data-x]")) return false;
  const box = selectionOf(state);
  const r = box ? rangeRect(state, box) : null;
  if (!r) return false;
  const { clientX: x, clientY: y } = event;
  const outer = x >= r.left - MOVE_EDGE && x <= r.right + MOVE_EDGE && y >= r.top - MOVE_EDGE && y <= r.bottom + MOVE_EDGE;
  const inner = x > r.left + MOVE_EDGE && x < r.right - MOVE_EDGE && y > r.top + MOVE_EDGE && y < r.bottom - MOVE_EDGE;
  const handle = x > r.right - 12 && y > r.bottom - 12;
  return outer && !inner && !handle;
}

/** The nearest box that scrolls the rows: the card, or the grid's own content. */
function scrollerOf(host: HTMLElement): HTMLElement | null {
  for (let node: HTMLElement | null = host.querySelector("tbody"); node; node = node.parentElement) {
    const style = window.getComputedStyle(node);
    if ((node.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1) && /(auto|scroll)/.test(`${style.overflowY}${style.overflowX}`)) return node;
  }
  return null;
}

/**
 * A picked range dragged by its border moves to where it is let go; with Ctrl
 * (Option on a Mac) held it is copied instead ("Point to the border of the
 * selection. When the pointer becomes a move pointer, drag ...", Microsoft,
 * "Move or copy cells and cell contents"). The outline snaps from cell to
 * cell, easing, and the rows scroll when it nears an edge. A move onto cells
 * that hold words asks Excel's question first; a copy replaces them, as
 * Excel's does. One undo step, and the moved range stays picked. Cells Plot
 * fills from the plan neither move nor take a move. A Ctrl pick of several
 * ranges cannot be dragged ("You cannot move or copy nonadjacent ... by using
 * the mouse").
 */
function installMoveDrag(state: Live): void {
  state.host.addEventListener("mousemove", (event) => {
    if (event.buttons !== 0) return;
    state.host.classList.toggle("is-move-edge", onRangeBorder(state, event));
  });
  state.host.addEventListener("mouseleave", () => state.host.classList.remove("is-move-edge"));
  state.host.addEventListener("mousedown", (event) => {
    if (event.button !== 0 || !onRangeBorder(state, event)) return;
    const box = selectionOf(state);
    if (!box) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const cols = state.view.columns.length, rows = state.ids.length;
    const w = box.x2 - box.x1, h = box.y2 - box.y1;
    const under = (x: number, y: number): Cell | null => {
      const cell = window.document.elementFromPoint(x, y)?.closest<HTMLElement>("tbody td[data-x]");
      return cell && state.host.contains(cell) ? { x: Number(cell.dataset.x), y: Number(cell.dataset.y) } : null;
    };
    const grab = under(event.clientX, event.clientY) ?? { x: box.x1, y: box.y1 };
    const off = { x: Math.min(w, Math.max(0, grab.x - box.x1)), y: Math.min(h, Math.max(0, grab.y - box.y1)) };
    let to: Cell = { x: box.x1, y: box.y1 };
    let pointer = { x: event.clientX, y: event.clientY };
    let copy = event.ctrlKey || event.altKey;
    const outline = window.document.createElement("div");
    outline.className = "sc-grid-move";
    outline.setAttribute("aria-hidden", "true");
    window.document.body.append(outline);
    const draw = (): void => {
      const r = rangeRect(state, { x1: to.x, y1: to.y, x2: to.x + w, y2: to.y + h });
      if (!r) return;
      outline.style.transform = `translate(${r.left}px, ${r.top}px)`;
      outline.style.width = `${r.right - r.left}px`;
      outline.style.height = `${r.bottom - r.top}px`;
      outline.classList.toggle("is-copy", copy);
      window.document.documentElement.classList.toggle("is-grid-copying", copy);
    };
    const aim = (): void => {
      const hit = under(pointer.x, pointer.y);
      if (hit) to = { x: Math.min(cols - 1 - w, Math.max(0, hit.x - off.x)), y: Math.min(rows - 1 - h, Math.max(0, hit.y - off.y)) };
      draw();
    };
    draw();
    // The first frame sets the outline in place; easing starts after, so it never slides in from the corner.
    requestAnimationFrame(() => outline.classList.add("is-live"));
    const scroller = scrollerOf(state.host);
    let frame = 0;
    const roll = (): void => {
      if (scroller) {
        const r = scroller.getBoundingClientRect();
        const edge = 28;
        const dy = pointer.y < r.top + edge ? -1 : pointer.y > r.bottom - edge ? 1 : 0;
        const dx = pointer.x < r.left + edge ? -1 : pointer.x > r.right - edge ? 1 : 0;
        if (dx || dy) {
          scroller.scrollBy({ left: dx * 12, top: dy * 12 });
          aim();
        }
      }
      frame = requestAnimationFrame(roll);
    };
    frame = requestAnimationFrame(roll);
    const onMove = (move: MouseEvent): void => {
      pointer = { x: move.clientX, y: move.clientY };
      copy = move.ctrlKey || move.altKey;
      aim();
    };
    const onKey = (key: KeyboardEvent): void => {
      if (key.key === "Escape") {
        stopKey(key);
        end();
        return;
      }
      if (key.key === "Control" || key.key === "Alt") {
        copy = key.type === "keydown";
        draw();
      }
    };
    const end = (): void => {
      cancelAnimationFrame(frame);
      outline.remove();
      window.document.documentElement.classList.remove("is-grid-copying");
      window.removeEventListener("mousemove", onMove, true);
      window.removeEventListener("mouseup", onUp, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("keyup", onKey, true);
    };
    const onUp = (up: MouseEvent): void => {
      copy = up.ctrlKey || up.altKey;
      end();
      if (to.x === box.x1 && to.y === box.y1) return;
      drop(state, box, to, copy);
    };
    window.addEventListener("mousemove", onMove, true);
    window.addEventListener("mouseup", onUp, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
  }, true);
}

/** Land a dragged range at `to`: check Plot's own cells, ask before replacing, then one step. */
function drop(state: Live, box: Box, to: Cell, copy: boolean): void {
  const cell = (x: number, y: number): string => String(state.sheet.getValueFromCoords(x, y) ?? "");
  const fixed = (x: number, y: number): boolean => {
    const column = state.view.columns[x];
    const id = state.ids[y];
    return !column || !id || column.readOnly || Boolean(state.view.locked?.has(`${id}:${column.key}`));
  };
  const moved = moveEdits(box, to, cell, copy);
  if (moved.some(({ x, y }) => fixed(x, y))) {
    state.handlers.onError("Plot fills some of those cells from the plan, so they can't move.");
    return;
  }
  const target: Box = { x1: to.x, y1: to.y, x2: to.x + box.x2 - box.x1, y2: to.y + box.y2 - box.y1 };
  const commit = (): void => {
    const edits = moved.filter(({ x, y, value }) => value !== cell(x, y)).map(({ x, y, value }): GridEdit => ({ deviceId: state.ids[y]!, key: state.view.columns[x]!.key, value }));
    place(state, target, null);
    if (edits.length > 0) state.handlers.onEdits(state.kind, edits);
    focusSinkSoon();
  };
  if (!copy && cellsReplaced(box, to, cell) > 0) askReplace(commit, focusSinkSoon);
  else commit();
}

/** The last double-click on a cell, so its editor opens with the insertion point there. */
let lastDouble: { cell: HTMLElement; clientX: number; at: number } | null = null;

let ruler: CanvasRenderingContext2D | null = null;

function placeCaret(state: Live, td: HTMLTableCellElement, x: number, y: number): void {
  const hit = lastDouble;
  lastDouble = null;
  if (!hit || Date.now() - hit.at > 600 || Number(hit.cell.dataset.x) !== x || Number(hit.cell.dataset.y) !== y) return;
  window.setTimeout(() => {
    const field = textField(td);
    if (!field || editorOf(state) !== td) return;
    ruler ??= window.document.createElement("canvas").getContext("2d");
    const style = window.getComputedStyle(field);
    if (ruler) ruler.font = style.font;
    const box = field.getBoundingClientRect();
    const offset = hit.clientX - box.left - parseFloat(style.paddingLeft || "0") - parseFloat(style.borderLeftWidth || "0") + field.scrollLeft;
    const caret = caretAtX(field.value, offset, (prefix) => ruler?.measureText(prefix).width ?? 0);
    field.setSelectionRange(caret, caret);
  }, 0);
}

/** A double-click on a cell edits it in place with the insertion point where it landed (Excel's Edit mode). */
function installCellDouble(state: Live): void {
  state.host.addEventListener("dblclick", (event) => {
    const cell = event.target instanceof Element ? event.target.closest<HTMLElement>("tbody td[data-x]") : null;
    // A cell whose row takes no typing (a counted BOM line, a composite's part) answers a double-click as it
    // answers F2: it says why. The engine opened an empty editor there and dropped what was typed without a word
    // (BOM walk on Watchung, Nov 10).
    if (cell && !cell.classList.contains("editor") && !cell.classList.contains("readonly") && !canEdit(state, Number(cell.dataset.x), Number(cell.dataset.y))) {
      event.preventDefault();
      event.stopPropagation();
      // After the click's own pick has said "Saved": said at once, the words were gone in under a second.
      const words = lockedWords(state, Number(cell.dataset.x));
      window.setTimeout(() => state.handlers.onError(words), 600);
      return;
    }
    if (cell && !cell.classList.contains("editor")) {
      lastDouble = { cell, clientX: event.clientX, at: Date.now() };
      pendingMode = "edit";
    }
  }, true);
  // A click inside the open editor is Edit mode: the arrows then move the insertion point.
  state.host.addEventListener("mousedown", (event) => {
    if (event.target instanceof Element && event.target.closest("td.editor")) setCellMode(state, "edit");
  });
}

/** The arrow's own strip at a list cell's right edge (panels.css pads 26 px for it). */
const LIST_ARROW_PX = 26;

/**
 * A click on a list cell's arrow opens its list, as the arrow of an Excel validation list does. The
 * arrow shows on every list cell here, so it answers on the first click; the rest of the cell still
 * only picks it (menu sweep, 2026-11-10: the arrow did nothing, only Alt+Down or a double-click did).
 */
function installListArrow(state: Live): void {
  state.host.addEventListener("click", (event) => {
    if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    const cell = event.target instanceof Element ? event.target.closest<HTMLElement>("tbody td.jss_dropdown[data-x][data-y]") : null;
    if (!cell || cell.classList.contains("editor") || cell.classList.contains("is-auto")) return;
    if (event.clientX < cell.getBoundingClientRect().right - LIST_ARROW_PX) return;
    const x = Number(cell.dataset.x), y = Number(cell.dataset.y);
    if (!canEdit(state, x, y)) return;
    const box = selectionOf(state);
    if (!box || box.x1 !== x || box.x2 !== x || box.y1 !== y || box.y2 !== y) return;
    openAt(state, { x, y }, false);
  });
}

/**
 * The header's double-click: on a column's boundary it fits the column to its
 * longest words ("Double-click the boundary ... to fit", Microsoft, "Change the
 * column width or row height in Excel"), every picked column at once; elsewhere
 * it does nothing more than a click, as in Excel. The engine sorted on it.
 */
function installHeaderDouble(state: Live): void {
  state.host.addEventListener("dblclick", (event) => {
    const cell = event.target instanceof Element ? event.target.closest<HTMLElement>("thead td[data-x]") : null;
    if (!cell) return;
    event.preventDefault();
    event.stopPropagation();
    const box = cell.getBoundingClientRect();
    if (event.clientX < box.right - RESIZE_EDGE) return;
    const x = Number(cell.dataset.x);
    const picked = state.sheet.getSelectedColumns?.() ?? [];
    const columns = picked.includes(x) && selectionOf(state)?.y1 === 0 ? picked : [x];
    for (const at of columns) {
      const width = state.fit(at);
      if (width > 0) state.sheet.setWidth(at, width);
    }
  }, true);
}

/**
 * The fill handle, Excel's way: the picked cells' series carries on over the
 * cells dragged across (Item1 fills Item2, Item3; see fillSeries), as one undo
 * step, and the whole filled block stays picked. A double-click on the handle
 * fills down to the last row. Ctrl held at the drop does the opposite: a
 * series copies and one number counts on. The engine only copied, and through its own cells.
 */
function installFillHandle(state: Live): void {
  const fill = (target: Box, flip = false): void => {
    const box = selectionOf(state);
    if (!box) return;
    if (state.others.length > 0) {
      state.handlers.onError(MULTIPLE);
      return;
    }
    const cell = (x: number, y: number): string => String(state.sheet.getValueFromCoords(x, y) ?? "");
    const edits = fillEdits(box, target, cell, flip).flatMap(({ x, y, value }): GridEdit[] => {
      const deviceId = state.ids[y];
      const column = state.view.columns[x];
      return deviceId && column && !column.readOnly && !state.view.locked?.has(`${deviceId}:${column.key}`) && value !== cell(x, y) ? [{ deviceId, key: column.key, value }] : [];
    });
    const grown = { x1: Math.min(box.x1, target.x1), y1: Math.min(box.y1, target.y1), x2: Math.max(box.x2, target.x2), y2: Math.max(box.y2, target.y2) };
    place(state, grown, null);
    if (edits.length > 0) state.handlers.onEdits(state.kind, edits);
    // The filled block stays picked, so its rows' Devices are the pick on the plan too, as a drag over them makes.
    if (grown.y1 !== grown.y2) pickRows(state, [[grown.y1, grown.y2]]);
    showFillOptions(state, box, target, flip);
    focusSinkSoon();
  };
  state.fillTo = fill;
  state.host.addEventListener("dblclick", (event) => {
    if (!(event.target instanceof Element) || !event.target.classList.contains("jss_corner")) return;
    event.preventDefault();
    event.stopPropagation();
    const box = selectionOf(state);
    const last = state.ids.length - 1;
    if (box && box.y2 < last) fill({ x1: box.x1, y1: box.y2 + 1, x2: box.x2, y2: last });
  }, true);
}

function installTabWrap(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotGridTab) {
    marks.__plotGridTab = true;
    window.addEventListener("keydown", onCompleteAccept, true);
    window.addEventListener("keydown", onTabStart, true);
    window.addEventListener("keydown", onTabKey, true);
    window.addEventListener("keydown", onFillEnter, true);
    window.addEventListener("keydown", onExcelKey, true);
    window.addEventListener("mouseup", onFillRelease, true);
    for (const type of ["keydown", "keyup", "mousemove", "mouseup"] as const) window.addEventListener(type, onFillCtrl, true);
    window.addEventListener("paste", onPagePaste, true);
    window.addEventListener("pointerdown", onPagePress, true);
  }
}

function selectionOf(state: Live): { x1: number; y1: number; x2: number; y2: number } | null {
  const raw = state.sheet.getSelection() as unknown;
  if (!Array.isArray(raw) || raw.length < 4 || raw.some((item) => typeof item !== "number" || item < 0)) {
    return null;
  }
  const [x1, y1, x2, y2] = raw as number[];
  return { x1: Math.min(x1!, x2!), y1: Math.min(y1!, y2!), x2: Math.max(x1!, x2!), y2: Math.max(y1!, y2!) };
}

/** Edits over every picked cell, in every Ctrl range; a cell in two ranges is written once. */
/**
 * F4: the last entry again on every picked cell that takes typing, as one
 * undo step, the pick kept. Cells that take no typing keep their words; a
 * pick of only those says why, as typing on one does.
 */
function repeatEntry(state: Live): void {
  if (!lastEntry) return;
  const { value } = lastEntry;
  // A cell that already reads the entry is left alone, so the undo step holds only real changes.
  const edits = editsOver(state, (x, y) => (canEdit(state, x, y) && cellText(state, x, y) !== value ? value : null));
  const box = selectionOf(state);
  if (edits.length === 0) {
    if (box && !canEdit(state, box.x1, box.y1)) state.handlers.onError(lockedWords(state, box.x1));
    return;
  }
  state.handlers.onEdits(state.kind, edits);
}

function editsOver(state: Live, value: (x: number, y: number, box: Box) => string | null): GridEdit[] {
  const edits: GridEdit[] = [];
  const seen = new Set<string>();
  for (const box of boxesOf(state)) for (let y = box.y1; y <= box.y2; y += 1) {
    // A filtered list's hidden rows keep their words, as Excel acts on visible cells only.
    if (state.hidden.has(y)) continue;
    for (let x = box.x1; x <= box.x2; x += 1) {
      const deviceId = state.ids[y];
      const column = state.view.columns[x];
      const next = value(x, y, box);
      if (deviceId && column && !column.readOnly && next !== null && !seen.has(`${x},${y}`)) {
        seen.add(`${x},${y}`);
        edits.push({ deviceId, key: column.key, value: next });
      }
    }
  }
  return edits;
}

/**
 * The right-click menu's Copy, Paste and Clear: they act on the cells picked
 * when the menu opened. A click on the menu lands outside the grid, and the
 * engine drops its pick on such a click (control sweep 2: Clear and Copy did nothing).
 */
function menuTarget(state: Live): GridKeyTarget {
  const target = keyTarget(state);
  const box = selectionOf(state);
  const repick = (): void => {
    if (box) state.sheet.updateSelectionFromCoords(box.x1, box.y1, box.x2, box.y2);
  };
  return {
    ...target,
    copyText: () => (repick(), target.copied?.(), target.copyText()),
    clear: () => (repick(), target.clear()),
    paste: (text) => (repick(), target.paste(text)),
    openList: () => (repick(), target.openList?.() ?? false),
  };
}

/**
 * A copied block pasted over a bigger pick fills it, repeated, when the pick
 * is a whole number of blocks each way: one copied cell fills every picked
 * cell, as in Excel. Otherwise the block lands once at the pick's corner.
 */
function tilePaste(text: string, box: Box): { text: string; rows: number; cols: number } {
  const block = splitClipboardBlock(text);
  const rows = block.length, cols = Math.max(0, ...block.map((row) => row.length));
  const height = box.y2 - box.y1 + 1, width = box.x2 - box.x1 + 1;
  if (rows === 0 || cols === 0 || height % rows !== 0 || width % cols !== 0 || (height === rows && width === cols)) return { text, rows, cols };
  const tiled = Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => block[y % rows]?.[x % cols] ?? ""));
  return { text: toTsv(tiled, "\r\n"), rows: height, cols: width };
}

/**
 * Excel's "Pick From Drop-down List" (Alt+Down on a cell with no list of its
 * own): the entries already in the column, each once, A to Z, under the cell.
 * Picking one writes it, one undo step; Esc leaves the cell as it was
 * (Microsoft, "Automatically complete or fill data in worksheet cells" and
 * "Keyboard shortcuts in Excel"). A cell Plot fills from the plan has none.
 */
function pickFromColumn(state: Live, at: Cell): boolean {
  const column = state.view.columns[at.x];
  const id = state.ids[at.y];
  const td = cellAt(state, at.x, at.y);
  if (!column || !id || !td || column.readOnly || state.view.locked?.has(`${id}:${column.key}`)) return false;
  const own = String(state.sheet.getValueFromCoords(at.x, at.y) ?? "");
  const seen = new Set<string>();
  for (let y = 0; y < state.ids.length; y += 1) {
    const value = String(state.sheet.getValueFromCoords(at.x, y) ?? "").trim();
    if (value) seen.add(value);
  }
  const entries = [...seen].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
  if (entries.length === 0) return false;
  const rows: Row[] = entries.map((value, index) => ({
    kind: "item",
    id: `pick-${index}`,
    label: value,
    run: () => {
      place(state, { x1: at.x, y1: at.y, x2: at.x, y2: at.y }, null);
      jspreadsheet.current = state.sheet;
      if (value !== own) state.handlers.onEdits(state.kind, [{ deviceId: id, key: column.key, value }]);
      focusSinkSoon();
    },
  }));
  const box = td.getBoundingClientRect();
  openMenuAt(box.left, box.bottom, rows, false);
  keysBackOnClose(state);
  // The list opens on the cell's own entry, as Excel's does.
  const now = entries.indexOf(own.trim());
  if (now > 0) window.document.querySelectorAll<HTMLElement>(".canvas-menu .menu-item")[now]?.focus({ preventScroll: true });
  return true;
}

/**
 * When a menu the grid opened goes (Esc, or a row that leaves the keys
 * nowhere), the grid takes the keys back with its pick, as Excel's cell does
 * after its right-click menu. A click elsewhere that let go of the grid, or a
 * row that sent the keys on (Show on plan), keeps its own.
 */
function keysBackOnClose(state: Live): void {
  const menu = window.document.querySelector(".canvas-menu");
  const parent = menu?.parentNode;
  if (!menu || !parent) return;
  const watch = new MutationObserver(() => {
    if (menu.isConnected) return;
    watch.disconnect();
    const active = window.document.activeElement;
    if (!state.host.isConnected || (active && active !== window.document.body) || !selectionOf(state) || editorOf(state)) return;
    jspreadsheet.current = state.sheet;
    state.sink.focus({ preventScroll: true });
  });
  watch.observe(parent, { childList: true });
}

function keyTarget(state: Live): GridKeyTarget {
  const cell = (x: number, y: number): string => String(state.sheet.getValueFromCoords(x, y) ?? "");
  return {
    host: state.host,
    sink: state.sink,
    editing: () => Boolean((state.sheet as unknown as { edition?: unknown }).edition),
    active: () => jspreadsheet.current === state.sheet,
    release: () => {
      dropOthers(state);
      setStatusFigures(state.host, "sc-sum-tag", null);
      dropFillOptions();
      if (jspreadsheet.current === state.sheet) {
        const box = selectionOf(state);
        letGo = box ? { sheet: state.sheet, box } : null;
        state.sheet.resetSelection();
        jspreadsheet.current = null;
      }
    },
    undo: () => state.handlers.onUndo(),
    redo: () => state.handlers.onRedo(),
    copyText: () => {
      const boxes = boxesOf(state);
      if (boxes.length === 0) {
        return null;
      }
      const rows = copyBlock(visibleRuns(state, boxes), cell);
      if (!rows) {
        state.handlers.onError(MULTIPLE);
        return null;
      }
      // Excel's clipboard text: tabs between cells, CRLF between rows, quotes where needed.
      return toTsv(rows, "\r\n");
    },
    clear: () => state.handlers.onEdits(state.kind, editsOver(state, () => "")),
    copied: () => {
      state.copied = boxesOf(state);
      paintCopied(state);
    },
    // Excel's Fill Down and Fill Right: each picked range fills from its own top
    // row (left column); a range one row (column) deep takes the row above (the
    // column to the left), as Excel's Ctrl+D and Ctrl+R do.
    fillDown: () => {
      const edits = editsOver(state, (x, y, box) => (box.y2 > box.y1 ? (y === box.y1 ? null : cell(x, box.y1)) : y > 0 ? cell(x, y - 1) : null));
      if (edits.length > 0) state.handlers.onEdits(state.kind, edits);
    },
    fillRight: () => {
      const edits = editsOver(state, (x, y, box) => (box.x2 > box.x1 ? (x === box.x1 ? null : cell(box.x1, y)) : x > 0 ? cell(x - 1, y) : null));
      if (edits.length > 0) state.handlers.onEdits(state.kind, edits);
    },
    openList: () => {
      const raw = state.sheet.getSelection() as unknown;
      if (!Array.isArray(raw) || typeof raw[0] !== "number" || typeof raw[1] !== "number" || raw[0] < 0 || raw[1] < 0) return false;
      const columns = (state.sheet as unknown as { options?: { columns?: readonly { type?: string }[] } }).options?.columns;
      if (columns?.[raw[0]]?.type !== "dropdown") return pickFromColumn(state, { x: raw[0], y: raw[1] });
      openAt(state, { x: raw[0], y: raw[1] }, false);
      return true;
    },
    box: () => selectionOf(state),
    hiddenRow: (y) => state.hidden.has(y),
    holdRanges: (keep) => {
      const box = selectionOf(state);
      if (keep && box) {
        state.others = [...state.others, box];
        paintOthers(state);
      }
      state.adding = true;
      window.setTimeout(() => (state.adding = false), 0);
    },
    size: () => ({ cols: state.view.columns.length, rows: state.ids.length }),
    pick: (x1, y1, x2, y2) => state.sheet.updateSelectionFromCoords(x1, y1, x2, y2),
    ends: () => {
      const raw = state.sheet.getSelection() as unknown;
      if (!Array.isArray(raw) || raw.length < 4 || raw.some((item) => typeof item !== "number" || item < 0)) return null;
      const [x1, y1, x2, y2] = raw as number[];
      return { x1: x1!, y1: y1!, x2: x2!, y2: y2! };
    },
    filled: (x, y) => cell(x, y).trim() !== "",
    paste: (text) => {
      const box = selectionOf(state);
      if (!box) {
        return;
      }
      if (state.others.length > 0) {
        // One copied cell goes into every picked cell; a block has no one place to land.
        const block = splitClipboardBlock(text);
        if (block.length === 1 && block[0]?.length === 1) {
          const value = block[0][0] ?? "";
          state.handlers.onEdits(state.kind, editsOver(state, () => value));
        } else {
          state.handlers.onError(MULTIPLE);
        }
        return;
      }
      try {
        const { text: tiled, rows, cols } = tilePaste(text, box);
        const plan = planGridPaste({ view: { ...state.view, ids: state.ids, cells: state.sheet.getData().map((row) => row.map((value) => String(value ?? ""))) }, text: tiled, anchor: { row: box.y1, col: box.x1 } });
        // Excel leaves the pasted cells picked.
        const size = { x2: Math.min(state.view.columns.length - 1, box.x1 + cols - 1), y2: Math.min(state.ids.length - 1, box.y1 + rows - 1) };
        if (rows > 0 && cols > 0 && !plan.header) place(state, { x1: box.x1, y1: box.y1, ...size }, null);
        state.handlers.onPaste(state.kind, plan);
      } catch (error) {
        state.handlers.onError(error instanceof Error ? error.message : "Plot can't paste those cells");
      }
    },
  };
}

/**
 * One click on a header's sort arrow sorts, the way Survey's ledger and
 * Excel's filter button do; a second click flips it (workflow audit 16). The
 * rest of the header still selects the column.
 */
function installSortClick(host: HTMLElement, sheet: jss.WorksheetInstance): void {
  markHeaderZones(host);
  host.addEventListener("mousedown", (event) => {
    const cell = event.target instanceof Element ? event.target.closest<HTMLElement>("thead td[data-x]") : null;
    if (!cell) return;
    const box = cell.getBoundingClientRect();
    // The last 6 px are the column's boundary: the engine resizes there (Excel's drag to widen).
    if (event.clientX < box.right - 24 || event.clientX > box.right - RESIZE_EDGE) return;
    event.preventDefault();
    event.stopPropagation();
    const col = Number(cell.dataset.x);
    const owner = live && live.sheet === sheet ? live : [...paneGrids].find((grid) => grid.sheet === sheet);
    // With Filter on the arrow is Excel's filter button: its list sorts too.
    if (owner?.filterOn) {
      openColumnFilter(owner, col, cell);
      return;
    }
    const held = live?.sort ?? null;
    const current = held === null ? null : "col" in held ? held : (held[0] ?? null);
    sheet.orderBy(col, current && current.col === col && current.dir === 0 ? 1 : 0);
  }, true);
}

/**
 * Which part of a header the pointer is over: the sort arrow (a button: the hand) or the right edge (drag to
 * widen: col-resize), so the cursor says it before the press (tester C#21). The engine only set col-resize
 * while its grid had the keys, and the arrow showed the plain arrow.
 */
function markHeaderZones(host: HTMLElement): void {
  let marked: HTMLElement | null = null;
  const clear = (): void => {
    marked?.classList.remove("is-sort-zone", "is-edge-zone");
    marked = null;
  };
  host.addEventListener("mousemove", (event) => {
    const cell = event.target instanceof Element ? event.target.closest<HTMLElement>("thead td[data-x]") : null;
    if (cell !== marked) clear();
    if (!cell) return;
    // Held down, the zone stays as it was: a press on the arrow keeps its press look, a resize keeps its cursor.
    if (event.buttons !== 0 && marked) return;
    const box = cell.getBoundingClientRect();
    const edge = event.clientX > box.right - RESIZE_EDGE;
    const sort = !edge && event.clientX >= box.right - 24;
    cell.classList.toggle("is-edge-zone", edge);
    cell.classList.toggle("is-sort-zone", sort);
    marked = cell;
  });
  host.addEventListener("mouseleave", clear);
}

/** Scroll the open grid to a Device's row and wash it, from outside (Find). */
export function linkScheduleRow(deviceId: string | null): void {
  if (live && live.host.isConnected) {
    link(live, deviceId);
  }
}

/** The cells the grid held when a press outside let them go, for `focusScheduleGrid` to bring back. */
/** The cells last held in the table, however they were let go. */
let lastHeld: { sheet: jss.WorksheetInstance; box: { x1: number; y1: number; x2: number; y2: number } } | null = null;
let letGo: { sheet: jss.WorksheetInstance; box: { x1: number; y1: number; x2: number; y2: number } } | null = null;

/**
 * A table opened from its list: the grid takes the keys on its first cell, so an arrow or a typed word
 * works at once, as in the sheet Excel opens to. The keys were left on nothing (the list's button went
 * with the repaint) and the arrows did nothing until he clicked a cell. No Device is picked for it.
 * False while the grid is not up yet.
 */
export function focusScheduleGrid(): boolean {
  const state = live;
  if (!state || !state.host.isConnected) return false;
  if (window.matchMedia?.("(pointer: coarse)").matches) return true;
  jspreadsheet.current = state.sheet;
  if (!selectionOf(state) && state.ids.length > 0) {
    // A press on one of the table's own buttons let the cells go: they come back as they were.
    // The engine lets the cells go by itself on a press it hears first, and then nothing was kept: the
    // table came back on its first row, and the next arrow moved from there (seen as a test that
    // missed one run in five).
    const kept = letGo ?? lastHeld;
    const was = kept && kept.sheet === state.sheet && kept.box.y2 < state.ids.length ? kept.box : null;
    const x = keyColumnIndex(state.view);
    place(state, was ?? { x1: x, y1: 0, x2: x, y2: 0 }, null);
  }
  letGo = null;
  state.sink.focus({ preventScroll: true });
  return true;
}
armed.focusGrid = focusScheduleGrid;

/**
 * A double-click on a row of a printed table opens the grid with that row
 * picked: its first cell is the active cell and the grid has the keys, so an
 * arrow, Enter or a typed word works at once, as in the sheet Excel opens to
 * (interaction-rules.md, Schedules: "opens the grid with that row picked").
 */
export function pickScheduleRow(deviceId: string): void {
  const state = live;
  if (!state || !state.host.isConnected) return;
  link(state, deviceId);
  const y = state.ids.findIndex((_, at) => deviceOfRow(state, at) === deviceId);
  if (y < 0) return;
  const x = keyColumnIndex(state.view);
  place(state, { x1: x, y1: y, x2: x, y2: y }, null);
  state.picked = deviceId;
  jspreadsheet.current = state.sheet;
  if (!window.matchMedia?.("(pointer: coarse)").matches) state.sink.focus({ preventScroll: true });
}

/** Grids in split view panes (mountPaneGrid), beside the strip's `live`. */
const paneGrids = new Set<Live>();

function focusSink(): void {
  // The grid the engine has picked takes the keys: the strip's or a pane's.
  const state = live && jspreadsheet.current === live.sheet ? live : ([...paneGrids].find((grid) => jspreadsheet.current === grid.sheet) ?? live);
  if (!state || !state.host.isConnected || state.sink === window.document.activeElement) {
    return;
  }
  if (window.matchMedia?.("(pointer: coarse)").matches) {
    return;
  }
  // The grid's own boxes (Find and Replace, a filter list) keep the keys while they are open.
  if (window.document.activeElement?.closest("[data-grid-find], [data-grid-filter-menu], [data-grid-note]")) {
    return;
  }
  const editing = (state.sheet as unknown as { edition?: unknown }).edition;
  if (!editing && jspreadsheet.current === state.sheet) {
    state.sink.focus({ preventScroll: true });
  }
}

/** After an edit closes, once the engine has finished moving the selection. */
function focusSinkSoon(): void {
  window.setTimeout(focusSink, 0);
}

/**
 * A press on a cell must not hand focus to the page: the sink takes it at
 * once, so a key typed straight after the click reaches the grid, not the
 * desk's type-anywhere command line.
 */
function holdFocus(host: HTMLElement): void {
  host.addEventListener("mousedown", (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
      return;
    }
    event.preventDefault();
  });
}

function destroy(): void {
  if (!live) {
    return;
  }
  dropGrid(live);
  live = null;
}

function dropGrid(state: Live): void {
  const edition = (state.sheet as unknown as { edition?: unknown[] }).edition;
  if (edition) state.sheet.closeEditor(edition[0] as HTMLTableCellElement, false);
  releaseGridKeys(state.host);
  state.later.stop();
  if (lastHeld?.sheet === state.sheet) lastHeld = null;
  if (letGo?.sheet === state.sheet) letGo = null;
  if (jspreadsheet.current === state.sheet) {
    jspreadsheet.current = null;
  }
  jspreadsheet.destroy(state.host as unknown as jss.JspreadsheetInstanceElement, false);
  state.host.remove();
}

/** Lift the grid out before Plot repaints, remembering whether it had focus. */
/** A patch paint kept the card: bring its rows up to date with the Devices. */
/** True while Undo or Redo puts a width back: that is no new step. */
let replayingWidths = false;

/** Put columns of the open grid at these widths, for Undo and Redo of a resize. False with no such grid. */
export function setScheduleColumnWidths(kind: OpenScheduleKind, columns: readonly number[], widths: readonly number[]): boolean {
  if (!live || !live.host.isConnected || live.kind !== kind) return false;
  replayingWidths = true;
  try {
    columns.forEach((column, at) => {
      if (column < live!.view.columns.length && widths[at]! > 0) live!.sheet.setWidth(column, widths[at]!);
    });
  } finally {
    replayingWidths = false;
  }
  return true;
}

/** The table as this tab may use it: read-only, no cell takes typing, and each one says why on hover. */
function shownView(document: PlotDocument, kind: OpenScheduleKind): GridView {
  const view = gridViewOf(document, kind);
  if (!isReadOnlyTab()) return view;
  // With no list to pick from, a Type's cell would show its short code: it reads the name the list shows.
  const at = view.columns.findIndex((column) => column.key === "type");
  const names = new Map(typeSource(document, kind).flatMap((item) => (typeof item === "object" ? [[String(item.id), String(item.name)] as const] : [])));
  const cells = at < 0 || view.columns[at]?.readOnly ? view.cells : view.cells.map((row) => row.map((cell, index) => (index === at ? names.get(cell) ?? cell : cell)));
  return { ...view, cells, lookOnly: true, columns: view.columns.map((column) => ({ ...column, readOnly: true, why: readOnlyWhy() })) };
}

export function refreshScheduleGrid(document: PlotDocument): void {
  if (waiting && waiting.kind === document.scheduleView) waiting = { ...waiting, document };
  if (live && live.host.isConnected && document.scheduleView === live.kind) {
    const view = shownView(document, live.kind);
    if (shapeOf(live.view) !== shapeOf(view)) {
      const spot = window.document.createComment("grid");
      const handlers = live.handlers;
      live.host.replaceWith(spot);
      destroy();
      live = create({ document, kind: document.scheduleView, view, handlers });
      live.host.dataset.paintKept = "inside";
      spot.replaceWith(live.host);
    }
    sync(live, view);
    link(live, selectedDeviceIds(document.selection));
  }
}

export function stashScheduleGrid(): void {
  if (!live) {
    return;
  }
  live.focused = live.host.contains(window.document.activeElement);
  live.host.remove();
}

/**
 * Put the grid into the Schedule card's slot and bring its rows up to date
 * with the Devices. No slot means the card is closed: the grid is dropped.
 */
type MenuLike = { title: string; onclick?: () => void; shortcut?: string; type?: string; disabled?: boolean };

/** The menu items that only look: they sort, filter, hide a column on this computer, copy or find. */
const GRID_LOOKS = /^(Filter|Turn off Filter|Clear Filter|Reapply|Custom Sort|Sort |Show |Hide |Copy)/;

/** The grid's menu items as canvas menu rows: same words, same keys, Plot's dress. */
function menuRows(items: readonly MenuLike[]): Row[] {
  const why = isReadOnlyTab() ? readOnlyWhy() : null;
  const rows = plainRows(items);
  return why === null ? rows : rows.map((row) => (row.kind === "item" && !row.off && !GRID_LOOKS.test(row.label) ? { ...row, off: true, why } : row));
}

function plainRows(items: readonly MenuLike[]): Row[] {
  return items.map((entry, index): Row =>
    entry.type === "line" || entry.type === "divisor"
      ? { kind: "rule" }
      : { kind: "item", id: `grid-${index}`, label: entry.title, ...(entry.shortcut ? { key: entry.shortcut } : {}), off: Boolean(entry.disabled) || !entry.onclick, run: () => entry.onclick?.() },
  );
}

/**
 * While a Schedule cell has the keys, the root carries `is-grid-keys` and the
 * plan grays its found Device (draw.css). This was `body:has(.sc-grid-sink:focus)`,
 * which made every DOM change on the page restyle every picked Device: 1,800
 * elements a frame in a 500-Device drag (critique 5, finding 3).
 */
function syncGridKeys(): void {
  const on = window.document.activeElement?.classList.contains("sc-grid-sink") ?? false;
  window.document.documentElement.classList.toggle("is-grid-keys", on);
}

let gridKeysBound = false;

function bindGridKeysClass(): void {
  if (gridKeysBound) return;
  gridKeysBound = true;
  window.document.addEventListener("focusin", syncGridKeys);
  window.document.addEventListener("focusout", () => queueMicrotask(syncGridKeys));
}

type GridMount = {
  slot: HTMLElement | null;
  document: PlotDocument | null;
  kind: OpenScheduleKind | null;
  handlers: GridHandlers;
};

/** The last mount asked for while the engine is on its way: it goes in when the engine is here, if its card still stands. */
let waiting: GridMount | null = null;

export function mountScheduleGrid(input: GridMount): void {
  bindGridKeysClass();
  if (!gridEngineReady()) {
    waiting = input.slot && input.kind && input.document ? input : null;
    if (!waiting) return;
    const slot = waiting.slot!;
    slot.setAttribute("aria-busy", "true");
    void loadGridEngine().then((ready) => {
      const asked = waiting;
      if (!asked?.slot?.isConnected) return;
      waiting = null;
      if (ready) mountScheduleGrid(asked);
      else asked.slot.innerHTML = `<p class="empty-note">${GRID_NOT_LOADED}</p>`;
    });
    return;
  }
  if (!input.slot || !input.kind || !input.document) {
    destroy();
    syncGridKeys();
    return;
  }
  const view = shownView(input.document, input.kind);
  if (live && live.kind !== input.kind) destroy();
  // A custom table's columns change under it (renamed, added, named by a paste): the engine takes new columns only when made again.
  if (!live || shapeOf(live.view) !== shapeOf(view)) {
    destroy();
    live = create({ document: input.document, kind: input.kind, view, handlers: input.handlers });
  }
  live.handlers = input.handlers;
  // It stands where the paint's empty slot was, so the paint counts it and skips its inside.
  live.host.dataset.paintKept = "inside";
  input.slot.replaceWith(live.host);
  sync(live, view);
  link(live, selectedDeviceIds(input.document.selection));
  if (live.focused) {
    live.sink.focus({ preventScroll: true });
  }
  syncGridKeys();
}

/** A table in a split view pane: its own grid, beside the strip's. */
export type PaneGrid = {
  readonly kind: OpenScheduleKind;
  readonly host: HTMLElement;
  refresh(document: PlotDocument): void;
  destroy(): void;
};

/**
 * A second Jspreadsheet grid for a split view pane (docs/ui/split-view/DESIGN.md).
 * Same columns, keys, sort, paste and Plot actions as the strip's grid; it
 * lives as long as its pane, so the strip's single grid is never disturbed.
 */
export function mountPaneGrid(input: { slot: HTMLElement; document: PlotDocument; kind: OpenScheduleKind; handlers: GridHandlers }): PaneGrid {
  bindGridKeysClass();
  const view = shownView(input.document, input.kind);
  let state = create({ document: input.document, kind: input.kind, view, handlers: input.handlers });
  paneGrids.add(state);
  input.slot.replaceChildren(state.host);
  sync(state, view);
  link(state, selectedDeviceIds(input.document.selection));
  // The strip's grid takes the keys through `focusSink`; a pane's grid takes them here.
  const takeKeys = (): void => {
    claimGridKeys(keyTarget(state));
    window.setTimeout(() => {
      const editing = (state.sheet as unknown as { edition?: unknown }).edition;
      if (!editing && jspreadsheet.current === state.sheet && state.host.isConnected && !window.matchMedia?.("(pointer: coarse)").matches) {
        state.sink.focus({ preventScroll: true });
      }
    }, 0);
  };
  state.host.addEventListener("mouseup", takeKeys);
  const drop = (old: Live): void => {
    paneGrids.delete(old);
    dropGrid(old);
  };
  return {
    kind: input.kind,
    get host() {
      return state.host;
    },
    refresh(document) {
      if (!state.host.isConnected) return;
      const next = shownView(document, state.kind);
      if (shapeOf(state.view) !== shapeOf(next)) {
        // New columns: a fresh grid in the same place (a custom table, slice 17).
        const old = state;
        state = create({ document, kind: old.kind, view: next, handlers: old.handlers });
        paneGrids.add(state);
        old.host.replaceWith(state.host);
        drop(old);
        state.host.addEventListener("mouseup", takeKeys);
      }
      sync(state, next);
      link(state, selectedDeviceIds(document.selection));
    },
    destroy() {
      paneGrids.delete(state);
      dropGrid(state);
    },
  };
}

/** The rows copied whole in this grid (every column, real rows only), top to bottom; none when the copy is part of a row. */
function copiedRows(state: Live): number[] {
  const boxes = state.copied ?? [];
  const cols = state.view.columns.length;
  const last = state.view.customTable?.rows.length ?? 0;
  if (boxes.length === 0 || !boxes.every((box) => box.x1 === 0 && box.x2 >= cols - 1)) return [];
  const ys = new Set<number>();
  for (const box of boxes) for (let y = box.y1; y <= box.y2; y += 1) {
    const row = customRowIndex(state.ids[y] ?? "");
    if (!state.hidden.has(y) && row !== null && row < last) ys.add(y);
  }
  return [...ys].sort((a, b) => a - b);
}

/** The picked rows that show (a filter's hidden rows stay), top to bottom, as grid indices. */
function pickedRows(state: Live): number[] {
  const ys = new Set<number>();
  for (const box of boxesOf(state)) for (let y = box.y1; y <= box.y2; y += 1) if (!state.hidden.has(y)) ys.add(y);
  return [...ys].sort((a, b) => a - b);
}

/**
 * Excel's Ctrl+Minus and Ctrl+Shift+Plus on whole rows (or whole columns, in a custom table): take the picked rows
 * out, or put as many blank rows in above them. Only a table whose rows are
 * his own takes them: a custom table, and the Bill of Materials' Other Items
 * (which grow at their blank row, so they take no Insert). A Device's row
 * says where to add or delete it instead.
 */
function rowsByKey(state: Live, insert: boolean): void {
  const ys = pickedRows(state);
  if (isCustomKind(state.kind)) {
    const table = customIdOf(state.kind);
    const title = state.view.customTable?.title ?? "your table";
    const found = state.view.customTable;
    const boxes = boxesOf(state);
    const whole = boxes.length > 0 && boxes.every((box) => box.y1 === 0 && box.y2 >= state.ids.length - 1);
    if (whole && found) {
      // Whole columns picked (Ctrl+Space): Excel takes the columns out, or puts as many in to their left.
      const xs = [...new Set(boxes.flatMap((box) => Array.from({ length: box.x2 - box.x1 + 1 }, (_, i) => box.x1 + i)))].sort((a, b) => a - b);
      const keys = xs.map((x) => state.view.customKeys?.[x]).filter((key): key is string => Boolean(key));
      if (keys.length === 0) return;
      let columns = [...found.columns];
      if (insert) {
        const at = columns.findIndex((column) => column.key === keys[0]);
        const added: CustomColumn[] = [];
        for (let n = 0; n < keys.length; n += 1) {
          const header = newColumnName([...columns, ...added]);
          added.push({ key: nextColumnKey([...columns, ...added]), header, weight: 1 });
        }
        columns.splice(at, 0, ...added);
      } else {
        columns = columns.filter((column) => !keys.includes(column.key));
        if (columns.length === 0) {
          state.handlers.onError("A table keeps at least one column.");
          return;
        }
      }
      const n = keys.length === 1 ? "a column" : `${keys.length} columns`;
      state.handlers.onTableActions?.(state.kind, [{ type: "editCustomTable", table, columns, what: insert ? `Put ${n} in ${title}` : `Take ${n} out of ${title}` }]);
      return;
    }
    const last = state.view.customTable?.rows.length ?? 0;
    const rows = [...new Set(ys.map((y) => customRowIndex(state.ids[y] ?? "")).filter((row): row is number => row !== null))];
    if (insert) {
      const first = rows[0];
      if (first === undefined || first >= last) return;
      // Whole rows copied (they wear the moving border): Excel's Insert Copied Cells puts them in above.
      const copied = copiedRows(state);
      if (copied.length > 0) {
        const keys = state.view.customKeys ?? [];
        const valuesOf = (y: number): readonly string[] => state.view.cells[state.view.ids.indexOf(state.ids[y] ?? "")] ?? [];
        const cells = copied.flatMap((y, at) => keys.map((col, x) => ({ row: first + at, col, value: valuesOf(y)[x] ?? "" })).filter((cell) => cell.value !== ""));
        state.handlers.onTableActions?.(state.kind, [{ type: "editCustomTable", table, insertRows: { at: first, count: copied.length }, cells, what: `Insert ${copied.length === 1 ? "a copied row" : `${copied.length} copied rows`} in ${title}` }]);
        dropCopied(state);
        return;
      }
      state.handlers.onTableActions?.(state.kind, [{ type: "editCustomTable", table, insertRows: { at: first, count: rows.length }, what: `Put ${rows.length === 1 ? "a row" : `${rows.length} rows`} in ${title}` }]);
      return;
    }
    const real = rows.filter((row) => row < last);
    if (real.length === 0) return;
    state.handlers.onTableActions?.(state.kind, [{ type: "editCustomTable", table, deleteRows: real, what: `Take ${real.length === 1 ? "a row" : `${real.length} rows`} out of ${title}` }]);
    return;
  }
  if (state.kind === "bom") {
    const ids = ys.map((y) => state.ids[y] ?? "").filter((id) => id.startsWith(BOM_ITEM_ROW) && id !== `${BOM_ITEM_ROW}new`).map((id) => id.slice(BOM_ITEM_ROW.length));
    if (insert) state.handlers.onError("Type a new item in the blank Other Items row at the foot.");
    else if (ids.length === 0) state.handlers.onError("Plot counts these rows from the plan, the Typicals and the cables. Only Other Items rows come out here.");
    else state.handlers.onTableActions?.(state.kind, [{ type: "deleteBomItems", ids }]);
    return;
  }
  state.handlers.onError(insert ? "Each row here is a Block: add one on the plan." : "Each row here is a Block: delete it on the plan.");
}

/** The table rows a right-click acts on: every picked row when the click is inside the pick, else the row clicked. */
function customRowsAt(state: Live, y: number): number[] {
  const picked = (state.sheet.getSelectedRows?.() ?? []).map((at) => customRowIndex(state.ids[at] ?? "")).filter((at): at is number => at !== null);
  const clicked = customRowIndex(state.ids[y] ?? "");
  if (clicked === null) return [];
  return picked.includes(clicked) ? [...new Set(picked)].sort((a, b) => a - b) : [clicked];
}

/** The loose items a right-click on row y acts on: every picked one when the click is inside the pick, else that row's. */
function bomItemsAt(state: Live, y: number): string[] {
  const of = (at: number): string | null => {
    const id = state.ids[at] ?? "";
    return id.startsWith(BOM_ITEM_ROW) && id !== `${BOM_ITEM_ROW}new` ? id.slice(BOM_ITEM_ROW.length) : null;
  };
  const picked = pickedRows(state);
  const rows = picked.includes(y) ? picked : [y];
  return [...new Set(rows.map(of).filter((id): id is string => id !== null))];
}

/** "Put a row in above", "Take this row out": a custom table's own row verbs. */
function customRowItems(state: Live, rows: readonly number[]): MenuLike[] {
  const table = customIdOf(state.kind);
  const title = state.view.customTable?.title ?? "your table";
  const last = state.view.customTable?.rows.length ?? 0;
  const real = rows.filter((row) => row < last);
  const send = (action: GridEditAction): void => state.handlers.onTableActions?.(state.kind, [action]);
  const first = rows[0];
  const items: MenuLike[] = [];
  const count = Math.max(1, rows.length);
  const copies = copiedRows(state).length;
  if (first !== undefined && first < last && copies > 0) items.push({ title: copies === 1 ? "Insert the copied row above" : `Insert the ${copies} copied rows above`, shortcut: keyText("grid-insert-rows"), onclick: () => rowsByKey(state, true) });
  else if (first !== undefined && first < last) items.push({ title: count === 1 ? "Put a row in above" : `Put ${count} rows in above`, shortcut: keyText("grid-insert-rows"), onclick: () => send({ type: "editCustomTable", table, insertRows: { at: first, count }, what: `Put ${count === 1 ? "a row" : `${count} rows`} in ${title}` }) });
  if (real.length > 0) {
    const words = real.length === 1 ? "Take this row out" : `Take these ${real.length} rows out`;
    items.push({ title: words, shortcut: keyText("grid-delete-rows"), onclick: () => send({ type: "editCustomTable", table, deleteRows: real, what: `Take ${real.length === 1 ? "a row" : `${real.length} rows`} out of ${title}` }) });
  }
  if (last > 1) items.push({ title: "Remove Duplicates...", onclick: () => openDupesBox(state) });
  if (items.length > 0) items.push({ type: "line", title: "" });
  return items;
}

/**
 * Remove Duplicates over the picked rows, or the whole table when the pick
 * is one row, as Excel takes a range or the table round the active cell.
 */
function openDupesBox(state: Live): void {
  const found = state.view.customTable;
  if (!found) return;
  const box = selectionOf(state);
  const picked = pickedRows(state).map((y) => customRowIndex(state.ids[y] ?? "")).filter((row): row is number => row !== null && row < found.rows.length);
  const range = picked.length > 1 ? [...new Set(picked)].sort((a, b) => a - b) : found.rows.map((_, at) => at);
  const back = (): void => {
    if (state.host.isConnected) jspreadsheet.current = state.sheet;
    if (box && !selectionOf(state)) place(state, box, null);
    window.setTimeout(() => {
      if (state.host.isConnected && selectionOf(state)) state.sink.focus({ preventScroll: true });
    }, 0);
  };
  askRemoveDuplicates(
    found.columns.map((column) => column.header),
    (cols) => {
      const gone = duplicateRows(range.map((row) => found.rows[row] ?? []), cols).map((at) => range[at]!);
      // Excel's reply rides the step's own note ("... remain. Ctrl+Z takes it back."), which would cover a second one.
      const words = duplicatesWords(gone.length, range.length - gone.length);
      if (gone.length > 0) state.handlers.onTableActions?.(state.kind, [{ type: "editCustomTable", table: found.id, deleteRows: gone, what: words.replace(/\.$/, "") }]);
      else state.handlers.onError(words);
      back();
    },
    back,
  );
}

/** What the engine fixes when a grid is made: its columns' keys and names. */
function shapeOf(view: GridView): string {
  return `${view.lookOnly === true}\u0002${view.columns.map((column) => `${column.key}\u0001${column.title}`).join("\u0002")}`;
}
