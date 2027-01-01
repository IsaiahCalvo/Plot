import type { Sheet } from "./sheet.ts";
import type { ConePoint } from "./view-cone-geometry.ts";
import type { ZoneGeom } from "./zones.ts";
import { zoneRoomLabel } from "./zones.ts";

/** The rooms and areas on a Sheet you can name: outlined rooms and areas (zones), and Sheet areas (`sheet area add --name`). */
export function namedAreas(sheet: Pick<Sheet, "shapes" | "floorAreas">): { name: string; ring: ConePoint[] }[] {
  const zones = sheet.shapes.flatMap((shape) => (shape.geom.kind === "zone" ? [{ name: zoneRoomLabel(shape.geom as ZoneGeom), ring: (shape.geom as ZoneGeom).points.map((p) => ({ xIn: p.xIn, yIn: p.yIn })) }] : []));
  const floors = (sheet.floorAreas ?? []).flatMap((area) => (area.name ? [{ name: area.name, ring: [{ xIn: area.xIn, yIn: area.yIn }, { xIn: area.xIn + area.widthIn, yIn: area.yIn }, { xIn: area.xIn + area.widthIn, yIn: area.yIn + area.heightIn }, { xIn: area.xIn, yIn: area.yIn + area.heightIn }] }] : []));
  return [...zones, ...floors].filter((one) => one.name.trim() && one.ring.length >= 3);
}
