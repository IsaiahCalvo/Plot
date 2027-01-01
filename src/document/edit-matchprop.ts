import { canFill, fillOf, type FillStyle } from "./fill-style.ts";
import { isLayerLocked } from "./layers.ts";
import type { Arrowheads, Shape, StrokeStyle } from "./shapes.ts";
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
  return canFill(source) ? withFill(next, fillOf(source)) : next;
}

function withFill(shape: Shape, fill: FillStyle): Shape {
  if (!canFill(shape)) return shape;
  if (shape.geom.kind === "polyline" && shape.geom.fill) {
    const { fill: _old, ...geom } = shape.geom;
    return { ...shape, fill, geom };
  }
  if (shape.geom.kind === "wall") return { ...shape, fill, geom: { ...shape.geom, fill: fill.kind } } as Shape;
  return { ...shape, fill };
}

/**
 * What Copy format keeps (Survey's markFormat.js): the line, the Fill and the
 * arrowheads. Not the Layer: Paste format changes how a mark looks, not where
 * it belongs. It is plain data, so it pastes on any Page, also after the mark
 * it came from is gone.
 */
export type MarkFormat = { readonly stroke: StrokeStyle; readonly fill?: FillStyle; readonly heads?: Arrowheads };

export function markFormatOf(shape: Shape): MarkFormat {
  return {
    stroke: { ...shape.stroke },
    ...(canFill(shape) ? { fill: fillOf(shape) } : {}),
    ...(shape.geom.kind === "arrow" ? { heads: { ...shape.geom.heads } } : {}),
  };
}

/** Each mark takes only what it has: a Line keeps no Fill, a Rectangle no arrowheads. */
export function formattedShape(shape: Shape, format: MarkFormat): Shape {
  const lined: Shape = { ...shape, stroke: { ...format.stroke } };
  const headed: Shape = format.heads && lined.geom.kind === "arrow" ? { ...lined, geom: { ...lined.geom, heads: { ...format.heads } } } : lined;
  return format.fill ? withFill(headed, format.fill) : headed;
}

export function pasteFormatOn(sheet: Sheet, shapeIds: readonly string[], format: MarkFormat): Sheet {
  const ids = new Set(shapeIds);
  if (!sheet.shapes.some((shape) => ids.has(shape.id))) throw new Error("Pick an Annotation to paste the format on");
  return { ...sheet, shapes: sheet.shapes.map((shape) => (ids.has(shape.id) ? formattedShape(shape, format) : shape)) };
}

export function matchPropsOn(sheet: Sheet, input: { shapeId: string; sourceId: string }): Sheet {
  const target = requireShape(sheet, input.shapeId);
  const source = requireShape(sheet, input.sourceId);
  if (source.id === target.id) throw new Error("Pick another Annotation to take these properties");
  if (isLayerLocked(sheet.layerStates, source.layerId)) throw new Error("That Layer is locked. Unlock it first.");
  return { ...sheet, shapes: sheet.shapes.map((shape) => (shape.id === target.id ? matchedShape(source, target) : shape)) };
}
