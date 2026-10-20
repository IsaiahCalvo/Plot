import type { Point } from "./geom.ts";
import type { Sheet } from "./sheet.ts";
import type { LineGeom, LineGlue, Shape } from "./shapes.ts";

/**
 * Lines glued to Text boxes: the system diagram's link from a product box to
 * the network bar. Move the box and the glued end follows it. Move the line
 * itself and that end lets go, as it would in Visio. A box that is gone lets
 * go of the end and leaves it where it was.
 */

function same(a: Point, b: Point): boolean {
  return Math.abs(a.xIn - b.xIn) < 1e-9 && Math.abs(a.yIn - b.yIn) < 1e-9;
}

function boxOrigin(sheet: Sheet, shapeId: string): Point | null {
  const shape = sheet.shapes.find((item) => item.id === shapeId);
  return shape?.geom.kind === "text" ? shape.geom.origin : null;
}

/** The glue for a point on a Text box, measured from the box's corner. */
export function glueTo(box: Shape, point: Point): LineGlue | undefined {
  if (box.geom.kind !== "text") return undefined;
  return { shapeId: box.id, dxIn: point.xIn - box.geom.origin.xIn, dyIn: point.yIn - box.geom.origin.yIn };
}

function endAfter(sheet: Sheet, glue: LineGlue | undefined, point: Point, movedSelf: boolean): { point: Point; glue?: LineGlue } {
  if (!glue) return { point };
  const origin = boxOrigin(sheet, glue.shapeId);
  if (!origin) return { point };
  const at = { xIn: origin.xIn + glue.dxIn, yIn: origin.yIn + glue.dyIn };
  // He moved the line, not the box: the end lets go where he put it.
  if (movedSelf && !same(at, point)) return { point };
  return { point: at, glue };
}

export function regluedLine(geom: LineGeom, before: LineGeom | null, sheet: Sheet): LineGeom {
  if (!geom.aGlue && !geom.bGlue) return geom;
  // A new line (a Copy) that does not sit on its box lets go too, so a pasted copy stays where it lands.
  const movedSelf = before === null || !same(before.a, geom.a) || !same(before.b, geom.b);
  const a = endAfter(sheet, geom.aGlue, geom.a, movedSelf);
  const b = endAfter(sheet, geom.bGlue, geom.b, movedSelf);
  if (same(a.point, geom.a) && same(b.point, geom.b) && a.glue === geom.aGlue && b.glue === geom.bGlue) return geom;
  const { aGlue: _a, bGlue: _b, ...rest } = geom;
  // A bend is dropped when an end moves, so the line stays straight between its ends.
  const moved = !same(a.point, geom.a) || !same(b.point, geom.b);
  return { ...rest, a: a.point, b: b.point, mid: moved ? null : geom.mid, ...(a.glue ? { aGlue: a.glue } : {}), ...(b.glue ? { bGlue: b.glue } : {}) };
}

/** Every glued line on a Sheet brought back onto its boxes. Same Sheet when nothing changed. */
export function regluedSheet(sheet: Sheet, before: Sheet | null): Sheet {
  if (!sheet.shapes.some((shape) => shape.geom.kind === "line" && (shape.geom.aGlue || shape.geom.bGlue))) return sheet;
  let changed = false;
  const shapes = sheet.shapes.map((shape): Shape => {
    if (shape.geom.kind !== "line") return shape;
    const prior = before?.shapes.find((item) => item.id === shape.id)?.geom;
    const next = regluedLine(shape.geom, prior?.kind === "line" ? prior : null, sheet);
    if (next === shape.geom) return shape;
    changed = true;
    return { ...shape, geom: next };
  });
  return changed ? { ...sheet, shapes } : sheet;
}

type Doc = { readonly sections: readonly { readonly sheets: readonly Sheet[] }[] };

/** The whole Project after any edit. */
export function reglueLines<D extends Doc>(before: D, after: D): D {
  if (before === after) return after;
  const prior = new Map(before.sections.flatMap((section) => section.sheets.map((sheet) => [sheet.id, sheet] as const)));
  let changed = false;
  const sections = after.sections.map((section) => {
    let touched = false;
    const sheets = section.sheets.map((sheet) => {
      const was = prior.get(sheet.id) ?? null;
      if (was === sheet) return sheet;
      const next = regluedSheet(sheet, was);
      touched ||= next !== sheet;
      return next;
    });
    changed ||= touched;
    return touched ? { ...section, sheets } : section;
  });
  return changed ? { ...after, sections } : after;
}
