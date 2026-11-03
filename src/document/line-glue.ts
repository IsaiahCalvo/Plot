import type { Point } from "./geom.ts";
import type { Sheet } from "./sheet.ts";
import type { ArrowGeom, LineGeom, LineGlue, Shape } from "./shapes.ts";

/**
 * Lines and arrows glued to boxes, as Visio's connectors are ("Add
 * connectors between shapes in Visio": a connector glued to a shape stays
 * glued when the shape moves). Drop a line's end on a Text box or a Rectangle
 * on a riser, wall layout, Typical or detail page and that end glues there;
 * move the box and the end follows it. Drag the end itself, or the whole
 * line, and that end lets go where he put it, and glues again if it lands on
 * a box. A box that is gone lets go of the end and leaves it where it was.
 * Floor plans keep AutoCAD's rule: nothing glues on its own there.
 *
 * Glue to a riser closet's box (`riser/...`) is kept here and moved by
 * recipes/anchors.ts, which knows where the closets draw.
 */

type Glued = LineGeom | ArrowGeom;

/** How far outside a box an end may land and still glue: Visio glues once the end is on the shape's outline. */
export const GLUE_REACH_IN = 0.04;

function same(a: Point, b: Point): boolean {
  return Math.abs(a.xIn - b.xIn) < 1e-9 && Math.abs(a.yIn - b.yIn) < 1e-9;
}

/** Pages drawn the Visio way, where a dropped end glues: risers, Typicals, details and wall layouts. */
export function gluesOn(sheet: Pick<Sheet, "kind">): boolean {
  return sheet.kind === "riser" || sheet.kind === "typical" || sheet.kind === "detail";
}

/** A box a line end can glue to: its top-left corner and size. */
export function glueBox(shape: Shape): { x: number; y: number; w: number; h: number } | null {
  const g = shape.geom;
  if (g.kind === "text") return { x: g.origin.xIn, y: g.origin.yIn, w: g.widthIn, h: g.heightIn };
  if (g.kind === "rectangle") {
    const x = Math.min(g.a.xIn, g.b.xIn);
    const y = Math.min(g.a.yIn, g.b.yIn);
    return { x, y, w: Math.abs(g.a.xIn - g.b.xIn), h: Math.abs(g.a.yIn - g.b.yIn) };
  }
  return null;
}

/** Glue held by another part of Plot (a riser closet's box): line-glue.ts keeps it as it is. */
export function heldElsewhere(glue: LineGlue | undefined): boolean {
  return !!glue && glue.shapeId.startsWith("riser/");
}

/** The glue for a point on a Text box or Rectangle, measured from the box's corner. */
export function glueTo(box: Shape, point: Point): LineGlue | undefined {
  const at = glueBox(box);
  if (!at) return undefined;
  return { shapeId: box.id, dxIn: point.xIn - at.x, dyIn: point.yIn - at.y };
}

/** The top box under `point` (on it, or on its outline), not the line itself. */
function boxUnder(sheet: Sheet, point: Point, selfId: string | null): Shape | null {
  for (let at = sheet.shapes.length - 1; at >= 0; at -= 1) {
    const shape = sheet.shapes[at]!;
    if (shape.id === selfId) continue;
    const box = glueBox(shape);
    if (!box) continue;
    const r = GLUE_REACH_IN;
    if (point.xIn >= box.x - r && point.xIn <= box.x + box.w + r && point.yIn >= box.y - r && point.yIn <= box.y + box.h + r) return shape;
  }
  return null;
}

function endAfter(sheet: Sheet, glue: LineGlue | undefined, point: Point, endMoved: boolean, selfId: string | null): { point: Point; glue?: LineGlue } {
  if (heldElsewhere(glue)) return { point, glue };
  if (glue) {
    const owner = sheet.shapes.find((item) => item.id === glue.shapeId);
    const box = owner ? glueBox(owner) : null;
    if (box) {
      const at = { xIn: box.x + glue.dxIn, yIn: box.y + glue.dyIn };
      // He moved this end, not the box: it lets go where he put it (and may glue again below).
      if (!(endMoved && !same(at, point))) return { point: at, glue };
    } else if (!endMoved) return { point };
  }
  if (!endMoved || !gluesOn(sheet)) return { point };
  const under = boxUnder(sheet, point, selfId);
  const fresh = under ? glueTo(under, point) : undefined;
  return fresh ? { point, glue: fresh } : { point };
}

export function regluedLine<G extends Glued>(geom: G, before: G | null, sheet: Sheet, selfId: string | null = null): G {
  // An end moved in this step: a new line (a Copy), or he dragged that end or the whole line.
  const aMoved = before === null || !same(before.a, geom.a);
  const bMoved = before === null || !same(before.b, geom.b);
  if (!geom.aGlue && !geom.bGlue && ((!aMoved && !bMoved) || !gluesOn(sheet))) return geom;
  const a = endAfter(sheet, geom.aGlue, geom.a, aMoved, selfId);
  const b = endAfter(sheet, geom.bGlue, geom.b, bMoved, selfId);
  if (same(a.point, geom.a) && same(b.point, geom.b) && a.glue === geom.aGlue && b.glue === geom.bGlue) return geom;
  const { aGlue: _a, bGlue: _b, ...rest } = geom;
  // A bend is dropped when an end moves, so the line stays straight between its ends.
  const moved = !same(a.point, geom.a) || !same(b.point, geom.b);
  return { ...rest, a: a.point, b: b.point, mid: moved ? null : geom.mid, ...(a.glue ? { aGlue: a.glue } : {}), ...(b.glue ? { bGlue: b.glue } : {}) } as G;
}

function isGlued(geom: Shape["geom"]): geom is Glued {
  return geom.kind === "line" || geom.kind === "arrow";
}

/** Every glued line on a Sheet brought back onto its boxes, and each moved end glued where it lands. Same Sheet when nothing changed. */
export function regluedSheet(sheet: Sheet, before: Sheet | null, followOnly = false): Sheet {
  const visio = gluesOn(sheet);
  if (!sheet.shapes.some((shape) => isGlued(shape.geom) && (shape.geom.aGlue || shape.geom.bGlue || visio))) return sheet;
  let changed = false;
  const shapes = sheet.shapes.map((shape): Shape => {
    if (!isGlued(shape.geom)) return shape;
    const prior = before?.shapes.find((item) => item.id === shape.id);
    const was = prior && prior.geom.kind === shape.geom.kind ? (prior.geom as Glued) : null;
    // Untouched and loose: nothing to do (the common case on a page of many lines).
    if (was === shape.geom && !shape.geom.aGlue && !shape.geom.bGlue) return shape;
    // Follow only: ends glued to a box come back onto it; nothing lets go or glues anew.
    const next = regluedLine(shape.geom, followOnly ? shape.geom : was, sheet, shape.id);
    if (next === shape.geom) return shape;
    changed = true;
    return { ...shape, geom: next };
  });
  return changed ? { ...sheet, shapes } : sheet;
}

type Doc = { readonly sections: readonly { readonly sheets: readonly Sheet[] }[] };

/**
 * The whole Project after any edit. `followOnly` is the pass after closets and Typicals carry
 * shapes along (recipes/anchors.ts): glued ends follow the boxes that moved, and a line the
 * anchors carried never glues to whatever it now lies over.
 */
export function reglueLines<D extends Doc>(before: D, after: D, followOnly = false): D {
  if (before === after) return after;
  const prior = new Map(before.sections.flatMap((section) => section.sheets.map((sheet) => [sheet.id, sheet] as const)));
  let changed = false;
  const sections = after.sections.map((section) => {
    let touched = false;
    const sheets = section.sheets.map((sheet) => {
      const was = prior.get(sheet.id) ?? null;
      if (was === sheet) return sheet;
      const next = regluedSheet(sheet, was, followOnly);
      touched ||= next !== sheet;
      return next;
    });
    changed ||= touched;
    return touched ? { ...section, sheets } : section;
  });
  return changed ? { ...after, sections } : after;
}
