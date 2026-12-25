import type { PathSegmentIn, PdfPageBuilder } from "./pdf-write.ts";
import { HALO_COLOR } from "./halo.ts";
import { PLAN_CASING_IN, planNeedsCasing } from "./underlay-display.ts";
import type { Point } from "./geom.ts";
import { arcSegments } from "./print-shape-geometry.ts";
import { regularWidthIn } from "./print-text.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { SymbolMark } from "./openings.ts";
import { WALL_FILL, WALL_SOLID, wallLineWeightIn, wallPrintInk, wallScene, type SceneOpening, type SceneZone, type WallScene } from "./wall-scene.ts";
import { isLayerHidden, LAYER_WALLS } from "./layers.ts";
import { drawDoorTag } from "./print-door-tags.ts";
import { paintFill } from "./fill-paint.ts";
import { WALL_HATCH_SCALE } from "./fill-style.ts";
import type { WallFillArea } from "./wall-geometry.ts";
import { ARCH_AREA_PT, ARCH_LIGHT_LINE_IN, ARCH_LINE_IN, ARCH_LINE_INK, ARCH_ROOM_PT, ARCH_SOLID_EDGE_INK, ARCH_TEXT_INK } from "./print-arch-ink.ts";

/**
 * Walls, Openings and Zones on the issued PDF, from the same scene the screen
 * paints (wall-scene.ts), in the architecture's gray (print-arch-ink.ts): the
 * Zones' outlines, then the merged wall bodies (gray poche, hatch or hollow, rooms left open by
 * the even-odd rule, one outline with no overlaps), then each door and window
 * symbol, then the room tags on top. Zones print no fill: Schneider's rooms
 * are plain paper. The caller has already clipped to the Viewport.
 */

type Offset = { readonly dx: number; readonly dy: number };

function shift(p: Point, o: Offset): Point {
  return { xIn: p.xIn + o.dx, yIn: p.yIn + o.dy };
}

/** One door or window mark; `casingIn` strokes it that wide, unfilled, for the white casing. */
function paintMark(page: PdfPageBuilder, mark: SymbolMark, o: Offset, casingIn = 0): void {
  const width = (heavy: boolean): number => (casingIn > 0 ? casingIn : heavy ? ARCH_LINE_IN : ARCH_LIGHT_LINE_IN);
  if (mark.kind === "line") {
    page.lineWidthIn(width(mark.heavy === true));
    page.pathIn(shift(mark.a, o), [{ kind: "L", to: shift(mark.b, o) }], "S");
    return;
  }
  if (mark.kind === "panel") {
    page.lineWidthIn(width(false));
    page.ringsIn([mark.points.map((p) => shift(p, o))], casingIn > 0 ? "s" : "b*");
    return;
  }
  const arc = arcSegments(mark.cx + o.dx, mark.cy + o.dy, mark.r, mark.startRad, mark.sweepRad);
  page.lineWidthIn(width(false));
  page.pathIn(arc.start, arc.segments as PathSegmentIn[], "S");
}

/**
 * Over a Color Underlay: the white casing under the Zones' edges, the wall
 * outlines and the door and window marks, PLAN_CASING_IN each side, as the
 * desk draws it (wall-svg.ts `wallSceneCasingSvg`).
 */
function paintSceneCasing(page: PdfPageBuilder, scene: WallScene, o: Offset, layers: SceneLayers): void {
  page.save().strokeRgb("#ffffff").lineWidthIn(ARCH_LINE_IN + 2 * PLAN_CASING_IN);
  for (const zone of scene.zones) {
    page.inLayer(layers.zone(zone), () => page.ringsIn([zone.points.map((p) => shift(p, o))], "s"));
  }
  page.inLayer(layers.walls, () => {
    for (const body of scene.bodies) {
      page.ringsIn(body.rings.map((ring) => ring.map((p) => shift(p, o))), "s");
    }
  });
  for (const opening of scene.openings) {
    page.inLayer(layers.opening(opening), () => {
      for (const mark of opening.marks) {
        paintMark(page, mark, o, ARCH_LINE_IN + 2 * PLAN_CASING_IN);
      }
    });
  }
  page.restore();
}

/**
 * The Layer each part of the scene prints on, for the PDF's layers
 * (pdf-layers.ts): a Zone's and an Opening's own, and one for the joined
 * walls, which merge into shared outlines: their Layer when they all share
 * one, else Walls.
 */
export type SceneLayers = {
  readonly walls: string;
  readonly zone: (zone: SceneZone) => string | undefined;
  readonly opening: (opening: SceneOpening) => string | undefined;
};

export function sceneLayers(sheet: Sheet): SceneLayers {
  const byId = new Map(sheet.shapes.map((shape) => [shape.id, shape]));
  const walls = new Set(sheet.shapes.filter((shape) => shape.geom.kind === "wall" && !isLayerHidden(sheet.layerStates, shape.layerId)).map((shape) => shape.layerId));
  return {
    walls: walls.size === 1 ? [...walls][0]! : LAYER_WALLS,
    zone: (zone) => byId.get(zone.shapeId)?.layerId,
    opening: (opening) => {
      const wall = byId.get(opening.wallId);
      return wall?.geom.kind === "wall" ? wall.geom.openings.find((item) => item.id === opening.openingId)?.layerId : undefined;
    },
  };
}

/** One printed line of a room tag: words, size, and baseline below the tag's spot. */
export type PrintRoomLine = { readonly text: string; readonly pt: number; readonly dyIn: number };

/** Paper inches between a room tag's baselines: the type's size and a fifth more. */
const ROOM_LINE_IN = (ARCH_ROOM_PT / 72) * 1.2;

/**
 * A room tag as Schneider prints it: the name, the number under it, both
 * regular. The area never prints, scaled plan or not (Isaiah, 2026-10-02).
 * The stack centers on the tag's spot.
 */
export function printRoomTagLines(zone: Pick<SceneZone, "name" | "number" | "area" | "areaMeasured">): PrintRoomLine[] {
  const lines: Omit<PrintRoomLine, "dyIn">[] = [];
  if (zone.name) lines.push({ text: zone.name, pt: ARCH_ROOM_PT });
  if (zone.number) lines.push({ text: zone.number, pt: ARCH_ROOM_PT });
  // A room's area never prints (Isaiah, 2026-10-02); the desk's Area row still reads it.
  // Capitals sit about 0.36 of the size above the baseline: center the stack on the spot.
  const first = -((lines.length - 1) * ROOM_LINE_IN) / 2 + (ARCH_ROOM_PT / 72) * 0.36;
  return lines.map((line, index) => ({ ...line, dyIn: first + index * ROOM_LINE_IN }));
}

/** Where walls paint their Fill, as the desk does (wall-svg.ts `wallFillSvg`): gray poche, or hatch over white. */
function paintWallFill(page: PdfPageBuilder, area: WallFillArea, o: { dx: number; dy: number }, ink: string): void {
  const paint = area.paint ?? (area.fill === "solid" ? { kind: "solid" as const, color: WALL_SOLID } : { kind: "hatch" as const, pattern: "ANSI31", color: ink, scale: WALL_HATCH_SCALE, angleDeg: 0 });
  paintFill(page, paint, area.rings, o.dx, o.dy, { under: WALL_FILL, lineIn: ARCH_LIGHT_LINE_IN });
}


export function drawWallScene(page: PdfPageBuilder, sheet: Sheet, scene: WallScene = wallScene(sheet)): void {
  if (scene.bodies.length === 0 && scene.zones.length === 0) {
    return;
  }
  const view = viewportBoxInches(sheet);
  const o = { dx: view.x, dy: view.y };
  const layers = sceneLayers(sheet);
  page.save();
  page.dashIn([]);
  page.roundStroke();
  if (planNeedsCasing(sheet, true)) {
    paintSceneCasing(page, scene, o, layers);
  }
  page.strokeRgb(ARCH_LINE_INK).lineWidthIn(ARCH_LINE_IN);
  for (const zone of scene.zones) {
    page.inLayer(layers.zone(zone), () => page.ringsIn([zone.points.map((p) => shift(p, o))], "s"));
  }
  page.raw("0 j");
  page.inLayer(layers.walls, () => paintWallBodies(page, scene, o));
  page.lineWidthIn(ARCH_LINE_IN);
  page.fillRgb(WALL_FILL);
  for (const opening of scene.openings) {
    page.inLayer(layers.opening(opening), () => {
      // A door prints in its own wall's ink: beside a wall he made black, a gray leaf read as faded.
      page.strokeRgb(wallPrintInk(opening.color, ARCH_LINE_INK));
      for (const mark of opening.marks) {
        paintMark(page, mark, o);
      }
    });
  }
  page.strokeRgb(ARCH_LINE_INK);
  for (const opening of scene.openings) {
    if (opening.tag) {
      const tag = opening.tag;
      page.inLayer(layers.opening(opening), () => drawDoorTag(page, tag, { text: ARCH_TEXT_INK, edge: ARCH_LINE_INK }, o));
    }
  }
  for (const zone of scene.zones) {
    // The plan's own label already says the room's name (plan-text.ts).
    if (zone.hidden) continue;
    const at = shift(zone.at, o);
    page.inLayer(layers.zone(zone), () => {
      for (const line of printRoomTagLines(zone)) {
        const w = regularWidthIn(line.text, line.pt);
        page.haloTextIn({ xIn: at.xIn - w / 2, yIn: at.yIn + line.dyIn, text: line.text, sizePt: line.pt, font: "F1", color: ARCH_TEXT_INK, halo: HALO_COLOR });
      }
    });
  }
  page.restore();
}

/** The walls' Fill, then their merged outlines, each face at its own wall's look; the caller keeps the graphics state. */
function paintWallBodies(page: PdfPageBuilder, scene: WallScene, o: Offset): void {
  page.save();
  for (const area of scene.fills ?? []) {
    paintWallFill(page, area, o, ARCH_LINE_INK);
  }
  for (const body of scene.bodies) {
    if (!body.edges) {
      page.save().strokeRgb(wallPrintInk(body.color, ARCH_LINE_INK));
      page.lineWidthIn(wallLineWeightIn(body.weightIn)).ringsIn(body.rings.map((ring) => ring.map((p) => shift(p, o))), "s");
      page.restore();
      continue;
    }
    // Walls of different weights or dashes joined in one run: each face at its own wall's weight and dash.
    page.save().raw("1 J");
    for (const e of body.edges) {
      page.dashIn(e.dash ?? []).raw(e.dash?.length ? "0 J" : "1 J").strokeRgb(wallPrintInk(e.color, ARCH_LINE_INK));
      page.lineWidthIn(wallLineWeightIn(e.weightIn)).pathIn(shift(e.a, o), [{ kind: "L", to: shift(e.b, o) }], "S");
    }
    page.dashIn([]).restore();
  }
  // A Solid wall's poche is the line gray itself, so its faces print a step darker, as the desk draws them.
  const solid = (scene.fills ?? []).filter((area) => area.fill === "solid");
  if (solid.length > 0) {
    page.save().strokeRgb(ARCH_SOLID_EDGE_INK).lineWidthIn(wallLineWeightIn(scene.stroke.weightIn));
    for (const area of solid) page.ringsIn(area.rings.map((ring) => ring.map((p) => shift(p, o))), "s");
    page.restore();
  }
  page.restore();
}
