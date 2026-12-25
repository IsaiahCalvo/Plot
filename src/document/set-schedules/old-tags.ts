import { deviceField, type Device } from "../device.ts";
import type { SetColumn, SetScheduleHost, SetTable } from "./table.ts";

/**
 * A Device's tag on the old drawings or the survey, printed beside its new one. A job could hold old tags
 * and print them nowhere, so a reader could not cross from the set to the survey it was built from
 * (content check of the rebuilt jobs, 2026-11-10: Noor-Ul-Iman, Manchester HS, Kent Place). The column
 * shows only on a schedule where some row has one.
 */
const OLD_TAG: SetColumn = { key: "oldTag", header: "Old Tag", weight: 0.8, align: "center" };

export function withOldTags(host: Pick<SetScheduleHost, "devices">, table: SetTable): SetTable {
  // Beside the name the row is known by: a Device's tag, or a door's Point Name.
  const at = ["tag", "point"].map((want) => table.columns.findIndex((column) => column.key === want)).find((index) => index >= 0) ?? -1;
  if (at < 0 || !host.devices.some((device) => deviceField(device, "oldTag").trim())) return table;
  const byId = new Map<string, Device>(host.devices.map((device) => [device.id, device]));
  const old = (ids: readonly string[]): string => [...new Set(ids.map((id) => deviceField(byId.get(id) ?? ({} as Device), "oldTag").trim()).filter(Boolean))].join(", ");
  if (!table.groups.some((group) => group.rows.some((row) => old(row.deviceIds)))) return table;
  const put = <T>(list: readonly T[], item: T): T[] => [...list.slice(0, at + 1), item, ...list.slice(at + 1)];
  return {
    ...table,
    columns: put(table.columns, OLD_TAG),
    groups: table.groups.map((group) => ({ ...group, rows: group.rows.map((row) => ({ ...row, cells: put(row.cells, old(row.deviceIds)) })) })),
    ...(table.total ? { total: put(table.total, "") } : {}),
  };
}
