import {
  ClosetError,
  cleanText,
  closetPlanOf,
  DEFAULT_CLOSET_CONTENTS,
  defaultBackboneCables,
  isRiserSystem,
  nextName,
  requireCables,
  requireCloset,
  requireClosetFloor,
  requireClosetName,
  uniqueName,
  type ClosetAction,
  type ClosetHost,
} from "./closet-actions.ts";
import { sameBuilding, type Closet, type ClosetPlan } from "./closets.ts";
import { cableTypeByCode, defaultCableTypes } from "./cable-types.ts";

function withPlan<H extends ClosetHost>(host: H, plan: ClosetPlan): H {
  return { ...host, closets: plan };
}

/** A job saved before the fiber codes gets N1 and N2 the first time it needs a backbone. */
function withFiberCodes<H extends ClosetHost>(host: H): H {
  const missing = defaultCableTypes().filter((type) => (type.code === "N1" || type.code === "N2") && !cableTypeByCode(host.cableTypes, type.code));
  return missing.length === 0 ? host : { ...host, cableTypes: [...host.cableTypes, ...missing] };
}

function addCloset<H extends ClosetHost>(input: H, action: Extract<ClosetAction, { type: "addCloset" }>): H {
  const plan = closetPlanOf(input);
  const host = plan.closets.length > 0 ? withFiberCodes(input) : input;
  const building = cleanText(action.building ?? "", "building name", 40);
  const name = action.name === undefined ? nextName(plan, building) : requireClosetName(action.name);
  uniqueName(plan, name, building, null);
  const closet: Closet = {
    id: action.id ?? `closet-${crypto.randomUUID()}`,
    name,
    room: cleanText(action.room ?? "", "room number", 20),
    buildingFloor: requireClosetFloor(action.buildingFloor),
    building,
    contents: [...DEFAULT_CLOSET_CONTENTS],
  };
  if (plan.closets.some((item) => item.id === closet.id)) throw new ClosetError("That closet is already in the job");
  const main = plan.closets.find((item) => item.id === plan.mainId);
  // Every new IDF gets its backbone to the MDF; he edits the cables after.
  const backbones = main
    ? [...plan.backbones, { id: `backbone-${closet.id}`, fromClosetId: closet.id, toClosetId: main.id, cables: defaultBackboneCables(host.cableTypes, sameBuilding(main.building, building)) }]
    : plan.backbones;
  return withPlan(host, { ...plan, closets: [...plan.closets, closet], mainId: plan.mainId ?? closet.id, backbones });
}

function editCloset<H extends ClosetHost>(host: H, action: Extract<ClosetAction, { type: "editCloset" }>): H {
  const plan = closetPlanOf(host);
  const old = requireCloset(plan, action.closetId);
  const building = action.building === undefined ? old.building : cleanText(action.building, "building name", 40);
  const name = action.name === undefined ? old.name : requireClosetName(action.name);
  uniqueName(plan, name, building, old.id);
  const contents = action.contents === undefined
    ? old.contents
    : action.contents.split(/[,;\n]/).map((item) => cleanText(item, "item", 40)).filter(Boolean);
  const closet: Closet = {
    ...old,
    name,
    building,
    contents,
    room: action.room === undefined ? old.room : cleanText(action.room, "room number", 20),
    buildingFloor: action.buildingFloor === undefined ? old.buildingFloor : requireClosetFloor(action.buildingFloor),
  };
  return withPlan(host, { ...plan, closets: plan.closets.map((item) => (item.id === old.id ? closet : item)) });
}

function deleteCloset<H extends ClosetHost>(host: H, closetId: string): H {
  const plan = closetPlanOf(host);
  requireCloset(plan, closetId);
  const closets = plan.closets.filter((item) => item.id !== closetId);
  const mainId = plan.mainId === closetId ? closets[0]?.id ?? null : plan.mainId;
  // Cables that ran to the gone closet now run to the main one; its own runs go with it.
  const backbones = plan.backbones
    .filter((item) => item.fromClosetId !== closetId)
    .map((item) => (item.toClosetId === closetId && mainId ? { ...item, toClosetId: mainId } : item))
    .filter((item) => item.toClosetId !== closetId && item.toClosetId !== item.fromClosetId);
  return withPlan(host, {
    ...plan,
    closets,
    mainId,
    backbones,
    floorRules: plan.floorRules.filter((item) => item.closetId !== closetId),
    homes: plan.homes.filter((item) => item.closetId !== closetId),
  });
}

function setFloorCloset<H extends ClosetHost>(host: H, action: Extract<ClosetAction, { type: "setFloorCloset" }>): H {
  const plan = closetPlanOf(host);
  const floor = requireClosetFloor(action.buildingFloor);
  const building = cleanText(action.building, "building name", 40);
  if (action.closetId) requireCloset(plan, action.closetId);
  const others = plan.floorRules.filter((item) => !(sameBuilding(item.building, building) && item.buildingFloor === floor));
  const floorRules = action.closetId ? [...others, { building, buildingFloor: floor, closetId: action.closetId }] : others;
  return withPlan(host, { ...plan, floorRules });
}

function setDeviceCloset<H extends ClosetHost>(host: H, action: Extract<ClosetAction, { type: "setDeviceCloset" }>): H {
  const plan = closetPlanOf(host);
  if (action.deviceIds.length === 0) throw new ClosetError("Select the Devices to send first");
  const known = new Set(host.devices.map((device) => device.id));
  const ids = new Set(action.deviceIds.filter((id) => known.has(id)));
  if (ids.size === 0) throw new ClosetError("Those Devices are gone");
  if (action.closetId) requireCloset(plan, action.closetId);
  const kept = plan.homes.filter((home) => !ids.has(home.deviceId));
  const homes = action.closetId ? [...kept, ...[...ids].map((deviceId) => ({ deviceId, closetId: action.closetId! }))] : kept;
  return withPlan(host, { ...plan, homes });
}

export function applyClosetAction<H extends ClosetHost>(host: H, action: ClosetAction): H {
  const plan = closetPlanOf(host);
  switch (action.type) {
    case "addCloset":
      return addCloset(host, action);
    case "editCloset":
      return editCloset(host, action);
    case "setMainCloset":
      requireCloset(plan, action.closetId);
      return withPlan(host, { ...plan, mainId: action.closetId });
    case "deleteCloset":
      return deleteCloset(host, action.closetId);
    case "setFloorCloset":
      return setFloorCloset(host, action);
    case "setDeviceCloset":
      return setDeviceCloset(host, action);
    case "setRiserSystems":
      return withPlan(host, { ...plan, hiddenSystems: [...new Set(action.hidden.filter(isRiserSystem))] });
    default:
      return applyBackboneAction(host, action);
  }
}

import { applyBackboneAction } from "./closet-backbone.ts";
