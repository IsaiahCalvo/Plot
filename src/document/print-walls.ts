import type { PathSegmentIn, PdfPageBuilder } from "./pdf-write.ts";
import { HALO_COLOR } from "./halo.ts";
import type { Point } from "./geom.ts";
import { arcSegments } from "./print-shape-geometry.ts";
import { boldWidthIn, regularWidthIn } from "./print-text.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { SymbolMark } from "./openings.ts";
import { WALL_FILL, wallScene, ZONE_AREA_PT, ZONE_LINE_IN, ZONE_NAME_PT, type WallScene } from "./wall-scene.ts";

/**
 * Walls, Openings and Zones on the issued PDF, from the same scene the screen
 * paints (wall-scene.ts): zones first as pale fills, then the merged wall
 * bodies (white fill, rooms left open by the even-odd rule, one outline with
 * no overlaps), then each door and window symbol, then the zone tags on top.
 * The caller has already clipped to the Viewport.
 */

type Offset = { readonly dx: number; readonly dy: number };

function shift(p: Point, o: Offset): Point {
  return { xIn: p.xIn + o.dx, yIn: p.yIn + o.dy };
}

function paintMark(page: PdfPageBuilder, mark: SymbolMark, weightIn: number, o: Offset): void {
  if (mark.kind === "line") {
    page.lineWidthIn(mark.heavy ? weightIn : weightIn * 0.5);
    page.pathIn(shift(mark.a, o), [{ kind: "L", to: shift(mark.b, o) }], "S");
    return;
  }
  if (mark.kind === "panel") {
    page.lineWidthIn(weightIn * 0.5);
    page.ringsIn([mark.points.map((p) => shift(p, o))], "b*");
    return;
  }
  const arc = arcSegments(mark.cx + o.dx, mark.cy + o.dy, mark.r, mark.startRad, mark.sweepRad);
  page.lineWidthIn(weightIn * 0.5);
  page.pathIn(arc.start, arc.segments as PathSegmentIn[], "S");
}

export function drawWallScene(page: PdfPageBuilder, sheet: Sheet, scene: WallScene = wallScene(sheet)): void {
  if (scene.bodies.length === 0 && scene.zones.length === 0) {
    return;
  }
  const view = viewportBoxInches(sheet);
  const o = { dx: view.x, dy: view.y };
  page.save();
  page.dashIn([]);
  for (const zone of scene.zones) {
    page.fillRgb(zone.tint).ringsIn([zone.points.map((p) => shift(p, o))], "f*");
  }
  page.roundStroke();
  page.strokeRgb(scene.stroke.color).lineWidthIn(scene.stroke.weightIn);
  page.raw("0 j");
  for (const body of scene.bodies) {
    const rings = body.rings.map((ring) => ring.map((p) => shift(p, o)));
    if (body.filled) {
      page.fillRgb(WALL_FILL).ringsIn(rings, "b*");
    } else {
      page.ringsIn(rings, "s");
    }
  }
  page.fillRgb(WALL_FILL);
  for (const opening of scene.openings) {
    for (const mark of opening.marks) {
      paintMark(page, mark, scene.stroke.weightIn, o);
    }
  }
  for (const zone of scene.zones) {
    const at = shift(zone.at, o);
    const nameW = boldWidthIn(zone.name, ZONE_NAME_PT);
    const areaW = regularWidthIn(zone.area, ZONE_AREA_PT);
    if (zone.name) {
      page.haloTextIn({ xIn: at.xIn - nameW / 2, yIn: at.yIn - ZONE_LINE_IN / 2 + 0.03, text: zone.name, sizePt: ZONE_NAME_PT, font: "F2", color: zone.color, halo: HALO_COLOR });
    }
    page.haloTextIn({ xIn: at.xIn - areaW / 2, yIn: at.yIn + (zone.name ? ZONE_LINE_IN / 2 + 0.03 : 0.04), text: zone.area, sizePt: ZONE_AREA_PT, font: "F1", color: zone.color, halo: HALO_COLOR });
  }
  page.restore();
}
