import { knownDraw, withKnown } from "./part-ratings-known.ts";
import { wattsText } from "./systems/tap-text.ts";
import type { PartKind, PartSpec } from "./typical-gen/types.ts";

/**
 * What a part needs and what it gives: volts, current, watts, ports and
 * storage, from its maker's sheet (KAL-1009). One flat record on the part
 * (`PartSpec.ratings`), so a form, a file and the user's own AI all fill the
 * same names. The current it draws stays in `drawMa` and its PoE in `poe`,
 * where the circuit checker already reads them.
 *
 * A value nobody gave is left out. Plot fills it from what it knows of the
 * product (part-ratings-known.ts), or says "not known". It never guesses.
 */

export const PART_CLASSES = ["networkSwitch", "camera", "nvr", "accessPanel", "powerSupply", "devicePower", "amplifier", "speaker", "other"] as const;
export type PartClass = (typeof PART_CLASSES)[number];

export const PART_CLASS_WORDS: Readonly<Record<PartClass, string>> = {
  networkSwitch: "Switch",
  camera: "Camera",
  nvr: "NVR",
  accessPanel: "Access control panel",
  powerSupply: "Power supply",
  devicePower: "Device power supply",
  amplifier: "Amplifier",
  speaker: "Speaker or horn",
  other: "Other device",
};

export const POWER_KINDS = ["DC", "AC", "AC or DC"] as const;
export type PowerKind = (typeof POWER_KINDS)[number];

/** One output, or several alike: "Reader port", 4 of them, 12 V DC, 250 mA each. */
export interface PartOutput {
  name: string;
  /** How many outputs like this the part has. Left out: one. */
  count?: number;
  volts?: string;
  kind?: PowerKind;
  /** The most one of them gives, mA. */
  mA?: number;
  /** The part's own terminal this output is on. Left out: every supply terminal, when the part has one output row. */
  terminal?: string;
}

export interface PartRatings {
  class?: PartClass;
  /** Volts it takes, in one written form: "12", "12 or 24", "10 to 30". */
  inputVolts?: string;
  inputKind?: PowerKind;
  /** The most watts it draws, when the sheet gives watts. */
  inputW?: number;
  outputs?: PartOutput[];
  /** The most all its outputs give together, mA. */
  outputMa?: number;
  ports?: number;
  poeBudgetW?: number;
  doors?: number;
  zones?: number;
  /** An amplifier's rated watts to the speakers. */
  outputW?: number;
  /** A speaker's watt settings on a 70 V line, in one written form: "15, 7.5, 3.8, 1.8, 0.9" (KAL-1035). */
  taps70?: string;
  /** The same on a 25 V line. */
  taps25?: string;
  storageTb?: number;
  bays?: number;
  rackUnits?: number;
  /** The maker's sheet the values came from: its name or its link. */
  sheet?: string;
  /** The sheet's page for a value, by its name here ("inputVolts": "2"). */
  pages?: Record<string, string>;
}

export type NumberKey = "drawMa" | "inputW" | "outputMa" | "ports" | "poeBudgetW" | "doors" | "zones" | "outputW" | "storageTb" | "bays" | "rackUnits";

export interface NumberField {
  readonly key: NumberKey;
  readonly label: string;
  readonly unit: string;
  readonly whole?: true;
  /** The classes it is asked for. Left out: every one. */
  readonly on?: readonly PartClass[];
}

export const NUMBER_FIELDS: readonly NumberField[] = [
  { key: "drawMa", label: "Most current it draws", unit: "mA" },
  { key: "inputW", label: "Most watts it draws", unit: "W" },
  { key: "outputMa", label: "Most from all outputs", unit: "mA", on: ["powerSupply", "devicePower", "accessPanel"] },
  { key: "ports", label: "Network ports", unit: "", whole: true, on: ["networkSwitch", "nvr"] },
  { key: "poeBudgetW", label: "PoE it can give in all", unit: "W", on: ["networkSwitch", "nvr"] },
  { key: "doors", label: "Doors it controls", unit: "", whole: true, on: ["accessPanel"] },
  { key: "zones", label: "Zones or channels", unit: "", whole: true, on: ["amplifier"] },
  { key: "outputW", label: "Watts to the speakers", unit: "W", on: ["amplifier"] },
  { key: "storageTb", label: "Storage", unit: "TB", on: ["nvr", "camera"] },
  { key: "bays", label: "Drive bays", unit: "", whole: true, on: ["nvr"] },
  { key: "rackUnits", label: "Rack units", unit: "U", whole: true, on: ["networkSwitch", "nvr", "powerSupply", "amplifier"] },
];

/** A speaker's watt settings, one row for each line voltage its sheet lists. */
export const TAP_FIELDS = [
  { key: "taps70", label: "Watt settings at 70 V", lineV: 70 },
  { key: "taps25", label: "Watt settings at 25 V", lineV: 25 },
] as const;

/** Classes whose job is to feed other parts. */
const GIVES: readonly PartClass[] = ["powerSupply", "devicePower", "accessPanel"];

const CLASS_OF_KIND: Partial<Record<PartKind, PartClass>> = {
  networkSwitch: "networkSwitch",
  camera: "camera",
  powerSupply: "powerSupply",
  amplifier: "amplifier",
  speaker: "speaker",
  horn: "speaker",
};

export const classOf = (part: PartSpec): PartClass => withKnown(part).ratings?.class ?? CLASS_OF_KIND[part.kind] ?? "other";
export const givesPower = (part: PartSpec): boolean =>
  GIVES.includes(classOf(part)) || (withKnown(part).ratings?.outputs?.length ?? 0) > 0 || part.terminals.some((t) => t.role === "source+");
export const fieldsFor = (cls: PartClass): readonly NumberField[] => NUMBER_FIELDS.filter((f) => !f.on || f.on.includes(cls));

// --- volts ------------------------------------------------------------------

export type VoltRange = { readonly min: number; readonly max: number };

/** "12", "12/24 VDC", "12 or 24 V", "10-30", "100 to 240 VAC": the ranges it names. Null when it is not volts. */
export function voltRanges(text: string): VoltRange[] | null {
  const bare = text.toLowerCase().replace(/±\s*\d+\s*%|\d+(?:\s*[/-]\s*\d+)?\s*hz\b/g, " ").replace(/\b(?:nominal|selectable)\b|~|=/g, " ").replace(/v(?:olts?)?\s*(?:[ad]c)?\b|\b[ad]c\b/g, " ").replace(/\s+/g, " ").trim();
  if (!bare) return null;
  const out: VoltRange[] = [];
  for (const piece of bare.split(/\s*(?:,|\/|\bor\b|\band\b)\s*/).filter(Boolean)) {
    const hit = /^(\d+(?:\.\d+)?)(?:\s*(?:-|–|—|\bto\b)\s*(\d+(?:\.\d+)?))?$/.exec(piece);
    if (!hit) return null;
    const a = Number(hit[1]);
    const b = hit[2] === undefined ? a : Number(hit[2]);
    if (!(a > 0) || b < a || b > 1000) return null;
    out.push({ min: a, max: b });
  }
  return out.length ? out : null;
}

const rangeWords = (r: VoltRange): string => (r.min === r.max ? String(r.min) : `${r.min} to ${r.max}`);

/** The one written form: "12 or 24", "10 to 30". Null when it is not volts. */
export function voltsText(text: string): string | null {
  const ranges = voltRanges(text);
  return ranges ? [...new Set(ranges.map(rangeWords))].join(" or ") : null;
}

/** A supply marked 12 V runs up to 13.8 V, and one marked 24 V up to 27.6 V: 15% either way is the same voltage. */
const SLACK = 0.15 + 1e-9;

/** Whether what a supply gives is something the part takes. A range the maker prints ("10 to 30") is kept to exactly. */
export function voltsFit(gives: string, takes: string): boolean {
  const one = (r: VoltRange): boolean => r.min === r.max;
  const from = voltRanges(gives) ?? [];
  const to = voltRanges(takes) ?? [];
  return from.some((g) => to.some((t) => (one(g) && one(t) ? Math.abs(g.min - t.min) <= t.min * SLACK : g.max >= t.min && g.min <= t.max)));
}

/** DC into an AC-only input, or the other way. Unknown is never a clash. */
export const kindsClash = (a: PowerKind | undefined, b: PowerKind | undefined): boolean => !!a && !!b && a !== b && a !== "AC or DC" && b !== "AC or DC";

export const voltWords = (volts: string, kind?: PowerKind): string => `${volts} V${kind ? ` ${kind}` : ""}`;

/** The single voltage a rating names, or undefined when it is a choice or a range. */
function oneVolt(volts: string | undefined): number | undefined {
  const ranges = volts ? voltRanges(volts) : null;
  return ranges?.length === 1 && ranges[0]!.min === ranges[0]!.max ? ranges[0]!.min : undefined;
}

/** The most it draws in mA: as given, or its watts over the one voltage it runs at. Undefined: not known. */
export function drawOf(raw: PartSpec, fedAt?: string): number | undefined {
  const part = withKnown(raw);
  const atVolts = raw.drawMa === undefined ? knownDraw(raw, oneVolt(fedAt)) : undefined;
  if (atVolts && part.drawMa) return atVolts;
  if (part.drawMa) return part.drawMa;
  const watts = part.ratings?.inputW;
  const volts = oneVolt(fedAt) ?? oneVolt(part.ratings?.inputVolts);
  return watts && volts ? Math.ceil((watts / volts) * 1000) : undefined;
}

// --- watt settings ----------------------------------------------------------

/** "15 W, 7.5W and 3.8", "4, 2, 1, 1/2": the watts it names, biggest first. Null when it is not a list of watts. */
export function tapList(text: string): number[] | null {
  const pieces = text.trim().split(/\s*(?:[,;]|\bor\b|\band\b)\s*/i).filter(Boolean);
  const watts = pieces.map((piece) => (piece.includes("@") ? null : wattsText(piece)));
  if (watts.length === 0 || watts.some((w) => w === null || w > 1000)) return null;
  return [...new Set(watts as number[])].sort((a, b) => b - a);
}

const FRACTIONS: Readonly<Record<string, string>> = { "0.5": "1/2", "0.25": "1/4", "0.125": "1/8" };

/** 0.5 -> "1/2", 0.25 -> "1/4", 0.125 -> "1/8", as Bogen's taps read; others plain. */
export const tapWords = (w: number): string => FRACTIONS[String(w)] ?? String(Math.round(w * 100) / 100);

/** The one written form: "15, 7.5, 3.8". Null when it is not a list of watts. */
export function tapsText(text: string): string | null {
  return tapList(text)?.map(tapWords).join(", ") ?? null;
}

// --- outputs ----------------------------------------------------------------

/** The output a supply terminal belongs to: the row that names it, or the part's only row. */
export function outputAt(part: PartSpec, terminal: string): PartOutput | undefined {
  const rows = withKnown(part).ratings?.outputs ?? [];
  return rows.find((o) => o.terminal === terminal) ?? (rows.length === 1 && !rows[0]!.terminal ? rows[0] : undefined);
}

// --- words ------------------------------------------------------------------

export const currentWords = (mA: number): string => (mA >= 1000 ? `${Number((mA / 1000).toFixed(2))} A` : `${mA} mA`);

/** A short line for a list: "12 V DC, 250 mA". Empty when nothing is known. */
export function ratingsSummary(raw: PartSpec): string {
  const part = withKnown(raw);
  const r = part.ratings ?? {};
  const out: string[] = [];
  if (part.poe) out.push(`PoE class ${part.poe.class}, ${part.poe.watts} W`);
  if (r.inputVolts) out.push(voltWords(r.inputVolts, r.inputKind));
  if (part.drawMa) out.push(currentWords(part.drawMa));
  else if (r.inputW) out.push(`${r.inputW} W`);
  for (const o of r.outputs ?? []) {
    const words = [o.volts ? voltWords(o.volts, o.kind) : "", o.mA ? currentWords(o.mA) : ""].filter(Boolean).join(" ");
    if (words) out.push(`gives ${(o.count ?? 1) > 1 ? `${o.count} x ` : ""}${words}`);
  }
  if (r.poeBudgetW) out.push(`${r.poeBudgetW} W of PoE`);
  if (r.storageTb) out.push(`${r.storageTb} TB`);
  for (const f of TAP_FIELDS) if (r[f.key]) out.push(`${r[f.key]} W at ${f.lineV} V`);
  return out.join(", ");
}

/** What Plot still does not know about the part, in the words the editor uses. Its type decides what is asked for. */
export function notKnown(raw: PartSpec): string[] {
  const part = withKnown(raw);
  const r = part.ratings ?? {};
  const cls = classOf(part);
  const out: string[] = [];
  const input = part.terminals.some((t) => t.role === "power+" || t.role === "power~" || t.role === "mains");
  // A battery or a plug-in supply drawn with its outputs only has no power to ask about.
  const outOnly = (cls === "powerSupply" || cls === "devicePower") && part.terminals.length > 0;
  const takesPower = input || (cls !== "other" && cls !== "speaker" && !outOnly);
  if (takesPower && !part.poe) {
    if (!r.inputVolts) out.push("volts in");
    if (!part.drawMa && !r.inputW) out.push("current or watts it draws");
  }
  if (givesPower(part)) {
    const rows = r.outputs ?? [];
    if (!rows.length) out.push("what it gives");
    else if (rows.some((o) => !o.volts)) out.push("volts out");
    if (rows.some((o) => !o.mA)) out.push("current out");
  }
  // Only a speaker with a tap: an 8 ohm one, or one on the network, has no watts to set.
  if (cls === "speaker" && (part.tapWatts !== undefined || part.tapText || part.tapTerminal) && !r.taps70 && !r.taps25) out.push("watt settings");
  const asked: Partial<Record<PartClass, readonly NumberKey[]>> = {
    networkSwitch: ["ports", "poeBudgetW"], nvr: ["ports", "storageTb"], accessPanel: ["doors"], amplifier: ["zones", "outputW"],
  };
  for (const key of asked[cls] ?? []) if (r[key as keyof PartRatings] === undefined) out.push(lower(NUMBER_FIELDS.find((f) => f.key === key)!.label));
  return out;
}

const lower = (s: string): string => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
