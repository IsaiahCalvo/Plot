import { closetSpotOn, closetSpotsOf, closetTagPoint, type closetsOf } from "./links/types.ts";
import type { RunLeave } from "./pathway-scene.ts";
import { closetOfLabel } from "./set-schedules/route-estimate.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import { floorAt, hasFloorAreas, sheetAtSpot } from "./floor-areas.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";

/**
 * A home run to a closet on another floor ends in open floor on this plan: "TO MDF" and an arrow, with
 * nothing to say the cables leave the floor there or where the closet is drawn (Clifton B01 and Rahway
 * Roosevelt, look passes 21 and 24: "TO MDF ends in a closet doorway with no riser mark"). Such a run
 * ends on a riser mark and says which way it goes and the Sheet that shows the closet: "UP TO MDF, SEE B02".
 *
 * A run counts when its words name a closet that is on another floor and has no tag on this Sheet.
 *
 * On a Sheet of several floors (floor-areas.ts, KAL-719) the floor is the one where the run ends, its closet end:
 * a basement run on Bellmawr B01 goes up to the first floor MDF drawn beside it on the same page. A tag of the
 * closet counts only when it stands on that floor too (the closet itself, or its riser tag), and SEE names another
 * Sheet that shows the closet, never this one.
 */
export function runsLeavingFloor(host: Parameters<typeof closetsOf>[0], sheet: Sheet): ReadonlyMap<string, RunLeave> {
  const out = new Map<string, RunLeave>();
  const several = hasFloorAreas(sheet);
  for (const run of sheet.pathways ?? []) {
    if (run.kind !== "homeRun" || !run.toLabel?.trim()) continue;
    const end = run.points[run.points.length - 1];
    const here = several && end ? sheetAtSpot(sheet, end) : sheet;
    const closet = closetOfLabel(host as SetScheduleHost, run.toLabel, here);
    if (!closet || closet.buildingFloor === here.buildingFloor) continue;
    if (several ? tagOnFloor(sheet, closet, here.buildingFloor) : closetSpotOn(closet, sheet.id)) continue;
    // Another building's closet is across the site, not up a riser.
    if ((closet.building ?? "").trim().toLowerCase() !== (here.building ?? "").trim().toLowerCase() && (closet.building ?? "").trim() && (here.building ?? "").trim()) continue;
    const spots = closetSpotsOf(closet);
    const shown = several ? spots.find((spot) => spot.sheetId !== sheet.id) : spots[0];
    out.set(run.id, { way: closet.buildingFloor > here.buildingFloor ? "up" : "down", ...(shown ? { see: drawingNumber(shown.sheetId) } : {}) });
  }
  return out;
}

/** Whether a tag of the closet stands on this Sheet on the given floor. */
function tagOnFloor(sheet: Sheet, closet: Parameters<typeof closetSpotsOf>[0], floor: number): boolean {
  return closetSpotsOf(closet).some((spot) => {
    if (spot.sheetId !== sheet.id) return false;
    const at = closetTagPoint(sheet.shapes.find((shape) => shape.id === spot.shapeId));
    return at ? floorAt(sheet, at).buildingFloor === floor : false;
  });
}
