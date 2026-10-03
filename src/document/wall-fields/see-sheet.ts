import { drawingNumber, type Sheet } from "../sheet.ts";
import { wallFieldPlan } from "./columns.ts";
import type { WallFieldHost } from "./closets.ts";
import { isEnclosureScheduleSheet, isWallFieldSheet, wallPageGroups, WALL_FIELD_SECTION } from "./sheets.ts";

/**
 * Head-end gear on a plan (an ACP, a switch, a LENS head end in the MDF) has
 * no cable and no typical of its own: Schneider prints its boxed symbol and
 * sends the reader to the closet's wall layout ("See G02") instead of a
 * bubble of dashes. This finds that G Sheet for each Device on a closet wall
 * or in its rack.
 */

type Host = Partial<Omit<WallFieldHost, "sections">> & { readonly sections?: readonly { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] }[] };

let memo: { key: readonly unknown[]; map: Map<string, string> } | null = null;

function build(host: Omit<WallFieldHost, "sections"> & { readonly sections: readonly { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] }[] }): Map<string, string> {
  const map = new Map<string, string>();
  const section = host.sections.find((s) => s.letter === WALL_FIELD_SECTION);
  const sheets = (section?.sheets ?? []).filter((sheet) => isWallFieldSheet(sheet) && !isEnclosureScheduleSheet(host, sheet));
  wallPageGroups(wallFieldPlan(host).entries).forEach((page, index) => {
    const sheet = sheets[index];
    if (!sheet) return;
    for (const entry of page) {
      const items = [...entry.gear.wall, ...(entry.gear.rack ? [entry.gear.rack.frame, ...entry.gear.rack.items] : [])];
      for (const item of items) if (item.deviceId && !map.has(item.deviceId)) map.set(item.deviceId, drawingNumber(sheet.id));
    }
  });
  return map;
}

/** The G Sheet that draws this Device on its closet wall or rack, as "G02", or "" when none does. */
export function headEndSheetOf(host: Host, deviceId: string): string {
  if (!host.sections || !host.devices || !host.stencil) return "";
  const key = [host.devices, host.sections, host.closets, host.typicals, host.closetSettings, host.closetFloorRules];
  if (!memo || memo.key.some((item, index) => item !== key[index])) {
    let map = new Map<string, string>();
    try {
      map = build(host as Parameters<typeof build>[0]);
    } catch {
      // A partial host (a test's bare document) has no wall field to point at.
    }
    memo = { key, map };
  }
  return memo.map.get(deviceId) ?? "";
}
