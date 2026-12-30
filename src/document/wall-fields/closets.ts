import { floorsApart, floorText } from "../floor-label.ts";
import { isOffJob, isWork } from "../device-status.ts";
import { panelOffCloset } from "../panel-at-door.ts";
import { deviceField, findBlock, isIpDevice, type Device, type Stencil } from "../device.ts";
import { zoneRoomsOf } from "../auto-location.ts";
import type { CableType } from "../cable-types.ts";
import type { Typical } from "../typicals.ts";
import { closetsOf as modelClosetsOf, type Closet as ModelCloset, type Equipment as ModelEquipment, type FloorRule } from "../links/types.ts";
import { deviceBuilding, deviceHome, type HomeHost } from "../closet-homes.ts";
import { closetNetworkBy } from "../closet-network.ts";
import { closetChoicesOf } from "./closet-choices.ts";
import { roomRepeatsName, withBuilding } from "../closet-words.ts";

/**
 * Closets (riser decision 3): the rooms that hold head-end gear, found from
 * the job's own Devices. An ACP or a network switch placed on the plan names
 * its closet by its room (a typed Location, else the Zone it sits in). Every
 * other Device that needs a home run is homed to a closet, most specific
 * first (riser decision 4): a Device override, a floor rule, then the
 * nearest closet on or below its floor (nearest on the plan when a floor has
 * two), then the nearest above. A job whose Devices need gear but has no ACP
 * or switch on the plan still gets one closet, so the wall field is never
 * missing; the checker asks for the closet's name.
 */

export type WallKind = "new" | "existing";
export type NetworkBy = "edc" | "others";

/** What he set for one closet, read from the overrides store (closet-choices.ts). Unset: Plot's choice. */
export type ClosetSetting = {
  readonly key: string;
  /** New plywood EDC lays out, or an existing wall nobody has measured yet (decision 1). */
  readonly wall?: WallKind;
  /** Who furnishes the rack, switches, UPS and PDU (decision 5). Patch panels stay EDC's. */
  readonly network?: NetworkBy;
  /** The rack: Plot sizes it (missing or "auto": EDC's 12U, else 18U), a set size, or the existing rack, by others. */
  readonly rack?: import("./catalog.ts").RackChoice;
  /** Who makes the switches: HPE Aruba (missing), Cisco Meraki or Eagle Eye Networks. */
  readonly switchMaker?: import("./catalog.ts").SwitchMaker;
};

/**
 * Integration note: the closets themselves, Device overrides and floor rules
 * are model-linking's (links/types.ts: Project.closets, Device.homeClosetId,
 * Project.closetFloorRules). The wall fields keep only their own settings,
 * in the one overrides store (closet-choices.ts), keyed by the model closet's
 * id, or by the room key when the job has no model closets and Plot finds
 * them from the plan.
 */

export type WallFieldHost = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly typicals: readonly Typical[];
  readonly cableTypes: readonly CableType[];
  readonly sections?: readonly { readonly sheets: readonly { readonly id: string; readonly shapes: readonly { readonly geom: { readonly kind: string } }[] }[] }[];
  readonly closets?: readonly ModelCloset[];
  readonly closetFloorRules?: readonly FloorRule[];
  readonly riser?: import("../closets.ts").RiserData;
  /** The closets' switch equipment names the rack's switches (gear.ts). */
  readonly equipment?: readonly ModelEquipment[];
  /** Where each cable lands: a pole's NetWay draws the PoE port each camera is on (enclosure-gear.ts). */
  readonly cableRuns?: readonly import("../links/types.ts").CableRun[];
  /** His hand changes: the closet's four choices (closet-choices.ts) and the wall boxes' (gear-overrides.ts). */
  readonly overrides?: import("../overrides.ts").Overrides;
  /** Existing walls he traced from a photo (wall-photo.ts, KAL-499). */
  readonly wallPhotos?: readonly import("./wall-photo.ts").WallPhoto[];
};

export type Closet = {
  readonly key: string;
  readonly name: string;
  readonly floor: number;
  /** True when no ACP or switch on the plan names it. */
  readonly implicit: boolean;
  /** ACPs and switches in the room, by tag. */
  readonly headEnds: readonly Device[];
  /** Devices homed here that need a home run, by tag. */
  readonly field: readonly Device[];
  readonly setting: ClosetSetting;
  /** A pole or outdoor enclosure (links/types.ts ClosetKind): Section G draws the enclosure, not a wall. */
  readonly enclosure?: "pole" | "outdoor";
};

export const IMPLICIT_CLOSET_KEY = "main-closet";

/** "IT Room C-10" -> "it room c-10": one closet per room name, however it is typed. */
export function closetKeyOf(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function isHeadEnd(stencil: Stencil, device: Device): boolean {
  const block = findBlock(stencil, device.blockId);
  return !!block && (block.figure === "acp" || block.figure === "switch" || block.categoryId === "acp" || block.categoryId === "switches");
}

export function isSwitchDevice(stencil: Stencil, device: Device): boolean {
  const block = findBlock(stencil, device.blockId);
  return !!block && (block.figure === "switch" || block.categoryId === "switches");
}

/** The cable codes a Device brings home, with counts: its own cable, else one CAT6 for an IP Device. */
export function homeRunsOf(host: Pick<WallFieldHost, "stencil" | "cableTypes" | "closets">, device: Device): { code: string; count: number }[] {
  const cable = device.cable;
  if (cable?.kind === "list" && cable.items.length > 0) {
    return cable.items.map((item) => ({ code: host.cableTypes.find((type) => type.id === item.cableTypeId)?.code ?? "", count: item.count })).filter((run) => run.code);
  }
  // An AC12 at its door takes its own CAT6 home like a camera (Berje Carteret, hub job 136 gap 4: none until --cable A1).
  if (cable?.kind !== "none" && panelOffCloset(host, device)) return [{ code: "A1", count: 1 }];
  return isIpDevice(host.stencil, device) ? [{ code: "A1", count: 1 }] : [];
}

/** One collator: localeCompare with options builds a new one on every call, and every edit sorts every Device. */
const NUMERIC = new Intl.Collator(undefined, { numeric: true });

function byTag(a: Device, b: Device): number {
  return a.buildingFloor - b.buildingFloor || NUMERIC.compare(a.name, b.name);
}

function roomOf(device: Device, zones: Readonly<Record<string, string>>): string {
  return deviceField(device, "location").trim() || zones[device.id] || "";
}

function distance(a: Device, b: Device): number {
  const p = a.placement;
  const q = b.placement;
  if (p.kind !== "placed" || q.kind !== "placed" || p.sheetId !== q.sheetId) return Number.POSITIVE_INFINITY;
  return Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn);
}

type Draft = { key: string; name: string; floor: number; implicit: boolean; headEnds: Device[]; field: Device[]; enclosure?: "pole" | "outdoor" };

/** Which closet a Device homes to, by riser decision 4. */
function homeOf(device: Device, drafts: readonly Draft[]): Draft | undefined {
  const sw = device.patch.switch.trim().toLowerCase();
  if (sw) {
    const named = drafts.find((d) => d.headEnds.some((h) => h.name.toLowerCase() === sw));
    if (named) return named;
  }
  const below = drafts.filter((d) => d.floor <= device.buildingFloor);
  const pool = below.length > 0 ? below : drafts;
  const nearestFloor = (d: Draft) => floorsApart(d.floor, device.buildingFloor, pool.map((p) => p.floor));
  const best = Math.min(...pool.map(nearestFloor));
  const tied = pool.filter((d) => nearestFloor(d) === best);
  const near = (d: Draft) => Math.min(...d.headEnds.map((h) => distance(device, h)), Number.POSITIVE_INFINITY);
  return tied.slice().sort((a, b) => near(a) - near(b))[0];
}

/** The riser's home rule (closet-homes.ts), so the wall fields and the riser always agree, campus buildings included. */
function homeOfDevice(host: WallFieldHost, device: Device) {
  return deviceHome(host as unknown as HomeHost, device);
}

/** The job's own closets (model-linking) as wall-field drafts, Devices homed by the riser's rule. */
function modelDrafts(host: WallFieldHost, zones: Readonly<Record<string, string>>): Draft[] | null {
  const model = modelClosetsOf(host);
  if (model.length === 0) return null;
  // "MDF (120)": the closet's name with its room, as H01 and the schedules name it (first-use ruling 2026-10-03).
  const drafts: Draft[] = model.map((c) => ({ key: c.id, name: modelClosetText(c, model), floor: c.buildingFloor, implicit: false, headEnds: [], field: [], ...(c.kind === "pole" || c.kind === "outdoor" ? { enclosure: c.kind } : {}) }));
  const byId = (id: string | undefined) => drafts.find((d) => d.key === id);
  // A panel that hangs at its door (an AC12, S21-3) is no closet gear: its CAT6 home run lands on the switch like a camera's.
  for (const device of host.devices.filter((d) => isHeadEnd(host.stencil, d) && !isOffJob(d) && !panelOffCloset(host, d)).sort(byTag)) {
    const room = closetKeyOf(roomOf(device, zones));
    // A panel whose Location says "IDF 1" hangs in its own building's IDF 1, not the first IDF 1 on the
    // campus: ACP-1-02 in Building B printed on G01 in Building C's closet (bughunt 15).
    const building = deviceBuilding(host as unknown as HomeHost, device).trim().toLowerCase();
    const inBuilding = (c: (typeof model)[number]) => (c.building ?? "").trim().toLowerCase() === building;
    const matches = room ? model.filter((c) => closetKeyOf(c.room) === room || closetKeyOf(c.name) === room || closetKeyOf(modelClosetText(c, model)) === room) : [];
    const named = matches.find(inBuilding) ?? (model.some(inBuilding) ? undefined : matches[0]);
    const home = device.homeClosetId ? byId(device.homeClosetId) : undefined;
    (home ?? byId(named?.id) ?? byId(homeOfDevice(host, device)?.closet.id))?.headEnds.push(device);
  }
  for (const device of host.devices.filter((d) => (!isHeadEnd(host.stencil, d) || panelOffCloset(host, d)) && isWork(d) && homeRunsOf(host, d).length > 0).sort(byTag)) {
    const home = homeOfDevice(host, device);
    const sw = device.patch.switch.trim().toLowerCase();
    const bySwitch = (home?.reason === "nearest" || home?.reason === "main") && sw ? drafts.find((d) => d.headEnds.some((h) => h.name.toLowerCase() === sw)) : undefined;
    (bySwitch ?? byId(home?.closet.id))?.field.push(device);
  }
  return drafts;
}

export function closetsOf(host: WallFieldHost): Closet[] {
  const zones = zoneRoomsOf(host);
  const settings = closetChoicesOf(host);
  const fromModel = modelDrafts(host, zones);
  // Who furnishes the network gear is one setting with the riser's "SW (By Others)" (closet-network.ts).
  if (fromModel) return fromModel.map((d) => ({ ...d, setting: { ...(settings.find((s) => s.key === d.key) ?? { key: d.key }), network: closetNetworkBy(host, d.key) } }));
  const drafts: Draft[] = [];
  for (const device of host.devices.filter((d) => isHeadEnd(host.stencil, d) && !isOffJob(d)).sort(byTag)) {
    const room = roomOf(device, zones);
    const name = room || `${floorText(device.buildingFloor)} closet`;
    const key = closetKeyOf(name);
    const found = drafts.find((d) => d.key === key);
    if (found) found.headEnds.push(device);
    else drafts.push({ key, name, floor: device.buildingFloor, implicit: false, headEnds: [device], field: [] });
  }
  const field = host.devices.filter((d) => !isHeadEnd(host.stencil, d) && isWork(d) && homeRunsOf(host, d).length > 0).sort(byTag);
  if (drafts.length === 0 && field.length > 0) {
    const floor = Math.min(...field.map((d) => d.buildingFloor));
    drafts.push({ key: IMPLICIT_CLOSET_KEY, name: "Main closet", floor, implicit: true, headEnds: [], field: [] });
  }
  for (const device of field) homeOf(device, drafts)?.field.push(device);
  return drafts
    .sort((a, b) => a.floor - b.floor || a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map((d) => ({ ...d, setting: settings.find((s) => s.key === d.key) ?? { key: d.key } }));
}

/** "MDF (120)", or "MDF" while its room is blank. */
export function modelClosetText(closet: Pick<ModelCloset, "name" | "room" | "building">, all: readonly Pick<ModelCloset, "name" | "building">[] = []): string {
  const room = closet.room.trim();
  const text = room && !roomRepeatsName(closet.name, room) ? `${closet.name} (${room})` : closet.name;
  // IDF 1 in Building B and IDF 1 in Building C: each G page and panel says which (bughunt 15).
  const building = closet.building?.trim() ?? "";
  const twin = building && all.some((other) => other.name.trim().toLowerCase() === closet.name.trim().toLowerCase() && (other.building?.trim() ?? "").toLowerCase() !== building.toLowerCase());
  return twin ? withBuilding(text, building) : text;
}

const gearCache = new WeakMap<readonly Device[], { host: WallFieldHost; names: ReadonlyMap<string, string> }>();

/**
 * The closet an ACP or switch sits in, as its location prints: "MDF (120)".
 * The same closet G01 draws it in, so H01, G01 and the schedules never name
 * one panel's room two ways. Null when the job has no closets of its own.
 */
export function gearClosetName(host: WallFieldHost, device: Device): string | null {
  if (modelClosetsOf(host).length === 0 || !isHeadEnd(host.stencil, device)) return null;
  let hit = gearCache.get(host.devices);
  if (!hit || hit.host.closets !== host.closets || hit.host.sections !== host.sections || hit.host.closetFloorRules !== host.closetFloorRules || hit.host.riser !== host.riser) {
    const names = new Map<string, string>();
    for (const closet of closetsOf(host)) for (const gear of closet.headEnds) names.set(gear.id, closet.name);
    hit = { host, names };
    gearCache.set(host.devices, hit);
  }
  return hit.names.get(device.id) ?? null;
}
