import type { PathSegmentIn, PdfPageBuilder } from "./pdf-write.ts";
import { HALO_COLOR } from "./halo.ts";
import { PLAN_CASING_IN, planNeedsCasing } from "./underlay-display.ts";
import type { Point } from "./geom.ts";
import { arcSegments } from "./print-shape-geometry.ts";
import { regularWidthIn } from "./print-text.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";
import type { SymbolMark } from "./openings.ts";
import { WALL_FILL, WALL_HATCH_SPACING_IN, WALL_SOLID, wallLineWeightIn, wallScene, type SceneZone, type WallScene } from "./wall-scene.ts";
import { drawDoorTag } from "./print-door-tags.ts";
import { hatchLines } from "./print-fill.ts";
import type { WallFill } from "./walls.ts";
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
function paintSceneCasing(page: PdfPageBuilder, scene: WallScene, o: Offset): void {
  page.save().strokeRgb("#ffffff").lineWidthIn(ARCH_LINE_IN + 2 * PLAN_CASING_IN);
  for (const zone of scene.zones) {
    page.ringsIn([zone.points.map((p) => shift(p, o))], "s");
  }
  for (const body of scene.bodies) {
    page.ringsIn(body.rings.map((ring) => ring.map((p) => shift(p, o))), "s");
  }
  for (const opening of scene.openings) {
    for (const mark of opening.marks) {
      paintMark(page, mark, o, ARCH_LINE_IN + 2 * PLAN_CASING_IN);
    }
  }
  page.restore();
}

/** One printed line of a room tag: words, size, and baseline below the tag's spot. */
export type PrintRoomLine = { readonly text: string; readonly pt: number; readonly dyIn: number };

/** Paper inches between a room tag's baselines. */
const ROOM_LINE_IN = 0.13;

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
function paintWallFill(page: PdfPageBuilder, fill: WallFill, rings: readonly (readonly Point[])[]): void {
  if (fill === "solid") {
    page.fillRgb(WALL_SOLID).ringsIn(rings, "f*");
    return;
  }
  if (fill === "hatch") {
    page.fillRgb(WALL_FILL).ringsIn(rings, "f*");
    page.save().ringsIn(rings, "W* n").lineWidthIn(ARCH_LIGHT_LINE_IN);
    for (const [a, b] of hatchLines(rings[0] ?? [], WALL_HATCH_SPACING_IN)) {
      page.pathIn(a, [{ kind: "L", to: b }], "S");
    }
    page.restore();
  }
}


export function drawWallScene(page: PdfPageBuilder, sheet: Sheet, scene: WallScene = wallScene(sheet)): void {
  if (scene.bodies.length === 0 && scene.zones.length === 0) {
    return;
  }
  const view = viewportBoxInches(sheet);
  const o = { dx: view.x, dy: view.y };
  page.save();
  page.dashIn([]);
  page.roundStroke();
  if (planNeedsCasing(sheet, true)) {
    paintSceneCasing(page, scene, o);
  }
  page.strokeRgb(ARCH_LINE_INK).lineWidthIn(ARCH_LINE_IN);
  for (const zone of scene.zones) {
    page.ringsIn([zone.points.map((p) => shift(p, o))], "s");
  }
  page.raw("0 j");
  for (const area of scene.fills ?? []) {
    paintWallFill(page, area.fill, area.rings.map((ring) => ring.map((p) => shift(p, o))));
  }
  for (const body of scene.bodies) {
    if (!body.edges) {
      page.lineWidthIn(wallLineWeightIn(body.weightIn)).ringsIn(body.rings.map((ring) => ring.map((p) => shift(p, o))), "s");
      continue;
    }
    // Walls of different weights joined in one run: each face at its own wall's weight.
    page.save().raw("1 J");
    for (const e of body.edges) {
      page.lineWidthIn(wallLineWeightIn(e.weightIn)).pathIn(shift(e.a, o), [{ kind: "L", to: shift(e.b, o) }], "S");
    }
    page.restore();
  }
  // A Solid wall's poche is the line gray itself, so its faces print a step darker, as the desk draws them.
  const solid = (scene.fills ?? []).filter((area) => area.fill === "solid");
  if (solid.length > 0) {
    page.save().strokeRgb(ARCH_SOLID_EDGE_INK).lineWidthIn(wallLineWeightIn(scene.stroke.weightIn));
    for (const area of solid) page.ringsIn(area.rings.map((ring) => ring.map((p) => shift(p, o))), "s");
    page.restore();
  }
  page.lineWidthIn(ARCH_LINE_IN);
  page.fillRgb(WALL_FILL);
  for (const opening of scene.openings) {
    for (const mark of opening.marks) {
      paintMark(page, mark, o);
    }
  }
  for (const opening of scene.openings) {
    if (opening.tag) drawDoorTag(page, opening.tag, { text: ARCH_TEXT_INK, edge: ARCH_LINE_INK }, o);
  }
  for (const zone of scene.zones) {
    // The plan's own label already says the room's name (plan-text.ts).
    if (zone.hidden) continue;
    const at = shift(zone.at, o);
    for (const line of printRoomTagLines(zone)) {
      const w = regularWidthIn(line.text, line.pt);
      page.haloTextIn({ xIn: at.xIn - w / 2, yIn: at.yIn + line.dyIn, text: line.text, sizePt: line.pt, font: "F1", color: ARCH_TEXT_INK, halo: HALO_COLOR });
    }
  }
  page.restore();
}
