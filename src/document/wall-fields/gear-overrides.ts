import { overridesOf, type OverrideHost } from "../overrides.ts";
import { GEAR, type Equipment, type GearKind } from "./catalog.ts";
import type { GearItem } from "./gear.ts";

/**
 * His changes to single boxes on a wall layout (BUILD-PLAN slice 10,
 * wall-layouts.md "Modify"): a box's model, who furnishes it, hiding it,
 * moving it on the plywood, and a box added from the catalog. Each lives in
 * the one overrides store (overrides.ts) under
 * `wall/<closet key>/<slot>/<prop>`, the slot being the box's key in its
 * closet (`ups`, `pdu`, `pp1`, `acp:ACP-1-01`) or `add#<n>` for a box he
 * added. Plot applies them as it lays the closet out (gear.ts, rack-fill.ts),
 * so the drawing, the key, the current table, the rack and the Enclosure
 * Schedule all read the same result, and they survive every redraw.
 */

export type GearProp = "model" | "byOthers" | "ownerFurnished" | "hidden" | "offset" | "box" | "openPorts" | "stand";
export const GEAR_PROPS: readonly GearProp[] = ["model", "byOthers", "ownerFurnished", "hidden", "offset", "box", "openPorts", "stand"];
/** Most open ports he can give an owner's switch: a 96-port chassis. */
export const MAX_OPEN_PORTS = 96;

/**
 * A catalog box, or a part number he typed that Plot does not know: its
 * maker and a short description, and its size (inches wide and high on the
 * wall, or rack units in the rack). Unset, the size is Plot's pick's and the
 * current reads "Per maker" (another part draws its own current). It draws as a plain labeled box.
 */
export type TypedModel = {
  readonly partNumber: string;
  readonly maker?: string;
  readonly description?: string;
  readonly widthIn?: number;
  readonly heightIn?: number;
  readonly depthIn?: number;
  readonly front?: string;
  readonly rear?: string;
  readonly units?: number;
  /** Its draw at 120 VAC from the maker's sheet, for the closet's power tables. */
  readonly amps?: number;
  /** A switch's PoE budget in watts, from its maker's sheet: the PoE check counts against it. */
  readonly poeW?: number;
  /** What a recorder holds, usable TB: the recorder storage check counts against it. */
  readonly storageTb?: number;
};
export type ModelPick = { readonly id: string } | TypedModel;

/** Limits on a typed model, so a slip never draws a box off the sheet. */
export const TYPED_LIMITS = { part: 80, maker: 40, description: 60, minIn: 1, maxIn: 96, maxUnits: 12, maxAmps: 80, maxPoeW: 10000, maxTb: 10000 } as const;
/** A box he added: its catalog id, and the tag he gave it (else Plot numbers it). */
export type AddedBox = { readonly id: string; readonly tag?: string };
export type WallOffset = { readonly dxIn: number; readonly dyIn: number };

export type SlotEdit = {
  readonly model?: ModelPick;
  readonly byOthers?: boolean;
  /** The owner furnishes it and you install it (`gear set ... --by owner`): not bought, still installed. */
  readonly ownerFurnished?: true;
  readonly hidden?: boolean;
  readonly offset?: WallOffset;
  readonly box?: AddedBox;
  /** The ports still open on the owner's switch, from the site walk (`gear set <closet> <switch> --open-ports 9`). */
  readonly openPorts?: number;
  /** A wall rack set on the floor for now, to go on the wall later (`gear set <closet> RACK-1-01 --stand floor`). */
  readonly stand?: "floor";
};

const PREFIX = "wall/";
export const ADD_SLOT = "add#";

export const gearKey = (closetKey: string, slot: string, prop: GearProp): string => `${PREFIX}${closetKey}/${slot}/${prop}`;

/** Most a box moves on the plywood, inches: six 4 x 8 sheets wide. */
const MAX_OFFSET = 288;

export function isModelPick(value: unknown): value is ModelPick {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  if (typeof v.id === "string") return v.id in GEAR;
  if (typeof v.partNumber !== "string" || v.partNumber.trim() === "" || v.partNumber.length > TYPED_LIMITS.part) return false;
  const words = (one: unknown, most: number) => one === undefined || (typeof one === "string" && one.length <= most);
  const inches = (one: unknown) => one === undefined || (typeof one === "number" && Number.isFinite(one) && one >= TYPED_LIMITS.minIn && one <= TYPED_LIMITS.maxIn);
  const over = (one: unknown, most: number) => one === undefined || (typeof one === "number" && Number.isFinite(one) && one > 0 && one <= most);
  const units = v.units === undefined || (typeof v.units === "number" && Number.isInteger(v.units) && v.units >= 1 && v.units <= TYPED_LIMITS.maxUnits);
  const amps = v.amps === undefined || (typeof v.amps === "number" && Number.isFinite(v.amps) && v.amps >= 0 && v.amps <= TYPED_LIMITS.maxAmps);
  return words(v.maker, TYPED_LIMITS.maker) && words(v.description, TYPED_LIMITS.description) && inches(v.widthIn) && inches(v.heightIn) && inches(v.depthIn) && words(v.front, 120) && words(v.rear, 120) && units && amps && over(v.poeW, TYPED_LIMITS.maxPoeW) && over(v.storageTb, TYPED_LIMITS.maxTb);
}

export function isWallOffset(value: unknown): value is WallOffset {
  if (typeof value !== "object" || value === null) return false;
  const { dxIn, dyIn } = value as Record<string, unknown>;
  return typeof dxIn === "number" && typeof dyIn === "number" && Number.isFinite(dxIn) && Number.isFinite(dyIn) && Math.abs(dxIn) <= MAX_OFFSET && Math.abs(dyIn) <= MAX_OFFSET;
}

export function isAddedBox(value: unknown): value is AddedBox {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.id === "string" && v.id in GEAR && GEAR[v.id]!.kind !== "rack" && (v.tag === undefined || (typeof v.tag === "string" && v.tag.length <= 40));
}

/** Is this a value Plot can use for this prop? Anything else is left in the store and ignored. */
export function gearValueOk(prop: string, value: unknown): boolean {
  if (prop === "model") return isModelPick(value);
  if (prop === "byOthers") return typeof value === "boolean";
  if (prop === "ownerFurnished") return value === true;
  if (prop === "hidden") return value === true;
  if (prop === "offset") return isWallOffset(value);
  if (prop === "box") return isAddedBox(value);
  if (prop === "openPorts") return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_OPEN_PORTS;
  if (prop === "stand") return value === "floor";
  return false;
}

/** A store key's closet, slot and prop, when it is a wall box change. The closet key may hold a slash; the slot and prop never do. */
export function gearKeyParts(key: string): { closetKey: string; slot: string; prop: GearProp } | null {
  if (!key.startsWith(PREFIX)) return null;
  const rest = key.slice(PREFIX.length);
  const last = rest.lastIndexOf("/");
  const mid = rest.lastIndexOf("/", last - 1);
  if (mid <= 0 || last <= mid + 1) return null;
  const prop = rest.slice(last + 1) as GearProp;
  if (!GEAR_PROPS.includes(prop)) return null;
  return { closetKey: rest.slice(0, mid), slot: rest.slice(mid + 1, last), prop };
}

const cache = new WeakMap<object, Map<string, Map<string, SlotEdit>>>();

/** Every usable change for one closet, by slot. */
export function closetEdits(host: OverrideHost, closetKey: string): ReadonlyMap<string, SlotEdit> {
  const store = host.overrides;
  if (!store) return new Map();
  let byCloset = cache.get(store);
  if (!byCloset) {
    byCloset = new Map();
    for (const [key, item] of Object.entries(overridesOf(host))) {
      const parts = gearKeyParts(key);
      if (!parts || !gearValueOk(parts.prop, item.value)) continue;
      const slots = byCloset.get(parts.closetKey) ?? new Map<string, SlotEdit>();
      slots.set(parts.slot, { ...slots.get(parts.slot), [parts.prop]: item.value });
      byCloset.set(parts.closetKey, slots);
    }
    cache.set(store, byCloset);
  }
  return byCloset.get(closetKey) ?? new Map();
}

/** The added boxes of a closet, in the order he added them. */
export function addedBoxes(edits: ReadonlyMap<string, SlotEdit>): { slot: string; box: AddedBox; eq: Equipment }[] {
  return [...edits]
    .flatMap(([slot, edit]) => (slot.startsWith(ADD_SLOT) && edit.box ? [{ slot, box: edit.box, eq: GEAR[edit.box.id]!, n: Number(slot.slice(ADD_SLOT.length)) || 0 }] : []))
    .sort((a, b) => a.n - b.n)
    .map(({ slot, box, eq }) => ({ slot, box, eq }));
}

/** The next free added slot of a closet, past any change left for an old one. */
export function nextAddSlot(host: OverrideHost, closetKey: string): string {
  let top = 0;
  for (const key of Object.keys(overridesOf(host))) {
    const parts = gearKeyParts(key);
    if (parts?.closetKey === closetKey && parts.slot.startsWith(ADD_SLOT)) top = Math.max(top, Number(parts.slot.slice(ADD_SLOT.length)) || 0);
  }
  return `${ADD_SLOT}${top + 1}`;
}
