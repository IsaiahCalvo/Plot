import type { Device } from "../device.ts";
import { isWallAlarmPanel, systemHead, type HomeHost } from "../closet-homes.ts";
import type { Equipment } from "../wall-fields/catalog.ts";
import type { Closet, WallFieldHost } from "../wall-fields/closets.ts";
import { BE32, BP52 } from "../typical-gen/presets/verkada-alarm-parts.ts";
import type { HeadEndBox } from "./head-ends.ts";
import { expanderInCloset } from "../systems/intrusion-points.ts";

/**
 * The Verkada alarm panel (BP) and expanders (BE) homed to a closet, on its
 * wall layout (Davion, 2026-11-02). The BP52 holds its ACC-VBX-200WH battery
 * and ACC-CEL-LTE-2 inside, so the one box names all three. Sizes from the
 * Type I1 and I2 parts, so the wall and the details agree.
 */

const size = (s: { w: number; h: number; d: number }) => ({ h: s.h, w: s.w, d: s.d });

export const ALARM_PANEL: Equipment = {
  id: "BP52", kind: "alarmPanel", label: "BP52", maker: "Verkada",
  description: "32-Zone Alarm Panel, ACC-VBX-200WH Battery and ACC-CEL-LTE-2 Cellular Inside (Type I1)", partNumber: "BP52-HW-NA",
  // 175 W at 120 VAC is 1.46 A (BP52 guide p. 6).
  size: size(BP52.size), amps: 1.46, drops: 1,
};

export const ALARM_EXPANDER: Equipment = {
  id: "BE32", kind: "alarmPanel", label: "BE32", maker: "Verkada",
  description: "8-Zone Alarm Expander, Powered from the Panel's RS-485 (Type I2)", partNumber: "BE32-HW",
  size: size(BE32.size), power: "From the alarm panel",
};

const host = (h: WallFieldHost) => h as unknown as HomeHost;

/** The alarm panels, then the expanders, homed to this closet, in tag order. */
export function alarmHeads(h: WallFieldHost, closet: Closet): HeadEndBox[] {
  const seen = new Set<string>();
  const here: Device[] = [];
  for (const d of [...closet.headEnds, ...closet.field]) if (!seen.has(d.id)) { seen.add(d.id); here.push(d); }
  const of = (kind: "bp" | "be") => here.filter((d) => systemHead(host(h), d) === kind).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return [
    ...of("bp").map((d) => ({ equipment: ALARM_PANEL, tag: d.name, deviceId: d.id, lands: [] })),
    // An expander out in the building (its Location names no closet) mounts near its zones, not on this wall.
    ...of("be").filter((d) => expanderInCloset(d, closet)).map((d) => ({ equipment: ALARM_EXPANDER, tag: d.name, deviceId: d.id, lands: [] })),
  ];
}

/** Whether the job has an alarm panel Device anywhere: then no closet makes up a BP52 of its own. */
export function jobHasAlarmPanel(h: WallFieldHost): boolean {
  return h.devices.some((d) => systemHead(host(h), d) === "bp" || isWallAlarmPanel(d));
}
