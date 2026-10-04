import type { OverrideAction, OverrideBy, OverrideHost } from "../overrides.ts";
import { overridesOf } from "../overrides.ts";
import { addableGear, findGear, swapsFor } from "./catalog.ts";
import type { ClosetGear, GearItem } from "./gear.ts";
import { fixedBox } from "./gear-edit.ts";
import { ADD_SLOT, gearKey, gearKeyParts, nextAddSlot, type GearProp, type ModelPick, type WallOffset } from "./gear-overrides.ts";

/**
 * The checks and actions behind every change to a wall layout box, shared by
 * the closet card's Equipment table and `plot gear`. Each returns
 * `setOverride` or `resetOverrides` actions for the one store, or throws a
 * GearError in plain words. A value that matches Plot's own drops his change.
 */

export class GearError extends Error {
  readonly name = "GearError";
}

export type BoxRow = { readonly item: GearItem; readonly where: "wall" | "rack"; readonly hidden: boolean };

/** Every box of a closet: the wall, the rack (frame first), then the ones he hid. */
export function closetBoxes(gear: ClosetGear): BoxRow[] {
  const rack = gear.rack;
  const out: BoxRow[] = gear.wall.filter((g) => g.kind !== "rack").map((item) => ({ item, where: "wall" as const, hidden: false }));
  if (rack) out.push({ item: rack.frame, where: rack.onWall ? "wall" : "rack", hidden: false }, ...rack.items.map((item) => ({ item, where: "rack" as const, hidden: false })));
  for (const item of gear.hidden ?? []) out.push({ item, where: item.rackU || item.units !== undefined ? "rack" : "wall", hidden: true });
  return out;
}

/** A box by its slot ("ups", "add#1") or its tag ("UPS-1"), any case. */
export function findBox(gear: ClosetGear, ref: string): BoxRow {
  const want = ref.trim().toLowerCase();
  const rows = closetBoxes(gear);
  const hit = rows.find((row) => row.item.key.toLowerCase() === want) ?? rows.find((row) => row.item.tag && row.item.tag.toLowerCase() === want);
  if (hit) return hit;
  const names = rows.map((row) => row.item.tag || row.item.key).join(", ");
  throw new GearError(`${gear.closet.name} has no box ${ref.trim()}. Its boxes: ${names}.`);
}

/** "UPS-1", or the slot when the box has no tag (a cable manager). */
export const boxName = (item: GearItem): string => item.tag || item.label;

const set = (closetKey: string, slot: string, prop: GearProp, value: unknown, by: OverrideBy): OverrideAction => ({ type: "setOverride", key: gearKey(closetKey, slot, prop), value, by });

function why(item: GearItem, gear: ClosetGear): string {
  if (fixedBox(item)) {
    if (item.kind === "rack") return `Pick the rack size in ${gear.closet.name}'s card (plot closet wall --rack).`;
    const name = boxName(item);
    if (item.panelTag && item.panelTag !== name) return `${name} is part of ${item.panelTag}, a panel on the plan. Change ${item.panelTag} there.`;
    return `${name} is a Device on the plan. Change it there.`;
  }
  return "";
}

/** Swap a box's model to a catalog box (id or part number) or a typed part number; null puts Plot's back. */
export function modelActions(gear: ClosetGear, row: BoxRow, text: string | null, by: OverrideBy = "desk"): OverrideAction[] {
  const { item } = row;
  const refuse = why(item, gear);
  if (refuse) throw new GearError(refuse);
  const reset = (): OverrideAction[] => (item.hand?.includes("model") ? [set(gear.closet.key, item.key, "model", undefined, by)] : []);
  if (text === null) return reset();
  const typed = text.trim();
  if (!typed) throw new GearError("Give the model: a catalog id like UPS3000, or a part number.");
  const eq = findGear(typed);
  if (eq && eq.kind !== item.kind) throw new GearError(`${eq.partNumber || eq.id} is a ${eq.label}, not a ${item.label}. Pick one of: ${swapsFor(item.kind).map((one) => one.id).join(", ")}.`);
  const plotId = item.plot?.id ?? item.id;
  const pick: ModelPick = eq ? { id: eq.id } : { partNumber: typed };
  if (eq && eq.id === plotId && !item.added) return reset();
  if (item.hand?.includes("model") && (eq ? item.id === eq.id : item.partNumber === typed)) return [];
  return [set(gear.closet.key, item.key, "model", pick, by)];
}

/** Mark a box by others (true) or by EDC (false); null puts Plot's back. */
export function byActions(gear: ClosetGear, row: BoxRow, value: boolean | null, by: OverrideBy = "desk"): OverrideAction[] {
  const { item } = row;
  const plot = item.plot?.byOthers ?? item.byOthers;
  const drop = value === null || (value === plot && !item.added) || (item.added && value === false);
  if (drop) return item.hand?.includes("byOthers") ? [set(gear.closet.key, item.key, "byOthers", undefined, by)] : [];
  if (item.hand?.includes("byOthers") && item.byOthers === value) return [];
  return [set(gear.closet.key, item.key, "byOthers", value, by)];
}

/** Hide one of Plot's boxes, or show it again; hiding a box he added takes it out. */
export function hideActions(host: OverrideHost, gear: ClosetGear, row: BoxRow, hide: boolean, by: OverrideBy = "desk"): OverrideAction[] {
  const { item } = row;
  if (item.added || item.key.startsWith(ADD_SLOT)) return hide ? resetActions(host, gear.closet.key, item.key) : [];
  if (hide && fixedBox(item)) throw new GearError(why(item, gear).replace(/Change (.+) there\.$/, "Delete or move $1 there."));
  if (!hide) return row.hidden ? [set(gear.closet.key, item.key, "hidden", undefined, by)] : [];
  return row.hidden ? [] : [set(gear.closet.key, item.key, "hidden", true, by)];
}

/** Move a box on the plywood, inches right and down from where Plot puts it; 0, 0 or null puts it back. */
export function offsetActions(gear: ClosetGear, row: BoxRow, offset: WallOffset | null, by: OverrideBy = "desk"): OverrideAction[] {
  const { item } = row;
  if (row.where === "rack" && item.kind !== "rack") throw new GearError(`${boxName(item)} sits in the rack by rack unit. Only a box on the plywood moves.`);
  if (offset && (!Number.isFinite(offset.dxIn) || !Number.isFinite(offset.dyIn) || Math.abs(offset.dxIn) > 288 || Math.abs(offset.dyIn) > 288)) throw new GearError("Move a box 288 in at most each way.");
  if (offset === null || (offset.dxIn === 0 && offset.dyIn === 0)) return item.hand?.includes("offset") ? [set(gear.closet.key, item.key, "offset", undefined, by)] : [];
  return [set(gear.closet.key, item.key, "offset", { dxIn: offset.dxIn, dyIn: offset.dyIn }, by)];
}

/** Add a box from the catalog (id or part number), with his tag or the next free one. */
export function addActions(host: OverrideHost, gear: ClosetGear, text: string, tag?: string, by: OverrideBy = "desk"): OverrideAction[] {
  const eq = findGear(text);
  const can = addableGear();
  if (!eq || !can.includes(eq)) throw new GearError(`Plot's catalog has no box "${text.trim()}" you can add. Pick one of: ${can.map((one) => one.id).join(", ")}.`);
  if (eq.units !== undefined && !gear.rack) throw new GearError(`${gear.closet.name} has no rack, so a ${eq.label} has nowhere to go. Plot adds a rack once the closet has drops.`);
  const name = tag?.trim();
  if (name && closetBoxes(gear).some((row) => row.item.tag.toLowerCase() === name.toLowerCase())) throw new GearError(`${gear.closet.name} already has a box ${name}. Pick another tag.`);
  return [set(gear.closet.key, nextAddSlot(host, gear.closet.key), "box", { id: eq.id, ...(name ? { tag: name } : {}) }, by)];
}

/** Put Plot's values back for one box, or every box of the closet. */
export function resetActions(host: OverrideHost, closetKey: string, slot?: string): OverrideAction[] {
  const keys = Object.keys(overridesOf(host)).filter((key) => {
    const parts = gearKeyParts(key);
    return parts?.closetKey === closetKey && (slot === undefined || parts.slot === slot);
  });
  return keys.length ? [{ type: "resetOverrides", keys }] : [];
}
