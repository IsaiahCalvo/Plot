import type { Sheet } from "../sheet.ts";
import { viewportBoxInches } from "../sheet.ts";
import type { SetTable } from "../set-schedules/table.ts";
import { layoutSchedule, type ScheduleLayout } from "../set-schedules/layout.ts";
import { applyTableView, type TableViews } from "../schedule-placement.ts";
import { plural, type ColumnSpec, type TableData, type TableSpec } from "./spec.ts";
import { clearCovered, parseMerges, type CellMerge } from "./custom-merges.ts";

/**
 * A table he makes himself (BUILD-PLAN slice 17, tables.md "Custom tables"):
 * a list Plot does not model, like owner-furnished equipment, a door
 * hardware set copied from the architect, or a training schedule. It lives on
 * its Sheet (`sheet.customTable`), opens in the same grid, goes to and from
 * Excel, and prints in the schedule style. A long table runs on to the next
 * Sheets, each marked `sheet.customPage` (custom-pages.ts).
 */

export type CustomColumn = { readonly key: string; readonly header: string; readonly weight: number };

export type CustomTable = {
  /** Stable through renumbers: "t1". The grid, Excel and the print views know it as "custom:t1". */
  readonly id: string;
  /** The title band on paper, and the card's name. */
  readonly title: string;
  readonly columns: readonly CustomColumn[];
  /** One list of cells per row, in the columns' order. */
  readonly rows: readonly (readonly string[])[];
  /** Blocks of cells merged into one (custom-merges.ts); absent on a table with none, and on every table from before. */
  readonly merges?: readonly CellMerge[];
};

/** A Sheet that carries on a long table: its second page and on. */
export type CustomPage = { readonly table: string; readonly page: number };

import type { CustomTableKind as CustomKind } from "../schedule.ts";

export const CUSTOM_PREFIX = "custom:";
export type { CustomKind };

/** What a new table starts with: a key column, then room to type. */
export const STARTER_COLUMNS: readonly string[] = ["Item", "Description", "Location", "Notes"];

export function isCustomKind(value: unknown): value is CustomKind {
  return typeof value === "string" && value.startsWith(CUSTOM_PREFIX) && value.length > CUSTOM_PREFIX.length;
}

export function customKind(id: string): CustomKind {
  return `${CUSTOM_PREFIX}${id}`;
}

export function customIdOf(kind: string): string {
  return kind.slice(CUSTOM_PREFIX.length);
}

/** The row key the grid gives row `index` (0-based): "#r0". No Device, so a pick finds nothing on the plan. */
export function customRowKey(index: number): string {
  return `#r${index}`;
}

/** The base copy's key for row `index` (0-based), as Excel's round trip keeps it: "Row 3". */
export function customCopyKey(index: number): string {
  return `Row ${index + 1}`;
}

export function customRowIndex(key: string): number | null {
  const match = /^#r(\d+)$/.exec(key);
  return match ? Number(match[1]) : null;
}

const text = (value: unknown): string => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

/** A saved table; a damaged one reads as absent so the Sheet still opens. */
export function parseCustomTable(value: unknown): CustomTable | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const raw = value as Record<string, unknown>;
  if (typeof raw.id !== "string" || !raw.id || !Array.isArray(raw.columns)) return undefined;
  const seen = new Set<string>();
  const columns: CustomColumn[] = [];
  for (const item of raw.columns) {
    if (typeof item !== "object" || item === null) continue;
    const column = item as Record<string, unknown>;
    const key = text(column.key);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const weight = typeof column.weight === "number" && column.weight > 0 && Number.isFinite(column.weight) ? column.weight : 1;
    columns.push({ key, header: text(column.header), weight });
  }
  const rows = Array.isArray(raw.rows) ? raw.rows.filter(Array.isArray).map((row) => columns.map((_, at) => text((row as unknown[])[at]))) : [];
  const merges = parseMerges(raw.merges, rows.length, columns.length);
  const title = text(raw.title) || "Your table";
  return merges.length > 0 ? { id: raw.id, title, columns, rows: clearCovered(rows, merges), merges } : { id: raw.id, title, columns, rows };
}

export function parseCustomPage(value: unknown): CustomPage | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const raw = value as Record<string, unknown>;
  return typeof raw.table === "string" && raw.table && typeof raw.page === "number" && Number.isInteger(raw.page) && raw.page >= 2 ? { table: raw.table, page: raw.page } : undefined;
}

/** The Sheet fields a PLT reads back; absent on every Sheet from before, which open unchanged. */
export function customSheetFields(raw: Record<string, unknown>): { customTable?: CustomTable; customPage?: CustomPage } {
  const table = parseCustomTable(raw.customTable);
  if (table) return { customTable: table };
  const page = parseCustomPage(raw.customPage);
  return page ? { customPage: page } : {};
}

export function isCustomTableSheet(sheet: Pick<Sheet, "customTable" | "customPage">): boolean {
  return Boolean(sheet.customTable || sheet.customPage);
}

type SectionsLike = { readonly sections: readonly { readonly letter: string; readonly sheets: readonly Sheet[] }[] };

export type CustomHost = SectionsLike & { readonly tableViews?: TableViews };

/** Every custom table in the job, with the Sheet it lives on and its Section, in Sheet order. */
export function customTablesOf(host: SectionsLike): { table: CustomTable; sheet: Sheet; letter: string }[] {
  const out: { table: CustomTable; sheet: Sheet; letter: string }[] = [];
  for (const section of host.sections) for (const sheet of section.sheets) if (sheet.customTable) out.push({ table: sheet.customTable, sheet, letter: section.letter });
  for (const item of out) known.set(item.table.id, item.table);
  return out;
}

export function customTableOf(host: SectionsLike, id: string): { table: CustomTable; sheet: Sheet; letter: string } | null {
  return customTablesOf(host).find((item) => item.table.id === id) ?? null;
}

/** The last table read by id, so a spec asked by id alone (a status line, a file name) has its title. */
const known = new Map<string, CustomTable>();

/**
 * Room left over on paper goes to the columns with the most words, as he
 * would size them in Excel: a Qty column stays narrow beside a Description.
 */
function paperWeight(table: CustomTable, at: number): number {
  let longest = 0;
  // A cell merged across columns spreads its words over all of them: it sizes none.
  const wide = (row: number): boolean => Boolean(table.merges?.some((merge) => merge.cols > 1 && row >= merge.row && row < merge.row + merge.rows && at >= merge.col && at < merge.col + merge.cols));
  table.rows.forEach((row, index) => {
    if (!wide(index)) longest = Math.max(longest, (row[at] ?? "").length);
  });
  return Math.min(4, Math.max(0.4, longest / 10)) * table.columns[at]!.weight;
}

/** The table as the set schedules' paper takes it: one group, no headings. */
export function customSetTable(table: CustomTable): SetTable {
  return {
    title: table.title,
    columns: table.columns.map((column, at) => ({ key: column.key, header: column.header, weight: paperWeight(table, at) })),
    groups: [{ heading: "", rows: table.rows.map((cells) => ({ deviceIds: [], cells: table.columns.map((_, at) => cells[at] ?? "") })) }],
    ...(table.merges?.length ? { merges: table.merges } : {}),
  };
}

const layoutCache = new WeakMap<CustomTable, { view: string; layout: ScheduleLayout }>();

/** The table cut into pages the size of its Sheet's Viewport, with the job's print columns and sort. */
export function customLayout(host: CustomHost, sheet: Sheet, table: CustomTable): ScheduleLayout {
  const viewObj = host.tableViews?.[customKind(table.id)];
  const view = JSON.stringify(viewObj ?? null);
  const hit = layoutCache.get(table);
  if (hit && hit.view === view) return hit.layout;
  const box = viewportBoxInches(sheet);
  const layout = layoutSchedule(applyTableView(customSetTable(table), viewObj), { w: box.w, h: box.h }, "No rows yet.");
  layoutCache.set(table, { view, layout });
  return layout;
}

/** The table and page a Sheet prints: page 0 on its own Sheet, 1 on the next. Null on any other Sheet. */
export function customPageOf(host: CustomHost, sheet: Sheet): { table: CustomTable; layout: ScheduleLayout; page: number; title: string } | null {
  const owner = sheet.customTable ? { table: sheet.customTable, sheet } : sheet.customPage ? customTableOf(host, sheet.customPage.table) : null;
  if (!owner) return null;
  const page = sheet.customPage ? sheet.customPage.page - 1 : 0;
  const layout = customLayout(host, owner.sheet, owner.table);
  // A page past the table's end (a moment before its Sheet goes) prints the header alone.
  return { table: owner.table, layout, page, title: page > 0 ? `${owner.table.title} (continued)` : owner.table.title };
}

/** The grid's and Excel's view of a custom table: every cell white, one row per row. */
export function customTableData(table: CustomTable | undefined): TableData {
  if (!table) return { columns: [], rows: [] };
  const columns: ColumnSpec[] = table.columns.map((column) => ({ key: column.key, header: column.header, weight: column.weight, edit: { kind: "custom" } }));
  return {
    columns,
    rows: table.rows.map((cells, index) => ({ key: customRowKey(index), refs: [], target: customRowKey(index), cells: table.columns.map((_, at) => cells[at] ?? "") })),
    ...(table.merges?.length ? { merges: table.merges } : {}),
  };
}

/** A spec for one custom table, built from its id; the title comes from the last read of the job. */
export function customSpec(kind: CustomKind): TableSpec {
  const id = customIdOf(kind);
  return {
    id: kind,
    get title() {
      return known.get(id)?.title ?? "Your table";
    },
    unit: "row",
    section: "",
    source: "model",
    matchBy: "Row",
    get sheetName() {
      return (known.get(id)?.title ?? "Your table").replace(/[\\/?*[\]:]+/g, " ").slice(0, 31).trim() || "Your table";
    },
    data: (document) => customTableData(customTableOf(document, id)?.table),
    count: (document) => plural(customTableOf(document, id)?.table.rows.length ?? 0, "row"),
    empty: "No rows yet. Type in the first row, or paste rows from Excel with their headers.",
  } as TableSpec;
}
