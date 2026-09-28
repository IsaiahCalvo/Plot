import type { Point } from "./geom.ts";
import { isLayerLocked, LAYER_FURNITURE, LAYER_OPENINGS, LAYER_SHAPES, LAYER_WALLS } from "./layers.ts";
import { defaultStroke, requireViewportPoint, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";
import {
  MAX_SYMBOL_IN,
  MIN_SYMBOL_IN,
  symbolFlipped,
  symbolRotation,
  symbolSize,
  SYMBOL_INK,
  SYMBOL_STROKE_IN,
  type SymbolGeom,
} from "./symbols.ts";
import { sheetScale } from "./wall-scene.ts";
import { librarySymbol, type LibrarySymbol } from "../library/catalog.ts";

/**
 * Placing and editing library symbols. One call is one undo step: the caller
 * sends one PlotAction, and history checkpoints the document after it.
 */

export type SymbolPatch = {
  readonly at?: Point;
  readonly widthIn?: number;
  readonly heightIn?: number;
  readonly rotationDeg?: number;
  /** Turn by this much on top of the current angle (the 90° buttons). */
  readonly turnDeg?: number;
  readonly flip?: "h" | "v";
  readonly layerId?: string;
};

/** Doors and windows sit with Openings, stairs with Walls, racks with Shapes, the rest with Furniture. */
export function layerForCategory(category: string): string {
  if (category === "Doors" || category === "Windows") {
    return LAYER_OPENINGS;
  }
  if (category === "Structure") {
    return LAYER_WALLS;
  }
  if (category === "Racks and IT") {
    return LAYER_SHAPES;
  }
  return LAYER_FURNITURE;
}

/**
 * Its real size on this Sheet's paper: to the Drawing Scale when there is one,
 * else at a quarter inch to the foot, the paper size walls and doors use too.
 */
export function paperSizeOf(symbol: Pick<LibrarySymbol, "worldW" | "worldH">, sheet: Sheet): { widthIn: number; heightIn: number } {
  const scale = sheetScale(sheet);
  const k = scale && scale > 0 ? scale : 1 / 72;
  return { widthIn: symbol.worldW * k, heightIn: symbol.worldH * k };
}

function requireSide(value: number, label: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Type a ${label} above 0`);
  }
  if (value < MIN_SYMBOL_IN) {
    throw new Error(`That ${label} is too small to draw`);
  }
  if (value > MAX_SYMBOL_IN) {
    throw new Error(`That ${label} is wider than the Sheet`);
  }
  return value;
}

function frame(at: Point, widthIn: number, heightIn: number, deg: number, flipped: boolean): Pick<SymbolGeom, "at" | "u" | "v"> {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const hw = widthIn / 2;
  const hh = (heightIn / 2) * (flipped ? -1 : 1);
  // "+ 0" keeps a -0 out of the file, so a saved Project reads back equal.
  return { at, u: { xIn: cos * hw + 0, yIn: sin * hw + 0 }, v: { xIn: -sin * hh + 0, yIn: cos * hh + 0 } };
}

export function placeSymbolOn(
  sheet: Sheet,
  input: { symbolId: string; at: Point; id?: string; widthIn?: number; heightIn?: number; rotationDeg?: number; layerId?: string },
): Sheet {
  const symbol = librarySymbol(input.symbolId);
  if (!symbol) {
    throw new Error("That library symbol is not in this version of Plot");
  }
  const layerId = input.layerId ?? layerForCategory(symbol.category);
  if (isLayerLocked(sheet.layerStates, layerId)) {
    throw new Error("That Layer is locked on this Sheet");
  }
  const at = requireViewportPoint(sheet, input.at, symbol.name);
  const size = paperSizeOf(symbol, sheet);
  const widthIn = requireSide(input.widthIn ?? size.widthIn, "width");
  const heightIn = requireSide(input.heightIn ?? size.heightIn, "height");
  const geom: SymbolGeom = {
    kind: "symbol",
    symbolId: symbol.id,
    name: symbol.name,
    category: symbol.category,
    set: symbol.set,
    w: symbol.w,
    h: symbol.h,
    ...frame(at, widthIn, heightIn, input.rotationDeg ?? 0, false),
    parts: symbol.parts,
  };
  const shape: Shape = {
    id: input.id ?? crypto.randomUUID(),
    layerId,
    stroke: defaultStroke({ weightIn: SYMBOL_STROKE_IN, color: SYMBOL_INK }),
    geom,
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function editSymbolOn(sheet: Sheet, input: { shapeId: string; patch: SymbolPatch }): Sheet {
  const found = sheet.shapes.find((shape) => shape.id === input.shapeId);
  if (!found || found.geom.kind !== "symbol") {
    throw new Error("That symbol is not on this Sheet");
  }
  if (isLayerLocked(sheet.layerStates, found.layerId)) {
    throw new Error("That Layer is locked on this Sheet");
  }
  const geom = found.geom;
  const patch = input.patch;
  const size = symbolSize(geom);
  const at = patch.at ? requireViewportPoint(sheet, patch.at, geom.name) : geom.at;
  const widthIn = patch.widthIn === undefined ? size.widthIn : requireSide(patch.widthIn, "width");
  const heightIn = patch.heightIn === undefined ? size.heightIn : requireSide(patch.heightIn, "height");
  if (patch.rotationDeg !== undefined && !Number.isFinite(patch.rotationDeg)) {
    throw new Error("Type an angle in degrees");
  }
  let deg = patch.rotationDeg ?? symbolRotation(geom);
  deg += patch.turnDeg ?? 0;
  let flipped = symbolFlipped(geom);
  if (patch.flip === "v") {
    flipped = !flipped;
  } else if (patch.flip === "h") {
    // A left-right mirror is an up-down mirror turned half way round.
    flipped = !flipped;
    deg += 180;
  }
  const next: SymbolGeom = { ...geom, ...frame(at, widthIn, heightIn, deg, flipped) };
  const layerId = patch.layerId ?? found.layerId;
  if (patch.layerId && isLayerLocked(sheet.layerStates, patch.layerId)) {
    throw new Error("That Layer is locked on this Sheet");
  }
  return { ...sheet, shapes: sheet.shapes.map((shape) => (shape.id === found.id ? { ...shape, layerId, geom: next } : shape)) };
}
