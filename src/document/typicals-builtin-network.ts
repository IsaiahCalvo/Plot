import { cableTypeIdFor } from "./cable-types.ts";
import { keyedQtyField, keyNumbers } from "./typical-gen/parts.ts";
import { NET_TYPICALS } from "./typical-gen/presets/net-index.ts";
import { INTERCOM_K1 } from "./typical-gen/presets/net-outlet.ts";
import type { PartSpec, TypicalSpec } from "./typical-gen/types.ts";
import { emptyOperation, type Typical, type TypicalPart } from "./typicals.ts";

/**
 * EDC's network typicals in the built-in library (kind "network", section T):
 * data outlets J1 to J3, Wi-Fi access points W1 to W4, IDF racks U1 and U2.
 * Each draws from its generator preset (docs/ui/build-v3/typical-gen/network-typicals.md),
 * so it prints on the detail sheet and its bubble shows its code.
 */

const MAKERS = ["HPE Aruba", "Leviton", "Panduit", "APC", "Verkada", "Aiphone", "2N", "Grandstream"];

/** "Leviton, eXtreme CAT6 QuickPort Jack, 61110-RW6 (Qty 2)" -> maker, description, part number. */
function keyedPart(key: number, p: PartSpec): TypicalPart {
  const words = (p.keyText ?? p.label).split(", ");
  const maker = words.length >= 3 && MAKERS.includes(words[0]!) ? words[0]! : "";
  const last = maker ? words[words.length - 1]! : "";
  // "(Qty 2)" is the row's count, not part of its number: the row printed "61110-RW6 (Qty 2) (Qty 2)" (hub job 133 note 7).
  const qty = /\s*\(Qty (\d+)\)$/.exec(last);
  const partNumber = qty ? last.slice(0, qty.index) : last;
  const description = maker ? words.slice(1, -1).join(", ") : words.join(", ");
  return { key, description, maker, partNumber, byOthers: !!p.byOthers, ...(qty && Number(qty[1]) > 1 ? { qty: Number(qty[1]) } : {}) };
}

const SUBTITLES: Record<string, string> = {
  J1: "Wall Data Outlet, 2 Jacks",
  J2: "Wall Data Outlet, 4 Jacks",
  J3: "Ceiling Data Outlet, 1 Jack",
  J4: "Wall Data Outlet, 1 Jack",
  W1: "Wi-Fi Access Point, Ceiling (Grid and Hard Lid), CAT6",
  W2: "Wi-Fi Access Point, Wall, CAT6",
  W3: "Wi-Fi Access Point, Ceiling (Grid and Hard Lid), CAT6A",
  W4: "Wi-Fi Access Point, Wall, CAT6A",
  W5: "Owner's Wi-Fi Access Point, Surface Box, CAT6A",
  U1: "IDF Rack, Two-Post",
  U2: "IDF Rack, Four-Post",
};

/** "Network Type W2 Installation and Wiring Detail" -> "Installation and Wiring Detail". */
const titleOf = (spec: TypicalSpec) => spec.title.replace(/^.*?Type [A-Z]\d+:?\s+/, "");

export function networkTypical(spec: TypicalSpec): Typical {
  const keys = keyNumbers(spec);
  const id = `lib-net-${spec.code.toLowerCase()}`;
  // Default cables: the codes of the home runs (A1 or A4; the rack's fiber backbone too).
  const homes = spec.cables.filter((c) => c.home && /^(A\d|N\d)$/.test(c.code)).map((c) => c.code);
  const codes = [...new Set(homes)];
  // A two-jack outlet (J1) home-runs two cables: "2xA1", not one (bughunt 12).
  const count = (code: string) => homes.filter((item) => item === code).length;
  return {
    id,
    kind: "network",
    family: spec.code[0]!,
    number: Number(spec.code.slice(1)),
    title: titleOf(spec),
    subtitle: SUBTITLES[spec.code] ?? "",
    drawing: { kind: "generated", generator: "typical-gen", spec: null },
    parts: spec.parts.filter((p) => keys.has(p.id)).map((p) => ({ ...keyedPart(keys.get(p.id)!, p), ...keyedQtyField(spec, p) })),
    operation: emptyOperation(),
    notes: spec.notes?.paragraphs ?? [],
    defaultCable: codes.length ? { kind: "list", items: codes.map((code) => ({ cableTypeId: cableTypeIdFor(code), count: count(code) })) } : { kind: "none" },
    cableLabelRule: (spec.cables.find((c) => c.label)?.label ?? "").replace(/^DO[A-Z]-/, "DO-"),
    pinned: false,
    library: { id, version: 1 },
    wiring: spec,
  };
}

export const BUILTIN_NETWORK: readonly Typical[] = NET_TYPICALS.map(networkTypical);

/**
 * K1: Aiphone IXG-2C7 tenant station on a wall outlet, an intercom detail (OneKey Highland, hub job 133 gaps 2 and 4:
 * an apartment station had no intercom Typical to pick, so a network one printed "Wrong Typical" 58 times).
 */
export const BUILTIN_INTERCOM: readonly Typical[] = [
  { ...networkTypical(INTERCOM_K1), id: "lib-intercom-k1", kind: "intercom", subtitle: "Aiphone IXG-2C7 Tenant Station, Flush, PoE", library: { id: "lib-intercom-k1", version: 1 } },
];
