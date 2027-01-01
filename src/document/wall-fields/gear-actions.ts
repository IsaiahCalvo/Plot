import type { OverrideAction, OverrideBy, OverrideHost } from "../overrides.ts";
import { overridesOf } from "../overrides.ts";
import { addableGear, findGear, fitsAs, rackChoiceOfModel, swapsFor } from "./catalog.ts";
import { choiceKey } from "./closet-choices.ts";
import type { ClosetGear, GearItem } from "./gear.ts";
import { fixedBox } from "./gear-edit.ts";
import { ALTRONIX_AL175, ALTRONIX_BOARD, ALTRONIX_LOCK, LSP_FPO150, LSP_FPO250 } from "../panel-layout/catalog.ts";
import { ADD_SLOT, gearKey, gearKeyParts, nextAddSlot, TYPED_LIMITS, type GearProp, type ModelPick, type TypedModel, type WallOffset } from "./gear-overrides.ts";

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

function why(item: GearItem, gear: ClosetGear, retype = true): string {
  if (fixedBox(item)) {
    if (item.kind === "rack") return `Plot has no rack with that part number. Pick its size in ${gear.closet.name}'s card (plot closet wall --rack 4|8|10|12|18|18f|25|42|45), or give a catalog rack's part number (EWR-10-17SD, EGAV-PRE6U600D; plot gear catalog lists them). To say who furnishes it, give --by others alone; the Bill of Materials then lists it "by others".`;
    const name = boxName(item);
    // The hubs' closet supply follows the hubs it feeds (panel-layout/gateway-supply.ts hubClosetBoxes).
    if (item.label === "Hub Power") return `${name} powers the wireless lock hubs past the first on the panels in ${gear.closet.name}. Plot sizes it from those hubs: move a hub to another panel or closet to change it.`;
    // A panel's own supply is picked on the panel (Precision Textiles, hub job 91: gear set refused LPS-1-01 with no way on).
    const supply = /^([LD]PS)/i.exec(name)?.[1]?.toUpperCase();
    if (retype && item.panelTag && item.panelTag !== name && supply) return `${name} is ${item.panelTag}'s supply. Retype it on the panel: plot panel supply <job> ${item.panelTag} ${supply}1 --model AL175ULX (any model, or none, or --plot).`;
    if (item.panelTag && item.panelTag !== name) return `${name} is part of ${item.panelTag}, a panel on the plan. Change ${item.panelTag} there.`;
    return `${name} is a Block on the plan. Change it there.`;
  }
  return "";
}

/** Does the box sit in the rack by rack unit (its size is units), or on the plywood (inches)? */
export const inRackUnits = (item: GearItem): boolean => item.units !== undefined;

/** A typed model checked and tidied, or a GearError in plain words. */
export function checkTyped(item: GearItem, typed: TypedModel): TypedModel {
  const part = typed.partNumber.trim();
  if (!part) throw new GearError("Type the part number. It can't be blank.");
  if (part.length > TYPED_LIMITS.part) throw new GearError(`Keep the part number to ${TYPED_LIMITS.part} characters or fewer.`);
  const maker = typed.maker?.trim() ?? "";
  if (maker.length > TYPED_LIMITS.maker) throw new GearError(`Keep the maker to ${TYPED_LIMITS.maker} characters or fewer.`);
  const description = typed.description?.trim() ?? "";
  if (description.length > TYPED_LIMITS.description) throw new GearError(`Keep the description to ${TYPED_LIMITS.description} characters or fewer.`);
  if (typed.amps !== undefined && (!Number.isFinite(typed.amps) || typed.amps < 0 || typed.amps > TYPED_LIMITS.maxAmps)) throw new GearError(`Give its draw from 0 to ${TYPED_LIMITS.maxAmps} A.`);
  if (typed.poeW !== undefined && item.kind !== "networkSwitch") throw new GearError(`${boxName(item)} is not a switch, so it has no PoE to give.`);
  if (typed.poeW !== undefined && (!Number.isFinite(typed.poeW) || typed.poeW <= 0 || typed.poeW > TYPED_LIMITS.maxPoeW)) throw new GearError(`Give the PoE it can give in all, more than 0 W and up to ${TYPED_LIMITS.maxPoeW} W.`);
  if (typed.storageTb !== undefined && item.kind !== "nvr") throw new GearError(`${boxName(item)} is not a recorder, so it has no storage.`);
  if (typed.storageTb !== undefined && (!Number.isFinite(typed.storageTb) || typed.storageTb <= 0 || typed.storageTb > TYPED_LIMITS.maxTb)) throw new GearError(`Give its storage, more than 0 TB and up to ${TYPED_LIMITS.maxTb} TB.`);
  const out: { -readonly [K in keyof TypedModel]: TypedModel[K] } = { partNumber: part, ...(maker ? { maker } : {}), ...(description ? { description } : {}), ...(typed.amps !== undefined ? { amps: typed.amps } : {}), ...(typed.poeW !== undefined ? { poeW: typed.poeW } : {}), ...(typed.storageTb !== undefined ? { storageTb: typed.storageTb } : {}) };
  for (const side of ["front", "rear"] as const) {
    const words = typed[side]?.trim();
    if (!words) continue;
    if (words.length > 120) throw new GearError("Keep the front and rear descriptions to 120 characters or fewer.");
    out[side] = words;
  }
  if (typed.depthIn !== undefined) {
    const depth = typed.depthIn;
    if (!Number.isFinite(depth) || depth < TYPED_LIMITS.minIn || depth > TYPED_LIMITS.maxIn) {
      throw new GearError(`Give a depth from ${TYPED_LIMITS.minIn} to ${TYPED_LIMITS.maxIn} in.`);
    }
    out.depthIn = depth;
  }
  if (inRackUnits(item)) {
    if (typed.widthIn !== undefined || typed.heightIn !== undefined) throw new GearError(`${boxName(item)} sits in the rack, so give its size in rack units, not inches.`);
    if (typed.units !== undefined) {
      if (!Number.isInteger(typed.units) || typed.units < 1 || typed.units > TYPED_LIMITS.maxUnits) throw new GearError(`A box in the rack takes 1 to ${TYPED_LIMITS.maxUnits} rack units, in whole units.`);
      if (typed.units !== item.units) out.units = typed.units;
    }
    return out;
  }
  if (typed.units !== undefined) throw new GearError(`${boxName(item)} hangs on the plywood, so give its width and height in inches, not rack units.`);
  for (const [name, value] of [["width", typed.widthIn], ["height", typed.heightIn]] as const) {
    if (value === undefined) continue;
    if (!Number.isFinite(value) || value < TYPED_LIMITS.minIn || value > TYPED_LIMITS.maxIn) throw new GearError(`Give a ${name} from ${TYPED_LIMITS.minIn} to ${TYPED_LIMITS.maxIn} in.`);
  }
  if (typed.widthIn !== undefined && typed.widthIn !== item.size.w) out.widthIn = typed.widthIn;
  if (typed.heightIn !== undefined && typed.heightIn !== item.size.h) out.heightIn = typed.heightIn;
  return out;
}

/** Swap a box's model to a catalog box (id or part number) or a typed part number (with maker, words and size); null puts Plot's back. */
export function modelActions(gear: ClosetGear, row: BoxRow, text: string | TypedModel | null, by: OverrideBy = "desk"): OverrideAction[] {
  const { item } = row;
  // A rack's part number picks the closet's rack size: the scope's "MA-EWR-10-17SD" is the 10U choice (Linde Keasbey,
  // blind test set 5 job 03: gear set refused it). "plot" puts Plot's size back.
  if (item.kind === "rack" && (text === null || typeof text === "string")) {
    const choice = text === null ? "auto" : rackChoiceOfModel(text);
    if (choice) {
      const now = gear.closet.setting.rack ?? "auto";
      if (now === choice) return [];
      return [{ type: "setOverride", key: choiceKey(gear.closet.key, "rack"), value: choice === "auto" ? undefined : choice, by }];
    }
  }
  // A rack part Plot has no catalog row for (a Hoffman open 4-post frame) keeps Plot's size, from the closet's rack
  // choice, and takes his part number, maker and words (NYC DEP Waterfowl, blind test set 8 job 04: gear set refused
  // E4DR19FM45U, so the set kept the Tripp Lite cabinet).
  // A size asked as a name ("RACK12", "12U") still goes to closet wall --rack, which sizes the rack.
  if (item.kind === "rack" && text !== null && !(typeof text === "string" && /^(rack\s*-?\s*\d+|\d+\s*u)$/i.test(text.trim()))) return typedRack(gear, row, text, by);
  const refuse = why(item, gear);
  if (refuse) throw new GearError(refuse);
  const reset = (): OverrideAction[] => (item.hand?.includes("model") ? [set(gear.closet.key, item.key, "model", undefined, by)] : []);
  if (text === null) return reset();
  if (typeof text !== "string") {
    // Size it from Plot's box, not the box as swapped now.
    const base = { ...item, size: item.plot?.size ?? item.size, ...(item.plot?.units !== undefined ? { units: item.plot.units } : {}) };
    // A closet with no rack (rack none) hangs its switch on the wall: size it in inches, not rack units (job 122 gap 2).
    if ((gear.closet.setting.rack === "none" || gear.shelf) && row.where === "wall") delete (base as { units?: number }).units;
    const pick = checkTyped(base, text);
    const known = findGear(pick.partNumber);
    if (known && fitsAs(known, item) && !pick.maker && !pick.description && pick.amps === undefined && pick.units === undefined && pick.widthIn === undefined && pick.heightIn === undefined && pick.depthIn === undefined && !pick.front && !pick.rear && pick.poeW === undefined && pick.storageTb === undefined) return modelActions(gear, row, pick.partNumber, by);
    const now = item.hand?.includes("model") ? item.typed : undefined;
    if (now && JSON.stringify(now) === JSON.stringify(pick)) return [];
    return [set(gear.closet.key, item.key, "model", pick, by)];
  }
  const typed = text.trim();
  if (!typed) throw new GearError("Give the model: a catalog id like UPS3000, or a part number.");
  const eq = findGear(typed);
  // A lock supply named by a supply Section H knows (AL175ULX) takes that supply's maker, words, size and draw,
  // not just its part number (Clifton access gap 2: the stand-in LPS for the TD33 doors).
  const supply = !eq && item.kind === "lockPower" ? [ALTRONIX_LOCK, ALTRONIX_AL175, ALTRONIX_BOARD, LSP_FPO250, LSP_FPO150].find((one) => one.model.toLowerCase() === typed.toLowerCase()) : undefined;
  if (supply) {
    const pick: TypedModel = { partNumber: supply.model, maker: supply.maker, description: supply.description, widthIn: supply.w, heightIn: supply.h, ...(supply.inputAmps !== undefined ? { amps: supply.inputAmps } : {}) };
    const now = item.hand?.includes("model") ? item.typed : undefined;
    return now && JSON.stringify(now) === JSON.stringify(pick) ? [] : [set(gear.closet.key, item.key, "model", pick, by)];
  }
  if (eq && !fitsAs(eq, item)) {
    const where = eq.kind === item.kind ? (item.units !== undefined ? ", and it doesn't go in the rack" : ", and it goes in a rack") : "";
    // A recorder that only sits elsewhere (rack or wall shelf) says how to get it (blind test 2, job 04 bug 3).
    const recorder = eq.kind === "nvr" && item.kind === "nvr" ? (item.units !== undefined ? ` To put it in this one's place: plot gear set <job> "${gear.closet.name}" ${item.tag} --model ${eq.id} from the command line, or plot gear add <job> "${gear.closet.name}" ${eq.id}.` : item.added ? ` To use a rack NVR, take this one out (plot gear hide <job> "${gear.closet.name}" ${item.tag}): the rack NVR comes back.` : "") : "";
    throw new GearError(`${eq.partNumber || eq.id} is a ${eq.label}, not a ${item.label}${where}. Pick one of: ${swapsFor(item).map((one) => one.id).join(", ")}.${recorder}`);
  }
  const plotId = item.plot?.id ?? item.id;
  const pick: ModelPick = eq ? { id: eq.id } : { partNumber: typed };
  if (eq && eq.id === plotId && !item.added) return reset();
  if (item.hand?.includes("model") && (eq ? item.id === eq.id : item.partNumber === typed)) return [];
  return [set(gear.closet.key, item.key, "model", pick, by)];
}

/** His own rack part on a rack: words only. Its size stays the closet's rack choice (closet wall --rack). */
function typedRack(gear: ClosetGear, row: BoxRow, text: string | TypedModel, by: OverrideBy): OverrideAction[] {
  const { item } = row;
  const typed: TypedModel = typeof text === "string" ? { partNumber: text } : text;
  if (typed.units !== undefined || typed.widthIn !== undefined || typed.heightIn !== undefined) throw new GearError(`${boxName(item)} takes its size from ${gear.closet.name}'s rack choice: plot closet wall <job> "${gear.closet.name}" --rack 42. Give the part number, maker and words here.`);
  const part = typed.partNumber.trim();
  if (!part) throw new GearError("Type the part number. It can't be blank.");
  if (part.length > TYPED_LIMITS.part) throw new GearError(`Keep the part number to ${TYPED_LIMITS.part} characters or fewer.`);
  const maker = typed.maker?.trim() ?? "";
  if (maker.length > TYPED_LIMITS.maker) throw new GearError(`Keep the maker to ${TYPED_LIMITS.maker} characters or fewer.`);
  const description = typed.description?.trim() ?? "";
  if (description.length > TYPED_LIMITS.description) throw new GearError(`Keep the description to ${TYPED_LIMITS.description} characters or fewer.`);
  const pick: TypedModel = { partNumber: part, ...(maker ? { maker } : {}), ...(description ? { description } : {}) };
  const now = item.hand?.includes("model") ? item.typed : undefined;
  if (now && JSON.stringify(now) === JSON.stringify(pick)) return [];
  return [set(gear.closet.key, item.key, "model", pick, by)];
}

/**
 * Set a wall rack on the floor for now ("floor"), or back on the wall ("wall", or null). Only a wall rack: a floor rack
 * or cabinet stands on the floor already. EDC's Linde Keasbey layout (7/31/25): IDF 2's EWR-10-17SD "installed on the
 * floor in the area where the current cabinet is", to be wall mounted later. Middle Atlantic's EWR sheet names no floor
 * mount and forbids none (rule-evidence-audit.md, an owner's call).
 */
export function standActions(gear: ClosetGear, row: BoxRow, value: "floor" | "wall" | null, by: OverrideBy = "desk"): OverrideAction[] {
  const { item } = row;
  if (item.kind !== "rack") throw new GearError(`${boxName(item)} is no rack. Only a wall rack takes --stand.`);
  const stands = gear.rack?.frame.stand === "floor";
  if (value === "floor") {
    if (stands) return [];
    if (gear.rack && !gear.rack.onWall) throw new GearError(`${boxName(item)} is a floor rack already.`);
    return [set(gear.closet.key, item.key, "stand", "floor", by)];
  }
  return stands ? [set(gear.closet.key, item.key, "stand", undefined, by)] : [];
}

/**
 * Mark a box by others (true), yours (false), or the owner's to furnish and yours to install ("owner"); null puts
 * Plot's back. Any choice but "owner" takes the owner's off.
 */
export function byActions(gear: ClosetGear, row: BoxRow, value: boolean | "owner" | null, by: OverrideBy = "desk"): OverrideAction[] {
  const { item } = row;
  if (value === "owner") return item.ownerFurnished ? [] : [set(gear.closet.key, item.key, "ownerFurnished", true, by)];
  const unOwn = item.hand?.includes("ownerFurnished") ? [set(gear.closet.key, item.key, "ownerFurnished", undefined, by)] : [];
  const plot = item.plot?.byOthers ?? item.byOthers;
  const drop = value === null || (value === plot && !item.added) || (item.added && value === false);
  if (drop) return [...unOwn, ...(item.hand?.includes("byOthers") ? [set(gear.closet.key, item.key, "byOthers", undefined, by)] : [])];
  // An owner-furnished box reads byOthers whatever its byOthers edit says, so only a box without it is "already" so.
  if (item.hand?.includes("byOthers") && !item.ownerFurnished && item.byOthers === value) return unOwn;
  return [...unOwn, set(gear.closet.key, item.key, "byOthers", value, by)];
}

/** Hide one of Plot's boxes, or show it again; hiding a box he added takes it out. */
export function hideActions(host: OverrideHost, gear: ClosetGear, row: BoxRow, hide: boolean, by: OverrideBy = "desk"): OverrideAction[] {
  const { item } = row;
  if (item.added || item.key.startsWith(ADD_SLOT)) return hide ? resetActions(host, gear.closet.key, item.key) : [];
  if (hide && fixedBox(item)) throw new GearError(why(item, gear, false).replace(/Change (.+) there\.$/, "Delete or move $1 there."));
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
  if (eq.units !== undefined && eq.kind !== "avRackGear" && eq.kind !== "bdaRackGear" && !gear.rack && !gear.closet.enclosure && gear.closet.setting.rack !== "none" && !gear.shelf) throw new GearError(`${gear.closet.name} has no rack, so a ${eq.label} has nowhere to go. Plot adds a rack once the closet has drops.`);
  const name = tag?.trim();
  if (name && closetBoxes(gear).some((row) => row.item.tag.toLowerCase() === name.toLowerCase())) throw new GearError(`${gear.closet.name} already has a box ${name}. Pick another tag.`);
  const slot = nextAddSlot(host, gear.closet.key);
  // The ISP's router is always the provider's (hub job 60 gap 5).
  return [set(gear.closet.key, slot, "box", { id: eq.id, ...(name ? { tag: name } : {}) }, by), ...(eq.id === "ISP" || eq.id === "MODEM" || eq.id === "TBB" ? [set(gear.closet.key, slot, "byOthers", true, by)] : [])];
}

/** Put Plot's values back for one box, or every box of the closet. */
export function resetActions(host: OverrideHost, closetKey: string, slot?: string): OverrideAction[] {
  const keys = Object.keys(overridesOf(host)).filter((key) => {
    const parts = gearKeyParts(key);
    return parts?.closetKey === closetKey && (slot === undefined || parts.slot === slot);
  });
  return keys.length ? [{ type: "resetOverrides", keys }] : [];
}
