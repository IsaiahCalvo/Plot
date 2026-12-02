import { cableTypeIdFor } from "./cable-types.ts";
import { keyedQtyField, keyNumbers } from "./typical-gen/parts.ts";
import { LENS_TYPICALS } from "./typical-gen/presets/lens-index.ts";
import { CLOCK_TYPICALS } from "./typical-gen/presets/clock.ts";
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
  X13: "Exterior Strobe on a LENS IP Head-End Relay",
  X14: "Interior Strobe on the LENS Expansion",
  X15: "ATS Signboard on the System's Integrator (American Time EverAlert)",
  Z1: "Master Clock Head End (Sapling SMA 3000, 900 MHz)",
  Z2: "Classroom Wireless Clock, 16 in",
  Z3: "Gym Clock with Wire Guard",
  Z4: "Two-Sided Corridor Clock",
  Z5: "IP Clock (PoE)",
  Z6: "Wireless Repeater",
  Z7: "2-Wire Clock Run (Converter Box)",
  Z8: "Bell Tie-In to a PCM2000 (Master Relay)",
  Z9: "Wireless Digital Clock (120 VAC)",
  Z10: "Network Repeater (CAT6, Second Building)",
  Z11: "Bluetooth Clock (Primex, Battery)",
  Z12: "Clock Bluetooth Bridge (Primex, PoE)",
  Z13: "Wi-Fi Clock (Primex, Battery)",
  Z14: "Gym Bluetooth Clock with Wire Guard (Primex, Battery)",
  Z15: "Gym Wi-Fi Clock with Wire Guard (Primex, Battery)",
};

/** "Weatherproof Junction Box (by others)": the words without it, and whether it was there. */
export function byOthersWords(text: string): { words: string; byOthers: boolean } {
  const words = text.replace(/\s*\(by others\)\s*$/i, "");
  return { words: words.trim(), byOthers: words.length !== text.length };
}

/** "Tomar, LED Strobe, Blue, with Bezel, LENSRECT37B" -> maker, description, part number. */
function keyedPart(key: number, p: PartSpec, makers?: readonly string[], spec?: TypicalSpec): TypicalPart {
  const split = (text: string): Pick<TypicalPart, "description" | "maker" | "partNumber"> => {
    const words = text.split(", ");
    // With a makers list, only those lead a row ("Pipe Mast, 1-1/4\", ..." names no maker).
    const maker = words.length >= 3 && (!makers || makers.includes(words[0]!)) ? words[0]! : "";
    return { maker, partNumber: maker ? words[words.length - 1]! : "", description: maker ? words.slice(1, -1).join(", ") : words.join(", ") };
  };
  // A part named "..., NEMA 4X (by others)" with no maker or model is a by-others row: its box is ticked and the words
  // drop it, or the row said by others with its box empty and the box did nothing (Isaiah, N12's pole box, Nov 17).
  // A bought part keeps the words: "TD53 on a gooseneck pedestal (by others)" means the pedestal.
  const text = p.keyText ?? p.label;
  const said = byOthersWords(text);
  const bare = said.byOthers ? split(said.words) : null;
  const row = bare && !bare.maker && !bare.partNumber ? bare : split(text);
  return { key, ...row, byOthers: !!p.byOthers || row === bare, ...(spec ? keyedQtyField(spec, p) : p.qty && p.qty >= 2 ? { qty: p.qty } : {}) };
}

export function systemTypical(spec: TypicalSpec, kind: TypicalKind, subtitle: string, makers?: readonly string[]): Typical {
  const keys = keyNumbers(spec);
  const family = spec.code.replace(/\d+$/, "");
  const number = Number(spec.code.slice(family.length));
  // The Device's own cables: those labeled like the first field cable (ST-E-xx-yy), not the head end's trigger (EXP-xx-yy).
  const first = spec.cables.find((c) => c.label && c.code)?.label ?? "";
  const field = spec.cables.filter((c) => c.code && c.label && c.label.split("-")[0] === first.split("-")[0]);
  const codes = [...new Set(field.map((c) => c.code))];
  const id = `lib-${kind}-${spec.code.toLowerCase()}`;
  return {
    id,
    kind,
    family,
    number,
    title: "Detail",
    subtitle,
    drawing: { kind: "generated", generator: "typical-gen", spec: null },
    parts: spec.parts.filter((p) => keys.has(p.id)).map((p) => keyedPart(keys.get(p.id)!, p, makers, spec)),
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
export const BUILTIN_CLOCK: readonly Typical[] = CLOCK_TYPICALS.map((spec) => systemTypical(spec, "clock", SUBTITLES[spec.code] ?? ""));
