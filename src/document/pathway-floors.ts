import { closetSpotOn, closetSpotsOf, type closetsOf } from "./links/types.ts";
import type { RunLeave } from "./pathway-scene.ts";
import { closetOfLabel } from "./set-schedules/route-estimate.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";

/**
 * A home run to a closet on another floor ends in open floor on this plan: "TO MDF" and an arrow, with
 * nothing to say the cables leave the floor there or where the closet is drawn (Clifton B01 and Rahway
 * Roosevelt, look passes 21 and 24: "TO MDF ends in a closet doorway with no riser mark"). Such a run
 * ends on a riser mark and says which way it goes and the Sheet that shows the closet: "UP TO MDF, SEE B02".
 *
 * A run counts when its words name a closet that is on another floor and has no tag on this Sheet.
 */
export function runsLeavingFloor(host: Parameters<typeof closetsOf>[0], sheet: Sheet): ReadonlyMap<string, RunLeave> {
  const out = new Map<string, RunLeave>();
  for (const run of sheet.pathways ?? []) {
    if (run.kind !== "homeRun" || !run.toLabel?.trim()) continue;
    const closet = closetOfLabel(host as SetScheduleHost, run.toLabel, sheet);
    if (!closet || closetSpotOn(closet, sheet.id) || closet.buildingFloor === sheet.buildingFloor) continue;
    // Another building's closet is across the site, not up a riser.
    if ((closet.building ?? "").trim().toLowerCase() !== (sheet.building ?? "").trim().toLowerCase() && (closet.building ?? "").trim() && (sheet.building ?? "").trim()) continue;
    const shown = closetSpotsOf(closet)[0];
    out.set(run.id, { way: closet.buildingFloor > sheet.buildingFloor ? "up" : "down", ...(shown ? { see: drawingNumber(shown.sheetId) } : {}) });
  }
  return out;
}
