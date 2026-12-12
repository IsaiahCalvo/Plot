import { cableTypeIdFor } from "./cable-types.ts";
import type { CableSpec } from "./device-links.ts";
import { DOOR_LENEL_INTERCOM_MORTISE, DOOR_MERCURY_QEL, HID_RPK40_KEY, KEYPAD_LENEL_I25, READER_ONLY_WIEGAND } from "./typical-gen/presets/door-lenel-f129.ts";
import { DOOR_GRANDSTREAM_GDS3710, INTERCOM_AIPHONE_MASTER, INTERCOM_GRANDSTREAM_STATION } from "./typical-gen/presets/intercom-f129.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { networkTypical } from "./typicals-builtin-network.ts";
import { systemTypical } from "./typicals-builtin-systems.ts";
import type { Typical, TypicalPart } from "./typicals.ts";
import { MERCURY_READER_ROW } from "./typicals-builtin-plain.ts";

/**
 * Intercom, door and keypad Typicals from blind test set 8 (KAL-612 fixes 129). Sources are on each wiring preset
 * (intercom-f129.ts, door-lenel-f129.ts).
 */

type Row = Omit<TypicalPart, "key">;
const row = (description: string, maker = "", partNumber = "", extra: Partial<TypicalPart> = {}): Row => ({ description, maker, partNumber, byOthers: false, ...extra });
const others = (description: string): Row => row(description, "", "", { byOthers: true });
const cables = (...codes: string[]): CableSpec => ({ kind: "list", items: codes.map((code) => ({ cableTypeId: cableTypeIdFor(code), count: 1 })) });

function door(number: number, subtitle: string, rows: Row[], wiring: TypicalSpec, cable: CableSpec, labelRule = "CR-D-xx-yy"): Typical {
  const [ingress, egress, fireAlarm] = (wiring.notes?.paragraphs ?? []).map((p) => p.replace(/^[^:]+:\s*/, ""));
  const id = `lib-door-a${number}`;
  return {
    id,
    kind: "door",
    family: "A",
    number,
    title: "Layout and Wiring",
    subtitle,
    drawing: { kind: "generated", generator: "typical-gen", spec: null },
    parts: rows.map((one, index) => ({ key: index + 1, ...one })),
    operation: { ingress: ingress ?? "", egress: egress ?? "", fireAlarm: fireAlarm ?? "" },
    notes: ["Cable Label: xx-Floor Number, yy-Device Number.", ...(wiring.notes?.paragraphs.slice(3) ?? [])],
    defaultCable: cable,
    cableLabelRule: labelRule,
    pinned: false,
    library: { id, version: 1 },
    wiring,
  };
}

const CONTACT = row("Door Contact", "GRI", "4460A");
const BOX = others("Junction Box");
const [rpkWhat] = HID_RPK40_KEY.split(", HID ");

/** K3: Aiphone IX-MV7-HB-L master station on its desk stand (Harrison spec item 3). */
export const BUILTIN_K3: Typical = { ...networkTypical(INTERCOM_AIPHONE_MASTER), id: "lib-intercom-k3", kind: "intercom", subtitle: "Aiphone IX-MV7-HB-L Master Station, Desk Stand, PoE", library: { id: "lib-intercom-k3", version: 1 } };

/** K4: Grandstream GSC3570 indoor station on its wall bracket (Washington Irving). */
export const BUILTIN_K4: Typical = { ...networkTypical(INTERCOM_GRANDSTREAM_STATION), id: "lib-intercom-k4", kind: "intercom", subtitle: "Grandstream GSC3570 Indoor Station, Wall Bracket, PoE", library: { id: "lib-intercom-k4", version: 1 } };

/** A53: A41's door with a Grandstream GDS3710 door station released through a panel input. */
export const BUILTIN_A53 = door(53, "Card Reader Door, Grandstream GDS3710 Door Station Released through a Panel Input, Electric Strike, REX Motion Sensor", [
  CONTACT,
  row("Multi-Technology Mullion Card Reader", "Schlage", "MT11"),
  row("Request-to-exit Motion Sensor", "Bosch", "DS160"),
  row("Electric Strike, fail secure, recessed (allowance)", "HES", "1006-630"),
  row("IP Video Door Station, surface mount", "Grandstream", "GDS3710"),
  BOX,
], DOOR_GRANDSTREAM_GDS3710, cables("L", "A1", "E1"));

/** A54: Lenel door, Schlage L9092EU-RX mortise lock, HID RPK40, Aiphone IX-DV released through a panel input (Waterfowl). */
export const BUILTIN_A54 = door(54, "Card Reader Door, Electrified Mortise Lock with RX Switch (Schlage L9092EU-RX), Aiphone IX-DV Door Station Released through a Panel Input", [
  CONTACT,
  row(rpkWhat!, "HID", "RPK40"),
  row("Electrified Mortise Lock with RX Switch, 12/24 VDC, fail secure", "Schlage", "L9092EU-RX"),
  others("Electrified Power Transfer Hinge"),
  row("IX Series Video Door Station, surface mount", "Aiphone", "IX-DV"),
  BOX,
], DOOR_LENEL_INTERCOM_MORTISE, cables("LW", "A1", "E1"));

/** A55: Mercury door with a Von Duprin QEL exit device through an EPT-10, as Verkada's A28 (Harrison SE500 D01). */
export const BUILTIN_A55 = door(55, "Card Reader Door, Exit Device with Electric Latch Retraction (QEL) and RX Switch, EPT-10, Lock Power Supply", [
  CONTACT,
  MERCURY_READER_ROW,
  row("Exit Device with Quiet Electric Latch Retraction (QEL) and RX Switch, 24 VDC", "Von Duprin", "QEL98/99", { byOthers: true }),
  row("Electric Power Transfer, 10 Wires", "Von Duprin", "EPT-10"),
  BOX,
], DOOR_MERCURY_QEL, cables("L"));

/** A56: a Wiegand reader with keypad alone, no door hardware (Waterfowl's arm and disarm reader). */
export const BUILTIN_A56 = door(56, "Card Reader with Keypad Only, No Door Hardware (Arm and Disarm, Time Clock), Wiegand", [
  row(rpkWhat!, "HID", "RPK40"),
  BOX,
], READER_ONLY_WIEGAND, cables("L5"));

/** I25: Lenel LNL-CK command keypad on RS-485 to the controller (Waterfowl). */
export const BUILTIN_I25: Typical = systemTypical(KEYPAD_LENEL_I25, "alarm", "Command Keypad on RS-485 (Lenel LNL-CK)", ["Lenel"]);

export const BUILTIN_F129: readonly Typical[] = [BUILTIN_K3, BUILTIN_K4, BUILTIN_A53, BUILTIN_A54, BUILTIN_A55, BUILTIN_A56, BUILTIN_I25];
