import {
  ClosetError,
  cleanText,
  closetPlanOf,
  DEFAULT_CLOSET_CONTENTS,
  defaultBackboneCables,
  isRiserSystem,
  nextName,
  requireCloset,
  requireClosetFloor,
  requireClosetName,
  uniqueName,
  type ClosetAction,
  type ClosetHost,
} from "./closet-actions.ts";
import { sameBuilding, type Backbone, type RiserData } from "./closets.ts";
import { handJoinsBuildings, sitesSeparate } from "./site-split.ts";
import { NO_HOME_CLOSET } from "./device.ts";
import { DEVICE_STATUSES } from "./device-status.ts";
import { RISER_MOVE_MAX_IN, riserClosetOrderKey, riserClosetPlaceKey, riserClosetOrders, riserLabelKey, riserLabelOffsets, riserLabelWords, riserWordsKey, withOverride, type LabelOffset } from "./overrides.ts";
import { floorMates } from "./riser/riser-bands.ts";
import { buildRiserModel } from "./riser/riser-model.ts";
import { cableTypeByCode, defaultCableTypes, type CableType } from "./cable-types.ts";
import type { LinkAction } from "./links/actions.ts";
import type { Closet as LinkCloset } from "./links/types.ts";

function withRiser<H extends ClosetHost>(host: H, riser: RiserData): H {
  return { ...host, riser };
}

function sameCables(a: readonly { cableTypeId: string; count: number }[], b: readonly { cableTypeId: string; count: number }[]): boolean {
  return a.length === b.length && a.every((item, index) => item.cableTypeId === b[index]!.cableTypeId && item.count === b[index]!.count);
}

/** A job saved before the fiber codes gets N1 and N2 the first time it needs a backbone. */
function withFiberCodes(types: readonly CableType[]): readonly CableType[] {
  const missing = defaultCableTypes().filter((type) => (type.code === "N1" || type.code === "N2") && !cableTypeByCode(types, type.code));
  return missing.length === 0 ? types : [...types, ...missing];
}

/**
 * The riser's names, checks and defaults on model-linking's closet actions:
 * MDF then IDF 1, IDF 2 for a closet with no name, one name per building,
 * floors 1 to 200, the default contents. Throws ClosetError in his words.
 */
export function prepareClosetLinkAction(host: ClosetHost, action: LinkAction): LinkAction {
  const plan = closetPlanOf(host);
  switch (action.type) {
    case "addCloset": {
      const given = action.closet;
      const building = cleanText(given.building ?? "", "building name", 40);
      // The new closet counts: its Building may be the one that makes the sites separate.
      const ownMain = sitesSeparate({ ...host, closets: [...(host.closets ?? []), { ...given, building }] } as Parameters<typeof sitesSeparate>[0]);
      const name = given.name === undefined ? nextName(plan, building, ownMain) : requireClosetName(given.name);
      uniqueName(plan, name, building, null);
      if (given.id && plan.closets.some((item) => item.id === given.id)) throw new ClosetError("That closet is already in the job");
      const closet = {
        ...given,
        name,
        room: cleanText(given.room ?? "", "room", 40),
        buildingFloor: requireClosetFloor(given.buildingFloor),
        contents: given.contents ? given.contents.map((item) => cleanText(item, "item", 40)).filter(Boolean) : [...defaultContents(given.kind)],
        ...(building ? { building } : {}),
      };
      if (!building) delete (closet as { building?: string }).building;
      return { ...action, closet };
    }
    case "editCloset": {
      const old = requireCloset(plan, action.closetId);
      const patch = action.patch;
      const building = patch.building === undefined ? old.building : cleanText(patch.building, "building name", 40);
      const name = patch.name === undefined ? old.name : requireClosetName(patch.name);
      uniqueName(plan, name, building, old.id);
      const next: { -readonly [K in keyof Omit<LinkCloset, "id">]?: LinkCloset[K] } = {
        ...patch,
        ...(patch.name === undefined ? {} : { name }),
        ...(patch.building === undefined ? {} : { building }),
        ...(patch.room === undefined ? {} : { room: cleanText(patch.room, "room", 40) }),
        ...(patch.buildingFloor === undefined ? {} : { buildingFloor: requireClosetFloor(patch.buildingFloor) }),
        ...(patch.contents === undefined ? {} : { contents: patch.contents.map((item) => cleanText(item, "item", 40)).filter(Boolean) }),
      };
      // A new kind with the old kind's riser words takes the new kind's (an enclosure has no patch panel).
      if (patch.kind !== undefined && patch.contents === undefined && sameWords(old.contents, defaultContents((host.closets ?? []).find((item) => item.id === old.id)?.kind))) next.contents = [...defaultContents(patch.kind)];
      return { ...action, patch: next };
    }
    case "deleteCloset":
      requireCloset(plan, action.closetId);
      return action;
    case "setFloorRule":
      requireClosetFloor(action.buildingFloor);
      if (action.closetId) requireCloset(plan, action.closetId);
      return { ...action, building: cleanText(action.building ?? "", "building name", 40) };
    case "setHomeCloset": {
      if (action.deviceIds.length === 0) throw new ClosetError("Select the Blocks to send first");
      const known = new Set(host.devices.map((device) => device.id));
      const ids = [...new Set(action.deviceIds.filter((id) => known.has(id)))];
      if (ids.length === 0) throw new ClosetError("Those Blocks are gone");
      if (action.closetId && action.closetId !== NO_HOME_CLOSET) requireCloset(plan, action.closetId);
      return { ...action, deviceIds: ids };
    }
    default:
      return action;
  }
}

/**
 * After any edit that changes the Closets: the first Closet is the main one
 * (MDF) until he picks another; every new IDF gets its uplink (one CAT6 to the existing switch) to the MDF
 * (fiber codes added when the job lacks them); a deleted Closet's backbones
 * go with it, and those that ran to it run to the main one.
 */
export function riserInStep<H extends ClosetHost>(before: ClosetHost, after: H): H {
  const separate = sitesSeparate(after);
  // A job saved before its sites split may still hold a backbone between two sites: one step puts it right.
  // A backbone he added himself between two buildings stays (handJoinsBuildings): only Plot's own picks are put right.
  const crossing = (host: ClosetHost): boolean => (host.riser?.backbones ?? []).some((item) => !handJoinsBuildings(item) && !sameBuilding(host.closets?.find((c) => c.id === item.fromClosetId)?.building ?? "", host.closets?.find((c) => c.id === item.toClosetId)?.building ?? ""));
  if (after.closets === before.closets && separate === sitesSeparate(before) && !(separate && crossing(after))) return after;
  const old = new Set((before.closets ?? []).map((closet) => closet.id));
  const closets = after.closets ?? [];
  const ids = new Set(closets.map((closet) => closet.id));
  const riser = after.riser ?? {};
  const mainId = riser.mainClosetId && ids.has(riser.mainClosetId) ? riser.mainClosetId : closets[0]?.id;
  let backbones: readonly Backbone[] = (riser.backbones ?? [])
    .filter((item) => ids.has(item.fromClosetId))
    .map((item) => (!ids.has(item.toClosetId) && mainId ? { ...item, toClosetId: mainId } : item))
    .filter((item) => ids.has(item.toClosetId) && item.toClosetId !== item.fromClosetId);
  // A closet sent to another building (one aerial Sheet holding a campus) takes the uplink rule's cable again:
  // CAT6 in one building, fiber between two. A backbone he typed by hand keeps his cables (S17-4).
  let cableTypes = after.cableTypes;
  const buildingOf = (list: ClosetHost["closets"], id: string): string | undefined => {
    const closet = list?.find((item) => item.id === id);
    return closet ? closet.building ?? "" : undefined;
  };
  backbones = backbones.map((item) => {
    const was = [buildingOf(before.closets, item.fromClosetId), buildingOf(before.closets, item.toClosetId)];
    const now = [buildingOf(closets, item.fromClosetId) ?? "", buildingOf(closets, item.toClosetId) ?? ""];
    if (was[0] === undefined || was[1] === undefined) return item;
    // A closet made a pole enclosure takes fiber too, as a new one does (isPoleCloset).
    const wasSame = !isPoleCloset(before.closets?.find((one) => one.id === item.fromClosetId) ?? {}) && sameBuilding(was[0], was[1]);
    const nowSame = !isPoleCloset(closets.find((one) => one.id === item.fromClosetId) ?? {}) && sameBuilding(now[0]!, now[1]!);
    if (wasSame === nowSame || !sameCables(item.cables, defaultBackboneCables(cableTypes, wasSame))) return item;
    cableTypes = withFiberCodes(cableTypes);
    return { ...item, cables: defaultBackboneCables(cableTypes, nowSame) };
  });
  const main = closets.find((closet) => closet.id === mainId);
  // Separate sites: no backbone between two buildings, and a new closet backs up to its own building's first closet.
  const homeOf = (closet: (typeof closets)[number]) => (separate ? closets.find((one) => sameBuilding(one.building ?? "", closet.building ?? "")) : main);
  // A backbone Plot ran to another building's closet before the sites split (an IDF added while the job was still
  // one campus) runs to its own building's main closet now, not nowhere: nine Bellmawr IDF backbones vanished
  // with no message (blind test 02, KAL-672). A building's own main closet keeps no backbone to another site.
  if (separate) backbones = backbones.flatMap((item) => {
    if (handJoinsBuildings(item) || sameBuilding(buildingOf(closets, item.fromClosetId) ?? "", buildingOf(closets, item.toClosetId) ?? "")) return [item];
    const from = closets.find((closet) => closet.id === item.fromClosetId);
    const home = from ? homeOf(from) : undefined;
    if (!from || !home || home.id === from.id || backbones.some((other) => other.fromClosetId === from.id && other.toClosetId === home.id)) return [];
    const cables = sameCables(item.cables, defaultBackboneCables(cableTypes, false)) ? defaultBackboneCables(cableTypes, true) : item.cables;
    return [{ ...item, toClosetId: home.id, cables }];
  });
  const fresh = closets.filter((closet) => !old.has(closet.id) && closet.id !== mainId && !backbones.some((item) => item.fromClosetId === closet.id) && homeOf(closet) && homeOf(closet)!.id !== closet.id);
  if (main && fresh.length > 0) {
    cableTypes = withFiberCodes(cableTypes);
    // Plot's pick follows the backbone rule (backbone-rule.ts): an existing wall is on the owner's network already.
    backbones = [...backbones, ...fresh.map((closet): Backbone => { const to = homeOf(closet)!; return { id: `backbone-${closet.id}`, fromClosetId: closet.id, toClosetId: to.id, cables: defaultBackboneCables(cableTypes, !isPoleCloset(closet) && sameBuilding(to.building ?? "", closet.building ?? "")), pick: true, ...(backboneRuleExisting(after as never, closet.id) ? { existing: true as const } : {}) }; })];
  }
  const next: RiserData = { ...riser, ...(mainId ? { mainClosetId: mainId } : {}), backbones };
  if (!mainId) delete (next as { mainClosetId?: string }).mainClosetId;
  return { ...withRiser(after, next), cableTypes };
}

/**
 * A pole enclosure is out on the site, not in a building: its NetWay switch takes fiber on its SFP port (Isaiah,
 * 2026-10-02, camera-pole-ptz-lpr.ts), so its uplink is outdoor fiber (N1), never an indoor CAT6 (blind test set 2,
 * job 06 bug 1: a pole 460 ft out got one A1 "in MDF's building").
 */
function isPoleCloset(closet: { readonly kind?: string }): boolean {
  return closet.kind === "pole";
}

export function applyClosetAction<H extends ClosetHost>(host: H, action: ClosetAction, now: Date = new Date()): H {
  const plan = closetPlanOf(host);
  const riser = host.riser ?? {};
  switch (action.type) {
    case "setMainCloset":
      requireCloset(plan, action.closetId);
      return withRiser(host, { ...riser, mainClosetId: action.closetId });
    case "setSeparateSites": {
      // campus is said out loud now: with neither, Plot reads the Sheets' sites (site-split.ts).
      const { separateSites: _was, sharedCampus: _said, ...rest } = riser;
      return withRiser(host, action.on ? { ...rest, separateSites: true } : { ...rest, sharedCampus: true });
    }
    case "setRiserStatuses":
      return withRiser(host, { ...riser, statuses: DEVICE_STATUSES.filter((status) => action.shown.includes(status)) });
    case "setRiserSystems":
      return withRiser(host, { ...riser, hiddenSystems: [...new Set(action.hidden.filter(isRiserSystem))] });
    case "moveRiserLabel":
      // A dragged label is a hand change to the riser page: the overrides store keeps it (overrides.ts).
      return withOverride(host, riserLabelKey(labelKey(action)), movedLabel(action), action.by ?? "desk", now);
    case "moveRiserLabels":
      if (action.moves.length === 0) throw new ClosetError("Pick the labels on the riser to move");
      return action.moves.reduce((next, move) => applyClosetAction(next, { type: "moveRiserLabel", ...move, ...(action.by ? { by: action.by } : {}) }, now), host);
    case "setRiserLabelWords":
      return withOverride(host, riserWordsKey(labelKey(action)), labelWords(host, action), action.by ?? "desk", now);
    case "moveRiserCloset":
      // A closet put in a new place along its floor settles into that place: its free move goes.
      return withOverride(movedCloset(host, action, now), riserClosetPlaceKey(action.closetId), undefined);
    case "placeRiserCloset":
      requireCloset(plan, action.closetId);
      return withOverride(host, riserClosetPlaceKey(action.closetId), movedBy(action, "Move a closet on the riser"), action.by ?? "desk", now);
    case "resetRiserLabels": {
      const keys = [...Object.keys(riserLabelOffsets(host)).map(riserLabelKey), ...Object.keys(riserLabelWords(host)).map(riserWordsKey)];
      return keys.reduce((next, key) => withOverride(next, key, undefined), host);
    }
    default:
      return applyBackboneAction(host, action);
  }
}

import { applyBackboneAction } from "./closet-backbone.ts";
import { backboneRuleExisting } from "./backbone-rule.ts";


function labelKey(action: Extract<ClosetAction, { type: "moveRiserLabel" | "setRiserLabelWords" }>): string {
  const key = action.key.trim();
  if (!key) throw new ClosetError(action.type === "moveRiserLabel" ? "Pick a label on the riser to move" : "Pick a label on the riser to retype");
  return key;
}

/** His words, trimmed line by line, or undefined when they are empty or Plot's own. */
function labelWords(host: ClosetHost, action: Extract<ClosetAction, { type: "setRiserLabelWords" }>): string | undefined {
  const words = action.words.split("\n").map((line) => line.trim()).filter(Boolean).join("\n");
  if (!words) return undefined;
  if (words.length > 400) throw new ClosetError("Keep a riser label under 400 letters");
  // A bare closet host (a test, a CLI step on closets alone) cannot draw a riser to compare with.
  if (!("stencil" in host) || !("typicals" in host)) return words;
  const group = buildRiserModel(host as unknown as Parameters<typeof buildRiserModel>[0]).groups.find((item) => item.key === action.key.trim());
  if (!group) throw new ClosetError("That label is no longer on the riser");
  const plot = [group.head, group.tags].filter(Boolean).join("\n");
  return words.replace(/\s+/g, " ") === plot.replace(/\s+/g, " ") ? undefined : words;
}

/**
 * One closet to a new place among the closets on its floor: every mate gets
 * its place as a sort key, in one step. Back in Plot's order, the keys go.
 */
function movedCloset<H extends ClosetHost>(host: H, action: Extract<ClosetAction, { type: "moveRiserCloset" }>, now: Date): H {
  const plan = closetPlanOf(host);
  const closet = requireCloset(plan, action.closetId);
  if (!Number.isInteger(action.toIndex) || action.toIndex < 0) throw new ClosetError("Pick a place on the floor for the closet");
  const orders = riserClosetOrders(host);
  const here = plan.closets.filter((one) => sameBuilding(one.building, closet.building)).map((one) => ({ closet: one, main: one.id === plan.mainId, ...(one.id in orders ? { order: orders[one.id] } : {}) }));
  const order = floorMates(here, closet.buildingFloor);
  if (order.length < 2) throw new ClosetError(`${closet.name} is the only closet on its floor`);
  const rest = order.filter((info) => info.closet.id !== closet.id);
  const at = Math.min(action.toIndex, rest.length);
  const next = [...rest.slice(0, at), order.find((info) => info.closet.id === closet.id)!, ...rest.slice(at)];
  const plot = floorMates(here.map(({ closet: one, main }) => ({ closet: one, main })), closet.buildingFloor);
  const same = next.every((info, index) => info.closet.id === plot[index]!.closet.id);
  return next.reduce((out, info, index) => withOverride(out, riserClosetOrderKey(info.closet.id), same ? undefined : index, action.by ?? "desk", now), host);
}

/** The label's offset, or undefined when it is back where Plot puts it. */
function movedLabel(action: Extract<ClosetAction, { type: "moveRiserLabel" }>): LabelOffset | undefined {
  return movedBy(action, "Move a riser label");
}

/** A move off Plot's place, or undefined when it is back there. Past RISER_MOVE_MAX_IN it is a typed slip, not a drag. */
function movedBy(action: { readonly dxIn: number; readonly dyIn: number }, what: string): LabelOffset | undefined {
  if (![action.dxIn, action.dyIn].every((value) => Number.isFinite(value) && Math.abs(value) <= RISER_MOVE_MAX_IN)) {
    throw new ClosetError(`${what} less than ${RISER_MOVE_MAX_IN} in`);
  }
  if (Math.abs(action.dxIn) < 0.005 && Math.abs(action.dyIn) < 0.005) return undefined;
  return { dxIn: Math.round(action.dxIn * 1000) / 1000, dyIn: Math.round(action.dyIn * 1000) / 1000 };
}

/** What the riser prints inside a new closet of this kind (links/types.ts ClosetKind). */
export function defaultContents(kind: string | undefined): readonly string[] {
  if (kind === "pole") return ["SW (NetWay)", "Surge (DTK-MRJPOE)"];
  if (kind === "outdoor") return ["SW", "Surge (DTK-MRJPOE)"];
  return DEFAULT_CLOSET_CONTENTS;
}

function sameWords(a: readonly string[] | undefined, b: readonly string[]): boolean {
  return !!a && a.length === b.length && a.every((item, index) => item === b[index]);
}
