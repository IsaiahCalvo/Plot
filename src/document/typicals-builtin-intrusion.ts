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
  I7: "Wireless Alarm Hub on PoE (Verkada WH52)",
  I8: "Wireless Panic Button, Battery (Verkada BR33)",
};

/**
 * The head end (I1) draws the first expander beside the panel, but each BE32
 * is a Device of its own (Type I2) and counts there: I1 does not list it, so
 * the bill of materials buys one per BE on the plan, not one more per panel.
 */
const OWN_DEVICE: Readonly<Record<string, readonly string[]>> = { I1: ["BE32-HW"] };

export const BUILTIN_INTRUSION: readonly Typical[] = VERKADA_ALARM_TYPICALS.map((spec) => {
  const typical = systemTypical(spec, "alarm", SUBTITLES[spec.code] ?? "", ["Verkada", "GRI"]);
  const skip = OWN_DEVICE[spec.code] ?? [];
  return skip.length ? { ...typical, parts: typical.parts.filter((part) => !skip.includes(part.partNumber)) } : typical;
});
