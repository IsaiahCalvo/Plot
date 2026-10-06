import { printColumnsOf, type TableView } from "./schedule-placement.ts";
import type { PatchingLine, PatchingRowView } from "./patching.ts";

/**
 * What the Patching Schedule prints (slice 12 leftover): the same Print
 * control as the other schedules, its columns, their order and the rows'
 * sort saved per job in `tableViews.patching`. With no view it prints every
 * column in Schneider's order, as before. Tag always prints: rows are known
 * by it, and the installer reads it on the Device.
 */

export type PatchingPrintKey = "tag" | "description" | "location" | "switch" | "switchPort" | "patchPanelPort" | "vlan" | "ip" | "subnetMask" | "gateway" | "mac";

export type PatchingPrintColumn = { readonly key: PatchingPrintKey; readonly header: string; readonly weight: number };

/** The printed columns in Schneider's order, each with its share of the width. */
export const PATCHING_PRINT_COLUMNS: readonly PatchingPrintColumn[] = [
  { key: "tag", header: "Tag", weight: 1.15 },
  { key: "description", header: "Description", weight: 1.7 },
  { key: "location", header: "Location", weight: 0.95 },
  { key: "switch", header: "Switch", weight: 1.05 },
  { key: "switchPort", header: "Switch port", weight: 0.9 },
  { key: "patchPanelPort", header: "Patch-panel port", weight: 1.15 },
  { key: "vlan", header: "VLAN", weight: 0.7 },
  { key: "ip", header: "IP", weight: 1.15 },
  { key: "subnetMask", header: "Subnet mask", weight: 1.15 },
  { key: "gateway", header: "Gateway", weight: 1.15 },
  { key: "mac", header: "MAC", weight: 1.25 },
];

const KEYS = PATCHING_PRINT_COLUMNS.map((column) => column.key);

type ViewHost = { readonly tableViews?: Readonly<Record<string, TableView>> };

export function patchingViewOf(host: object): TableView | undefined {
  return (host as ViewHost).tableViews?.patching;
}

/** The columns the job prints, in its order; Tag always among them. */
export function patchingPrintedColumns(host: object): PatchingPrintColumn[] {
  const view = patchingViewOf(host);
  return printColumnsOf(KEYS, view)
    .filter((item) => item.printed || item.key === "tag")
    .map((item) => PATCHING_PRINT_COLUMNS.find((column) => column.key === item.key)!);
}

/**
 * Excel's order: the printed columns in print order, then the ones that do
 * not print, in Plot's order (ruling 2026-10-06). Every column stays, so an
 * import still finds each one by its header.
 */
export function patchingExcelKeys(host: object): PatchingPrintKey[] {
  const view = patchingViewOf(host);
  const items = printColumnsOf(KEYS, view ? { ...(view.order ? { order: view.order } : {}), ...(view.printColumns ? { printColumns: view.printColumns } : {}) } : undefined);
  const printed = (item: { key: string; printed: boolean }) => item.printed || item.key === "tag";
  return [...items.filter(printed), ...items.filter((item) => !printed(item))].map((item) => item.key as PatchingPrintKey);
}

/** A row's printed cell. Location on paper is the room, or the Sheet when no room is set. */
export function patchingPrintCell(row: PatchingRowView, key: PatchingPrintKey): string {
  return row[key];
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** "Print in this order": rows sorted by a column inside each closet, headings kept in place. */
export function sortPatchingLines(lines: readonly PatchingLine[], host: object): PatchingLine[] {
  const sort = patchingViewOf(host)?.sort;
  const key = KEYS.find((one) => one === sort?.col);
  if (!sort || !key) return [...lines];
  const sign = sort.dir === "desc" ? -1 : 1;
  const out: PatchingLine[] = [];
  let run: Extract<PatchingLine, { kind: "row" }>[] = [];
  const flush = () => {
    out.push(...run.sort((a, b) => sign * collator.compare(a.row[key], b.row[key])));
    run = [];
  };
  for (const line of lines) {
    if (line.kind === "row") run.push(line);
    else {
      flush();
      out.push(line);
    }
  }
  flush();
  return out;
}
