import type { CableType } from "./cable-types.ts";
import { cableTypeByCode, defaultCableTypes, findCableType } from "./cable-types.ts";
import type { Typical } from "./typicals.ts";
import { findTypical, typicalByCode, typicalCode } from "./typicals.ts";

/**
 * A Device's Typical and Cable, the two lower halves of its split bubble
 * (typicals decisions, follow-up round):
 *
 * - `TBD`: not decided yet. Issue warns about every one.
 * - `--`: none, like a wireless lock with no cable.
 * - blank: not used on this job; that half of the bubble stays empty.
 *
 * A Device follows its Block's default Typical, and the cable follows the
 * Typical, until he sets one by hand; then `override` keeps his choice and the
 * panel and schedule show it apart. Stored resolved, so a PLT reads the same
 * without the library.
 */

export type CableItem = { readonly cableTypeId: string; readonly count: number };

export type CableSpec =
  | { readonly kind: "list"; readonly items: readonly CableItem[] }
  | { readonly kind: "none" }
  | { readonly kind: "tbd" }
  | { readonly kind: "blank" };

export type TypicalSlot =
  | { readonly kind: "ref"; readonly typicalId: string }
  | { readonly kind: "tbd" }
  | { readonly kind: "blank" };

export type DeviceTypicalLink = TypicalSlot & { readonly override?: true };
export type DeviceCableLink = CableSpec & { readonly override?: true };

export const BLANK_CABLE: CableSpec = { kind: "blank" };
export const TBD_TEXT = "TBD";
export const NONE_TEXT = "--";

export class DeviceLinkError extends Error {
  readonly name = "DeviceLinkError";
}

type Linked = {
  readonly typical: DeviceTypicalLink | null;
  readonly cable: DeviceCableLink | null;
};

/** "L,D1", "(2)E1", "--", "TBD" or "" (blank). Schneider's legend spelling. */
export function cableSpecText(spec: CableSpec | null | undefined, types: readonly CableType[]): string {
  if (!spec || spec.kind === "blank") return "";
  if (spec.kind === "none") return NONE_TEXT;
  if (spec.kind === "tbd") return TBD_TEXT;
  return spec.items
    .map((item) => {
      const code = findCableType(types, item.cableTypeId)?.code ?? "?";
      return item.count > 1 ? `(${item.count})${code}` : code;
    })
    .join(",");
}

export function typicalSlotText(slot: TypicalSlot | null | undefined, typicals: readonly Typical[]): string {
  if (!slot || slot.kind === "blank") return "";
  if (slot.kind === "tbd") return TBD_TEXT;
  const typical = findTypical(typicals, slot.typicalId);
  return typical ? typicalCode(typical) : TBD_TEXT;
}

/**
 * What he types in a Cable cell back into a spec: "A1", "L,D1", "(2)E1",
 * "2xE1", "--", "none", "TBD", or nothing. An unknown code is refused, not
 * guessed.
 */
export function parseCableText(text: string, types: readonly CableType[]): CableSpec {
  const raw = text.trim();
  if (!raw) return BLANK_CABLE;
  const upper = raw.toUpperCase();
  if (upper === "TBD" || upper === "?") return { kind: "tbd" };
  if (/^-+$/.test(raw) || upper === "NONE" || upper === "N/A") return { kind: "none" };
  const items: CableItem[] = [];
  for (const piece of raw.split(/[,;+]/).map((part) => part.trim()).filter(Boolean)) {
    const match = /^(?:\((\d+)\)|(\d+)\s*[xX*]\s*)?\s*([^\s()]+)$/.exec(piece);
    const code = match?.[3] ?? "";
    const count = Number(match?.[1] ?? match?.[2] ?? 1);
    const type = code ? cableTypeByCode(types, code) : undefined;
    if (!type) throw new DeviceLinkError(`Cable ${piece} is not in this Project's Cable Types${standardCableHint(code)}`);
    if (!Number.isInteger(count) || count < 1 || count > 99) throw new DeviceLinkError(`Type a cable count from 1 to 99, like (2)${type.code}`);
    const same = items.findIndex((item) => item.cableTypeId === type.id);
    if (same >= 0) items[same] = { cableTypeId: type.id, count: items[same]!.count + count };
    else items.push({ cableTypeId: type.id, count });
  }
  return items.length > 0 ? { kind: "list", items } : BLANK_CABLE;
}

/** A job made before a standard code shipped (K2 HDMI, job 108) lacks it: name the standard one and the command that adds it. */
function standardCableHint(code: string): string {
  const standard = code ? cableTypeByCode(defaultCableTypes(), code) : undefined;
  if (!standard) return "";
  return `. Plot's standard ${standard.code} is ${standard.application}, ${standard.description}: add it with plot cable add <job> --code ${standard.code} --description "${standard.description}" --application "${standard.application}"`;
}

export function parseTypicalText(text: string, typicals: readonly Typical[]): TypicalSlot {
  const raw = text.trim();
  // "none" or a dash says no Typical, as blank does (Elizabeth gap 5: `--typical none` was refused).
  if (!raw || /^(none|-{1,2}|n\/a)$/i.test(raw)) return { kind: "blank" };
  if (raw.toUpperCase() === "TBD" || raw === "?") return { kind: "tbd" };
  const typical = typicalByCode(typicals, raw);
  // "none" clears the Typical, as `--closet none` clears the closet (Alpine gap 5), unless the job names a Typical NONE.
  if (!typical && /^none$/i.test(raw)) return { kind: "blank" };
  if (!typical) throw new DeviceLinkError(`Typical ${raw.toUpperCase()} is not in this Project`);
  return { kind: "ref", typicalId: typical.id };
}

export function sameCable(a: CableSpec | null | undefined, b: CableSpec | null | undefined): boolean {
  const left = a ?? BLANK_CABLE;
  const right = b ?? BLANK_CABLE;
  if (left.kind !== right.kind) return false;
  if (left.kind !== "list" || right.kind !== "list") return true;
  return left.items.length === right.items.length && left.items.every((item, index) => item.cableTypeId === right.items[index]?.cableTypeId && item.count === right.items[index]?.count);
}

export function sameTypicalSlot(a: TypicalSlot | null | undefined, b: TypicalSlot | null | undefined): boolean {
  const left = a ?? { kind: "blank" };
  const right = b ?? { kind: "blank" };
  return left.kind === right.kind && (left.kind !== "ref" || (right.kind === "ref" && left.typicalId === right.typicalId));
}

/** What the Block's default gives: its Typical, or blank. */
export function defaultTypicalSlot(defaultTypicalId: string | null | undefined, typicals: readonly Typical[]): TypicalSlot {
  return defaultTypicalId && findTypical(typicals, defaultTypicalId) ? { kind: "ref", typicalId: defaultTypicalId } : { kind: "blank" };
}

/** The cable a Typical slot gives: the Typical's default; TBD stays TBD; blank stays blank. */
export function defaultCableFor(slot: TypicalSlot, typicals: readonly Typical[]): CableSpec {
  if (slot.kind === "tbd") return { kind: "tbd" };
  if (slot.kind === "blank") return BLANK_CABLE;
  return findTypical(typicals, slot.typicalId)?.defaultCable ?? { kind: "tbd" };
}

function stored<T extends { kind: string }>(value: T, override: boolean): (T & { override?: true }) | null {
  if (!override && value.kind === "blank") return null;
  return override ? { ...value, override: true } : value;
}

/**
 * One Device brought in step with its defaults: a Typical he did not set
 * follows the Block, a cable he did not set follows the Typical. The same
 * object comes back when nothing changes.
 */
export function syncDeviceLinks<T extends Linked>(device: T, blockDefault: string | null | undefined, typicals: readonly Typical[]): T {
  const typicalOverride = device.typical?.override === true;
  const typical: TypicalSlot = typicalOverride ? slotOf(device.typical!) : defaultTypicalSlot(blockDefault, typicals);
  const nextTypical = typicalOverride ? device.typical : stored(typical, false);
  const cableOverride = device.cable?.override === true;
  const nextCable = cableOverride ? device.cable : stored(defaultCableFor(typical, typicals), false);
  const typicalSame = typicalOverride || sameTypicalSlot(device.typical, nextTypical) && Boolean(device.typical) === Boolean(nextTypical);
  const cableSame = cableOverride || sameCable(device.cable, nextCable) && Boolean(device.cable) === Boolean(nextCable);
  if (typicalSame && cableSame) return device;
  return { ...device, typical: nextTypical, cable: nextCable };
}

function slotOf(link: DeviceTypicalLink): TypicalSlot {
  return link.kind === "ref" ? { kind: "ref", typicalId: link.typicalId } : { kind: link.kind };
}

/** Set by hand. `"default"` hands the field back to the Block or Typical. */
export function withTypicalChoice<T extends Linked>(device: T, choice: TypicalSlot | "default"): T {
  return { ...device, typical: choice === "default" ? null : stored(choice, true) };
}

export function withCableChoice<T extends Linked>(device: T, choice: CableSpec | "default"): T {
  return { ...device, cable: choice === "default" ? null : stored(choice, true) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseCableSpec(value: unknown): CableSpec {
  if (!isRecord(value)) return BLANK_CABLE;
  if (value.kind === "none" || value.kind === "tbd" || value.kind === "blank") return { kind: value.kind };
  if (value.kind !== "list" || !Array.isArray(value.items)) throw new DeviceLinkError("A Device's cable list is damaged.");
  const items = value.items.map((item) => {
    if (!isRecord(item) || typeof item.cableTypeId !== "string") throw new DeviceLinkError("A Device's cable list is damaged.");
    const count = typeof item.count === "number" && Number.isInteger(item.count) && item.count >= 1 ? item.count : 1;
    return { cableTypeId: item.cableTypeId, count };
  });
  return items.length > 0 ? { kind: "list", items } : BLANK_CABLE;
}

/** A Device's stored link: null (follows its default, blank) is every PLT before Typicals. */
export function parseDeviceCable(value: unknown): DeviceCableLink | null {
  if (value === null || value === undefined) return null;
  const spec = parseCableSpec(value);
  return stored(spec, isRecord(value) && value.override === true);
}

export function parseDeviceTypical(value: unknown): DeviceTypicalLink | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) throw new DeviceLinkError("A Device's Typical is damaged.");
  const override = value.override === true;
  if (value.kind === "tbd" || value.kind === "blank") return stored({ kind: value.kind }, override);
  if (value.kind === "ref" && typeof value.typicalId === "string") return stored({ kind: "ref", typicalId: value.typicalId }, override);
  throw new DeviceLinkError("A Device's Typical is damaged.");
}
