import { deviceField, type Device } from "./device.ts";

/**
 * "Area 1A" or "Areas 1A, 1B": the burglary areas typed on these Devices (`--alarmArea`), in order; "" when none has
 * one. The riser and the System Diagram print them, as the engineer's riser lists AREA 1A to 2D beside the panel
 * (KAL-612 fixes 155; blind test set 9 job 03, answer E401 p12).
 */
export function alarmAreaWords(devices: readonly Device[]): string {
  const areas = [...new Set(devices.map((device) => deviceField(device, "alarmArea").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return areas.length === 0 ? "" : `${areas.length === 1 ? "Area" : "Areas"} ${areas.join(", ")}`;
}
