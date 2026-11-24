import type { CellMerge } from "./custom-merges.ts";
import type { OpenScheduleKind } from "../schedule.ts";
import type { SetCellEdit } from "../set-schedules/table.ts";
import type { PlotDocument } from "../model.ts";

/**
 * One table model (docs/ui/ux-architecture/tables.md). Every table Plot shows
 * (the Camera, Door and Patching Schedules, every set schedule, the Enclosure
 * and Board schedules) is a `TableSpec`: its columns, how to read its rows
 * off the model, and what each cell does when typed in. The grid, the
 * Schedules pane and the Excel export take a spec, so a new table gets all
 * three at once. Paper stays with the set schedules' own layout for now: a
 * spec reads the same rows the printed Sheets read, so the two agree.
 */

export type TableId = OpenScheduleKind;

/**
 * What typing in a cell changes. The set schedules' kinds write one model
 * fact; `device` is a Camera, Door or Patching column, which the grid turns
 * into its Plot action by column key (schedule-grid-map.ts).
 */
export type ColumnEdit = SetCellEdit | { readonly kind: "device" };

export type ColumnSpec = {
  /** Unique in its table; Camera, Door and Patching use the grid's column keys. */
  readonly key: string;
  readonly header: string;
  /** Share of the printed width (set schedules). */
  readonly weight: number;
  /** On-screen width in px; else worked out from the weight. */
  readonly width?: number;
  readonly align?: "center";
  readonly stack?: true;
  readonly edit?: ColumnEdit;
  /** Why a cell takes no typing, in plain words, shown on hover. */
  readonly why?: string;
};

export type TableRow = {
  /** Unique in its table: the row's Device id ("id#2" for its second row), or a made-up one. */
  readonly key: string;
  /** The Devices this row reads; picking the row finds the first on the plan. */
  readonly refs: readonly string[];
  /** The group heading the row sits under (Floor 1, MDF (120)); blank: none. */
  readonly group?: string;
  /** One cell per column, in the spec's column order. */
  readonly cells: readonly string[];
  /** The cable run a Cable Schedule row stands for, so its tag can be typed. */
  readonly runId?: string;
  /** What the row's white cells write when it is not a Device: a Cable Type id. */
  readonly target?: string;
  /** Column keys this row takes no typing in, though the column does. */
  readonly locked?: readonly string[];
  /** Column keys whose cell he set by hand (a door's port): the cell wears the dot and offers "Use Plot's value". */
  readonly overridden?: readonly string[];
};

export type TableData = {
  readonly columns: readonly ColumnSpec[];
  readonly rows: readonly TableRow[];
  /** The group column's header when the rows come in groups (Floor, Closet, Schedule). */
  readonly groupHeader?: string;
  /** A last bold row, like a count total. */
  readonly total?: readonly string[];
  /** A custom table's merged cells, by row and column index (custom-merges.ts). */
  readonly merges?: readonly CellMerge[];
};

export type TableSpec = {
  readonly id: TableId;
  readonly title: string;
  /** A shorter title for the card in the Schedules pane, when the title runs long. */
  readonly short?: string;
  /** What one row is: "camera", "cable". */
  readonly unit: string;
  /** The Section its printed Sheets live in. */
  readonly section: string;
  /**
   * "devices": one row per Device, typed and pasted, Excel import (Camera,
   * Door, Patching). "model": read off the model; white cells write it back,
   * the rest follow the plan; Excel export only.
   */
  readonly source: "devices" | "model";
  /** The column a row is known by, for Excel's match and Find. */
  readonly matchBy: string;
  /** Excel's tab name, 31 characters at most. */
  readonly sheetName: string;
  /** The columns (in Schneider's order) and rows, read fresh off the model every time. */
  data(document: PlotDocument): TableData;
  /** The Schedules pane's line under the title: "4 cameras". */
  count(document: PlotDocument): string;
  /** What the dock says when the table has no rows. */
  readonly empty: string;
};

export function plural(count: number, word: string): string {
  return `${count} ${count === 1 ? word : many(word)}`;
}

/**
 * A unit's plural: the noun takes the s. That is the word before a "to", "of" or
 * other small joining word ("Device to remove" is "Devices to remove"; control
 * sweep 4), else the last word ("cable type" is "cable types", not "cables type";
 * UI audit 23).
 */
export function many(word: string): string {
  const words = word.split(" ");
  const join = words.findIndex((w, k) => k > 0 && /^(to|of|on|in|for|with|from|at|by)$/.test(w));
  const at = join > 0 ? join - 1 : words.length - 1;
  return words.map((w, k) => (k === at ? `${w}s` : w)).join(" ");
}

/** On-screen width from a printed weight, as the set schedules always opened. */
export function widthOf(column: ColumnSpec): number {
  return column.width ?? Math.round(48 + column.weight * 56);
}

/** True when a column takes no typing anywhere in the table. */
export function isReadOnlyColumn(column: ColumnSpec): boolean {
  return !column.edit;
}

/** Header row first, then each group's heading on a row of its own, the rows, then the total. */
export function tableLines(data: TableData): string[][] {
  const out: string[][] = [data.columns.map((column) => column.header)];
  let group: string | undefined;
  for (const row of data.rows) {
    if (data.groupHeader && row.group && row.group !== group) out.push([row.group, ...data.columns.slice(1).map(() => "")]);
    group = row.group;
    out.push([...row.cells]);
  }
  if (data.total) out.push([...data.total]);
  return out;
}

/** Row keys made unique: "id", "id#2", or "#row-3" for a row with no Device. */
export function rowKeys(rows: readonly { readonly first: string }[]): string[] {
  const seen = new Map<string, number>();
  return rows.map((row, index) => {
    if (!row.first) return `#row-${index + 1}`;
    const count = (seen.get(row.first) ?? 0) + 1;
    seen.set(row.first, count);
    return count > 1 ? `${row.first}#${count}` : row.first;
  });
}
