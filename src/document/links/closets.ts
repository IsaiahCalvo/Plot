import { farEndRadio, landedHome, placedFloorHome, reachHome } from "../closet-homes.ts";
import { closetPlanOf, type RiserData } from "../closets.ts";
import { NO_HOME_CLOSET, onOwnGateway, type Device } from "../device.ts";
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
  if (closets.length === 0 || device.homeClosetId === NO_HOME_CLOSET) return null;
  // On its own Wi-Fi gateway it homes to no closet (Denville, hub job 55).
  if (onOwnGateway(device as Partial<Pick<Device, "fields">>)) return null;
  // The far end of a point-to-point radio link is powered at its own building: no home run (job 151).
  if ((device as Partial<Device>).id && farEndRadio(doc as Parameters<typeof farEndRadio>[0], device as Device)) return null;
  const own = device.homeClosetId ? closets.find((closet) => closet.id === device.homeClosetId) : undefined;
  if (own) return { closet: own, why: "device" };
  const plan = closetPlanOf(doc);
  // The same pick as the riser's deviceHome, the closet its own plan shows nearest included (bughunt 16).
  const placement = device.placement ?? { kind: "unplaced" as const };
  const devices = (doc as { readonly devices?: readonly Device[] }).devices;
  // The whole Device, its Building too, so this pick is the riser's deviceHome pick: dropping the plan area's
  // Building sent three Plastics Building cameras over the backbone at `closet land-all` while `device list`
  // homed them in their own building (blind test 4 job 03, round 2 bug A).
  const placed = { ...(device as Partial<Device>), buildingFloor: device.buildingFloor, placement };
  const floorHome = placedFloorHome({ closets, sections: doc.sections ?? [], devices }, plan, placed);
  // A door Plot homes runs to the closet of the panel it lands on (KAL-699 gap 5).
  // Past the Ethernet limit, a nearer closet in the building, as deviceHome picks (KAL-612 fixes 126).
  const home = landedHome(doc, plan, placed, floorHome) ?? reachHome(doc, plan, placed, floorHome) ?? floorHome;
  const closet = home ? closets.find((item) => item.id === home.closet.id) : undefined;
  if (!home || !closet) return null;
  return { closet, why: home.reason === "floor" ? "rule" : "nearest" };
}

/**
 * The closet a door belongs to before any panel is asked: the one he sent it to, its floor's rule, or the nearest one
 * its plan shows. Null when only the job's main closet is left to name (its Building has none), or the job has one closet.
 */
export function ownClosetOf(doc: HomeClosetDoc, device: Device): string | null {
  const closets = closetsOf(doc);
  if (closets.length < 2 || device.homeClosetId === NO_HOME_CLOSET) return null;
  if (device.homeClosetId && closets.some((closet) => closet.id === device.homeClosetId)) return device.homeClosetId;
  const home = placedFloorHome({ closets, sections: doc.sections ?? [], devices: (doc as { readonly devices?: readonly Device[] }).devices }, closetPlanOf(doc), device);
  return home && home.reason !== "main" ? home.closet.id : null;
}
