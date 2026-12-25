import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { findSheet } from "../document/sheet.ts";
import type { PageGo } from "../document/page-sources.ts";
import { setScheduleOf, type SetScheduleKind } from "../document/set-schedules/index.ts";
import { printedTableOf, setScheduleBlocks } from "../document/set-schedules/sheets.ts";
import { PAGE_PAD_IN } from "../document/set-schedules/layout.ts";
import type { SetColumn } from "../document/set-schedules/table.ts";
import { rowKeys } from "../document/tables/spec.ts";
import { BOM_ITEM_ROW } from "../document/set-schedules/bom.ts";
import { deviceTypical } from "../document/view-cone-resolve.ts";
import { typicalCode } from "../document/typicals.ts";
import { cellKindOf, gridViewOf, type GridColumnKey } from "./schedule-grid-map.ts";
import type { FieldKind } from "../shell/field-kinds.ts";
import { CAMERA_PRINT_WHY } from "../document/tables/camera.ts";
import type { OpenScheduleKind } from "../document/schedule.ts";
import { drawnPrintedRows } from "./schedule-drawn.ts";

/**
 * A cell of a printed schedule, found under the pointer (Isaiah, 2026-11-16:
 * "why can't I just double-click into that table and edit it inline?"). The
 * Page draws the very rows the grid shows (set-schedules/); this file finds
 * which printed cell sits where, and what typing in it does, through the
 * grid's own column mapping (schedule-grid-map.ts), never a second one.
 */

/** One printed row on this Sheet: where it sits, in Viewport inches, and the grid row it is. */
export type PrintedRow = {
  /** The grid the row is; blank for a drawn table no grid holds (an H Page's Power Budget). */
  readonly kind: OpenScheduleKind | "";
  /** The grid's row key ("id", "id#2", a Cable Type's id); blank when the row writes nothing (a backbone). */
  readonly rowKey: string;
  readonly deviceIds: readonly string[];
  readonly cells: readonly string[];
  readonly columns: readonly SetColumn[];
  readonly lefts: readonly number[];
  readonly widths: readonly number[];
  readonly y: number;
  readonly h: number;
  readonly typePt: number;
  /** Where the words of a row no grid holds come from. */
  readonly why?: string;
};

/** One printed cell: its row, its column by place, and its box in Viewport inches. */
export type PrintedCell = {
  readonly row: PrintedRow;
  readonly col: number;
  readonly column: SetColumn;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
};

/** The grid row key of every row of a schedule, by the row's Devices (setData's keys, tables/set.ts). */
function keysOf(doc: PlotDocument, kind: SetScheduleKind): Map<readonly string[], string> {
  const flat = setScheduleOf(doc, kind).groups.flatMap((group) => group.rows);
  // The Camera Schedule's grid is the Device grid: a row is its Device's id.
  const keys = kind === "camera" ? flat.map((row) => row.deviceIds[0] ?? "") : rowKeys(flat.map((row) => ({ first: row.deviceIds[0] ?? "" })));
  return new Map(flat.map((row, index) => [row.deviceIds, row.target ?? (row.deviceIds[0] ? keys[index]! : "")] as const));
}

/** Every printed row this Sheet shows: its own schedule's and those that share it, top to bottom, then the tables a G or H Page draws. */
export function printedRows(doc: PlotDocument, sheet: Sheet): PrintedRow[] {
  const out: PrintedRow[] = [];
  for (const block of setScheduleBlocks(doc, sheet)) {
    const { layout, kind } = block;
    const table = printedTableOf(doc, kind);
    const keys = keysOf(doc, kind);
    // The table's lines in print order: a band per heading (when more than one group), then its rows.
    const lines: ({ deviceIds: readonly string[]; cells: readonly string[] } | null)[] = [];
    for (const group of table.groups) {
      if (group.heading && table.groups.length > 1) lines.push(null);
      lines.push(...group.rows);
    }
    const lefts = layout.widths.map((_, index) => PAGE_PAD_IN + layout.widths.slice(0, index).reduce((sum, w) => sum + w, 0));
    const offset = layout.pages.slice(0, block.page).reduce((sum, page) => sum + page.lines.length, 0);
    let y = block.y + layout.top + layout.header.h;
    (layout.pages[block.page]?.lines ?? []).forEach((line, index) => {
      const row = lines[offset + index];
      if (line.kind === "row" && row) {
        out.push({ kind, rowKey: keys.get(row.deviceIds) ?? "", deviceIds: row.deviceIds, cells: row.cells, columns: table.columns, lefts, widths: layout.widths, y, h: line.h, typePt: layout.typePt });
      }
      y += line.h;
    });
  }
  return [...out, ...drawnPrintedRows(doc, sheet)];
}

function cellOf(row: PrintedRow, col: number): PrintedCell | null {
  const column = row.columns[col];
  if (!column) return null;
  return { row, col, column, text: row.cells[col] ?? "", x: row.lefts[col] ?? 0, y: row.y, w: row.widths[col] ?? 0, h: row.h };
}

/** The printed cell under a point in Viewport inches, or null (a title, a header, a band, a gap). */
export function printedCellAt(doc: PlotDocument, sheet: Sheet, x: number, y: number): PrintedCell | null {
  // By its box: an H Page can draw two tables side by side.
  const row = printedRows(doc, sheet).find((one) => y >= one.y && y < one.y + one.h && x >= (one.lefts[0] ?? 0) && x < (one.lefts.at(-1) ?? 0) + (one.widths.at(-1) ?? 0));
  if (!row) return null;
  const col = row.lefts.findIndex((left, index) => x >= left && x < left + (row.widths[index] ?? 0));
  return col < 0 ? null : cellOf(row, col);
}

/** The same cell found again after a repaint: by schedule, row key and column key. */
export function printedCellOf(doc: PlotDocument, sheet: Sheet, kind: OpenScheduleKind | "", rowKey: string, columnKey: string): PrintedCell | null {
  const row = printedRows(doc, sheet).find((one) => one.kind === kind && one.rowKey === rowKey && rowKey);
  if (!row) return null;
  return cellOf(row, row.columns.findIndex((column) => column.key === columnKey));
}

/** What a double-click on a printed cell does. */
export type CellPlan =
  /** Type here: the grid's own cell, by its row key and column key. */
  | { readonly mode: "edit"; readonly kind: OpenScheduleKind; readonly rowKey: string; readonly key: GridColumnKey; readonly value: string; readonly title: string; readonly picks?: readonly string[]; readonly fieldKind: FieldKind | null }
  /** Plot works it out: say from where, and offer to open that. */
  | { readonly mode: "source"; readonly title: string; readonly words: string; readonly go: PageGo | null; readonly button: string }
  /** No cell to land on (a row that writes nothing): the table opens. */
  | { readonly mode: "table" };

/** Where a cell's words come from, said plainly, and the one place to change them. */
function sourceOf(doc: PlotDocument, cell: PrintedCell, why: string | undefined, title: string): CellPlan {
  const device = doc.devices.find((one) => one.id === cell.row.deviceIds[0]);
  const words = why ?? "Plot works this out from the job.";
  // The Bill of Materials counts many Blocks into one row: its table is where its loose items are typed.
  if (cell.row.kind === "bom" || !device) return cell.row.kind ? { mode: "source", title, words, go: { kind: "schedule", schedule: cell.row.kind }, button: "Open the table" } : { mode: "source", title, words, go: null, button: "" };
  const typical = deviceTypical(doc, device);
  if (typical && /\bTypical\b/.test(words)) {
    const code = typicalCode(typical);
    return { mode: "source", title, words: `Plot reads this from Typical ${code}. Change it on the Typical.`, go: { kind: "typical", id: typical.id }, button: `Open Typical ${code}` };
  }
  const placed = device.placement.kind === "placed" && findSheet(doc, device.placement.sheetId);
  return placed
    ? { mode: "source", title, words, go: { kind: "device", id: device.id }, button: `Show ${device.name || "the Block"} on the plan` }
    : { mode: "source", title, words, go: null, button: "" };
}

/** What a double-click on this printed cell does: type in it, or see where it comes from. */
export function cellPlan(doc: PlotDocument, cell: PrintedCell): CellPlan {
  const { row, column } = cell;
  const title = column.header;
  // A drawn table no grid holds (Power Budget, Battery Standby): Plot's words, and where they come from.
  if (!row.kind) return sourceOf(doc, cell, row.why, title);
  if (!row.rowKey) return { mode: "table" };
  const view = gridViewOf(doc, row.kind);
  const col = view.columns.findIndex((one) => one.printKey === column.key);
  const at = view.ids.indexOf(row.rowKey);
  const grid = view.columns[col];
  // N01's own words for its view columns: a heading comes from the cone on the plan, not the Typical.
  const why = (row.kind === "camera" ? CAMERA_PRINT_WHY[column.key] : undefined) ?? grid?.why;
  if (!grid || at < 0) return sourceOf(doc, cell, why, title);
  const how = view.setEdits?.[col];
  const takes = !grid.readOnly && !view.locked?.has(`${row.rowKey}:${grid.key}`) && (!view.setEdits || Boolean(view.targets?.has(row.rowKey)))
    // A counted Bill of Materials row is Plot's; only a loose item's row takes typing.
    && !(how?.kind === "bomItem" && !row.rowKey.startsWith(BOM_ITEM_ROW));
  if (!takes) {
    const locked = !grid.readOnly;
    return sourceOf(doc, cell, locked ? "Plot sets this one for this row." : why, title);
  }
  const picks = how?.kind === "link" ? (how.field === "typical" ? view.typicalSource : view.cableSource) : grid.key === "typical" ? view.typicalSource : grid.key === "cable" ? view.cableSource : undefined;
  return { mode: "edit", kind: row.kind, rowKey: row.rowKey, key: grid.key, value: view.cells[at]?.[col] ?? "", title, fieldKind: cellKindOf(view, col), ...(picks ? { picks: picks.filter(Boolean) } : {}) };
}

/** The next cell in the row that takes typing, left or right of this one, as Tab moves in the grid. */
export function nextEditableCell(doc: PlotDocument, cell: PrintedCell, step: 1 | -1): PrintedCell | null {
  for (let col = cell.col + step; col >= 0 && col < cell.row.columns.length; col += step) {
    const next = cellOf(cell.row, col);
    if (next && cellPlan(doc, next).mode === "edit") return next;
  }
  return null;
}

/** The cell below in the same column, on this Sheet, when it takes typing: Enter moves down, as in the grid. */
export function cellBelow(doc: PlotDocument, sheet: Sheet, cell: PrintedCell): PrintedCell | null {
  const rows = printedRows(doc, sheet);
  const at = rows.findIndex((one) => one.kind === cell.row.kind && one.rowKey === cell.row.rowKey);
  const below = rows[at + 1];
  if (at < 0 || !below || below.kind !== cell.row.kind) return null;
  const next = cellOf(below, below.columns.findIndex((column) => column.key === cell.column.key));
  return next && cellPlan(doc, next).mode === "edit" ? next : null;
}
