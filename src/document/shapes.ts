import { LAYER_SHAPES } from "./layers.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

export const TEST_SHAPE_IN = 0.4;
export const MIN_SHAPE_IN = 0.08;
export const MAX_SHAPE_IN = 48;

export type Shape = {
  readonly id: string;
  readonly layerId: string;
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
};

export type Box = {
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
};

export function shapeBox(shape: Shape): Box {
  return { xIn: shape.xIn, yIn: shape.yIn, widthIn: shape.widthIn, heightIn: shape.heightIn };
}

export function deviceBox(placement: {
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
}): Box {
  return {
    xIn: placement.xIn - placement.widthIn / 2,
    yIn: placement.yIn - placement.heightIn / 2,
    widthIn: placement.widthIn,
    heightIn: placement.heightIn,
  };
}

export function markerBox(marker: { readonly xIn: number; readonly yIn: number }): Box {
  const size = 0.35;
  return { xIn: marker.xIn - size / 2, yIn: marker.yIn - size / 2, widthIn: size, heightIn: size };
}

export function boxContains(box: Box, xIn: number, yIn: number): boolean {
  return xIn >= box.xIn && yIn >= box.yIn && xIn <= box.xIn + box.widthIn && yIn <= box.yIn + box.heightIn;
}

export function boxFullyInside(inner: Box, outer: Box): boolean {
  return (
    inner.xIn >= outer.xIn &&
    inner.yIn >= outer.yIn &&
    inner.xIn + inner.widthIn <= outer.xIn + outer.widthIn &&
    inner.yIn + inner.heightIn <= outer.yIn + outer.heightIn
  );
}

export function boxesOverlap(a: Box, b: Box): boolean {
  return (
    a.xIn < b.xIn + b.widthIn &&
    a.xIn + a.widthIn > b.xIn &&
    a.yIn < b.yIn + b.heightIn &&
    a.yIn + a.heightIn > b.yIn
  );
}

export function normalizeBox(x0: number, y0: number, x1: number, y1: number): Box {
  const xIn = Math.min(x0, x1);
  const yIn = Math.min(y0, y1);
  return { xIn, yIn, widthIn: Math.abs(x1 - x0), heightIn: Math.abs(y1 - y0) };
}

export function requireSize(widthIn: number, heightIn: number, label: string): { widthIn: number; heightIn: number } {
  if (typeof widthIn !== "number" || !Number.isFinite(widthIn) || typeof heightIn !== "number" || !Number.isFinite(heightIn)) {
    throw new Error(`${label} size is invalid`);
  }
  if (widthIn <= 0 || heightIn <= 0) {
    throw new Error(`${label} size must be greater than zero`);
  }
  if (widthIn < MIN_SHAPE_IN || heightIn < MIN_SHAPE_IN) {
    throw new Error(`${label} is too small`);
  }
  if (widthIn > MAX_SHAPE_IN || heightIn > MAX_SHAPE_IN) {
    throw new Error(`${label} is too large`);
  }
  return { widthIn, heightIn };
}

export function requireViewportDrop(sheet: Sheet, xIn: number, yIn: number, label: string): { xIn: number; yIn: number } {
  if (typeof xIn !== "number" || !Number.isFinite(xIn) || typeof yIn !== "number" || !Number.isFinite(yIn)) {
    throw new Error(`Drop the ${label} in the Viewport`);
  }
  const box = viewportBoxInches(sheet);
  if (xIn < 0 || yIn < 0 || xIn > box.w || yIn > box.h) {
    throw new Error(`Drop the ${label} in the Viewport`);
  }
  return { xIn, yIn };
}

export function dropTestShapeOn(sheet: Sheet, xIn: number, yIn: number): Sheet {
  const point = requireViewportDrop(sheet, xIn, yIn, "Shape");
  const shape: Shape = {
    id: crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    xIn: point.xIn - TEST_SHAPE_IN / 2,
    yIn: point.yIn - TEST_SHAPE_IN / 2,
    widthIn: TEST_SHAPE_IN,
    heightIn: TEST_SHAPE_IN,
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function deleteShapeOn(sheet: Sheet, shapeId: string): Sheet {
  if (!sheet.shapes.some((shape) => shape.id === shapeId)) {
    throw new Error("That Shape is not on this Sheet");
  }
  return { ...sheet, shapes: sheet.shapes.filter((shape) => shape.id !== shapeId) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseShape(value: unknown): Shape {
  if (!isRecord(value) || typeof value.id !== "string") {
    throw new Error("PLT Shape is invalid");
  }
  const xIn = value.xIn;
  const yIn = value.yIn;
  const widthIn = value.widthIn;
  const heightIn = value.heightIn;
  if (
    typeof xIn !== "number" ||
    !Number.isFinite(xIn) ||
    typeof yIn !== "number" ||
    !Number.isFinite(yIn) ||
    typeof widthIn !== "number" ||
    !Number.isFinite(widthIn) ||
    widthIn <= 0 ||
    typeof heightIn !== "number" ||
    !Number.isFinite(heightIn) ||
    heightIn <= 0
  ) {
    throw new Error("PLT Shape is invalid");
  }
  return {
    id: value.id,
    layerId: typeof value.layerId === "string" ? value.layerId : LAYER_SHAPES,
    xIn,
    yIn,
    widthIn,
    heightIn,
  };
}

export function parseShapes(value: unknown): Shape[] {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error("PLT Shapes are invalid");
  }
  return value.map(parseShape);
}
