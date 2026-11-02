import { VERKADA_ALARM_TYPICALS } from "./typical-gen/presets/verkada-alarm.ts";
import { systemTypical } from "./typicals-builtin-systems.ts";
import type { Typical } from "./typicals.ts";

/**
 * EDC's Verkada intrusion alarm Typicals (kind "alarm", family I) in the
 * built-in library, drawn from their generator presets (verkada-alarm.ts).
 * Facts and pages: docs/reference/products/verkada-alarms.md.
 */
const SUBTITLES: Readonly<Record<string, string>> = {
  I1: "Alarm Panel Head End (Verkada BP52, Battery, Cellular, Expander Bus, Fire Alarm Tie-In)",
  I2: "Alarm Expander on RS-485 (Verkada BE32)",
  I3: "Touchscreen Keypad on RS-485 (Verkada BK22)",
  I4: "Wired Motion Sensor on an Alarm Zone (Verkada BR11)",
  I5: "Siren Strobe on RS-485 (Verkada BZ32)",
  I6: "Door Position Contact on an Alarm Zone (GRI 4460A)",
};

export const BUILTIN_INTRUSION: readonly Typical[] = VERKADA_ALARM_TYPICALS.map((spec) => systemTypical(spec, "alarm", SUBTITLES[spec.code] ?? "", ["Verkada", "GRI"]));
