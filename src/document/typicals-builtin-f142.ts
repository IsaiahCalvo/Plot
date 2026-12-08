import { cableTypeIdFor } from "./cable-types.ts";
import type { CableSpec } from "./device-links.ts";
import { DESK_RELEASE_A57, DOOR_QEL_KEY_SWITCH, LOCKDOWN_A58 } from "./typical-gen/presets/access-buttons-f142.ts";
import { DOOR_2N_GATE } from "./typical-gen/presets/door-2n-gate.ts";
import { DOOR_LOCKSET_KEY_SWITCH } from "./typical-gen/presets/door-key-switch-f150.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import type { Typical, TypicalPart } from "./typicals.ts";
import { MERCURY_READER_ROW } from "./typicals-builtin-plain.ts";

/**
 * Buttons, a key switch door and a 2N gate from blind test set 9 (KAL-612 fixes 142). Sources are on each wiring
 * preset (access-buttons-f142.ts, door-2n-gate.ts).
 */

type Row = Omit<TypicalPart, "key">;
const row = (description: string, maker = "", partNumber = "", extra: Partial<TypicalPart> = {}): Row => ({ description, maker, partNumber, byOthers: false, ...extra });
const others = (description: string): Row => row(description, "", "", { byOthers: true });
const cables = (...codes: string[]): CableSpec => ({ kind: "list", items: codes.map((code) => ({ cableTypeId: cableTypeIdFor(code), count: 1 })) });

interface Words { readonly ingress: string; readonly egress: string; readonly fireAlarm: string }

function door(family: "A" | "D", number: number, subtitle: string, rows: Row[], wiring: TypicalSpec, cable: CableSpec, labelRule: string, words?: Words): Typical {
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
    operation: words ?? { ingress: ingress ?? "", egress: egress ?? "", fireAlarm: fireAlarm ?? "" },
    notes: words
      ? [...paragraphs.map((p) => p.replace(/^\d+\.\s*/, "")), "Cable Label: xx-Floor Number, yy-Device Number."]
      : ["Cable Label: xx-Floor Number, yy-Device Number.", ...paragraphs.slice(3)],
    defaultCable: cable,
    cableLabelRule: labelRule,
    pinned: false,
    library: { id, version: 1 },
    wiring,
  };
}

// The single gang box behind each button is drawn on the detail (by others) and needs no parts row, as LNL-CK's box.

/** A57: a door release button at a desk, on a panel input (Baxter E501). */
export const BUILTIN_A57 = door("A", 57, "Door Release Button at a Desk, on an Access Control Panel Input", [
  // Dortronics 5211 (data sheet 0L-5211MGXE1: 1-9/16 in mushroom on a single gang stainless plate, MP23 momentary 1 N.O.
  // 1 N.C., cap /B black stocked, xE6 custom engraved), so it names its door. Baxter E501 and Ravenwood (blind test set 10
  // job 03) name no model; round 3 bought it as TBD, TBD (KAL-612 fix 169).
  row("Door Release Pushbutton, 1-9/16 in black mushroom, momentary, 1 N.O. and 1 N.C., single gang stainless plate, engraved for its door", "Dortronics", "5211-MP23/BXE6"),
], DESK_RELEASE_A57, cables("E1"), "REL-xx-yy", {
  ingress: "Staff press the button: the panel unlocks the door it is set for, for a few seconds, and logs it.",
  egress: "No lock at the button. The door keeps its own Typical.",
  fireAlarm: "No lock at the button; a fire alarm changes nothing here.",
});

/** A58: a lockdown button on a panel input (Baxter E501). */
export const BUILTIN_A58 = door("A", 58, "Lockdown Button on an Access Control Panel Input, Locks the Lockdown Group", [
  // STI's Stopper Station with its shield (sti-global.com SS2422LD-EN: blue, key-to-reset, raised LOCKDOWN label, two Form C
  // contacts, shield against a press by accident), the family EDC sells as LENSLD1 (SS2400LD-EN, lens-products.ts).
  row("Stopper Station Push Button with Shield, Blue, Key-to-Reset, LOCKDOWN Label, 2 Form C Contacts", "STI", "SS2422LD-EN"),
], LOCKDOWN_A58, cables("E1"), "LKD-xx-yy", {
  ingress: "Lift the cover and press: the panel locks every door in the lockdown group. Readers stay on for the groups the owner picks.",
  egress: "No lock at the button. Each door keeps free egress by its own hardware.",
  fireAlarm: "No lock at the button; a fire alarm still releases the doors it releases.",
});

/** A59: A55's exit device door with a Securitron KP1A key switch inside on a panel input (Baxter E502 details 1 and 3; KAL-612 fixes 166). */
export const BUILTIN_A59 = door("A", 59, "Card Reader Door, Exit Device with Electric Latch Retraction (QEL) and RX Switch, EPT-10, Key Switch Inside", [
  row("Door Contact", "GRI", "4460A"),
  MERCURY_READER_ROW,
  row("Exit Device with Quiet Electric Latch Retraction (QEL) and RX Switch, 24 VDC", "Von Duprin", "QEL98/99", { byOthers: true }),
  row("Electric Power Transfer, 10 Wires", "Von Duprin", "EPT-10"),
  row("Tubular Key Switch, Alternate Action (Maintained), SPDT, Bi-Color LED, Stainless Plate", "Securitron", "KP1A"),
  others("Junction Box"),
], DOOR_QEL_KEY_SWITCH, cables("L", "E1"), "CR-D-xx-yy");

/** A60: A1's lockset door with a Securitron KP1A key switch inside on a panel input (Baxter E501; KAL-612 fixes 150). */
export const BUILTIN_A60 = door("A", 60, "Card Reader Door, Electrified Lockset (Mortise or Cylindrical) with REX Switch, Key Switch Inside", [
  row("Door Contact", "GRI", "4460A"),
  MERCURY_READER_ROW,
  row("Electrified Lockset, Mortise or Cylindrical, with REX Switch, fail secure, 24 VDC", "", "", { byOthers: true }),
  others("Electrified Power Transfer Hinge"),
  row("Tubular Key Switch, Alternate Action (Maintained), SPDT, Bi-Color LED, Stainless Plate", "Securitron", "KP1A"),
  others("Junction Box"),
], DOOR_LOCKSET_KEY_SWITCH, cables("L", "E1"), "CR-D-xx-yy");

/** D5: a 2N IP Verso with reader and keypad modules on a pedestal, the gate's own controller (Fox Lane E9.02). */
export const BUILTIN_D5 = door("D", 5, "2N Vehicle Gate, IP Verso with Card Reader and Keypad on a Pedestal, Barrier Arm Operator", [
  row("IP Video Intercom Main Unit with Camera, Nickel (9155101CB in black)", "2N", "9155101C"),
  row("Secured 13.56 MHz RFID Card Reader Module with NFC (HID iClass, Seos)", "2N", "9155086"),
  row("Keypad Module", "2N", "9155031"),
  row("Surface Frame for 3 Modules", "2N", "9155023"),
  row("Gooseneck Pedestal for the Station"),
  others("Barrier Arm Operator"),
], DOOR_2N_GATE, cables("A7", "E2"), "IC-xx-yy");

export const BUILTIN_F142: readonly Typical[] = [BUILTIN_A57, BUILTIN_A58, BUILTIN_A59, BUILTIN_A60, BUILTIN_D5];
