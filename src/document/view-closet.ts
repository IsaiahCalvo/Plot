import { sameBuilding } from "./closets.ts";
import { insideCrop, type PlanRect } from "./enlarged-plans.ts";
import { closetsOf, type Closet } from "./links/types.ts";
import { closetPointOn } from "./set-schedules/route-estimate.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import type { Sheet } from "./sheet.ts";

/** The closet a new enlarged plan is offered first: the first one on this Sheet's floor and building. */
export function closetForSheet(closets: readonly Closet[], sheet: Sheet): Closet | undefined {
  return closets.find((closet) => closet.buildingFloor === sheet.buildingFloor && sameBuilding(closet.building ?? "", sheet.building ?? ""));
}

/**
 * The closet a new view shows and is named for: the one inside the box. With every closet of the floor shown somewhere
 * else on the Page, none: a view of a stair printed "Enlarged Plan - MDF (120)" (KAL-1016). A closet the Page
 * shows nowhere is still offered, as its spot isn't known.
 */
export function closetForView(host: SetScheduleHost, sheet: Sheet, crop: PlanRect): Closet | undefined {
  const closets = closetsOf(host);
  const spots = closets.map((closet) => ({ closet, at: closetPointOn(host, closet, sheet) }));
  const inside = spots.find(({ at }) => at && insideCrop(crop, at));
  if (inside) return inside.closet;
  const first = closetForSheet(closets, sheet);
  return first && spots.some(({ closet, at }) => at && closet === first) ? undefined : first;
}
