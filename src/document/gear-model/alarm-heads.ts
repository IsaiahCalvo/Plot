import { deviceField, type Device } from "../device.ts";
import { isWallAlarmPanel, systemHead, type HomeHost } from "../closet-homes.ts";
import type { Equipment } from "../wall-fields/catalog.ts";
import type { Closet, WallFieldHost } from "../wall-fields/closets.ts";
import { BE32, BP52 } from "../typical-gen/presets/verkada-alarm-parts.ts";
import type { HeadEndBox } from "./head-ends.ts";
import { expanderInCloset, isDscAlarm, isDscOutputModule } from "../systems/intrusion-points.ts";
import { HS2128, HSM2108, HSM2204 } from "../typical-gen/presets/dsc-alarm-parts.ts";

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

/** The DSC PowerSeries Neo panel and expander in their PC5003C cabinets (Types I18, I19; dsc-alarm-parts.ts). */
export const DSC_PANEL: Equipment = {
  id: "HS2128", kind: "alarmPanel", label: "HS2128", maker: "DSC",
  description: "128-Zone Alarm Panel in PC5003C Cabinet, Battery Inside (Type I18)", partNumber: "HS2128",
  size: size(HS2128.size), power: "16.5 VAC plug-in transformer",
};
export const DSC_EXPANDER: Equipment = {
  id: "HSM2108", kind: "alarmPanel", label: "HSM2108", maker: "DSC",
  description: "8-Zone Expander in PC5003C Cabinet, Powered from Corbus (Type I19)", partNumber: "HSM2108",
  size: size(HSM2108.size), power: "From the alarm panel",
};

/** The DSC HSM2204 output module in its PC5003C cabinet, with its own transformer and battery (Type I24, fixes 126). */
export const DSC_OUTPUT_MODULE: Equipment = {
  id: "HSM2204", kind: "alarmPanel", label: "HSM2204", maker: "DSC",
  description: "Power Supply and 4 High-Current Output Module in PC5003C Cabinet, Battery Inside (Type I24)", partNumber: "HSM2204",
  size: size(HSM2204.size), power: "16.5 VAC plug-in transformer",
};

/**
 * The panel as his Model field names it: a BP32 is not a BP52 with a battery and cellular module inside, so its
 * box carries its own part number and plain words (the wall showed a BP52 the job did not have; hub job 35).
 */
function typedAlarmPanel(device: Device): Equipment {
  const model = deviceField(device, "model").trim();
  if (!model || /BP52/i.test(model)) return ALARM_PANEL;
  const label = /\bB[A-Z]\d{2}\b/i.exec(model)?.[0].toUpperCase() ?? model;
  const { amps: _amps, ...rest } = ALARM_PANEL;
  return { ...rest, id: label, label, description: "Alarm Panel", partNumber: model };
}

const host = (h: WallFieldHost) => h as unknown as HomeHost;

/** The alarm panels, then the expanders, homed to this closet, in tag order. */
export function alarmHeads(h: WallFieldHost, closet: Closet): HeadEndBox[] {
  const seen = new Set<string>();
  const here: Device[] = [];
  for (const d of [...closet.headEnds, ...closet.field]) if (!seen.has(d.id)) { seen.add(d.id); here.push(d); }
  const of = (kind: "bp" | "be") => here.filter((d) => systemHead(host(h), d) === kind).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return [
    // A panel whose Location names a room that is not this closet (a BP32 in the lobby, hub job 35) is not on this wall,
    // as an expander out in the building is not. One whose Model names another panel is drawn as that model.
    ...of("bp").filter((d) => expanderInCloset(d, closet)).map((d) => ({ equipment: isDscAlarm(h, d) ? DSC_PANEL : typedAlarmPanel(d), tag: d.name, deviceId: d.id, lands: [] })),
    // An expander out in the building (its Location names no closet) mounts near its zones, not on this wall.
    ...of("be").filter((d) => expanderInCloset(d, closet)).map((d) => ({ equipment: isDscOutputModule(h, d) ? DSC_OUTPUT_MODULE : isDscAlarm(h, d) ? DSC_EXPANDER : ALARM_EXPANDER, tag: d.name, deviceId: d.id, lands: [] })),
  ];
}

/** Whether the job has an alarm panel Device anywhere: then no closet makes up a BP52 of its own. */
export function jobHasAlarmPanel(h: WallFieldHost): boolean {
  return h.devices.some((d) => systemHead(host(h), d) === "bp" || isWallAlarmPanel(d));
}
