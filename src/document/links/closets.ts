import { deviceBuilding, floorHome } from "../closet-homes.ts";
import { closetPlanOf, type RiserData } from "../closets.ts";
import type { Device } from "../device.ts";
import type { Sheet } from "../sheet.ts";
import { closetsOf, type Closet, type LinkLists } from "./types.ts";

/**
 * A Device's home closet, most specific wins (riser decision 4): its own
 * override, then the floor rule, then the nearest closet on or below its
 * floor, then the lowest closet above it, all within its building; then the
 * main closet. Null when the job has no closets. Agrees with the riser's
 * `deviceHome`: the building comes from the Device's plan Sheet.
 */
export type HomeCloset = { readonly closet: Closet; readonly why: "device" | "rule" | "nearest" };

/** The doc's lists, plus the riser's main closet and the Sheets that give each Device its building. */
export type HomeClosetDoc = LinkLists & {
  readonly riser?: RiserData;
  readonly sections?: readonly { readonly sheets: readonly Sheet[] }[];
};

export function homeClosetOf(doc: HomeClosetDoc, device: Pick<Device, "buildingFloor" | "homeClosetId"> & Partial<Pick<Device, "placement">>): HomeCloset | null {
  const closets = closetsOf(doc);
  if (closets.length === 0) return null;
  const own = device.homeClosetId ? closets.find((closet) => closet.id === device.homeClosetId) : undefined;
  if (own) return { closet: own, why: "device" };
  const building = device.placement && doc.sections ? deviceBuilding({ sections: doc.sections }, device as Device) : "";
  const plan = closetPlanOf(doc);
  const home = floorHome(plan, building, device.buildingFloor);
  const closet = home ? closets.find((item) => item.id === home.closet.id) : undefined;
  if (!home || !closet) return null;
  return { closet, why: home.reason === "floor" ? "rule" : "nearest" };
}
