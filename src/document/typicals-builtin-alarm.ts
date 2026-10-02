import { cableTypeIdFor } from "./cable-types.ts";
import { INTRUSION_M6 } from "./typical-gen/presets/intrusion.ts";
import { CELLULAR_M7 } from "./typical-gen/presets/cellular.ts";
import { emptyOperation, type Typical } from "./typicals.ts";

/**
 * EDC's intrusion alarm (M6, Honeywell VISTA-21iP) and cellular booster (M7,
 * WilsonPro Enterprise 1300) in the built-in library, kind "misc", family M.
 * Drawn from their generator presets, so they print on the detail sheet.
 * Sources: docs/ui/build-v3/typical-gen/intrusion-cellular.md.
 */

export const BUILTIN_M6: Typical = {
  id: "lib-misc-m6",
  kind: "misc",
  family: "M",
  number: 6,
  title: "Detail",
  subtitle: "Intrusion Alarm, Honeywell VISTA-21iP (Keypad, Door Contact, Motion, Glass Break, Siren)",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [
    { key: 1, description: "Control Panel with IP Communicator", maker: "Honeywell", partNumber: "VISTA-21iP", byOthers: false },
    { key: 2, description: "12 VDC 4 Ah Sealed Lead-Acid Battery", maker: "Honeywell", partNumber: "467", byOthers: false },
    { key: 3, description: "LTE Communicator Module", maker: "Honeywell", partNumber: "LTE-21V", byOthers: false },
    { key: 4, description: "Plug-In Transformer, 16.5 VAC 40 VA", maker: "Honeywell", partNumber: "1361-GT", byOthers: false },
    { key: 5, description: "Duplex Receptacle, 120 VAC, Unswitched", maker: "", partNumber: "", byOthers: true },
    { key: 6, description: "Alpha Display Keypad", maker: "Honeywell", partNumber: "6160", byOthers: false },
    { key: 7, description: "Recessed Door Contact, 3/4\", Closed Loop", maker: "Interlogix", partNumber: "1078C", byOthers: false },
    { key: 8, description: "PIR Motion Detector", maker: "Honeywell", partNumber: "IS3035", byOthers: false },
    { key: 9, description: "Acoustic Glass Break Detector", maker: "Honeywell", partNumber: "FG-1625", byOthers: false },
    { key: 10, description: "Electronic Siren, 6-12 VDC", maker: "Honeywell", partNumber: "702", byOthers: false },
  ],
  operation: emptyOperation(),
  notes: INTRUSION_M6.notes?.paragraphs ?? [],
  defaultCable: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("D4"), count: 1 }] },
  cableLabelRule: "MD-yy-zz",
  pinned: false,
  library: { id: "lib-misc-m6", version: 1 },
  wiring: INTRUSION_M6,
};

export const BUILTIN_M7: Typical = {
  id: "lib-misc-m7",
  kind: "misc",
  family: "M",
  number: 7,
  title: "Detail",
  subtitle: "Cellular Booster, WilsonPro Enterprise 1300 (Donor, Surge, Taps, Domes)",
  drawing: { kind: "generated", generator: "typical-gen", spec: null },
  parts: [
    { key: 1, description: "Wideband Directional Antenna, Outdoor", maker: "WilsonPro", partNumber: "311233", byOthers: false },
    { key: 2, description: "Antenna Pipe Mast on Non-Penetrating Roof Mount", maker: "", partNumber: "", byOthers: true },
    { key: 3, description: "Lightning Surge Protector, 50 Ohm", maker: "WilsonPro", partNumber: "859902", byOthers: false },
    { key: 4, description: "Enterprise 1300 Cell Signal Amplifier", maker: "WilsonPro", partNumber: "460149", byOthers: false },
    { key: 5, description: "3/4\" Fire-Rated Plywood Backboard", maker: "", partNumber: "", byOthers: true },
    { key: 6, description: "Telecommunications Ground Bar", maker: "", partNumber: "", byOthers: true },
    { key: 7, description: "Tap, -10 dB, 50 Ohm", maker: "WilsonPro", partNumber: "859119", byOthers: false },
    { key: 8, description: "Splitter, 2-Way, -3 dB, 50 Ohm", maker: "WilsonPro", partNumber: "859105", byOthers: false },
    { key: 9, description: "Dome Ceiling Antenna, Indoor, 50 Ohm (Qty 3)", maker: "WilsonPro", partNumber: "304412", byOthers: false },
  ],
  operation: emptyOperation(),
  notes: CELLULAR_M7.notes?.paragraphs ?? [],
  defaultCable: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("J2"), count: 1 }] },
  cableLabelRule: "IN-yy-zz",
  pinned: false,
  library: { id: "lib-misc-m7", version: 1 },
  wiring: CELLULAR_M7,
};

export const BUILTIN_ALARM_CELLULAR: readonly Typical[] = [BUILTIN_M6, BUILTIN_M7];
