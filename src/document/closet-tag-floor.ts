import { floorLabel, floorText } from "./floor-label.ts";
import { closetNameIn, sameBuilding } from "./closets.ts";
import { closetSpotText } from "./closet-spot.ts";
import { closetSpotsOf, closetsOf, closetTagPoint, type Closet } from "./links/types.ts";
import { floorAt, hasFloorAreas } from "./floor-areas.ts";
import { isSitePlanSheet } from "./plan-furniture.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";

/**
 * A closet's tag on a plan of another floor or building (bughunt 36): the closet was moved to another
 * floor in the Closets panel, or the wrong closet's tag was put on the plan. Cables on that plan measure
 * to the tag, so they miss the floor change, and the plan prints the closet where it is not.
 * A site plan shows closets of any floor (pole and outdoor enclosures, the buildings' closets).
 */
export type ClosetTagAway = {
  readonly sheetId: string;
  readonly number: string;
  /** The tag's Text box, so Show me picks it. */
  readonly shapeId: string;
  /** "IDF 1 (105)", with the building when another building has an IDF 1. */
  readonly closet: string;
  readonly name: string;
  readonly closetFloor: number;
  readonly sheetFloor: number;
  /** The closet's building when it is not the plan's, else absent. */
  readonly building?: string;
  readonly sheetBuilding?: string;
};

/** The floor and Building where a closet's tag sits: the Sheet's, or on a Sheet of several floors the part of the plan it is on (floor-areas.ts). */
function tagPlace(sheet: Sheet, shapeId: string | undefined): { buildingFloor: number; building?: string } {
  if (!hasFloorAreas(sheet) || !shapeId) return { buildingFloor: sheet.buildingFloor, ...(sheet.building ? { building: sheet.building } : {}) };
  const at = closetTagPoint(sheet.shapes.find((shape) => shape.id === shapeId));
  const here = at ? floorAt(sheet, at) : { buildingFloor: sheet.buildingFloor };
  const building = here.building ?? sheet.building;
  return { buildingFloor: here.buildingFloor, ...(building ? { building } : {}) };
}

/** Whether a closet's tag on this plan Sheet sits on another floor or building than the closet (a site plan never does). */
export function tagIsAway(closet: Pick<Closet, "building" | "buildingFloor" | "kind">, sheet: Sheet, spot?: { readonly riser?: true; readonly shapeId?: string }): boolean {
  if (spot?.riser) return false;
  if (isSitePlanSheet(sheet) || (closet.kind && closet.kind !== "room")) return false;
  const place = tagPlace(sheet, spot?.shapeId);
  const otherBuilding = !!closet.building?.trim() && !!place.building?.trim() && !sameBuilding(closet.building, place.building);
  return otherBuilding || closet.buildingFloor !== place.buildingFloor;
}

export function closetTagsAway(host: { readonly closets?: readonly Closet[] }, sheets: readonly Sheet[]): ClosetTagAway[] {
  const closets = closetsOf(host);
  return closets.flatMap((closet) => closetSpotsOf(closet).flatMap((spot) => {
    const sheet = sheets.find((item) => item.id === spot.sheetId);
    // A pole or outdoor enclosure stands outside, beside any floor.
    // A riser tag stands on another floor on purpose (Mt Vernon gap 8).
    if (!sheet || spot.riser || isSitePlanSheet(sheet) || (closet.kind && closet.kind !== "room")) return [];
    // A building left blank on either side matches any: only two named buildings can differ.
    const place = tagPlace(sheet, spot.shapeId);
    const otherBuilding = !!closet.building?.trim() && !!place.building?.trim() && !sameBuilding(closet.building, place.building);
    if (!otherBuilding && closet.buildingFloor === place.buildingFloor) return [];
    const label = closetSpotText(closet);
    const twin = closetNameIn(closet, closets) !== closet.name;
    return [{
      sheetId: sheet.id, number: drawingNumber(sheet.id), shapeId: spot.shapeId, closet: twin ? `${label}, ${closet.building!.trim()}` : label, name: closet.name,
      closetFloor: closet.buildingFloor, sheetFloor: place.buildingFloor,
      ...(otherBuilding ? { building: closet.building!.trim(), sheetBuilding: place.building!.trim() } : {}),
    }];
  }));
}

/** "B02 shows the tag for IDF 1 (105), which is on Floor 1, not Floor 2. Cables on B02 measure to that tag, ..." */
export function closetTagAwayText(away: ClosetTagAway): string {
  const tag = `${away.number} shows the tag for ${away.closet}`;
  const measure = `Cables on ${away.number} measure to that tag`;
  if (away.building !== undefined) {
    return `${tag}, which is in ${away.building}, not ${away.sheetBuilding}. ${measure}, so their lengths leave out the run between buildings. Move the tag onto a plan of ${away.building}.`;
  }
  const there = floorText(away.closetFloor);
  // Lengths to it ride the riser 14 ft a floor (Mt Vernon gap 8); what is wrong is the closet printed where it is not.
  return `${tag}, which is on ${there}, not ${floorText(away.sheetFloor)}, so the plan prints the closet where it is not. Move the tag onto a ${there} plan, set ${away.name}'s floor to ${floorLabel(away.sheetFloor)}, or make it a riser tag where the cables leave the floor (closet card or closet spot --riser).`;
}
