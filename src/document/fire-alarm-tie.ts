import type { Device } from "./device.ts";
import { readerSwapOnly } from "./door-takeover.ts";
import { isWork } from "./device-status.ts";

/**
 * Whether the access control ties into the fire alarm: the fire alarm relay (by others) on each controller's FAI or
 * lock power supply, the System Diagram's Fire Alarm Panel, the wall layout's "Fire Alarm Tie-In (by others)".
 *
 * EDC's designs tie a new access control job into the fire alarm, by others (Clifton, Dual Insurance, St Leos). A
 * takeover keeps each door's lock, power and wiring and swaps the reader only, so it keeps whatever fire alarm
 * release is there already, and EDC's design draws no tie-in: Mt Holly's three schools (KAL-699 gap 17) printed a
 * Fire Alarm Panel and "Wire the fire alarm relay to the controller's FAI" for 46 takeover doors.
 *
 * So the job's setting (`job fire-alarm <job> yes|no`) wins; with none, the doors decide: a tie-in unless every
 * door on the job (or on that panel) is a takeover.
 */

export type FireAlarmTie = "yes" | "no";

export function fireAlarmSetting(host: object): FireAlarmTie | "" {
  const value = (host as { readonly fireAlarmTieIn?: unknown }).fireAlarmTieIn;
  return value === "yes" || value === "no" ? value : "";
}

/** "yes", "on", "tie in" and "no", "off", "none"; "auto" or blank follow the doors. Null for anything else. */
export function fireAlarmValue(text: string): FireAlarmTie | "" | null {
  const want = text.trim().toLowerCase();
  if (/^(yes|on|true|tie[- ]?in)$/.test(want)) return "yes";
  if (/^(no|off|false|none)$/.test(want)) return "no";
  return want === "" || want === "auto" ? "" : null;
}

/** Whether these doors tie into the fire alarm. `doors`: the door Devices in question (a panel's, or the job's). */
export function tiesFireAlarm(host: object, doors: readonly Device[]): boolean {
  const set = fireAlarmSetting(host);
  if (set) return set === "yes";
  const working = doors.filter((door) => isWork(door));
  return working.length === 0 || working.some((door) => !readerSwapOnly(door));
}
