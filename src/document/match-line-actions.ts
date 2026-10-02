import { distance, MIN_SEGMENT_IN, type Point } from "./geom.ts";
import { isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import { MATCH_LINE_COLOR, MATCH_LINE_DASH, MATCH_LINE_WEIGHT_IN } from "./match-lines.ts";
import { defaultStroke, requireViewportPoint, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Draw a match line and point it at a Sheet: the two edits behind the Match
 * line tool and its panel. Each is one undo step for the caller.
 */

function refuseLocked(sheet: Sheet): void {
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) {
    throw new Error("The Shapes Layer is locked on this Sheet. Unlock it in Layers to draw.");
  }
}

/** A match line from a to b, heavy and dashed, pointed at `targetSheetId` when he gave one. */
export function drawMatchLineOn(sheet: Sheet, input: { a: Point; b: Point; targetSheetId?: string | null; id?: string }): Sheet {
  refuseLocked(sheet);
  const a = requireViewportPoint(sheet, input.a, "Match line");
  const b = requireViewportPoint(sheet, input.b, "Match line");
  if (distance(a, b) < MIN_SEGMENT_IN) {
    throw new Error("A match line needs two different points");
  }
  const target = input.targetSheetId && input.targetSheetId !== sheet.id ? input.targetSheetId : null;
  const shape: Shape = {
    id: input.id ?? crypto.randomUUID(),
    layerId: LAYER_SHAPES,
    stroke: defaultStroke({ weightIn: MATCH_LINE_WEIGHT_IN, dash: [...MATCH_LINE_DASH], color: MATCH_LINE_COLOR }),
    geom: { kind: "matchline", a, b, targetSheetId: target },
  };
  return { ...sheet, shapes: [...sheet.shapes, shape] };
}

/** Point a match line at another Sheet, or at none (null). */
export function setMatchLineTargetOn(sheet: Sheet, shapeId: string, targetSheetId: string | null): Sheet {
  refuseLocked(sheet);
  const found = sheet.shapes.find((shape) => shape.id === shapeId);
  if (found?.geom.kind !== "matchline") {
    throw new Error("That match line is not on this Sheet");
  }
  if (targetSheetId === sheet.id) {
    throw new Error("Pick another Sheet. A match line points to the Sheet that carries on.");
  }
  const target = targetSheetId && targetSheetId.trim() ? targetSheetId.trim() : null;
  return {
    ...sheet,
    shapes: sheet.shapes.map((shape) => (shape.id === shapeId && shape.geom.kind === "matchline" ? { ...shape, geom: { ...shape.geom, targetSheetId: target } } : shape)),
  };
}

/**
 * The Sheet a new match line points at: the next floor plan Sheet after this
 * one, else the one before, else none. Most match lines name a neighbor.
 */
export function defaultMatchTarget(sheets: readonly Pick<Sheet, "id" | "kind">[], sheetId: string): string | null {
  const plans = sheets.filter((sheet) => sheet.kind === "plan");
  const at = plans.findIndex((sheet) => sheet.id === sheetId);
  if (at < 0) return plans.find((sheet) => sheet.id !== sheetId)?.id ?? null;
  return plans[at + 1]?.id ?? plans[at - 1]?.id ?? null;
}
