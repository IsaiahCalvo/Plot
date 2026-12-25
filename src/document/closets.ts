import type { CableItem } from "./device-links.ts";
import { closetContentsOf, findingRecorderClosets, findingRecorderClosetsOf } from "./closet-network.ts";
import type { Device } from "./device.ts";
import { DEVICE_STATUSES, isDeviceStatus, type DeviceStatus } from "./device-status.ts";
import type { Closet as LinkCloset, FloorRule as LinkFloorRule } from "./links/types.ts";
import { roomRepeatsName, withBuilding } from "./closet-words.ts";

/**
 * Closets: the rooms the cables run to (riser decisions 3 and 4). A Closet
 * has a name, a room number, a floor and a building; the riser, the wall
 * fields and the rack elevations hang off it. One Closet is the main one
 * (the MDF); every other Closet's backbone cables run toward it.
 *
 * Which Closet a Device runs to, most specific first:
 * 1. a Device override (one Device, or a group sent in one step),
 * 2. the floor's rule (floor 1 goes to the MDF on floor 4),
 * 3. the nearest Closet on or below the floor in the same building,
 *    then the nearest above, then the main Closet.
 *
 * Integration: the Closets, the floor rules and each Device's override are
 * model-linking's (Project.closets, Project.closetFloorRules,
 * Device.homeClosetId; links/types.ts). The riser keeps only what is its own
 * on Project.riser: the main Closet, the backbones and the system filter.
 * ClosetPlan is the riser's read-only view of both, built by closetPlanOf.
 */

/** The four Schneider systems plus the network Plot draws (APs, data). */
/** A cellular booster's amplifier and antennas (job 169 gap 6) are the riser's alone: no other system reads them. */
export const RISER_SYSTEMS = ["access", "video", "intercom", "paging", "network", "lens", "clock", "intrusion", "cellular"] as const;
export type RiserSystem = (typeof RISER_SYSTEMS)[number];

export const RISER_SYSTEM_LABELS: { readonly [S in RiserSystem]: string } = {
  access: "Access control",
  video: "Video",
  intercom: "Intercom",
  paging: "Paging",
  network: "Network",
  lens: "LENS lockdown",
  clock: "Clocks",
  intrusion: "Intrusion alarm",
  cellular: "Cellular booster",
};

export type Closet = {
  readonly id: string;
  /** "MDF", "IDF 2", "IT/FA". */
  readonly name: string;
  /** Room number off the plan, like "4-03". Blank when unknown. */
  readonly room: string;
  readonly buildingFloor: number;
  /** Blank on a one-building job; "Gym", "Building B" on a campus. */
  readonly building: string;
  /** What is inside, as the riser prints it: "PP (C6)", "SW (By Others)". */
  readonly contents: readonly string[];
  /** Its place is not known yet (links/types.ts `verify`): its own label on the riser says so. */
  readonly verify?: true;
  /** Its room is a guess (links/types.ts `assumed`): its own label on the riser says so. */
  readonly assumed?: true;
  /** A pole enclosure: it takes only the Devices sent to it, never a floor's nearest-closet ones (Bedminster, hub job 141 gap 2). */
  readonly pole?: true;
};

export type FloorRule = { readonly building: string; readonly buildingFloor: number; readonly closetId: string };
export type DeviceHome = { readonly deviceId: string; readonly closetId: string };

/** Real cables from one Closet to another: IDF to MDF fiber, a CAT6A tie. */
export type Backbone = {
  readonly id: string;
  readonly fromClosetId: string;
  readonly toClosetId: string;
  readonly fromPort?: string;
  readonly toPort?: string;
  readonly cables: readonly CableItem[];
  /** Feet between the two closets as he typed it, when no plan shows both (bughunt 17). The Cable Schedule adds it to door cables that ride this backbone. */
  readonly lengthFt?: number;
  /**
   * The cable is already there, the owner's (Varisco's buildings, S21-6): the riser draws it and says
   * "Existing (By Others)", and the Bill of Materials buys none of it.
   */
  readonly existing?: true;
  /**
   * Plot's pick, made when the closet was added (backbone-rule.ts): it follows the rule (new or Existing (By Others),
   * by the closet's wall) until he changes the backbone, and Issue and `closet list` say which rule picked it.
   */
  readonly pick?: true;
  /** A radio hop Plot finds from the point-to-point radios homed to each end (riser-wireless.ts), never stored: no cable, drawn dashed. */
  readonly wireless?: { readonly pairs: readonly (readonly [string, string])[] };
  /** A controller's RS-485 to its subpanels in this other closet, found from the subpanel ACP's Panel field (riser-rs485.ts), never stored. */
  readonly rs485?: { readonly pairs: readonly (readonly [string, string])[] };
};

export type ClosetPlan = {
  readonly closets: readonly Closet[];
  /** The main Closet (MDF). Null only when there are no Closets. */
  readonly mainId: string | null;
  readonly floorRules: readonly FloorRule[];
  readonly homes: readonly DeviceHome[];
  readonly backbones: readonly Backbone[];
  /** Systems the riser leaves off (decision 8). */
  readonly hiddenSystems: readonly RiserSystem[];
};

/**
 * What the riser shows when he has not picked: this contract's work, and Existing drawn as existing ("To Existing
 * Cameras"). Evidence: Manchester Phase 3 (job 32 gap 20) wanted the existing hubs and the Library closet's doors on
 * the riser, and gap 9 the existing panels; Rahway Roosevelt (job 30 note 8) found the riser leaving out the 7
 * existing ports the diagram counts; Hazlet (job 24) wanted the existing PA marked Existing on the riser; Englewood
 * Parks' original riser (job 13) draws "Existing PoE Switch (By Others)". Removed and later-phase Devices stay off,
 * as before: no job's riser shows them.
 */
export const RISER_STATUS_DEFAULT: readonly DeviceStatus[] = ["new", "existing", "relocate", "owner", "replace"];

/** The statuses this job's riser shows, in DEVICE_STATUSES order. */
export function riserStatusesOf(host: { readonly riser?: RiserData }): readonly DeviceStatus[] {
  const picked = host.riser?.statuses;
  return picked ? DEVICE_STATUSES.filter((status) => picked.includes(status)) : RISER_STATUS_DEFAULT;
}

/** A saved status list: known words only, once each. */
export function parseRiserStatuses(value: unknown): readonly DeviceStatus[] | undefined {
  return Array.isArray(value) ? DEVICE_STATUSES.filter((status) => value.some((item) => isDeviceStatus(item) && item === status)) : undefined;
}

export const DEFAULT_CLOSET_CONTENTS: readonly string[] = ["PP (C6)", "SW (By Others)"];

export function emptyClosetPlan(): ClosetPlan {
  return { closets: [], mainId: null, floorRules: [], homes: [], backbones: [], hiddenSystems: [] };
}

/** What only the riser stores, on Project.riser. */
export type RiserData = {
  readonly mainClosetId?: string;
  readonly backbones?: readonly Backbone[];
  readonly hiddenSystems?: readonly RiserSystem[];
  /**
   * The Device statuses the riser shows, his checklist (Isaiah, 2026-11-16: "if they're on the floor plan, then
   * they're probably meant to be noticed ... leave it up to the user"). Unset is RISER_STATUS_DEFAULT.
   */
  readonly statuses?: readonly DeviceStatus[];
  /**
   * Each building is its own site with its own network (Hazlet: four schools under one job), not a campus: a
   * building's first closet is its main one, closets only back up to a closet in their own building, and no
   * backbone runs between buildings (shared.md S33-3).
   */
  readonly separateSites?: true;
  /** He said the Buildings are one campus (`plot riser sites campus`): backbones run between them (site-split.ts). */
  readonly sharedCampus?: true;
};

/** Where the Closets live on the Project: model-linking's lists plus the riser's own data. */
export type ClosetSource = {
  readonly closets?: readonly LinkCloset[];
  readonly closetFloorRules?: readonly LinkFloorRule[];
  readonly riser?: RiserData;
  readonly devices?: readonly Pick<Device, "id" | "homeClosetId">[];
  /** His hand changes: the riser reads the labels he dragged, and the closet card's "by EDC / by others" choice (its SW words follow it, closet-network.ts). */
  readonly overrides?: import("./overrides.ts").Overrides;
};

/** A model-linking Closet as the riser reads it: building blank and the default contents when unset. */
export function riserCloset(closet: LinkCloset): Closet {
  return { id: closet.id, name: closet.name, room: closet.room, buildingFloor: closet.buildingFloor, building: closet.building ?? "", contents: closet.contents ?? DEFAULT_CLOSET_CONTENTS, ...(closet.verify ? { verify: true as const } : closet.assumed ? { assumed: true as const } : {}), ...(closet.kind === "pole" ? { pole: true as const } : {}) };
}

let last: { key: readonly unknown[]; plan: ClosetPlan } | null = null;
/** The plan read while the recorder closets are found, kept apart: every Device asks for it, thousands of times on a big job (KAL-973). */
let lastRaw: { key: readonly unknown[]; plan: ClosetPlan } | null = null;

export function closetPlanOf(host: ClosetSource): ClosetPlan {
  const key: unknown[] = [host.closets, host.closetFloorRules, host.riser, host.devices, host.overrides];
  const finding = findingRecorderClosets();
  if (finding) key.push(host, findingRecorderClosetsOf(host));
  const known = finding ? lastRaw : last;
  if (known && known.key.length === key.length && known.key.every((item, index) => item === key[index])) return known.plan;
  const closets = (host.closets ?? []).map((closet) => ({ ...riserCloset(closet), contents: closetContentsOf(host, closet, DEFAULT_CLOSET_CONTENTS) }));
  const ids = new Set(closets.map((closet) => closet.id));
  const riser = host.riser ?? {};
  const mainId = riser.mainClosetId && ids.has(riser.mainClosetId) ? riser.mainClosetId : closets[0]?.id ?? null;
  const floorRules = (host.closetFloorRules ?? []).filter((rule) => ids.has(rule.closetId)).map((rule) => ({ building: rule.building ?? "", buildingFloor: rule.buildingFloor, closetId: rule.closetId }));
  const homes = (host.devices ?? []).flatMap((device) => (device.homeClosetId && ids.has(device.homeClosetId) ? [{ deviceId: device.id, closetId: device.homeClosetId }] : []));
  const backbones = (riser.backbones ?? []).filter((item) => ids.has(item.fromClosetId) && ids.has(item.toClosetId));
  const plan: ClosetPlan = closets.length === 0 && !host.riser ? emptyClosetPlan() : { closets, mainId, floorRules, homes, backbones, hiddenSystems: riser.hiddenSystems ?? [] };
  // A plan read while the recorder closets are found carries the riser words before that rule (closet-network.ts).
  if (finding) lastRaw = { key, plan };
  else last = { key, plan };
  return plan;
}

export function findCloset(plan: ClosetPlan, closetId: string): Closet | undefined {
  return plan.closets.find((closet) => closet.id === closetId);
}

/** "MDF (1-03)", or "MDF" with no room. */
export function closetLabel(closet: Closet): string {
  const room = (closet.room ?? "").trim();
  return room && !roomRepeatsName(closet.name, room) ? `${closet.name} (${room})` : closet.name;
}

/**
 * The closet's own label on the riser: "MDF (Verify in field)", or "IT Rack (227D, verify in field)", while its
 * place is not known (Rahway: the hub typed the words into the closet's name). Elsewhere it keeps its plain label.
 */
export function closetOwnLabel(closet: Closet): string {
  // A room that is a guess: "MDF (Tel/Data 403, assumed)", as EDC's "Assumption Per Seo" (Amity Bethany, KAL-714).
  if (closet.assumed && !closet.verify) return closet.room ? `${closet.name} (${closet.room}, assumed)` : `${closet.name} (Room assumed)`;
  if (!closet.verify) return closetLabel(closet);
  return closet.room ? `${closet.name} (${closet.room}, verify in field)` : `${closet.name} (Verify in field)`;
}

/**
 * "IDF 1 (120)", with its building only when another building has a closet of that name:
 * "IDF 1 (120), Building B" (bughunt 15). Pickers, headings and riser words use it.
 */
export function closetLabelIn(closet: Closet, all: readonly NamedCloset[]): string {
  return hasTwin(closet, all) ? closetFullLabel(closet) : closetLabel(closet);
}

export type NamedCloset = { readonly id: string; readonly name: string; readonly building?: string };

/** Another building has a closet of this name, so the name alone could mean either (bughunt 15). */
export function hasTwin(closet: NamedCloset, all: readonly NamedCloset[]): boolean {
  const name = closet.name.trim().toLowerCase();
  return !!closet.building?.trim() && all.some((other) => other.id !== closet.id && other.name.trim().toLowerCase() === name && !sameBuilding(other.building ?? "", closet.building ?? ""));
}

/** "IDF 1", or "IDF 1, Building B" when another building has an IDF 1: warnings and hints (bughunt 16). */
export function closetNameIn(closet: NamedCloset, all: readonly NamedCloset[]): string {
  return hasTwin(closet, all) ? withBuilding(closet.name, closet.building ?? "") : closet.name;
}

/** "MDF (1-03), Gym" on a campus. */
export function closetFullLabel(closet: Closet): string {
  return withBuilding(closetLabel(closet), closet.building ?? "");
}

export function sameBuilding(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function isRiserSystem(value: unknown): value is RiserSystem {
  return typeof value === "string" && (RISER_SYSTEMS as readonly string[]).includes(value);
}
