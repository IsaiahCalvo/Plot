import { cableTypeIdFor } from "./cable-types.ts";
import { emptyOperation, type Typical, type TypicalPart } from "./typicals.ts";

/**
 * Point-to-point radios in the built-in library (kind "misc", family M), so a
 * Device can draw its beam on the Coverage Layer (docs/ui/build-v4/TOOLS-2.md).
 * M8 names no product: it draws Plot's starting beam (10°, 1,000 ft) until he
 * types the maker's. M9 is Ubiquiti's airFiber 60 LR, with its figures from
 * Ubiquiti's tech specs (radio-range.ts). Both take one CAT6 PoE home run.
 * Forms only: no drawing yet.
 */

function part(key: number, description: string, maker = "", partNumber = ""): TypicalPart {
  return { key, description, maker, partNumber, byOthers: false };
}

function radio(id: string, number: number, subtitle: string, parts: readonly TypicalPart[]): Typical {
  return {
    id,
    kind: "misc",
    family: "M",
    number,
    title: "Layout and Wiring",
    subtitle,
    drawing: { kind: "none" },
    parts,
    operation: emptyOperation(),
    notes: ["Aim each radio at the other. Keep the path between them clear."],
    defaultCable: { kind: "list", items: [{ cableTypeId: cableTypeIdFor("A1"), count: 1 }] },
    cableLabelRule: "PTP-yy-zz",
    pinned: false,
    library: { id, version: 1 },
  };
}

export const BUILTIN_M8 = radio("lib-misc-m8", 8, "Point-to-Point Radio", [part(1, "Point-to-Point Radio"), part(2, "Pole or Wall Mount")]);

export const BUILTIN_M9 = radio("lib-misc-m9", 9, "Point-to-Point Radio, Ubiquiti airFiber 60 LR", [
  part(1, "Point-to-Point Radio, 60 GHz Long Range", "Ubiquiti", "AF60-LR"),
  part(2, "Pole or Wall Mount"),
]);

export const BUILTIN_RADIOS: readonly Typical[] = [BUILTIN_M8, BUILTIN_M9];
