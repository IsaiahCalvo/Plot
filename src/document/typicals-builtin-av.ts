import { cableTypeIdFor } from "./cable-types.ts";
import { keyedQtyField, keyNumbers } from "./typical-gen/parts.ts";
import { AV_TYPICALS } from "./typical-gen/presets/av-index.ts";
import type { PartSpec, TypicalSpec } from "./typical-gen/types.ts";
import { emptyOperation, type Typical, type TypicalPart } from "./typicals.ts";

/**
 * The AV / paging Typicals Plot ships (family V, section V): one per
 * generator preset V1–V10, with its keyed parts, notes, cable label rule and
 * default cables taken from the preset, so they drop into a job like A1.
 */

const MAKERS = ["EDC", "Verkada", "Bogen Nyquist", "Bogen", "Algo", "Viking", "Grandstream", "TP-Link", "Middle Atlantic", "AtlasIED", "JBL", "Shure", "Alesis", "QSC", "Crown", "Symetrix", "RDL"];

/** "Bogen, 8 in Ceiling Speaker, 25/70 V, S86T725PG8WBR" -> maker, description, part number (the key list re-joins them). */
function keyedPart(key: number, p: PartSpec): TypicalPart {
  const words = (p.keyText ?? p.label).split(", ");
  const maker = words.length >= 3 && MAKERS.includes(words[0]!) ? words[0]! : "";
  const partNumber = maker ? words[words.length - 1]! : "";
  const description = maker ? words.slice(1, -1).join(", ") : words.join(", ");
  return { key, description, maker, partNumber, byOthers: !!p.byOthers };
}

/** "Paging Type V1 Detail" -> "Detail". */
const titleOf = (spec: TypicalSpec) => spec.title.replace(/^.*?Type V\d+:?\s+/, "");

function avTypical(spec: TypicalSpec): Typical {
  const keys = keyNumbers(spec);
  const number = Number(spec.code.slice(1));
  const codes = [...new Set(spec.cables.map((c) => c.code).filter((c) => /^(U\d+H?|A1)$/.test(c)))];
  const rule = spec.cables.find((c) => c.label)?.label ?? "";
  return {
    id: `lib-av-${spec.code.toLowerCase()}`,
    kind: "av",
    family: "V",
    number,
    title: titleOf(spec),
    subtitle: spec.subtitle ?? spec.parts.find((p) => keys.get(p.id) === (spec.leadPart ? keys.get(spec.leadPart) : 1))?.label ?? "",
    drawing: { kind: "generated", generator: "typical-gen", spec: null },
    parts: spec.parts.filter((p) => keys.has(p.id)).map((p) => ({ ...keyedPart(keys.get(p.id)!, p), ...keyedQtyField(spec, p) })),
    operation: emptyOperation(),
    notes: spec.notes?.paragraphs ?? [],
    defaultCable: codes.length ? { kind: "list", items: codes.map((code) => ({ cableTypeId: cableTypeIdFor(code), count: 1 })) } : { kind: "none" },
    cableLabelRule: rule,
    pinned: false,
    library: { id: `lib-av-${spec.code.toLowerCase()}`, version: 1 },
    wiring: spec,
  };
}

export const BUILTIN_AV: readonly Typical[] = AV_TYPICALS.map(avTypical);
