import { emptyClosetPlan, isRiserSystem, type Backbone, type Closet, type ClosetPlan, type DeviceHome, type FloorRule } from "./closets.ts";
import type { CableItem } from "./device-links.ts";

/**
 * A saved job's Closets. A PLT from before Closets has none. Anything that
 * names a gone Closet or Device is dropped rather than refused, so one bad
 * row never keeps a job from opening.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const floor = (value: unknown): number | null => (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 200 ? value : null);
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

function parseCloset(value: unknown): Closet | null {
  if (!isRecord(value) || !text(value.id) || !text(value.name)) return null;
  const buildingFloor = floor(value.buildingFloor);
  if (buildingFloor === null) return null;
  return {
    id: text(value.id),
    name: text(value.name),
    room: text(value.room),
    buildingFloor,
    building: text(value.building),
    contents: list(value.contents).map(text).filter(Boolean),
  };
}

function parseCables(value: unknown, cableIds: ReadonlySet<string>): CableItem[] {
  return list(value).flatMap((item) => {
    if (!isRecord(item) || !cableIds.has(text(item.cableTypeId))) return [];
    const count = typeof item.count === "number" && Number.isInteger(item.count) && item.count >= 1 ? item.count : 1;
    return [{ cableTypeId: text(item.cableTypeId), count }];
  });
}

export function parseClosetPlan(value: unknown, deviceIds: ReadonlySet<string>, cableIds: ReadonlySet<string>): ClosetPlan {
  if (!isRecord(value)) return emptyClosetPlan();
  const closets = list(value.closets).map(parseCloset).filter((item): item is Closet => item !== null);
  const ids = new Set(closets.map((closet) => closet.id));
  const mainId = ids.has(text(value.mainId)) ? text(value.mainId) : closets[0]?.id ?? null;
  const floorRules = list(value.floorRules).flatMap((item): FloorRule[] => {
    if (!isRecord(item) || !ids.has(text(item.closetId))) return [];
    const at = floor(item.buildingFloor);
    return at === null ? [] : [{ building: text(item.building), buildingFloor: at, closetId: text(item.closetId) }];
  });
  const homes = list(value.homes).flatMap((item): DeviceHome[] =>
    isRecord(item) && ids.has(text(item.closetId)) && deviceIds.has(text(item.deviceId)) ? [{ deviceId: text(item.deviceId), closetId: text(item.closetId) }] : [],
  );
  const backbones = list(value.backbones).flatMap((item): Backbone[] => {
    if (!isRecord(item) || !text(item.id)) return [];
    const from = text(item.fromClosetId);
    const to = text(item.toClosetId);
    if (!ids.has(from) || !ids.has(to) || from === to) return [];
    return [{ id: text(item.id), fromClosetId: from, toClosetId: to, cables: parseCables(item.cables, cableIds) }];
  });
  const hiddenSystems = [...new Set(list(value.hiddenSystems).filter(isRiserSystem))];
  return { closets, mainId, floorRules, homes, backbones, hiddenSystems };
}
