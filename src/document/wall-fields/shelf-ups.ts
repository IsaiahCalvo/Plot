import { deviceSystem } from "../set-schedules/bom-systems.ts";
import type { SetScheduleHost } from "../set-schedules/table.ts";
import { GEAR } from "./catalog.ts";
import type { ClosetGear, GearItem } from "./gear.ts";

/**
 * EDC's camera and access calculators write the 1500 VA shelf UPS as LENSUPS1500a (Drinq Linq, Bill of Materials C13;
 * Hillsdale, Parts Calculator row 42; Cape May's three camera calculators; River Edge and Avon). Its paging sales write
 * LENSUPS1500 (Amity's quote, Bethany p3, Kuhl's calculator).
 */
export const CAMERA_SHELF_UPS_PART = "LENSUPS1500a";

/** EDC's shelf UPS (catalog.ts UPSE), by the part the catalog holds. */
export const isShelfUps = (box: { readonly kind: string; readonly partNumber: string }): boolean => box.kind === "ups" && box.partNumber.trim().toUpperCase() === GEAR.UPSE!.partNumber;

/** True for a closet that holds paging gear: its shelf UPS keeps the paging sales' LENSUPS1500. */
export function isPagingCloset(host: SetScheduleHost, gear: Pick<ClosetGear, "wall" | "closet">): boolean {
  return gear.wall.some((box) => box.kind === "pagingHead") || [...gear.closet.field, ...gear.closet.headEnds].some((device) => deviceSystem(host, device) === "Paging");
}

/** The part a closet's shelf UPS prints: LENSUPS1500a in a camera or network closet, else the catalog's own. */
export function shelfUpsPart(box: { readonly kind: string; readonly partNumber: string }, pagingCloset: boolean): string {
  return isShelfUps(box) && !pagingCloset ? CAMERA_SHELF_UPS_PART : box.partNumber;
}

/**
 * The closet's gear as G01 prints it: the shelf UPS under the part the Bill of Materials buys. G01's key, its label on
 * the wall and the Current table printed LENSUPS1500 where the BOM printed LENSUPS1500a (blind test 2 round 5, job 04
 * bug 2 and job 06 bug 1: an installer reading G01 orders the wrong part).
 */
export function printedGear(host: SetScheduleHost, gear: ClosetGear): ClosetGear {
  const shelf = (g: GearItem): boolean => isShelfUps(g);
  if (!gear.wall.some(shelf) && !(gear.rack?.items.some(shelf) ?? false)) return gear;
  const paging = isPagingCloset(host, gear);
  if (paging) return gear;
  const swap = (g: GearItem): GearItem => (shelf(g) ? { ...g, partNumber: shelfUpsPart(g, false) } : g);
  return { ...gear, wall: gear.wall.map(swap), ...(gear.rack ? { rack: { ...gear.rack, items: gear.rack.items.map(swap) } } : {}) };
}
