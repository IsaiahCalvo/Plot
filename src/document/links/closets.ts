import type { Device } from "../device.ts";
import { closetsOf, floorRulesOf, type Closet, type LinkLists } from "./types.ts";

/**
 * A Device's home closet, most specific wins (riser decision 4): its own
 * override, then the floor rule, then the nearest closet on or below its
 * floor, then the lowest closet above it. Null when the job has no closets.
 */
export type HomeCloset = { readonly closet: Closet; readonly why: "device" | "rule" | "nearest" };

export function homeClosetOf(doc: LinkLists, device: Pick<Device, "buildingFloor" | "homeClosetId">): HomeCloset | null {
  const closets = closetsOf(doc);
  if (closets.length === 0) return null;
  const byId = (id: string | undefined): Closet | undefined => (id ? closets.find((closet) => closet.id === id) : undefined);
  const own = byId(device.homeClosetId);
  if (own) return { closet: own, why: "device" };
  const rule = byId(floorRulesOf(doc).find((item) => item.buildingFloor === device.buildingFloor)?.closetId);
  if (rule) return { closet: rule, why: "rule" };
  const below = closets.filter((closet) => closet.buildingFloor <= device.buildingFloor).sort((a, b) => b.buildingFloor - a.buildingFloor);
  const above = closets.filter((closet) => closet.buildingFloor > device.buildingFloor).sort((a, b) => a.buildingFloor - b.buildingFloor);
  const nearest = below[0] ?? above[0];
  return nearest ? { closet: nearest, why: "nearest" } : null;
}
