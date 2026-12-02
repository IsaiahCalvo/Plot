import { PATCHING_HEADERS, patchingLinesOf, type PatchingRowView } from "./patching.ts";
import { sortPatchingLines } from "./patching-print.ts";
import { isReadOnlyScheduleKind, scheduleRowsOf, scheduleTitle, type OpenScheduleKind, type ScheduleRowView } from "./schedule.ts";
import { setScheduleOf, tableRows } from "./set-schedules/index.ts";
import type { SetTable } from "./set-schedules/table.ts";
import { isModelSetKind, tableSpec, tableTextRows } from "./tables/index.ts";
import type { PlotDocument } from "./model.ts";

/**
 * The words of a schedule table put on a Page (Put on sheet, sheet-table.ts): one
 * reading for the desk (sheet-table-view.ts) and the issued PDF (print.ts), so the
 * paper prints what the desk shows (#641: Issue printed none of it).
 */
export function sheetTableCells(kind: OpenScheduleKind, document: PlotDocument): { headers: readonly string[]; rows: readonly (readonly string[])[] } {
  if (kind === "patching") {
    // A closet heading is a row of its own, as the set schedules print a group.
    const blank = PATCHING_HEADERS.slice(1).map(() => "");
    return {
      headers: PATCHING_HEADERS,
      rows: sortPatchingLines(patchingLinesOf(document), document).map((line) => (line.kind === "band" ? [line.heading, ...blank] : patchingCells(line.row))),
    };
  }
  if (isReadOnlyScheduleKind(kind)) {
    const [headers = [], ...rows] = isModelSetKind(kind) ? tableRows(setScheduleOf(document, kind)) : tableTextRows(document, kind);
    return { headers, rows };
  }
  const rows = scheduleRowsOf(document, kind);
  return {
    headers: ["Tag", "Type", "Page", "Description"],
    rows: rows.map((row) => scheduleCells(row)),
  };
}

function scheduleCells(row: ScheduleRowView): readonly string[] {
  return [row.tag, row.type, row.unplaced ? "Unplaced" : row.sheet, row.description];
}

function patchingCells(row: PatchingRowView): readonly string[] {
  return [
    row.tag,
    row.description,
    row.unplaced ? "Unplaced" : row.location,
    row.switch,
    row.switchPort,
    row.patchPanelPort,
    row.vlan,
    row.ip,
    row.subnetMask,
    row.gateway,
    row.mac,
  ];
}

export function sheetTableTitle(kind: OpenScheduleKind): string {
  if (isReadOnlyScheduleKind(kind)) return tableSpec(kind).title;
  return kind === "patching" ? "Patching Schedule" : scheduleTitle(kind);
}

/** The placed table as a set schedule, so it prints in the set's own table style. */
export function sheetTableAsSet(kind: OpenScheduleKind, document: PlotDocument): SetTable {
  const title = sheetTableTitle(kind);
  if (isReadOnlyScheduleKind(kind) && isModelSetKind(kind)) return { ...setScheduleOf(document, kind), title };
  const { headers, rows } = sheetTableCells(kind, document);
  return {
    title,
    columns: headers.map((header, at) => ({ key: `c${at}`, header, weight: 1 })),
    groups: [{ heading: "", rows: rows.map((cells) => ({ deviceIds: [], cells })) }],
  };
}
