import { toTsv } from "../delimited.ts";
import { wifiDevices } from "./wifi.ts";
import { writeXlsxBook, writeXlsxSheet, type XlsxTab } from "../xlsx.ts";
import { SET_SCHEDULE_INFO, SET_SCHEDULE_KINDS, setScheduleOf, type SetScheduleKind } from "./index.ts";
import { tableRows, type SetScheduleHost, type SetTable } from "./table.ts";
import { applyTableView, excelViewOf, type TableViews } from "../schedule-placement.ts";

/**
 * Excel for the schedules Plot reads off the model. The file is what the
 * Sheet prints, with a Floor or group row where the Sheet has a band, and a
 * bold, frozen header, as the Patching Schedule's export writes it. The white
 * cells come back by Import, matched by the table's key with Survey's rules
 * (tables/excel.ts); a gray cell belongs on the plan or in a Typical, and an
 * import leaves it as Plot has it.
 */

/** Rows for Excel: the header, each group heading on a row of its own, the rows, then any total. */
export function setScheduleRows(table: SetTable): string[][] {
  return tableRows(table);
}

/**
 * The table as Excel takes it: the job's print order, every column kept, the
 * ones that do not print on the right (excelViewOf, ruling 2026-10-06).
 */
export function excelTableOf(host: SetScheduleHost, kind: SetScheduleKind): SetTable {
  const table = setScheduleOf(host, kind);
  const view = (host as { readonly tableViews?: TableViews }).tableViews?.[kind];
  return applyTableView(table, excelViewOf(table.columns.map((column) => column.key), view));
}

export function serializeSetScheduleTsv(host: SetScheduleHost, kind: SetScheduleKind): string {
  return toTsv(setScheduleRows(excelTableOf(host, kind)));
}

/** Excel's tab names are 31 characters at most: the long titles get a short one. */
const TAB_NAMES: { readonly [Kind in SetScheduleKind]: string } = {
  access: "Access Control Point Schedule",
  camera: "Camera Schedule",
  cable: "Cable Schedule",
  av: "AV and Paging Schedule",
  bom: "Block Count and BOM",
  clocks: "Clock Schedule",
  stations: "Station Schedule",
  amps: "Amplifier Schedule",
  zones: "Paging Zone Schedule",
  lens: "LENS Block Schedule",
  intrusion: "Intrusion Zone Schedule",
  storage: "Storage and Bandwidth",
  demo: "Demolition List",
  rf: "RF DAS",
  wifi: "Wi-Fi Schedule",
};

/** Columns of part numbers and tags: text in Excel, as EDC's own BOMs keep a Part Number. */
const TEXT_KEYS = new Set(["part", "model", "edc", "tag", "point", "line"]);

/** Which rows print bold (group headings, the total) and which columns stay text. */
export function setScheduleLook(table: SetTable): Pick<XlsxTab, "boldRows" | "textColumns"> {
  const boldRows: number[] = [];
  let at = 1;
  for (const group of table.groups) {
    if (group.heading && table.groups.length > 1) boldRows.push(at++);
    at += group.rows.length;
  }
  if (table.total) boldRows.push(at);
  const textColumns = table.columns.flatMap((column, index) => (TEXT_KEYS.has(column.key) ? [index] : []));
  return { boldRows, textColumns };
}

export function setScheduleTab(host: SetScheduleHost, kind: SetScheduleKind): XlsxTab {
  const table = excelTableOf(host, kind);
  return { sheetName: TAB_NAMES[kind], rows: setScheduleRows(table), ...setScheduleLook(table) };
}

export function serializeSetScheduleXlsx(host: SetScheduleHost, kind: SetScheduleKind): Uint8Array {
  return writeXlsxSheet(setScheduleTab(host, kind));
}

/** Every set schedule in one workbook, one tab each, in the set's order. */
export function serializeSetSchedulesBook(host: SetScheduleHost, extra: readonly XlsxTab[] = []): Uint8Array {
  // The Demolition List gets its tab only on a job that removes something.
  // The Wi-Fi Schedule takes a tab once an access point has a radio plan, as its Sheet does.
  const kinds = SET_SCHEDULE_KINDS.filter((kind) => (kind !== "demo" || host.devices.some((device) => device.status === "remove") || ((host as { demoItems?: readonly unknown[] }).demoItems ?? []).length > 0) && (kind !== "wifi" || wifiDevices(host).length > 0));
  return writeXlsxBook([...kinds.map((kind) => setScheduleTab(host, kind)), ...extra]);
}

/** "550 Madison Cable Schedule.xlsx". */
export function setScheduleFileName(projectName: string, kind: SetScheduleKind): string {
  const safe = projectName.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Plot";
  return `${safe} ${SET_SCHEDULE_INFO[kind].title}.xlsx`;
}
