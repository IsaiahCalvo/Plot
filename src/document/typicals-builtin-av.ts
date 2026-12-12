import { landed } from "./typical-gen/presets/lens-kit.ts";
import { HEAD_END_V10 } from "./typical-gen/presets/av-head-end.ts";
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

const MAKERS = ["EDC", "Purvis", "Verkada", "Bogen Nyquist", "Bogen", "Algo", "Viking", "Grandstream", "TP-Link", "Middle Atlantic", "AtlasIED", "JBL", "Shure", "Alesis", "QSC", "Crown", "Symetrix", "RDL"];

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
  // A run drawn for the far Device (a Purvis rack's dorm remote CAT6) is that Device's, not the head end's own.
  const codes = [...new Set(spec.cables.filter((c) => !c.fieldRun).map((c) => c.code).filter((c) => /^(U\d+H?|A1)$/.test(c)))];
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

/** Interface to the fire alarm contractor's relay on the amplifier's music-mute input. */
export const BUILTIN_PAGING_MUTE = avTypical(landed({
  ...HEAD_END_V10,
  code: "V91",
  title: "Paging Type V91 Detail",
  subtitle: "70 V Paging with Fire Alarm Music Mute",
  leadPart: "UTI1",
  cables: [
    ...HEAD_END_V10.cables,
    { id: "FA-MUTE", code: "U3", label: "FA-yy-zz", home: "From Fire Alarm N.O. Dry Contact (By Others)", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] },
  ],
  avLines: [
    ...HEAD_END_V10.avLines!,
    { cable: "FA-MUTE", drops: [{ part: "AMP", lands: ["MUSIC MUTE 1", "MUSIC MUTE 2"] }] },
  ],
  notes: {
    heading: "Notes:",
    paragraphs: [
      ...HEAD_END_V10.notes!.paragraphs,
      "Coordinate the isolated dry contact with the fire alarm contractor. Closing the contact mutes background music only. Keep emergency voice evacuation on its separate listed system.",
      "Test music mute and reset with the fire alarm contractor during commissioning.",
    ],
  },
}));
