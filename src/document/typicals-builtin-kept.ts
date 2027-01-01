import { cableTypeIdFor } from "./cable-types.ts";
import type { CableSpec } from "./device-links.ts";
import { DOOR_VERKADA_INTERCOM_KEPT } from "./typical-gen/presets/door-intercom-kept.ts";
import { DOOR_AIPHONE_IX_DV_MERCURY } from "./typical-gen/presets/door-aiphone-mercury.ts";
import { DOOR_MERCURY_EXIT_TRIM, DOOR_MERCURY_ND80 } from "./typical-gen/presets/door-lock-allowance.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import type { Typical, TypicalPart } from "./typicals.ts";

/**
 * Door Typicals from blind test set 2, round 3 (KAL-612 fixes 36): a door its existing Verkada intercom keeps running
 * (Ringwood, job 07), and EDC's Mercury doors on OWNCS (job 09): an Aiphone IX-DV released through a panel input, and
 * the locks EDC carries as allowances. Sources are on each wiring preset.
 */

type Row = Omit<TypicalPart, "key">;
const row = (description: string, maker = "", partNumber = "", extra: Partial<TypicalPart> = {}): Row => ({ description, maker, partNumber, byOthers: false, ...extra });
const cables = (...codes: string[]): CableSpec => ({ kind: "list", items: codes.map((code) => ({ cableTypeId: cableTypeIdFor(code), count: 1 })) });

function door(number: number, subtitle: string, rows: Row[], wiring: TypicalSpec, cable: CableSpec): Typical {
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
    cableLabelRule: "CR-D-xx-yy",
    pinned: false,
    library: { id, version: 1 },
    wiring,
  };
}

const CONTACT = row("Door Contact", "GRI", "4460A");
const BOX = row("Junction Box", "", "", { byOthers: true });

/** A40: the existing Verkada intercom keeps running the door; only a door contact is new (Ringwood AC-Door-1). */
export const BUILTIN_A40 = door(40, "Door Run by Its Existing Verkada Intercom, Existing Lock Kept, New Door Contact", [
  CONTACT,
  row("Video Intercom, existing, stays and runs the door", "", "", { existing: true }),
  row("Electrified Lock, existing, stays", "", "", { existing: true }),
  BOX,
], DOOR_VERKADA_INTERCOM_KEPT, cables("L3"));

/** A41: a Mercury door whose Aiphone IX-DV releases it through a panel input (OWNCS SEC-K01). */
export const BUILTIN_A41 = door(41, "Card Reader Door, Aiphone IX-DV Door Station Released through a Panel Input, Electric Strike, REX Motion Sensor", [
  CONTACT,
  row("Multi-Technology Mullion Card Reader", "Schlage", "MT11"),
  row("Request-to-exit Motion Sensor", "Bosch", "DS160"),
  row("Electric Strike, fail secure, recessed (allowance)", "HES", "1006-630"),
  row("IX Series Video Door Station, surface mount", "Aiphone", "IX-DV"),
  BOX,
], DOOR_AIPHONE_IX_DV_MERCURY, cables("L", "A1", "E1"));

/** A42: a Mercury door with Schlage's electrified lever and an EPT-10, both allowances (OWNCS calculator). */
export const BUILTIN_A42 = door(42, "Card Reader Door, Electrified Cylindrical Lever with RX Switch (Schlage ND80EU), EPT-10, Lock Allowance", [
  CONTACT,
  row("Multi-Technology Mullion Card Reader", "Schlage", "MT11"),
  row("Electrified Cylindrical Lever with RX Switch, fail secure, less cylinder (allowance)", "Schlage", "ND80EU-RX"),
  row("Electric Power Transfer, 10 Wires (allowance)", "Von Duprin", "EPT-10"),
  BOX,
], DOOR_MERCURY_ND80, cables("L"));

/** A43: a Mercury door with an exit-only device, motorized lever trim and RX, through an EPT-10, all allowances (OWNCS). */
export const BUILTIN_A43 = door(43, "Card Reader Door, Exit Device with Motorized Lever Trim and RX Switch (Von Duprin 9927-EO, M996L), EPT-10, Lock Allowance", [
  { ...CONTACT, perLeaf: true },
  row("Multi-Technology Mullion Card Reader", "Schlage", "MT11"),
  row("Exit Device, Surface Vertical Rod, Exit Only, with RX Switch (allowance)", "Von Duprin", "9927-EO-F-RX", { perLeaf: true }),
  row("Motorized Lever Trim (allowance)", "Von Duprin", "M996L-R/V", { perLeaf: true }),
  row("Electric Power Transfer, 10 Wires (allowance)", "Von Duprin", "EPT-10", { perLeaf: true }),
  BOX,
], DOOR_MERCURY_EXIT_TRIM, cables("L"));

export const BUILTIN_KEPT_AND_MERCURY_DOORS: readonly Typical[] = [BUILTIN_A40, BUILTIN_A41, BUILTIN_A42, BUILTIN_A43];
