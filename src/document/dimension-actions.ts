import {
  cleanDimensionWords,
  DEFAULT_DIMENSION_OFFSET_IN,
  DEFAULT_DIMENSION_STYLE,
  DIMENSION_WEIGHT_IN,
  isDimensionEnds,
  isDimensionMeasure,
  type DimensionGeom,
  type DimensionMeasure,
  type DimensionLink,
  type DimensionStyle,
} from "./dimension.ts";
import { distance, requireFinite, requirePoint, type Point } from "./geom.ts";
import { isLayerLocked, LAYER_DIMENSIONS } from "./layers.ts";
import { viewportBoxInches, type Sheet, offCanvas } from "./sheet.ts";
import { defaultStroke, type Shape } from "./shapes.ts";

/**
 * The three edits a Dimension takes. Each one is a single undo step: placing
 * one, restyling some, and letting one go of what it is tied to.
 */
export type DimensionAction =
  | {
      readonly type: "drawDimension";
      readonly sheetId: string;
      /** The new Shape's id, so the command that placed it can pick it. Fresh when missing. */
      readonly id?: string;
      readonly a: Point;
      readonly b: Point;
      readonly angleRad: number | null;
      readonly offsetIn?: number;
      readonly aLink?: DimensionLink | null;
      readonly bLink?: DimensionLink | null;
      readonly style?: Partial<DimensionStyle>;
      /** An angle, radius or diameter instead of a length (DimensionGeom). */
      readonly measure?: DimensionMeasure;
      readonly vertex?: Point;
      readonly at?: Point;
    }
  | {
      readonly type: "setDimensionStyle";
      readonly sheetId: string;
      readonly shapeIds: readonly string[];
      /** `words`: the text override; an empty string clears it back to the length alone. */
      readonly style: Partial<DimensionStyle> & { readonly offsetIn?: number; readonly words?: string; readonly roundDeg?: number };
    }
  | { readonly type: "unlinkDimension"; readonly sheetId: string; readonly shapeId: string };

export const DIMENSION_ACTION_TYPES: readonly DimensionAction["type"][] = ["drawDimension", "setDimensionStyle", "unlinkDimension"];

export function isDimensionAction(action: { readonly type: string }): action is DimensionAction {
  return (DIMENSION_ACTION_TYPES as readonly string[]).includes(action.type);
}

function refuseLocked(sheet: Sheet): void {
  if (isLayerLocked(sheet.layerStates, LAYER_DIMENSIONS)) {
    throw new Error("The Dimensions Layer is locked on this Page. Unlock it in Layers first.");
  }
}

function cleanStyle(style: Partial<DimensionStyle> | undefined, base: DimensionStyle): DimensionStyle {
  const textPt = typeof style?.textPt === "number" && style.textPt >= 2 && style.textPt <= 72 ? style.textPt : base.textPt;
  const roundIn = typeof style?.roundIn === "number" && style.roundIn > 0 && style.roundIn <= 12 ? style.roundIn : base.roundIn;
  return { textPt, roundIn, ends: isDimensionEnds(style?.ends) ? style.ends : base.ends };
}

function inView(sheet: Sheet, point: Point, label: string): Point {
  const checked = requirePoint(point, label);
  if (offCanvas(sheet, checked.xIn, checked.yIn)) {
    throw new Error("Place a Dimension inside the Viewport");
  }
  return checked;
}

/** The angle or radial parts of a new Dimension, checked. A length has none. */
function measureOf(sheet: Sheet, input: Extract<DimensionAction, { type: "drawDimension" }>, a: Point, b: Point): Partial<DimensionGeom> {
  if (input.measure === undefined) {
    return {};
  }
  if (!isDimensionMeasure(input.measure)) {
    throw new Error("Plot does not know that kind of Dimension");
  }
  const at = inView(sheet, input.at as Point, "Dimension place");
  if (input.measure !== "angle") {
    return { measure: input.measure, at };
  }
  const vertex = requirePoint(input.vertex, "Dimension corner");
  if (distance(vertex, a) < 1e-4 || distance(vertex, b) < 1e-4) {
    throw new Error("An angle needs two sides that leave its corner");
  }
  return { measure: "angle", vertex, at };
}

export function drawDimensionOn(sheet: Sheet, input: Extract<DimensionAction, { type: "drawDimension" }>): Sheet {
  refuseLocked(sheet);
  const a = inView(sheet, input.a, "Dimension start");
  const b = inView(sheet, input.b, "Dimension end");
  if (distance(a, b) < 0.01) {
    throw new Error("A Dimension needs two different points");
  }
  const geom: DimensionGeom = {
    ...measureOf(sheet, input, a, b),
    kind: "dimension",
    a,
    b,
    angleRad: input.angleRad === null ? null : requireFinite(input.angleRad, "Dimension angle"),
    offsetIn: requireFinite(input.offsetIn ?? DEFAULT_DIMENSION_OFFSET_IN, "Dimension offset"),
    ...cleanStyle(input.style, DEFAULT_DIMENSION_STYLE),
    aLink: input.aLink ?? null,
    bLink: input.bLink ?? null,
  };
  const id = typeof input.id === "string" && input.id ? input.id : crypto.randomUUID();
  if (sheet.shapes.some((item) => item.id === id)) {
    throw new Error("That Dimension is already on this Page");
  }
  const shape: Shape = {
    id,
    layerId: LAYER_DIMENSIONS,
    stroke: defaultStroke({ weightIn: DIMENSION_WEIGHT_IN }),
    geom,
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

export function setDimensionStyleOn(sheet: Sheet, input: Extract<DimensionAction, { type: "setDimensionStyle" }>): Sheet {
  refuseLocked(sheet);
  const ids = new Set(input.shapeIds);
  let found = false;
  const shapes = sheet.shapes.map((shape) => {
    if (!ids.has(shape.id) || shape.geom.kind !== "dimension") {
      return shape;
    }
    found = true;
    const offsetIn = input.style.offsetIn === undefined ? shape.geom.offsetIn : requireFinite(input.style.offsetIn, "Dimension offset");
    const { words: was, ...rest } = shape.geom;
    const words = input.style.words === undefined ? was : cleanDimensionWords(input.style.words);
    const step = input.style.roundDeg;
    const roundDeg = typeof step === "number" && step > 0 && step <= 15 ? { roundDeg: step } : {};
    return { ...shape, geom: { ...rest, ...cleanStyle(input.style, shape.geom), offsetIn, ...(words ? { words } : {}), ...roundDeg } };
  });
  if (!found) {
    throw new Error("That Dimension is not on this Page");
  }
  return { ...sheet, shapes };
}

export function unlinkDimensionOn(sheet: Sheet, shapeId: string): Sheet {
  refuseLocked(sheet);
  const shape = sheet.shapes.find((item) => item.id === shapeId);
  if (!shape || shape.geom.kind !== "dimension") {
    throw new Error("That Dimension is not on this Page");
  }
  const geom = { ...shape.geom, aLink: null, bLink: null };
  return { ...sheet, shapes: sheet.shapes.map((item) => (item.id === shapeId ? { ...item, geom } : item)) };
}

export function applyDimensionAction(sheet: Sheet, action: DimensionAction): Sheet {
  if (action.type === "drawDimension") {
    return drawDimensionOn(sheet, action);
  }
  if (action.type === "setDimensionStyle") {
    return setDimensionStyleOn(sheet, action);
  }
  return unlinkDimensionOn(sheet, action.shapeId);
}
