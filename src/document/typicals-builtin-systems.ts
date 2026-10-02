import { cableTypeIdFor } from "./cable-types.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import { LENS_TYPICALS } from "./typical-gen/presets/lens-index.ts";
import type { PartSpec, TypicalSpec } from "./typical-gen/types.ts";
import { emptyOperation, type Typical, type TypicalKind, type TypicalPart } from "./typicals.ts";

/**
 * EDC's school-system Typicals in the built-in library: LENS lockdown
 * (kind "lens", family X) and clocks (kind "clock", family Z). Each is
 * drawn from its generator preset, with its keyed parts, notes, cable label
 * rule and default cable taken from the preset, so it drops into a job like
 * the paging V family.
 */

/** Subtitles, by code: what the detail shows. */
const SUBTITLES: Readonly<Record<string, string>> = {
  X1: "IP Lockdown Button (PoE)",
  X2: "Wired Lockdown Station on an IP-1522LR",
  X3: "Button Box: Strobes On, Reset",
  X4: "Button Box: Evacuate, Shelter in Place, Strobes On, Reset",
  X5: "Interior Strobe on a LENS IP Head-End Relay",
  X6: "Exterior Strobe on the LENS Expansion",
  X7: "Backup Police Dialer (Viking K-202-DVA)",
  X8: "ATS Signboard Integrator (American Time EverAlert)",
  X9: "Power Supervision (AC Fail, Battery Fail)",
  X10: "Wired Lockdown Station on LENS-2",
  X11: "Strobe on LENS-2",
  X12: "PA Tie-In (Viking DNA-510)",
};

/** "Tomar, LED Strobe, Blue, with Bezel, LENSRECT37B" -> maker, description, part number. */
function keyedPart(key: number, p: PartSpec): TypicalPart {
  const words = (p.keyText ?? p.label).split(", ");
  const maker = words.length >= 3 ? words[0]! : "";
  const partNumber = maker ? words[words.length - 1]! : "";
  const description = maker ? words.slice(1, -1).join(", ") : words.join(", ");
  return { key, description, maker, partNumber, byOthers: !!p.byOthers };
}

export function systemTypical(spec: TypicalSpec, kind: TypicalKind, subtitle: string): Typical {
  const keys = keyNumbers(spec);
  const family = spec.code.replace(/\d+$/, "");
  const number = Number(spec.code.slice(family.length));
  const field = spec.cables.filter((c) => c.label && c.code);
  const codes = [...new Set(field.map((c) => c.code))];
  const id = `lib-${kind}-${spec.code.toLowerCase()}`;
  return {
    id,
    kind,
    family,
    number,
    title: "Detail",
    subtitle,
    drawing: { kind: "none" },
    parts: spec.parts.filter((p) => keys.has(p.id)).map((p) => keyedPart(keys.get(p.id)!, p)),
    operation: emptyOperation(),
    notes: spec.notes?.paragraphs ?? [],
    defaultCable: codes.length ? { kind: "list", items: codes.map((code) => ({ cableTypeId: cableTypeIdFor(code), count: 1 })) } : { kind: "none" },
    cableLabelRule: field[0]?.label ?? "",
    pinned: false,
    library: { id, version: 1 },
    wiring: spec,
  };
}

export const BUILTIN_LENS: readonly Typical[] = LENS_TYPICALS.map((spec) => systemTypical(spec, "lens", SUBTITLES[spec.code] ?? ""));
