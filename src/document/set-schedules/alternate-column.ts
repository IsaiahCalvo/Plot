import { alternateOf, alternateWords } from "../device-alternate.ts";
import type { Device } from "../device.ts";
import type { SetColumn, SetScheduleHost, SetTable } from "./table.ts";

/**
 * Which bid a row is priced in, on a Device schedule that holds an add alternate. RSA's Anchorage support-sites set
 * (blind test set 9 job 04) puts the alternate's cameras on a sheet of their own, and its camera schedule (SN-E302)
 * and floor plan (SN-E201) carry one note: "Base bid: no work required. Additive alternate #1: provide all work as
 * shown on this sheet." Plot's schedules hold the base bid and the alternate in one table, so each row says which it
 * is. The column shows only on a schedule where some row is an alternate.
 */
const BID: SetColumn = { key: "bid", header: "Bid", weight: 1, align: "center" };
export const BASE_BID_WORDS = "Base Bid";

/**
 * `deviceless`: what a row tied to no Device reads. On the Cable Schedule that is a closet-to-closet run (a fiber
 * backbone, an RS-485 link), which the BOM prices in the base bid: Anchorage's 7 N3 backbone rows read blank beside
 * "Base Bid" and "Add Alternate 1" (blind test set 9 job 04 round 4 gap 1).
 */
export function withAlternates(host: Pick<SetScheduleHost, "devices">, table: SetTable, deviceless = ""): SetTable {
  if (!host.devices.some((device) => alternateOf(device) !== null)) return table;
  const byId = new Map<string, Device>(host.devices.map((device) => [device.id, device]));
  const bid = (ids: readonly string[]): string => {
    const numbers = [...new Set(ids.map((id) => byId.get(id)).filter((device): device is Device => device !== undefined).map(alternateOf))];
    if (numbers.length === 0) return ids.length === 0 ? deviceless : "";
    return numbers.sort((a, b) => (a ?? 0) - (b ?? 0)).map((n) => (n === null ? BASE_BID_WORDS : alternateWords(n))).join(", ");
  };
  const words = table.groups.map((group) => group.rows.map((row) => bid(row.deviceIds)));
  if (!words.some((rows) => rows.some((cell) => cell && cell !== BASE_BID_WORDS))) return table;
  return {
    ...table,
    columns: [...table.columns, BID],
    groups: table.groups.map((group, g) => ({ ...group, rows: group.rows.map((row, r) => ({ ...row, cells: [...row.cells, words[g]![r]!] })) })),
    ...(table.total ? { total: [...table.total, ""] } : {}),
  };
}
