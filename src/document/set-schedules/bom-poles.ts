import type { Device } from "../device.ts";
import { feetBetween } from "../range-resolve.ts";
import { allSheets } from "../sheet.ts";
import { keyNumbers } from "../typical-gen/parts.ts";
import type { Typical } from "../typicals.ts";
import type { SetScheduleHost } from "./table.ts";

/**
 * One box a pole (bughunt 27). A pole camera's Typical (N12, N13, Q3, S1)
 * keys the box on the pole: the weatherproof junction box, or the NetWay that
 * is its own box. Two cameras on one pole share it, so the Bill of Materials
 * buys one box a pole, not one a camera. Each camera keeps its own surge
 * protector and mounts.
 */

/** Cameras this close on one scaled plan hang on one pole. A lot's light poles stand far further apart. */
export const ONE_POLE_FT = 5;

/** The key numbers of a pole Typical's box parts: its enclosures, when it draws a pole view. */
export function poleBoxKeys(typical: Typical): ReadonlySet<number> {
  const spec = typical.wiring;
  if (!spec || spec.context?.kind !== "ceiling" || !spec.context.views?.some((view) => view.mount === "pole")) return new Set();
  const keys = keyNumbers(spec);
  return new Set(spec.parts.flatMap((part) => (part.role === "enclosure" && keys.has(part.id) ? [keys.get(part.id)!] : [])));
}

/** How many poles the Devices stand on: those within ONE_POLE_FT of each other on one scaled plan share one. */
export function poleCount(host: SetScheduleHost, devices: readonly Device[]): number {
  const sheets = new Map(allSheets(host as never).map((sheet) => [sheet.id, sheet]));
  const parent = devices.map((_, index) => index);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  devices.forEach((a, i) => {
    if (a.placement.kind !== "placed") return;
    const sheet = sheets.get(a.placement.sheetId);
    if (!sheet) return;
    for (let j = 0; j < i; j += 1) {
      const feet = feetBetween(sheet, a, devices[j]!);
      if (feet !== null && feet <= ONE_POLE_FT) parent[find(i)] = find(j);
    }
  });
  return new Set(devices.map((_, index) => find(index))).size;
}
