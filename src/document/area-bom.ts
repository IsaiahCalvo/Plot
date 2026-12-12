import { bomSchedule, OPTIONS, OTHER_ITEMS } from "./set-schedules/bom.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import type { TableData } from "./tables/spec.ts";

/**
 * The Bill of Materials for an area on the plan ("what do I need for this wing"): the same counts the
 * whole job's BOM makes (Blocks, Parts, Licenses, Cables, Relocate, Future), worked out from the Devices
 * inside the area alone. The Head End and Other Items groups serve the whole job, not a part of the
 * plan, so they are left out, as are rows that read no Device (a backbone cable). Read only: an Other
 * Items row is typed in the whole BOM.
 */

/** Groups that belong to the whole job, never to a part of the plan. */
export const JOB_WIDE_GROUPS: readonly string[] = ["Head End", OTHER_ITEMS, OPTIONS];

/** The grid's key for each row of the area's BOM: none of them writes back. */
export const AREA_BOM_ROW = "area-bom:";

export function areaBomTable(host: SetScheduleHost, inside: ReadonlySet<string>): TableData & { readonly blocks: number } {
  const table = bomSchedule({ ...host, devices: host.devices.filter((device) => inside.has(device.id)) });
  const groups = table.groups
    .filter((group) => !JOB_WIDE_GROUPS.includes(group.heading))
    .map((group) => ({ ...group, rows: group.rows.filter((row) => row.deviceIds.length > 0) }))
    .filter((group) => group.rows.length > 0);
  const flat = groups.flatMap((group) => group.rows.map((row) => ({ heading: group.heading, row })));
  const grouped = groups.length > 1;
  const blocks = Number(table.total?.[5] ?? 0) || 0;
  return {
    columns: table.columns.map((column) => ({ ...column })),
    rows: flat.map(({ heading, row }, index) => ({
      key: `${AREA_BOM_ROW}${index}`,
      refs: row.deviceIds,
      ...(grouped ? { group: heading } : {}),
      cells: row.cells,
    })),
    ...(grouped ? { groupHeader: "Group" } : {}),
    ...(table.total ? { total: table.total } : {}),
    blocks,
  };
}
