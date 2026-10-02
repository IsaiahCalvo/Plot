import type { CableItem } from "./device-links.ts";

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
 */

/** The four Schneider systems plus the network Plot draws (APs, data). */
export const RISER_SYSTEMS = ["access", "video", "intercom", "paging", "network"] as const;
export type RiserSystem = (typeof RISER_SYSTEMS)[number];

export const RISER_SYSTEM_LABELS: { readonly [S in RiserSystem]: string } = {
  access: "Access control",
  video: "Video",
  intercom: "Intercom",
  paging: "Paging",
  network: "Network",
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
};

export type FloorRule = { readonly building: string; readonly buildingFloor: number; readonly closetId: string };
export type DeviceHome = { readonly deviceId: string; readonly closetId: string };

/** Real cables from one Closet to another: IDF to MDF fiber, a CAT6A tie. */
export type Backbone = {
  readonly id: string;
  readonly fromClosetId: string;
  readonly toClosetId: string;
  readonly cables: readonly CableItem[];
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

export const DEFAULT_CLOSET_CONTENTS: readonly string[] = ["PP (C6)", "SW (By Others)"];

export function emptyClosetPlan(): ClosetPlan {
  return { closets: [], mainId: null, floorRules: [], homes: [], backbones: [], hiddenSystems: [] };
}

export function closetPlanOf(host: { readonly closets?: ClosetPlan }): ClosetPlan {
  return host.closets ?? emptyClosetPlan();
}

export function findCloset(plan: ClosetPlan, closetId: string): Closet | undefined {
  return plan.closets.find((closet) => closet.id === closetId);
}

/** "MDF (1-03)", or "MDF" with no room. */
export function closetLabel(closet: Closet): string {
  return closet.room ? `${closet.name} (${closet.room})` : closet.name;
}

/** "MDF (1-03), Gym" on a campus. */
export function closetFullLabel(closet: Closet): string {
  return closet.building ? `${closetLabel(closet)}, ${closet.building}` : closetLabel(closet);
}

export function sameBuilding(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

export function isRiserSystem(value: unknown): value is RiserSystem {
  return typeof value === "string" && (RISER_SYSTEMS as readonly string[]).includes(value);
}
