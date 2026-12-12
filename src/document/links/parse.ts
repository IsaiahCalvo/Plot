import { isBuildingFloor } from "../floor-label.ts";
import {
  EQUIPMENT_KINDS,
  RF_PORT_ROLES,
  type RfPort,
  LinkError,
  type CableRun,
  type Closet,
  type ClosetSpotRef,
  type Equipment,
  type EquipmentKind,
  type FloorRule,
  type LinkLists,
  type Pathway,
  type RunEnd,
} from "./types.ts";

/**
 * Reads the link lists from a PLT. A list that is absent stays absent, so a
 * PLT from before links saves back the same. Ids that point at nothing are
 * kept: the model checker reports them; it is not the parser's job to guess.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function id(value: unknown, what: string): string {
  if (typeof value !== "string" || value.length === 0) throw new LinkError(`The ${what} list is damaged: one entry has no id.`);
  return value;
}

function list<T>(value: unknown, what: string, item: (raw: Record<string, unknown>) => T): T[] | undefined {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) throw new LinkError(`The ${what} list is damaged.`);
  return value.map((raw) => {
    if (!isRecord(raw)) throw new LinkError(`The ${what} list is damaged.`);
    return item(raw);
  });
}

function floor(value: unknown): number {
  return isBuildingFloor(value) ? value : 1;
}

export function parseCloset(raw: Record<string, unknown>): Closet {
  const building = text(raw.building).trim();
  const contents = Array.isArray(raw.contents) ? raw.contents.filter((item): item is string => typeof item === "string" && item.trim() !== "").map((item) => item.trim()) : undefined;
  const spotRaw = raw.spot && typeof raw.spot === "object" ? (raw.spot as Record<string, unknown>) : null;
  const spot = spotRaw && typeof spotRaw.sheetId === "string" && typeof spotRaw.shapeId === "string" ? { sheetId: spotRaw.sheetId, shapeId: spotRaw.shapeId, ...(spotRaw.riser === true ? { riser: true as const } : {}) } : null;
  const moreSpots = (Array.isArray(raw.moreSpots) ? raw.moreSpots : []).flatMap((item): ClosetSpotRef[] =>
    item && typeof item === "object" && typeof (item as Record<string, unknown>).sheetId === "string" && typeof (item as Record<string, unknown>).shapeId === "string"
      ? [{ sheetId: (item as { sheetId: string }).sheetId, shapeId: (item as { shapeId: string }).shapeId, ...((item as { riser?: unknown }).riser === true ? { riser: true as const } : {}) }]
      : [],
  );
  const kind = raw.kind === "pole" || raw.kind === "outdoor" ? { kind: raw.kind as "pole" | "outdoor" } : {};
  const alarmBusFt = typeof raw.alarmBusFt === "number" && Number.isFinite(raw.alarmBusFt) && raw.alarmBusFt > 0 ? { alarmBusFt: raw.alarmBusFt } : {};
  return { id: id(raw.id, "closet"), name: text(raw.name), buildingFloor: floor(raw.buildingFloor), room: text(raw.room), ...kind, ...(building ? { building } : {}), ...(contents ? { contents } : {}), ...(spot ? { spot } : {}), ...(spot && moreSpots.length > 0 ? { moreSpots } : {}), ...(raw.verify === true ? { verify: true as const } : raw.assumed === true ? { assumed: true as const } : {}), ...alarmBusFt };
}

function isEquipmentKind(value: unknown): value is EquipmentKind {
  return typeof value === "string" && (EQUIPMENT_KINDS as readonly string[]).includes(value);
}

export function parseEquipment(raw: Record<string, unknown>): Equipment {
  const portCount = typeof raw.portCount === "number" && Number.isInteger(raw.portCount) && raw.portCount > 0 ? raw.portCount : undefined;
  return {
    id: id(raw.id, "equipment"),
    kind: isEquipmentKind(raw.kind) ? raw.kind : "other",
    name: text(raw.name),
    closetId: typeof raw.closetId === "string" ? raw.closetId : null,
    ...(portCount ? { portCount } : {}),
    ...(typeof raw.deviceId === "string" ? { deviceId: raw.deviceId } : {}),
    ...(typeof raw.maker === "string" && raw.maker ? { maker: raw.maker } : {}),
    ...(typeof raw.model === "string" && raw.model ? { model: raw.model } : {}),
    ...(raw.byOthers === true ? { byOthers: true } : {}),
    ...(raw.typed === true ? { typed: true as const } : {}),
  };
}

function lossDb(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function parseRfPort(value: unknown): RfPort | undefined {
  if (!isRecord(value)) return undefined;
  const role = RF_PORT_ROLES.find((one) => one === value.role);
  if (!role) return undefined;
  const split = lossDb(value.splitRatio);
  return { role, band: text(value.band) || undefined, load: text(value.load) || undefined,
    throughLossDb: lossDb(value.throughLossDb), coupledLossDb: lossDb(value.coupledLossDb),
    splitRatio: split && split <= 1 ? split : undefined };
}

export function parseRunEnd(value: unknown): RunEnd {
  if (!isRecord(value)) return { kind: "open" };
  if (value.kind === "device" && typeof value.deviceId === "string") return { kind: "device", deviceId: value.deviceId };
  if (value.kind === "port" && typeof value.equipmentId === "string") {
    const rf = parseRfPort(value.rf);
    return { kind: "port", equipmentId: value.equipmentId, port: text(value.port), ...(rf ? { rf } : {}) };
  }
  if (value.kind === "equipment" && typeof value.equipmentId === "string") {
    return { kind: "equipment", equipmentId: value.equipmentId, ...(typeof value.terminal === "string" && value.terminal ? { terminal: value.terminal } : {}) };
  }
  return { kind: "open" };
}

function parsePathway(value: unknown): Pathway | undefined {
  if (!isRecord(value) || !Array.isArray(value.legs)) return undefined;
  const legs = value.legs.filter(isRecord).map((leg) => ({
    sheetId: text(leg.sheetId),
    points: (Array.isArray(leg.points) ? leg.points : [])
      .filter(isRecord)
      .filter((p) => Number.isFinite(p.xIn) && Number.isFinite(p.yIn))
      .map((p) => ({ xIn: p.xIn as number, yIn: p.yIn as number })),
  }));
  return { legs };
}

export function parseCableRun(raw: Record<string, unknown>): CableRun {
  const pathway = parsePathway(raw.pathway);
  const rfLossDb = lossDb(raw.rfLossDb);
  const lengthFt = typeof raw.lengthFt === "number" && Number.isFinite(raw.lengthFt) && raw.lengthFt >= 0 ? raw.lengthFt : undefined;
  return {
    id: id(raw.id, "cable"),
    cableTypeId: typeof raw.cableTypeId === "string" ? raw.cableTypeId : null,
    a: parseRunEnd(raw.a),
    b: parseRunEnd(raw.b),
    ...(typeof raw.slot === "string" && raw.slot ? { slot: raw.slot } : {}),
    ...(raw.cord === true ? { cord: true as const } : {}),
    ...(raw.typed === true ? { typed: true as const } : {}),
    ...(typeof raw.label === "string" && raw.label.trim() ? { label: raw.label.trim() } : {}),
    ...(pathway ? { pathway } : {}),
    ...(rfLossDb !== undefined ? { rfLossDb } : {}),
    ...(lengthFt !== undefined ? { lengthFt } : {}),
  };
}

function parseFloorRule(raw: Record<string, unknown>): FloorRule {
  const building = text(raw.building).trim();
  return { buildingFloor: floor(raw.buildingFloor), closetId: text(raw.closetId), ...(building ? { building } : {}) };
}

/** The four lists off a raw PLT; each one absent when the file has none. */
export function parseLinkLists(raw: Record<string, unknown>): LinkLists {
  const closets = list(raw.closets, "closet", parseCloset);
  const equipment = list(raw.equipment, "equipment", parseEquipment);
  const cableRuns = list(raw.cableRuns, "cable", parseCableRun);
  const closetFloorRules = list(raw.closetFloorRules, "floor rule", parseFloorRule);
  return {
    ...(closets ? { closets } : {}),
    ...(equipment ? { equipment } : {}),
    ...(cableRuns ? { cableRuns } : {}),
    ...(closetFloorRules ? { closetFloorRules } : {}),
  };
}
