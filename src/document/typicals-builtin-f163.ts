import { cableTypeIdFor } from "./cable-types.ts";
import type { CableSpec } from "./device-links.ts";
import { DOOR_OPERATOR_OPENING, DOOR_PAIR_STATION, DOOR_QEL_OPERATOR_KEY_SWITCH, DOOR_QEL_OPERATOR_STATION } from "./typical-gen/presets/door-operator-f163.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { MERCURY_READER_ROW } from "./typicals-builtin-plain.ts";
import type { Typical, TypicalPart } from "./typicals.ts";

/**
 * Doors and openings from blind test set 10 (KAL-612 fixes 163): an operator opening with no reader (D6), a reader door
 * with an operator, its sequencer and a key switch (A61), the same with a video door station (A62), and a pair of doors
 * with a lock and power transfer on each leaf and a video door station (A63). Sources are on each wiring preset
 * (door-operator-f163.ts).
 */

type Row = Omit<TypicalPart, "key">;
const row = (description: string, maker = "", partNumber = "", extra: Partial<TypicalPart> = {}): Row => ({ description, maker, partNumber, byOthers: false, ...extra });
const others = (description: string, extra: Partial<TypicalPart> = {}): Row => row(description, "", "", { byOthers: true, ...extra });
const counted = (...items: [string, number][]): CableSpec => ({ kind: "list", items: items.map(([code, count]) => ({ cableTypeId: cableTypeIdFor(code), count })) });

function door(family: "A" | "D", number: number, subtitle: string, rows: Row[], wiring: TypicalSpec, cable: CableSpec, labelRule = "CR-D-xx-yy"): Typical {
  const paragraphs = wiring.notes?.paragraphs ?? [];
  const [ingress, egress, fireAlarm] = paragraphs.map((p) => p.replace(/^[^:]+:\s*/, ""));
  const id = `lib-door-${family.toLowerCase()}${number}`;
  return {
    id,
    kind: "door",
    family,
    number,
    title: "Layout and Wiring",
    subtitle,
    drawing: { kind: "generated", generator: "typical-gen", spec: null },
    parts: rows.map((one, index) => ({ key: index + 1, ...one })),
    operation: { ingress: ingress ?? "", egress: egress ?? "", fireAlarm: fireAlarm ?? "" },
    notes: ["Cable Label: xx-Floor Number, yy-Device Number.", ...paragraphs.slice(3)],
    defaultCable: cable,
    cableLabelRule: labelRule,
    pinned: false,
    library: { id, version: 1 },
    wiring,
  };
}

const CONTACT = row("Door Contact", "GRI", "4460A");
const OPERATOR = others("Automatic Door Operator");
const BUTTONS = others("Push to Open Button, Entry and Exit", { qty: 2 });
const SEQUENCER = row("Door Sequencer Logic Relay, 12-24 VAC/VDC, 4 Dry Inputs, 3 Form C Relays", "Camden", "CX-33");
const BOX = others("Junction Box");
const QEL = row("Exit Device with Quiet Electric Latch Retraction (QEL) and RX Switch, 24 VDC", "Von Duprin", "QEL98/99", { byOthers: true });
const EPT10 = row("Electric Power Transfer, 10 Wires", "Von Duprin", "EPT-10");
const KEY_SWITCH = row("Tubular Key Switch, Alternate Action (Maintained), SPDT, Bi-Color LED, Stainless Plate", "Securitron", "KP1A");
const STATION = row("IX Series Video Door Station, Surface Mount", "Aiphone", "IX-DA");

export const BUILTIN_D6 = door("D", 6, "Automatic Door Operator Opening, No Reader, No Lock, Push to Open Buttons through an ADO Sequencer the Panel Enables", [
  OPERATOR, BUTTONS, SEQUENCER, BOX,
], DOOR_OPERATOR_OPENING, counted(["D1", 1]), "SEQ-D-xx-yy");

export const BUILTIN_A61 = door("A", 61, "Card Reader Door, Exit Device with Electric Latch Retraction (QEL), EPT-10, Key Switch Inside, Automatic Door Operator and Push to Open Buttons through an ADO Sequencer", [
  CONTACT, MERCURY_READER_ROW, QEL, EPT10, KEY_SWITCH, OPERATOR, BUTTONS, SEQUENCER, BOX,
], DOOR_QEL_OPERATOR_KEY_SWITCH, counted(["L", 1], ["E1", 1], ["D1", 1]));

export const BUILTIN_A62 = door("A", 62, "Card Reader Door, Exit Device with Electric Latch Retraction (QEL), EPT-10, Key Switch Inside, Automatic Door Operator through an ADO Sequencer, Aiphone IX-DA Door Station Released through a Panel Input", [
  CONTACT, MERCURY_READER_ROW, QEL, EPT10, KEY_SWITCH, OPERATOR, BUTTONS, SEQUENCER, STATION, BOX,
], DOOR_QEL_OPERATOR_STATION, counted(["L", 1], ["E1", 2], ["D1", 1], ["A1", 1]));

export const BUILTIN_A63 = door("A", 63, "Pair of Doors, Card Reader, Electrified Lock and Power Transfer on Each Leaf, Two Door Contacts, Aiphone IX-DA Door Station Released through a Panel Input", [
  { ...CONTACT, perLeaf: true }, MERCURY_READER_ROW, others("Electrified Lock with REX Switch, Lockset or Exit Device with Latch Retraction", { perLeaf: true }), others("Electrified Power Transfer Hinge", { perLeaf: true }), STATION, BOX,
], DOOR_PAIR_STATION, counted(["L", 1], ["L4", 1], ["A1", 1], ["E1", 1]));

export const BUILTIN_F163: readonly Typical[] = [BUILTIN_D6, BUILTIN_A61, BUILTIN_A62, BUILTIN_A63];
