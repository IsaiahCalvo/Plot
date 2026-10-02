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
  type RiserSystem,
} from "./closets.ts";
import type { CableItem } from "./device-links.ts";
import type { Device } from "./device.ts";
import type { Sheet } from "./sheet.ts";

/** Every Closet edit is one Plot action, so each is one undo step. */
export type ClosetAction =
  | { readonly type: "addCloset"; readonly buildingFloor: number; readonly name?: string; readonly room?: string; readonly building?: string; readonly id?: string }
  | { readonly type: "editCloset"; readonly closetId: string; readonly name?: string; readonly room?: string; readonly buildingFloor?: number; readonly building?: string; readonly contents?: string }
  | { readonly type: "setMainCloset"; readonly closetId: string }
  | { readonly type: "deleteCloset"; readonly closetId: string }
  | { readonly type: "setFloorCloset"; readonly building: string; readonly buildingFloor: number; readonly closetId: string | null }
  | { readonly type: "setDeviceCloset"; readonly deviceIds: readonly string[]; readonly closetId: string | null }
  | { readonly type: "addBackbone"; readonly fromClosetId: string; readonly toClosetId: string; readonly cables?: readonly CableItem[]; readonly id?: string }
  | { readonly type: "editBackbone"; readonly backboneId: string; readonly fromClosetId?: string; readonly toClosetId?: string; readonly cables?: readonly CableItem[] }
  | { readonly type: "deleteBackbone"; readonly backboneId: string }
  | { readonly type: "setRiserSystems"; readonly hidden: readonly RiserSystem[] }
  | { readonly type: "setSheetBuilding"; readonly sheetId: string; readonly building: string };

const TYPES = new Set<string>(["addCloset", "editCloset", "setMainCloset", "deleteCloset", "setFloorCloset", "setDeviceCloset", "addBackbone", "editBackbone", "deleteBackbone", "setRiserSystems", "setSheetBuilding"]);

export function isClosetAction(action: { readonly type: string }): action is ClosetAction {
  return TYPES.has(action.type);
}

export class ClosetError extends Error {
  readonly name = "ClosetError";
}

type SectionLike = { readonly sheets: readonly Sheet[] };
export type ClosetHost = {
  readonly closets?: ClosetPlan;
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
  if (!Number.isInteger(value) || value < 1 || value > 200) throw new ClosetError("Type a floor from 1 to 200");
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

/** MDF for the first, then IDF 1, IDF 2 ... the next free one. */
function nextName(plan: ClosetPlan, building: string): string {
  if (plan.closets.length === 0) return "MDF";
  for (let n = 1; ; n += 1) {
    const name = `IDF ${n}`;
    if (!plan.closets.some((closet) => sameBuilding(closet.building, building) && closet.name.toLowerCase() === name.toLowerCase())) return name;
  }
}

/** A new IDF's backbone to the MDF: multimode fiber in the building, single mode between buildings. */
export function defaultBackboneCables(types: readonly CableType[], sameBuildingRun: boolean): CableItem[] {
  const type = cableTypeByCode(types, sameBuildingRun ? "N1" : "N2");
  return type ? [{ cableTypeId: type.id, count: 1 }] : [];
}

function requireCables(types: readonly CableType[], cables: readonly CableItem[]): CableItem[] {
  return cables.map((item) => {
    if (!types.some((type) => type.id === item.cableTypeId)) throw new ClosetError("That cable is not in this job's cable types");
    if (!Number.isInteger(item.count) || item.count < 1 || item.count > 999) throw new ClosetError("Type a cable count from 1 to 999");
    return { cableTypeId: item.cableTypeId, count: item.count };
  });
}

export { applyClosetAction } from "./closet-apply.ts";
export type { Backbone };
export { isRiserSystem, uniqueName, nextName, requireCloset, requireCables, cleanText, DEFAULT_CLOSET_CONTENTS, closetPlanOf };
