import { mergesForColumns } from "./tables/custom-merges.ts";
import type { SetTable } from "./set-schedules/table.ts";

/**
 * How a schedule reaches paper (BUILD-PLAN slice 12, schedules.md "one
 * placement"). Every printed schedule is automatic: it appears in its Section
 * once its first row exists, as risers do, until he takes it off the set
 * (`schedulesOff`). What prints, in which order and sorted how, is saved per
 * job in `tableViews`, keyed by the printed schedule ("camera", "access",
 * "cable", "patching"); hiding a column while working stays per browser
 * (sheet/schedule-columns.ts).
 */

export type SortDir = "asc" | "desc";

export type TableView = {
  /** Column keys that print, in any order; absent: every column. */
  readonly printColumns?: readonly string[];
  /** Column keys in print order; columns it leaves out follow in Plot's order. */
  readonly order?: readonly string[];
  /** "Print in this order": rows sort by this column inside each group. */
  readonly sort?: { readonly col: string; readonly dir: SortDir };
};

export type TableViews = Readonly<Record<string, TableView>>;

function stringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const out = value.filter((item): item is string => typeof item === "string" && item.trim() !== "");
  return [...new Set(out)];
}

/** One saved view; a damaged part reads as absent, never as an error, since it only shapes paper. */
export function parseTableView(value: unknown): TableView | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = value as Record<string, unknown>;
  const printColumns = stringList(raw.printColumns);
  const order = stringList(raw.order);
  const sortRaw = raw.sort as Record<string, unknown> | undefined;
  const sort = sortRaw && typeof sortRaw.col === "string" && sortRaw.col ? { col: sortRaw.col, dir: sortRaw.dir === "desc" ? ("desc" as const) : ("asc" as const) } : undefined;
  const view: TableView = { ...(printColumns && printColumns.length > 0 ? { printColumns } : {}), ...(order && order.length > 0 ? { order } : {}), ...(sort ? { sort } : {}) };
  return Object.keys(view).length > 0 ? view : null;
}

export function parseTableViews(value: unknown): TableViews | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const out: Record<string, TableView> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    const view = parseTableView(item);
    if (view) out[key] = view;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** The schedules taken off the set. Absent in a PLT from before slice 12 (stamp.ts works it out). */
export function parseSchedulesOff(value: unknown): string[] | undefined {
  return stringList(value);
}

/** The job's views with one schedule's view set, or cleared with null. Undefined when none is left. */
export function withTableView(views: TableViews | undefined, table: string, view: TableView | null): TableViews | undefined {
  const next: Record<string, TableView> = { ...(views ?? {}) };
  const clean = view ? parseTableView(view) : null;
  if (clean) next[table] = clean;
  else delete next[table];
  return Object.keys(next).length > 0 ? next : undefined;
}

/** The list of schedules off the set with one turned on or off. Off also forgets a page kept with no rows. */
export function withScheduleOff(off: readonly string[] | undefined, table: string, isOff: boolean): string[] {
  const now = new Set(off ?? []);
  if (isOff) {
    now.add(table);
    now.delete(keptMark(table));
  } else now.delete(table);
  return [...now].sort();
}

/**
 * A schedule page with no rows leaves the set (Calvary gap 13), unless he put it in by hand while it was
 * empty: then "+kind" rides in the same list, so the page stays until he takes it off.
 */
const keptMark = (table: string) => `+${table}`;

/** The list with a schedule marked kept with no rows, or unmarked. */
export function withScheduleKept(off: readonly string[] | undefined, table: string, kept: boolean): string[] {
  const now = new Set(off ?? []);
  if (kept) now.add(keptMark(table));
  else now.delete(keptMark(table));
  return [...now].sort();
}

/** True when he put this schedule in the set by hand while it had no rows. */
export function isScheduleKept(host: { readonly schedulesOff?: readonly string[] }, table: string): boolean {
  return (host.schedulesOff ?? []).includes(keptMark(table));
}

export function isScheduleOff(host: { readonly schedulesOff?: readonly string[] }, table: string): boolean {
  return (host.schedulesOff ?? []).includes(table);
}

/**
 * A short schedule shares a Sheet with its Section's other short schedules (set-schedules/sheets.ts),
 * unless he gave it its own Sheet: then "=kind" rides in the same list.
 */
const aloneMark = (table: string) => `=${table}`;

export function withScheduleAlone(off: readonly string[] | undefined, table: string, alone: boolean): string[] {
  const now = new Set(off ?? []);
  if (alone) now.add(aloneMark(table));
  else now.delete(aloneMark(table));
  return [...now].sort();
}

/** True when he gave this schedule its own Sheet. */
export function isScheduleAlone(host: { readonly schedulesOff?: readonly string[] }, table: string): boolean {
  return (host.schedulesOff ?? []).includes(aloneMark(table));
}

/** Column keys in print order, each with whether it prints: what the Print control lists. */
export function printColumnsOf(keys: readonly string[], view: TableView | undefined): { key: string; printed: boolean }[] {
  const known = (view?.order ?? []).filter((key) => keys.includes(key));
  const order = [...known, ...keys.filter((key) => !known.includes(key))];
  const keep = view?.printColumns ? new Set(view.printColumns.filter((key) => keys.includes(key))) : null;
  const printed = (key: string): boolean => !keep || keep.size === 0 || keep.has(key);
  return order.map((key) => ({ key, printed: printed(key) }));
}

/**
 * The view Excel takes from a print view (ruling 2026-10-06): every column,
 * the printed ones first in print order, then the ones that do not print in
 * Plot's order; the rows in the print sort. Excel keeps every column so an
 * import still finds each one by its header. Undefined when Plot's own.
 */
export function excelViewOf(keys: readonly string[], view: TableView | undefined, always: readonly string[] = []): TableView | undefined {
  if (!view) return undefined;
  const items = printColumnsOf(keys, view);
  const prints = (item: { key: string; printed: boolean }): boolean => item.printed || always.includes(item.key);
  const order = [...items.filter(prints), ...items.filter((item) => !prints(item))].map((item) => item.key);
  return { order, ...(view.sort ? { sort: view.sort } : {}) };
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/**
 * Rows in the order a view's sort prints them (the same compare as applyTableView), each group in its place. The rows
 * as they are when the view has no sort or names a column the table lacks.
 */
export function sortedByView<T extends { readonly cells: readonly string[]; readonly group?: string }>(rows: readonly T[], keys: readonly string[], view: TableView | undefined): readonly T[] {
  const at = view?.sort ? keys.indexOf(view.sort.col) : -1;
  if (at < 0) return rows;
  const sign = view!.sort!.dir === "desc" ? -1 : 1;
  const groups = [...new Set(rows.map((row) => row.group ?? ""))];
  return groups.flatMap((group) => rows.filter((row) => (row.group ?? "") === group).sort((a, b) => sign * collator.compare(a.cells[at] ?? "", b.cells[at] ?? "")));
}

/**
 * The table as the job prints it: its columns chosen and ordered, its rows
 * sorted inside each group (floor headings and closet groups stay). The same
 * table comes back when the job has no view for it. Leading merged columns
 * stay merged while they keep their place.
 */
export function applyTableView(table: SetTable, view: TableView | undefined): SetTable {
  if (!view) return table;
  const keys = table.columns.map((column) => column.key);
  const shown = printColumnsOf(keys, view).filter((item) => item.printed).map((item) => keys.indexOf(item.key));
  const idx = shown.length > 0 ? shown : keys.map((_key, index) => index);
  // Merged cells hold their rows in place, as Excel will not sort across a merge: the table prints in its own order.
  const sortAt = view.sort && !table.merges?.length ? keys.indexOf(view.sort.col) : -1;
  const sign = view.sort?.dir === "desc" ? -1 : 1;
  const same = sortAt < 0 && idx.length === keys.length && idx.every((at, index) => at === index);
  if (same) return table;
  const pick = (cells: readonly string[]): string[] => idx.map((at) => cells[at] ?? "");
  let merged = 0;
  while (merged < (table.mergedColumns ?? 0) && idx[merged] === merged) merged += 1;
  // A sort breaks Plot's merged runs: each row then shows its own words.
  if (sortAt >= 0) merged = 0;
  const groups = table.groups.map((group) => {
    const rows = sortAt < 0 ? group.rows : [...group.rows].sort((a, b) => sign * collator.compare(a.cells[sortAt] ?? "", b.cells[sortAt] ?? ""));
    return { ...group, rows: rows.map((row) => ({ ...row, cells: pick(row.cells) })) };
  });
  const { mergedColumns: _drop, total, merges: cellMerges, ...rest } = table;
  const shownMerges = cellMerges ? mergesForColumns(cellMerges, idx) : [];
  return {
    ...rest,
    ...(shownMerges.length > 0 ? { merges: shownMerges } : {}),
    columns: idx.map((at) => table.columns[at]!),
    groups,
    ...(total ? { total: pick(total) } : {}),
    ...(merged > 0 ? { mergedColumns: merged } : {}),
  };
}
