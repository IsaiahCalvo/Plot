import { deviceSite } from "../closet-homes.ts";
import type { Device } from "../device.ts";
import type { SetColumn, SetRow, SetScheduleHost, SetTable } from "./table.ts";

/**
 * A job of more than one Building prints a Building column on each Device schedule, and lists each Building's rows
 * together (KAL-672). Tags restart in each Building, so Amity's AV Schedule listed SPK-1-01 twice in a row with no way
 * to tell the schools apart (blind test 04), and Bellmawr's Camera Schedule three C-1-01 rows (02). A column is the
 * least change: every schedule already prints its rows from the Devices they read, and Excel ignores a column it
 * cannot type in. A job with one Building, or none, prints as before.
 */
// One line when that prints fewer lines: Bellmawr's school names wrapped on all 120 camera rows once 12 backbone rows
// named the school in From and To, and the Cable Schedule took a fifth page (blind test 02, regression check of fcb6907a).
const BUILDING: SetColumn = { key: "building", header: "Building", weight: 1, oneLine: true };

export function withBuildings(host: SetScheduleHost, table: SetTable): SetTable {
  const rows = table.groups.flatMap((group) => group.rows);
  if (rows.length === 0 || table.columns.some((column) => column.key === BUILDING.key)) return table;
  const byId = new Map<string, Device>(host.devices.map((device) => [device.id, device]));
  const site = new Map<string, string>();
  const of = (row: SetRow): string => {
    if (row.building !== undefined && row.deviceIds.length === 0) return row.building.trim();
    const known = site.get(row.deviceIds[0] ?? "");
    if (known !== undefined) return known;
    const device = byId.get(row.deviceIds[0] ?? "");
    const name = device ? deviceSite(host, device).trim() : "";
    site.set(row.deviceIds[0] ?? "", name);
    return name;
  };
  const names = [...new Set(rows.map(of).filter(Boolean))];
  if (names.length < 2) return table;
  // Buildings in the order their plans come in the set: Burke's rows, then Bell Oaks'.
  const order = new Map(host.sections.flatMap((section) => section.sheets).flatMap((sheet) => [sheet.building ?? "", ...(sheet.floorAreas ?? []).map((area) => area.building ?? "")]).map((name) => name.trim()).filter(Boolean).map((name, i) => [name.toUpperCase(), i] as const).reverse());
  const rank = (row: SetRow): number => order.get(of(row).toUpperCase()) ?? (of(row) ? Number.MAX_SAFE_INTEGER - 1 : Number.MAX_SAFE_INTEGER);
  const tag = table.columns.findIndex((column) => column.key === "tag" || column.key === "point");
  const at = Math.max(0, tag);
  const put = <T>(list: readonly T[], item: T): T[] => [...list.slice(0, at), item, ...list.slice(at)];
  const merged = table.mergedColumns ?? 0;
  return {
    ...table,
    columns: put(table.columns, BUILDING),
    groups: table.groups.map((group) => ({
      ...group,
      // A stable sort: each Building's rows keep their order (a zone's line, a floor's tags).
      rows: group.rows.map((row, i) => ({ row, i })).sort((a, b) => rank(a.row) - rank(b.row) || a.i - b.i).map(({ row }) => ({ ...row, cells: put(row.cells, of(row)) })),
    })),
    ...(table.total ? { total: put(table.total, "") } : {}),
    ...(merged > 0 && at <= merged ? { mergedColumns: merged + 1 } : {}),
  };
}
