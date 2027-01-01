import type { Device } from "./device.ts";
import { dimensionDirection, dimensionLayout, type DimensionGeom, type DimensionLink } from "./dimension.ts";
import type { Point } from "./geom.ts";
import { isLayerHidden } from "./layers.ts";
import type { Sheet } from "./sheet.ts";
import { geomPoints, geomSegments, type Shape } from "./shapes.ts";

/**
 * Associative Dimensions, Rayon's "Auto-link annotations": an end that snapped
 * to a Shape's corner, a segment's middle, or a Device's center stays tied to
 * it. Move the Shape and the Dimension follows. The tie is saved in the PLT as
 * the Shape id and which point, so it survives a reopen.
 */

const LINK_TOL_IN = 0.004;

function near(a: Point, b: Point): boolean {
  return Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn) <= LINK_TOL_IN;
}

function placedOn(devices: readonly Device[], sheetId: string): Device[] {
  return devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId);
}

/** The point a link stands for right now, or null when what it tied to is gone. */
export function resolveDimensionLink(sheet: Sheet, devices: readonly Device[], link: DimensionLink): Point | null {
  if (link.kind === "device") {
    const device = devices.find((item) => item.id === link.deviceId);
    if (!device || device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) {
      return null;
    }
    return { xIn: device.placement.xIn, yIn: device.placement.yIn };
  }
  const shape = sheet.shapes.find((item) => item.id === link.shapeId);
  if (!shape || shape.geom.kind === "dimension") {
    return null;
  }
  if (link.kind === "vertex") {
    return geomPoints(shape.geom)[link.index] ?? null;
  }
  const seg = geomSegments(shape.geom)[link.index];
  return seg ? { xIn: (seg[0].xIn + seg[1].xIn) / 2, yIn: (seg[0].yIn + seg[1].yIn) / 2 } : null;
}

/** What a picked point sits exactly on, if anything: a vertex first, then a middle, then a Device. */
export function findDimensionLink(sheet: Sheet, devices: readonly Device[], point: Point): DimensionLink | null {
  const shapes = sheet.shapes.filter((shape) => shape.geom.kind !== "dimension" && !isLayerHidden(sheet.layerStates, shape.layerId));
  for (const shape of shapes) {
    if (shape.geom.kind === "pen" || shape.geom.kind === "curve") {
      continue;
    }
    const index = geomPoints(shape.geom).findIndex((vertex) => near(vertex, point));
    if (index >= 0) {
      return { kind: "vertex", shapeId: shape.id, index };
    }
  }
  for (const shape of shapes) {
    const index = geomSegments(shape.geom).findIndex(([a, b]) => near({ xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 }, point));
    if (index >= 0) {
      return { kind: "mid", shapeId: shape.id, index };
    }
  }
  for (const device of placedOn(devices, sheet.id)) {
    if (device.placement.kind === "placed" && near({ xIn: device.placement.xIn, yIn: device.placement.yIn }, point)) {
      return { kind: "device", deviceId: device.id };
    }
  }
  return null;
}

function same(a: Point, b: Point): boolean {
  return Math.abs(a.xIn - b.xIn) < 1e-9 && Math.abs(a.yIn - b.yIn) < 1e-9;
}

/**
 * One Dimension brought back onto what it is tied to.
 *
 * - Its Shapes moved: the ends follow, the offset stays.
 * - It moved on its own (a drag, the X field): a tied Dimension cannot leave
 *   its points, so the drag becomes a slide of the dimension line instead.
 * - It is new and does not sit on its ties (a Copy): the copy lets go of them.
 * - What it tied to is gone: that end lets go and stays where it was.
 */
export function relinkDimension(geom: DimensionGeom, before: DimensionGeom | null, sheet: Sheet, devices: readonly Device[]): DimensionGeom {
  if (!geom.aLink && !geom.bLink) {
    return geom;
  }
  const ra = geom.aLink ? resolveDimensionLink(sheet, devices, geom.aLink) : null;
  const rb = geom.bLink ? resolveDimensionLink(sheet, devices, geom.bLink) : null;
  const aLink = ra ? geom.aLink : null;
  const bLink = rb ? geom.bLink : null;
  const na = ra ?? geom.a;
  const nb = rb ?? geom.b;
  if (!before) {
    const onTies = (!ra || near(ra, geom.a)) && (!rb || near(rb, geom.b));
    return onTies ? { ...geom, a: na, b: nb, aLink, bLink } : { ...geom, aLink: null, bLink: null };
  }
  let offsetIn = geom.offsetIn;
  const movedSelf = !same(before.a, geom.a) || !same(before.b, geom.b);
  const aMoves = !same(na, geom.a);
  const bMoves = !same(nb, geom.b);
  if (!movedSelf && aMoves !== bMoves) {
    // One end followed its Shape and the other stayed: the dimension line stays
    // where he put it, so a chain keeps one line. Both ends moving together
    // carries the line along with them.
    const line = dimensionLayout(geom).lineA;
    const u = dimensionDirection(na, nb, geom.angleRad);
    offsetIn = (line.xIn - na.xIn) * -u.yIn + (line.yIn - na.yIn) * u.xIn;
  }
  if (movedSelf && (ra || rb)) {
    const ref = ra ? { from: geom.a, to: na } : { from: geom.b, to: nb };
    const pull = { xIn: ref.from.xIn - ref.to.xIn, yIn: ref.from.yIn - ref.to.yIn };
    const u = dimensionDirection(na, nb, geom.angleRad);
    offsetIn += pull.xIn * -u.yIn + pull.yIn * u.xIn;
  }
  if (same(na, geom.a) && same(nb, geom.b) && offsetIn === geom.offsetIn && aLink === geom.aLink && bLink === geom.bLink) {
    return geom;
  }
  return { ...geom, a: na, b: nb, offsetIn, aLink, bLink };
}

/** Every Dimension on a Sheet, relinked. Returns the same Sheet when nothing moved. */
export function relinkSheet(sheet: Sheet, before: Sheet | null, devices: readonly Device[]): Sheet {
  if (!sheet.shapes.some((shape) => shape.geom.kind === "dimension")) {
    return sheet;
  }
  let changed = false;
  const shapes = sheet.shapes.map((shape): Shape => {
    if (shape.geom.kind !== "dimension") {
      return shape;
    }
    const prior = before?.shapes.find((item) => item.id === shape.id)?.geom;
    const next = relinkDimension(shape.geom, prior?.kind === "dimension" ? prior : null, sheet, devices);
    if (next === shape.geom) {
      return shape;
    }
    changed = true;
    return { ...shape, geom: next };
  });
  return changed ? { ...sheet, shapes } : sheet;
}

type Doc = {
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
  readonly devices: readonly Device[];
};

/** The whole Project after any edit. Only Sheets that hold a Dimension are looked at. */
export function relinkDimensions<D extends Doc>(before: D, after: D): D {
  if (before === after) {
    return after;
  }
  let changed = false;
  const priorSheets = new Map(before.sections.flatMap((section) => section.sheets.map((sheet) => [sheet.id, sheet] as const)));
  const sections = after.sections.map((section) => {
    let touched = false;
    const sheets = section.sheets.map((sheet) => {
      const prior = priorSheets.get(sheet.id) ?? null;
      if (prior === sheet && before.devices === after.devices) {
        return sheet;
      }
      const next = relinkSheet(sheet, prior, after.devices);
      touched ||= next !== sheet;
      return next;
    });
    changed ||= touched;
    return touched ? { ...section, sheets } : section;
  });
  return changed ? { ...after, sections } : after;
}
