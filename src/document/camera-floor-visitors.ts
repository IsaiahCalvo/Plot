import type { CameraSpot } from "./camera-area.ts";
import type { FloorCameras } from "./camera-must-see.ts";
import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { pinnedMap } from "./plan-line-up.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The cameras of a floor's other Sheets, for `camera coverage` on one of them (KAL-612 set 7 fixes 118, job 04). St. Joseph
 * High School's main floor runs over five Sheets (T106B to T107E), each plan showing a strip of the next past its match
 * line, so a vestibule printed on one Sheet often has its camera on the next: coverage asked for cameras at VESTIBULE D214
 * and D215 on B03 that B05's C-2-50 and C-2-51 ("Vestibule D214", "Vestibule D215") already cover, and the like on B04, B05
 * and B06. A camera on a Sheet lined up with this one (`sheet line-up`, the pins he set) is drawn here at its spot on this
 * plan, its view turned and scaled with it; every other camera on the floor's other Sheets lends its Location, for a
 * place it names. Sheets of another floor or Building never count.
 */
export type FloorVisitors = { readonly cameras: readonly Device[]; readonly spots: readonly CameraSpot[]; readonly floor: FloorCameras };

/** The other Sheets of this Sheet's floor in its Building. */
export function floorSheets(sheets: readonly Sheet[], sheet: Sheet): Sheet[] {
  const building = (one: Sheet) => (one.building ?? "").trim().toLowerCase();
  return sheets.filter((one) => one.id !== sheet.id && one.viewport?.underlay && one.buildingFloor === sheet.buildingFloor && building(one) === building(sheet));
}

/**
 * The floor's other cameras as this Sheet sees them. `cameras` are the job's cameras; `spotsOf` gives a Sheet's camera views
 * (camera-area.ts cameraSpots). A visiting camera keeps its id and takes this Sheet's id and its spot on this plan.
 */
export function floorVisitors(sheets: readonly Sheet[], sheet: Sheet, cameras: readonly Device[], spotsOf: (sheet: Sheet) => readonly CameraSpot[]): FloorVisitors {
  const others = floorSheets(sheets, sheet);
  const ids = new Set(others.map((one) => one.id));
  const onFloor = cameras.filter((device) => device.placement.kind === "placed" && ids.has(device.placement.sheetId) && isWork(device));
  const visitors: Device[] = [];
  const spots: CameraSpot[] = [];
  for (const other of others) {
    const map = pinnedMap(sheets, other, sheet, () => null);
    if (!map) continue;
    const moved = new Map<string, Device>();
    for (const device of onFloor) {
      if (device.placement.kind !== "placed" || device.placement.sheetId !== other.id) continue;
      const at = map({ xIn: device.placement.xIn, yIn: device.placement.yIn });
      const copy = { ...device, placement: { ...device.placement, sheetId: sheet.id, xIn: at.xIn, yIn: at.yIn } } as Device;
      moved.set(device.id, copy);
      visitors.push(copy);
    }
    for (const spot of spotsOf(other)) {
      const device = moved.get(spot.device.id);
      if (device) spots.push({ ...spot, device, cone: spot.cone.map((ring) => ring.map(map)) });
    }
  }
  const visiting = new Set(visitors.map((device) => device.id));
  // A visitor counts here as a camera, Location and all; the floor's others lend their Location alone.
  const lenders = onFloor.filter((device) => !visiting.has(device.id) && (device.fields?.location ?? "").trim());
  const locations = lenders.map((device) => device.fields?.location ?? "");
  // Their tags, one for each Location, for the rows that list the cameras they counted (KAL-612 set 7 fixes 121).
  return { cameras: visitors, spots, floor: { visiting, locations, locationTags: lenders.map((device) => device.name) } };
}
