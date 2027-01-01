import { isBuildingFloor, isRoof } from "./floor-label.ts";
import { cableTypeByCode, type CableType } from "./cable-types.ts";
import {
  closetPlanOf,
  DEFAULT_CLOSET_CONTENTS,
  findCloset,
  isRiserSystem,
  sameBuilding,
  type Backbone,
  type Closet,
  type ClosetPlan,
  type ClosetSource,
  type RiserSystem,
} from "./closets.ts";
import type { CableItem } from "./device-links.ts";
import type { Device } from "./device.ts";
import type { DeviceStatus } from "./device-status.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The riser's own edits, each one Plot action, so each is one undo step.
 *
 * Integration: adding, editing and deleting a Closet, a floor's rule and a
 * Device's override are model-linking's actions (addCloset, editCloset,
 * deleteCloset, setFloorRule, setHomeCloset in links/actions.ts). The riser's
 * names, checks and defaults still apply to them: model.ts runs
 * prepareClosetLinkAction (closet-apply.ts) before model-linking applies one,
 * and riserInStep gives a new IDF its backbone to the MDF.
 */
export type ClosetAction =
  | { readonly type: "setMainCloset"; readonly closetId: string }
  | { readonly type: "addBackbone"; readonly fromClosetId: string; readonly toClosetId: string; readonly cables?: readonly CableItem[]; readonly id?: string; readonly fromPort?: string; readonly toPort?: string; readonly existing?: boolean }
  | { readonly type: "editBackbone"; readonly backboneId: string; readonly fromClosetId?: string; readonly toClosetId?: string; readonly cables?: readonly CableItem[]; readonly lengthFt?: number | null; readonly fromPort?: string; readonly toPort?: string; readonly existing?: boolean }
  | { readonly type: "deleteBackbone"; readonly backboneId: string }
  | { readonly type: "setRiserSystems"; readonly hidden: readonly RiserSystem[] }
  /** The Device statuses the riser shows (closets.ts RISER_STATUS_DEFAULT when he has not picked). */
  | { readonly type: "setRiserStatuses"; readonly shown: readonly DeviceStatus[] }
  | { readonly type: "setSeparateSites"; readonly on: boolean }
  | { readonly type: "setSheetBuilding"; readonly sheetId: string; readonly building: string }
  /** Move a group's label on the riser, in inches off where Plot puts it; 0, 0 puts it back. */
  | { readonly type: "moveRiserLabel"; readonly key: string; readonly dxIn: number; readonly dyIn: number; readonly by?: "desk" | "cli" }
  /** Move several labels in one step (Visio moves every picked shape the same distance), each to its own offset. */
  | { readonly type: "moveRiserLabels"; readonly moves: readonly { readonly key: string; readonly dxIn: number; readonly dyIn: number }[]; readonly by?: "desk" | "cli" }
  /** His own words for a riser label; empty or Plot's own words puts Plot's back. */
  | { readonly type: "setRiserLabelWords"; readonly key: string; readonly words: string; readonly by?: "desk" | "cli" }
  /** Put a closet at this place (0 = left) among the closets on its floor, as Visio reorders a list by drag. */
  | { readonly type: "moveRiserCloset"; readonly closetId: string; readonly toIndex: number; readonly by?: "desk" | "cli" }
  /** Put a closet's box, with its runs, this far off where Plot draws it on the riser (in); 0, 0 puts it back. */
  | { readonly type: "placeRiserCloset"; readonly closetId: string; readonly dxIn: number; readonly dyIn: number; readonly by?: "desk" | "cli" }
  /** Put every dragged riser label back where Plot puts it. */
  | { readonly type: "resetRiserLabels" };

const TYPES = new Set<string>(["setMainCloset", "addBackbone", "editBackbone", "deleteBackbone", "setRiserSystems", "setRiserStatuses", "setSeparateSites", "setSheetBuilding", "moveRiserLabel", "moveRiserLabels", "setRiserLabelWords", "moveRiserCloset", "placeRiserCloset", "resetRiserLabels"]);

export function isClosetAction(action: { readonly type: string }): action is ClosetAction {
  return TYPES.has(action.type);
}

export class ClosetError extends Error {
  readonly name = "ClosetError";
}

type SectionLike = { readonly sheets: readonly Sheet[] };
export type ClosetHost = ClosetSource & {
  readonly devices: readonly Device[];
  readonly cableTypes: readonly CableType[];
  readonly sections: readonly SectionLike[];
};

export function requireClosetName(value: string): string {
  const name = value.trim().replace(/\s+/g, " ");
  if (!name) throw new ClosetError("Type a closet name, like MDF or IDF 2");
  if (name.length > 40) throw new ClosetError("Keep the closet name under 40 letters");
  return name;
}

export function requireClosetFloor(value: number): number {
  if (!isBuildingFloor(value) || (value > 200 && !isRoof(value))) throw new ClosetError("Type a floor from 1 to 200, P1 for the first level below grade, M1 for a mezzanine or R for the roof");
  return value;
}

function cleanText(value: string, what: string, max: number): string {
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length > max) throw new ClosetError(`Keep the ${what} under ${max} letters`);
  return text;
}

function requireCloset(plan: ClosetPlan, closetId: string): Closet {
  const closet = findCloset(plan, closetId);
  if (!closet) throw new ClosetError("That closet is gone. Pick another one.");
  return closet;
}

function uniqueName(plan: ClosetPlan, name: string, building: string, selfId: string | null): void {
  const clash = plan.closets.find((closet) => closet.id !== selfId && sameBuilding(closet.building, building) && closet.name.toLowerCase() === name.toLowerCase());
  if (clash) throw new ClosetError(`${building ? `${building} already has` : "This job already has"} a closet named ${clash.name}`);
}

/**
 * MDF for the first, then IDF 1, IDF 2 ... the next free one. On separate sites each Building has its own network,
 * so its first closet is its own MDF (KAL-686: EDC's Amity reports name each school's head-end room "MDF/IDF", and
 * EDC's Somers Point and Gaming Labs designs number each building's closets from 1 again). A campus keeps one MDF.
 */
function nextName(plan: ClosetPlan, building: string, ownMain = false): string {
  if (plan.closets.length === 0) return "MDF";
  if (ownMain && building && !plan.closets.some((closet) => sameBuilding(closet.building, building))) return "MDF";
  for (let n = 1; ; n += 1) {
    const name = `IDF ${n}`;
    if (!plan.closets.some((closet) => sameBuilding(closet.building, building) && closet.name.toLowerCase() === name.toLowerCase())) return name;
  }
}

/** Feet past which a copper uplink gives way to fiber: CAT6's 328 ft channel, less patch cords. */
export const UPLINK_COPPER_MAX_FT = 300;

/**
 * A new IDF's uplink (Isaiah, 2026-10-02; edc-standard-parts.md section 7):
 * one CAT6 (A1) to the owner's existing switch, port by owner IT, inside one
 * building; one 6-strand OM3 armored multimode fiber (N1) between buildings
 * or past 300 ft. Single mode (N2) stays a pick.
 */
export function defaultBackboneCables(types: readonly CableType[], sameBuildingRun = true, runFt?: number): CableItem[] {
  const fiber = !sameBuildingRun || (runFt !== undefined && runFt > UPLINK_COPPER_MAX_FT);
  const type = cableTypeByCode(types, fiber ? "N1" : "A1");
  return type ? [{ cableTypeId: type.id, count: 1 }] : [];
}

/** The fiber backbone, when EDC installs or replaces it: N1 (OM3 multimode) by default, N2 single mode when asked. */
export function fiberBackboneCables(types: readonly CableType[], singleMode = false): CableItem[] {
  const type = cableTypeByCode(types, singleMode ? "N2" : "N1");
  return type ? [{ cableTypeId: type.id, count: 1 }] : [];
}

function requireCables(types: readonly CableType[], cables: readonly CableItem[]): CableItem[] {
  return cables.map((item) => {
    if (!types.some((type) => type.id === item.cableTypeId)) throw new ClosetError("That cable is not in this job's cable types");
    if (!Number.isInteger(item.count) || item.count < 1 || item.count > 999) throw new ClosetError("Type a cable count from 1 to 999");
    return { cableTypeId: item.cableTypeId, count: item.count };
  });
}

export { applyClosetAction, prepareClosetLinkAction, riserInStep } from "./closet-apply.ts";
export type { Backbone };
export { isRiserSystem, uniqueName, nextName, requireCloset, requireCables, cleanText, DEFAULT_CLOSET_CONTENTS, closetPlanOf };
