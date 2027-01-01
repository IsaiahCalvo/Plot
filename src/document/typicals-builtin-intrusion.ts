import { VERKADA_ALARM_TYPICALS } from "./typical-gen/presets/verkada-alarm.ts";
import { DSC_ALARM_TYPICALS } from "./typical-gen/presets/dsc-alarm.ts";
import { BOSCH_ALARM_TYPICALS } from "./typical-gen/presets/bosch-alarm.ts";
import { F141_BOSCH_TYPICALS, F141_DSC_TYPICALS } from "./typical-gen/presets/alarm-f141.ts";
import { F155_BOSCH_TYPICALS, F155_DSC_TYPICALS } from "./typical-gen/presets/alarm-f155.ts";
import { ALARM_I53, ALARM_I54 } from "./typical-gen/presets/alarm-relay-outputs.ts";
import { ALARM_I57 } from "./typical-gen/presets/napco-cellular.ts";
import { NAPCO_HEAD_TYPICALS } from "./typical-gen/presets/napco-alarm.ts";
import { NAPCO_POINT_TYPICALS } from "./typical-gen/presets/napco-alarm-points.ts";
import { F162_BOSCH_TYPICALS } from "./typical-gen/presets/alarm-f162.ts";
import { systemTypical } from "./typicals-builtin-systems.ts";
import type { Typical } from "./typicals.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";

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
  I9: "Double Door Position Contacts in Series on One Alarm Zone (two GRI 4460A)",
  I10: "Wired Duress Button on an Alarm Zone, Under Desk (LENS LD2)",
  I11: "Wireless Door Sensor, Battery (Verkada QC11-W)",
  I12: "Wireless Alarm Panel on PoE+ (Verkada BP32)",
  I13: "Touchscreen Keypad on PoE (Verkada BK22)",
  I14: "Wired Panic Button on a Verkada AX11 Input",
  I15: "Wireless Motion Sensor, Battery (Verkada QM11-W)",
  I16: "Recessed Door Position Contact on an Alarm Zone (Verkada BR13)",
  I17: "Wired Motion Sensor on the BSP Run (Verkada QM11-R)",
  // DSC PowerSeries Neo (KAL-612 fixes 120; presets/dsc-alarm.ts, docs/reference/products/dsc.md).
  I18: "Alarm Panel Head End (DSC HS2128, Transformer, Battery)",
  I19: "Zone Expander on Corbus (DSC HSM2108)",
  I20: "Keypad on Corbus (DSC HS2LCD)",
  I21: "Wired Motion Sensor on a DSC Zone (Bosch ISC-PDL1-W18G)",
  I22: "Siren on the DSC Bell Output (DSC SD-15W)",
  I23: "Door Position Contact on a DSC Zone (GRI 4460A)",
  I24: "Siren Output Module on Corbus (DSC HSM2204, Transformer, Battery)",
  // Wired panic buttons on a zone and Bosch G Series (KAL-612 fixes 128; presets/bosch-alarm.ts, docs/reference/products/bosch-intrusion.md).
  I32: "Wired Panic Button on a DSC Zone, Under Desk (Potter HUSD-15BL)",
  I33: "Overhead Door Contact on a DSC Zone, Floor Mount (GRI 200-36)",
  I26: "Control Panel Head End (Bosch B9512G, Transformer, Battery)",
  I27: "Octo-Input Module on SDI2 (Bosch B208)",
  I28: "Touch Screen Keypad on SDI2 (Bosch B942)",
  I29: "Wired Motion Sensor on a Bosch Point (Bosch ISC-PDL1-W18G)",
  I30: "Door Position Contact on a Bosch Point (GRI 4460A)",
  I31: "Wired Panic Button on a Bosch Point, Under Desk (Potter HUSD-15BL)",
  // Glass breaks, monitor points, a single-point module and key switches (KAL-612 fixes 141; presets/alarm-f141.ts).
  I34: "Glass Break Detector on a Bosch Point (Bosch DS1101i)",
  I35: "Glass Break Detector on a DSC Zone (Bosch DS1101i)",
  I36: "Fire Alarm or Building Alarm Relay on a Bosch Point",
  I37: "Fire Alarm or Building Alarm Relay on a DSC Zone",
  I38: "Single-Point Module at an Existing Device, on the POPIT Bus (Bosch D9127U, B299)",
  I39: "Arming Key Switch on a Bosch Point (Securitron KP1)",
  I40: "Arming Key Switch on a DSC Zone (Securitron KP1)",
  // The fire alarm panel's relays on one input module beside it (KAL-612 fixes 155; presets/alarm-f155.ts).
  I41: "Fire Alarm Input Module on SDI2, at the Fire Alarm Panel (Bosch B208)",
  I42: "Fire Alarm Input Module on Corbus, at the Fire Alarm Panel (DSC HSM2108)",
  // NAPCO Gemini C-Series (KAL-612 fixes 161; presets/napco-alarm.ts, docs/reference/products/napco-intrusion.md).
  I43: "Control Panel Head End (NAPCO GEMC-BURG256KT, Network Module, Built-In Dialer, Batteries)",
  I44: "Zone Expander on the Burg Bus (NAPCO GEMC-EZM8)",
  I45: "Keypad on the Burg Bus (NAPCO GEMC-BK1)",
  I46: "Wired Motion Sensor on a NAPCO Single-Point Module (Bosch ISC-PDL1-W18G, GEMC-BSLC-1PT)",
  I47: "Door Position Contact on a NAPCO Single-Point Module (GRI 4460A, GEMC-BSLC-1PT)",
  I48: "Glass Break Detector on a NAPCO Single-Point Module (Bosch DS1101i, GEMC-BSLC-1PT)",
  I49: "Fire Alarm or Building Alarm Relay on a NAPCO Single-Point Module (GEMC-BSLC-1PT)",
  I50: "Wired Panic Button on a NAPCO Single-Point Module, Under Desk (Potter HUSD-15BL)",
  I51: "Arming Key Switch on a NAPCO Single-Point Module (Securitron KP1)",
  I52: "Fire Alarm Input Module in the NAPCO Panel, with Fire Keypad (GEMC-F8ZCPIM, GEMC-FK1)",
  I53: "Relay Output Module to the Building Controls (DDC): Armed and Alarm Relays (Bosch B308 on SDI2)",
  I54: "Relay Output Module to the Building Controls (DDC): Armed and Alarm Relays (NAPCO GEMC-RM3008 on the Burg Bus)",
  // A new powered detector on its own single-point module (KAL-612 fixes 162; presets/alarm-f162.ts). I43 to I54 are fix 161's.
  I55: "Glass Break Detector on a Single-Point Module (Bosch DS1101i, D9127U)",
  I56: "Wired Motion Sensor on a Single-Point Module (Bosch ISC-PDL1-W18G, D9127U)",
  // The NAPCO panel with a cellular communicator, when the set shows one (KAL-612 fixes 167; presets/napco-cellular.ts).
  I57: "Control Panel Head End with Cellular (NAPCO GEMC-BURG256KT, StarLink SLE-LTEV-CB, Network Module, Batteries)",
};

/**
 * The head end (I1) draws the first expander beside the panel, but each BE32
 * is a Device of its own (Type I2) and counts there: I1 does not list it, so
 * the bill of materials buys one per BE on the plan, not one more per panel.
 */
const OWN_DEVICE: Readonly<Record<string, readonly string[]>> = { I1: ["BE32-HW"] };

/** Parts a Device takes more than one of: I9's two leaves each get a contact (Mountainside gap 6). */
const PER_DEVICE: Readonly<Record<string, Readonly<Record<string, number>>>> = { I9: { "4460A": 2 } };

/**
 * A door contact on a pair of doors (`device set --leaves 2`) is one on each leaf, in series on the same point: the
 * engineer daisy chains double door contacts to one point (blind test set 10 job 04, answer E201 general note 5 and E401 note 9;
 * KAL-612 fixes 162 item 3). The row buys one a leaf; the point stays one.
 */
const PER_LEAF: Readonly<Record<string, readonly string[]>> = { I6: ["4460A"], I16: ["BR13-HW"], I23: ["4460A"], I30: ["4460A"] };

const DSC_MAKERS = ["DSC", "Bosch", "GRI", "Potter", "Securitron", "Eastern DataComm"];
const BOSCH_MAKERS = ["Bosch", "GRI", "Potter", "Securitron", "Eastern DataComm"];
const NAPCO_MAKERS = ["NAPCO", "Bosch", "GRI", "Potter", "Securitron", "Altronix", "Eastern DataComm"];
const NAPCO_SET: readonly TypicalSpec[] = [...NAPCO_HEAD_TYPICALS, ...NAPCO_POINT_TYPICALS, ALARM_I54, ALARM_I57];
const DSC_SET: readonly TypicalSpec[] = [...DSC_ALARM_TYPICALS, ...F141_DSC_TYPICALS, ...F155_DSC_TYPICALS];
const BOSCH_SET: readonly TypicalSpec[] = [...BOSCH_ALARM_TYPICALS, ...F141_BOSCH_TYPICALS, ...F155_BOSCH_TYPICALS, ALARM_I53, ...F162_BOSCH_TYPICALS];

export const BUILTIN_INTRUSION: readonly Typical[] = [...VERKADA_ALARM_TYPICALS, ...DSC_SET, ...BOSCH_SET, ...NAPCO_SET].map((spec) => {
  const dsc = DSC_SET.includes(spec);
  const bosch = BOSCH_SET.includes(spec);
  const napco = NAPCO_SET.includes(spec);
  const typical = systemTypical(spec, "alarm", SUBTITLES[spec.code] ?? "", dsc ? DSC_MAKERS : bosch ? BOSCH_MAKERS : napco ? NAPCO_MAKERS : ["Verkada", "GRI", "Eastern DataComm"]);
  const skip = OWN_DEVICE[spec.code] ?? [];
  const qty = PER_DEVICE[spec.code] ?? {};
  const leaf = PER_LEAF[spec.code] ?? [];
  const parts = typical.parts
    .filter((part) => !skip.includes(part.partNumber))
    .map((part) => (qty[part.partNumber] ? { ...part, qty: qty[part.partNumber] } : part))
    .map((part) => (leaf.includes(part.partNumber) ? { ...part, perLeaf: true as const } : part));
  return skip.length || Object.keys(qty).length || leaf.length ? { ...typical, parts } : typical;
});
