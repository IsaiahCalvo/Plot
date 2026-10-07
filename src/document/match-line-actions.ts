import { distance, distanceToSegment, MIN_SEGMENT_IN, type Point } from "./geom.ts";
import { isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import { MATCH_LINE_COLOR, MATCH_LINE_DASH, MATCH_LINE_WEIGHT_IN } from "./match-lines.ts";
import { defaultStroke, requireViewportPoint, type Shape } from "./shapes.ts";
import { drawingNumber, viewportBoxInches, type Sheet } from "./sheet.ts";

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
  // Drawing the line back on the other Sheet, where Plot already put its partner, stacked two lines (bughunt 13).
  const NEAR_IN = 0.25;
  const twin = target && sheet.shapes.find((item) => item.geom.kind === "matchline" && item.geom.targetSheetId === target
    && distanceToSegment(a, item.geom.a, item.geom.b) <= NEAR_IN && distanceToSegment(b, item.geom.a, item.geom.b) <= NEAR_IN);
  if (twin) throw new Error(`This Sheet already has that match line to ${drawingNumber(target)}.`);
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

/** The part of a to b inside a w x h box (Liang-Barsky), or null when it misses the box. */
function clipToBox(a: Point, b: Point, w: number, h: number): [Point, Point] | null {
  let t0 = 0;
  let t1 = 1;
  const dx = b.xIn - a.xIn;
  const dy = b.yIn - a.yIn;
  for (const [p, q] of [[-dx, a.xIn], [dx, w - a.xIn], [-dy, a.yIn], [dy, h - a.yIn]] as const) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r);
    else t1 = Math.min(t1, r);
    if (t0 > t1) return null;
  }
  const at = (t: number): Point => ({ xIn: a.xIn + t * dx, yIn: a.yIn + t * dy });
  return [at(t0), at(t1)];
}

/**
 * The partner on the Sheet a match line points to (Isaiah, 2026-10-02): the
 * same cut, pointing back. Plot can place it only when both Sheets show the
 * same page of the same plan: the line maps through the two Underlays. It is
 * left alone when the target already has a match line pointing back, when
 * the Sheets show different plans, or when the cut falls outside the target's
 * Viewport. Returns the target Sheet, changed or not.
 */
export function withMatchLinePartner(from: Sheet, shape: Shape, target: Sheet): Sheet {
  if (shape.geom.kind !== "matchline" || shape.geom.targetSheetId !== target.id) return target;
  if (target.shapes.some((item) => item.geom.kind === "matchline" && item.geom.targetSheetId === from.id)) return target;
  if (isLayerLocked(target.layerStates, LAYER_SHAPES)) return target;
  const mine = from.viewport.underlay;
  const theirs = target.viewport.underlay;
  if (!mine || !theirs || mine.source.bytesBase64 !== theirs.source.bytesBase64 || mine.source.page !== theirs.source.page) return target;
  const map = (p: Point): Point => ({
    xIn: theirs.placement.xIn + ((p.xIn - mine.placement.xIn) / mine.placement.widthIn) * theirs.placement.widthIn,
    yIn: theirs.placement.yIn + ((p.yIn - mine.placement.yIn) / mine.placement.heightIn) * theirs.placement.heightIn,
  });
  const box = viewportBoxInches(target);
  const cut = clipToBox(map(shape.geom.a), map(shape.geom.b), box.w, box.h);
  if (!cut || distance(cut[0], cut[1]) < MIN_SEGMENT_IN) return target;
  return drawMatchLineOn(target, { a: cut[0], b: cut[1], targetSheetId: from.id, id: `${shape.id}-partner` });
}
