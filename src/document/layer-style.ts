import { layerColor, type Layer } from "./layers.ts";
import { DEFAULT_WEIGHT_IN, MAX_WEIGHT_IN, MIN_WEIGHT_IN, type Shape, type StrokeStyle } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * AutoCAD's ByLayer, as Rayon's layer styles: a Layer carries a color (its pill), a
 * line weight and a dash, and an outline can take any of the three "By layer".
 * The Shape keeps the values baked into its stroke, so every painter, the PDF and
 * the DXF read it as before; after each step `syncByLayer` copies the Layer's
 * values onto every outline that follows it.
 */

export type ByLayerPart = "color" | "weight" | "dash";
export type ByLayer = { readonly color?: true; readonly weight?: true; readonly dash?: true };
export const BY_LAYER_PARTS: readonly ByLayerPart[] = ["color", "weight", "dash"];

/** The parts set By layer, or undefined when none are. */
export function cleanByLayer(value: unknown): ByLayer | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const record = value as Record<string, unknown>;
  const parts = BY_LAYER_PARTS.filter((part) => record[part] === true);
  return parts.length ? (Object.fromEntries(parts.map((part) => [part, true])) as ByLayer) : undefined;
}

/** `byLayer` with `part` turned on or off. */
export function withByLayerPart(byLayer: ByLayer | undefined, part: ByLayerPart, on: boolean): ByLayer | undefined {
  return cleanByLayer({ ...byLayer, [part]: on ? true : undefined });
}

export type ByLayerEdit = { readonly color?: boolean; readonly weight?: boolean; readonly dash?: boolean };

/**
 * The parts still By layer after an outline edit: a part given its own value leaves the Layer, as
 * picking a color in AutoCAD turns ByLayer off; `turn` sets parts on or off by name.
 */
export function byLayerAfterEdit(byLayer: ByLayer | undefined, edit: { readonly color?: unknown; readonly weightIn?: unknown; readonly dash?: unknown }, turn?: ByLayerEdit): ByLayer | undefined {
  let next = byLayer;
  if (edit.color !== undefined) next = withByLayerPart(next, "color", false);
  if (edit.weightIn !== undefined) next = withByLayerPart(next, "weight", false);
  if (edit.dash !== undefined) next = withByLayerPart(next, "dash", false);
  for (const part of BY_LAYER_PARTS) {
    if (turn?.[part] !== undefined) next = withByLayerPart(next, part, turn[part]!);
  }
  return next;
}

/** A line weight a Layer may carry: inside the outline's own limits. */
export function cleanLayerWeight(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  return Math.min(MAX_WEIGHT_IN, Math.max(MIN_WEIGHT_IN, value));
}

/** A dash a Layer may carry: lengths of 0 or more, inches on paper. Empty is solid. */
export function cleanLayerDash(value: unknown): readonly number[] | undefined {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "number" && Number.isFinite(item) && item >= 0)) return undefined;
  // All gaps of 0 would draw nothing; it reads as no dash at all.
  return value.length && !value.some((item) => item > 0) ? undefined : [...(value as number[])];
}

export type LayerLine = { readonly color: string; readonly weightIn: number; readonly dash: readonly number[] };

/** The color, weight and dash a By layer outline on `layerId` takes. */
export function layerLine(layers: readonly Layer[] | undefined, layerId: string): LayerLine {
  const layer = layers?.find((item) => item.id === layerId);
  return { color: layerColor(layerId, layers), weightIn: cleanLayerWeight(layer?.weightIn) ?? DEFAULT_WEIGHT_IN, dash: cleanLayerDash(layer?.dash) ?? [] };
}

const sameDash = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((value, i) => value === b[i]);

/** The stroke with its By layer parts taken from `line`; the same stroke when nothing moves. */
export function strokeFromLayer(stroke: StrokeStyle, line: LayerLine): StrokeStyle {
  const by = stroke.byLayer;
  if (!by) return stroke;
  const color = by.color && stroke.color !== line.color ? line.color : stroke.color;
  const weightIn = by.weight && stroke.weightIn !== line.weightIn ? line.weightIn : stroke.weightIn;
  const dash = by.dash && !sameDash(stroke.dash, line.dash) ? line.dash : stroke.dash;
  return color === stroke.color && weightIn === stroke.weightIn && dash === stroke.dash ? stroke : { ...stroke, color, weightIn, dash };
}

/** One Sheet's By layer outlines in step with their Layers; the same Sheet when all already are. */
export function syncSheetByLayer(sheet: Sheet, layers: readonly Layer[] | undefined): Sheet {
  let changed = false;
  const lines = new Map<string, LayerLine>();
  const shapes = sheet.shapes.map((shape): Shape => {
    if (!shape.stroke.byLayer) return shape;
    let line = lines.get(shape.layerId);
    if (!line) lines.set(shape.layerId, (line = layerLine(layers, shape.layerId)));
    const stroke = strokeFromLayer(shape.stroke, line);
    if (stroke === shape.stroke) return shape;
    changed = true;
    return { ...shape, stroke };
  });
  return changed ? { ...sheet, shapes } : sheet;
}

type Host = { readonly layers: readonly Layer[]; readonly sections: readonly { readonly sheets: readonly Sheet[] }[] };

/** Every By layer outline in the Project in step with its Layer; the same Project when all already are. */
export function syncByLayer<T extends Host>(host: T): T {
  let changed = false;
  const sections = host.sections.map((section) => {
    let touched = false;
    const sheets = section.sheets.map((sheet) => {
      const next = syncSheetByLayer(sheet, host.layers);
      if (next !== sheet) touched = true;
      return next;
    });
    if (!touched) return section;
    changed = true;
    return { ...section, sheets };
  });
  return changed ? { ...host, sections } : host;
}
