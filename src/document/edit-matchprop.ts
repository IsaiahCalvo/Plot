import { canFill, fillOf } from "./fill-style.ts";
import { isLayerLocked } from "./layers.ts";
import type { Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import { requireShape } from "./edit-shared.ts";

/**
 * AutoCAD's MATCHPROP (MA): "Select source object", then "Select destination object(s)"; the
 * properties carried are "color, layer, linetype, linetype scale, lineweight" and the like
 * (Autodesk Help, "MATCHPROP (Command)"). In Plot those are the Layer, the outline (color,
 * weight, dash, opacity) and, between two closed Shapes, the Fill.
 */
export function matchedShape(source: Shape, target: Shape): Shape {
  const next: Shape = { ...target, layerId: source.layerId, stroke: { ...source.stroke } };
  if (canFill(source) && canFill(target)) {
    const fill = fillOf(source);
    if (target.geom.kind === "polyline" && target.geom.fill) {
      const { fill: _old, ...geom } = target.geom;
      return { ...next, fill, geom };
    }
    if (target.geom.kind === "wall") return { ...next, fill, geom: { ...target.geom, fill: fill.kind } } as Shape;
    return { ...next, fill };
  }
  return next;
}

export function matchPropsOn(sheet: Sheet, input: { shapeId: string; sourceId: string }): Sheet {
  const target = requireShape(sheet, input.shapeId);
  const source = requireShape(sheet, input.sourceId);
  if (source.id === target.id) throw new Error("Pick another Annotation to take these properties");
  if (isLayerLocked(sheet.layerStates, source.layerId)) throw new Error("That Layer is locked. Unlock it first.");
  return { ...sheet, shapes: sheet.shapes.map((shape) => (shape.id === target.id ? matchedShape(source, target) : shape)) };
}
