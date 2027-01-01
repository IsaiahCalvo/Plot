import { isShapeLocked } from "./mark-facts.ts";
import { canCloud, CLOUD_REFUSAL, drawsCloud, isWords, takesCloudStyle } from "./cloud-border.ts";
import { withCloudBump } from "./cloud-bump.ts";
import { canFill, cleanFillStyle, fillDefaults, fillOf, requireHex, requireOpacity, type FillStyle, type FillStyleInput } from "./fill-style.ts";
import { endsOf, withEnds, type LineEnds } from "./line-ends.ts";
import { withCalloutHead, type CalloutHead } from "./callout-head.ts";
import { takesPenType, withPenType, type PenType } from "./pen-type.ts";
import { borderedGeom, textBordered } from "./text-background.ts";
import { textGeomWithLook, type TextLook } from "./text-look.ts";
import { isLayerLocked } from "./layers.ts";
import { polylineCurved, withPolylineCurve } from "./polyline-curve.ts";
import { byLayerAfterEdit, type ByLayerEdit } from "./layer-style.ts";
import { defaultStroke, type Shape, type StrokeStyle } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * One Style change on many Shapes at once, one undo step: the Fill on every
 * picked Shape that has an inside, and the outline's color, weight and dash
 * on every picked Shape. A Wall keeps its old `geom.fill` word in step, so
 * the wall code that reads it (rooms, the Fill row) still agrees.
 */
export type ShapeStyleEdit = {
  readonly fill?: FillStyleInput;
  /** Cloud is a line style, as in Survey: a Rectangle, an Ellipse or a closed shape takes it (cloud-border.ts). */
  readonly border?: "cloud" | "line";
  /** What a Line or Arrow has at its ends (line-ends.ts). */
  readonly ends?: Partial<LineEnds>;
  /** How a Text box or Callout sets its words. */
  readonly text?: Pick<TextLook, "weight" | "align" | "valign" | "italic" | "underline" | "strike" | "ink">;
  /** What a Callout's arrows have at the tip (callout-head.ts). */
  readonly head?: CalloutHead;
  /** How a Pen stroke's width runs (pen-type.ts). */
  readonly pen?: PenType;
  /** A Polyline bends through its corners, or runs straight between them (polyline-curve.ts). */
  readonly curve?: boolean;
  readonly stroke?: { readonly color?: string; readonly weightIn?: number; readonly dash?: readonly number[]; readonly opacity?: number; readonly letters?: string; readonly bumpIn?: number; readonly byLayer?: ByLayerEdit };
};

function withFill(shape: Shape, fill: FillStyle): Shape {
  const geom = shape.geom;
  if (geom.kind === "wall") {
    return { ...shape, fill, geom: { ...geom, fill: fill.kind } };
  }
  if (geom.kind === "polyline" && geom.fill) {
    const { fill: _old, ...rest } = geom;
    return { ...shape, fill, geom: rest };
  }
  return { ...shape, fill };
}

function withStroke(stroke: StrokeStyle, edit: NonNullable<ShapeStyleEdit["stroke"]>): StrokeStyle {
  const color = edit.color !== undefined ? requireHex(edit.color, "outline color") : stroke.color;
  const opacity = edit.opacity !== undefined ? requireOpacity(edit.opacity) : stroke.opacity;
  const { opacity: _old, letters: oldLetters, ...rest } = stroke;
  const letters = edit.letters !== undefined ? edit.letters : oldLetters;
  return defaultStroke({ ...rest, ...(edit.weightIn !== undefined ? { weightIn: edit.weightIn } : {}), ...(edit.dash ? { dash: [...edit.dash] } : {}), ...(edit.bumpIn !== undefined ? { bumpIn: edit.bumpIn } : {}), color, ...(opacity !== undefined ? { opacity } : {}), ...(letters ? { letters } : {}), byLayer: byLayerAfterEdit(stroke.byLayer, edit, edit.byLayer) });
}

function withBorder(shape: Shape, border: "cloud" | "line"): Shape {
  const { border: _old, ...rest } = shape;
  return border === "cloud" ? { ...rest, geom: borderedGeom(shape.geom), border, ...(drawsCloud(shape) ? {} : { stroke: defaultStroke(withCloudBump(shape.stroke)) }) } : rest;
}

export function withShapeStyle(sheet: Sheet, shapeIds: readonly string[], edit: ShapeStyleEdit): Sheet {
  const ids = new Set(shapeIds);
  const targets = sheet.shapes.filter((shape) => ids.has(shape.id));
  if (targets.length === 0) throw new Error("Pick an annotation to style.");
  if (!edit.fill && !edit.stroke && !edit.border && !edit.ends && !edit.text && !edit.head && !edit.pen && edit.curve === undefined) throw new Error("Say what to change: the fill or the outline.");
  if (targets.some((shape) => isShapeLocked(sheet, shape))) throw new Error("That annotation is on a locked Layer. Unlock it first.");
  if (edit.fill && !targets.some(canFill)) {
    throw new Error("Only a closed annotation takes a fill: a wall, rectangle, circle, cloud or polygon.");
  }
  if (edit.border === "cloud" && !targets.some(takesCloudStyle)) {
    throw new Error(CLOUD_REFUSAL);
  }
  if (edit.ends && !targets.some((shape) => endsOf(shape))) {
    throw new Error("Only a line or an arrow takes line ends.");
  }
  if (edit.head && !targets.some((shape) => shape.geom.kind === "callout")) {
    throw new Error("Only a Callout takes an arrowhead here.");
  }
  if (edit.pen && !targets.some(takesPenType)) {
    throw new Error("Only a Pen or Highlighter stroke takes a pen type.");
  }
  if (edit.curve !== undefined && !targets.some((shape) => polylineCurved(shape) !== null)) {
    throw new Error("Only an open Polyline with three or more points can bend.");
  }
  const changed = new Map<string, Shape>();
  for (const shape of targets) {
    let next = shape;
    if (edit.fill && canFill(shape)) next = withFill(next, cleanFillStyle(edit.fill, fillOf(shape), fillDefaults(shape)));
    if (edit.stroke) next = { ...next, stroke: withStroke(next.stroke, edit.stroke) };
    if (edit.border && canCloud(shape)) next = withBorder(next, edit.border);
    // A Cloud is drawn with bumps anyway: picking Cloud takes its dashes off.
    if (edit.border === "cloud" && shape.geom.kind === "cloud") next = { ...next, stroke: withStroke(next.stroke, { dash: [] }) };
    if (edit.ends) next = withEnds(next, edit.ends);
    if (edit.text && (next.geom.kind === "text" || next.geom.kind === "callout")) next = { ...next, geom: textGeomWithLook(next.geom, edit.text) };
    // With no border the outline's color is the words': a new one takes the place of a color set on the words alone.
    if (edit.stroke?.color !== undefined && next.geom.kind === "text" && next.geom.ink && !textBordered(next.geom)) next = { ...next, geom: textGeomWithLook(next.geom, { ink: null }) };
    if (edit.head && next.geom.kind === "callout") next = { ...next, geom: withCalloutHead(next.geom, edit.head) };
    if (edit.pen && takesPenType(next)) next = withPenType(next, edit.pen);
    if (edit.curve !== undefined) next = withPolylineCurve(next, edit.curve);
    changed.set(shape.id, next);
  }
  return { ...sheet, shapes: sheet.shapes.map((shape) => changed.get(shape.id) ?? shape) };
}

/** A shape just drawn takes the tool's cloud border, tagged with the current revision as a Cloud is. */
export function withNewShapesBorder(before: Sheet, after: Sheet, border: "cloud" | undefined, revision: string | undefined): Sheet {
  if (border !== "cloud" || after === before) return after;
  const old = new Set(before.shapes.map((shape) => shape.id));
  return { ...after, shapes: after.shapes.map((shape) => (!old.has(shape.id) && canCloud(shape) ? { ...withBorder(shape, "cloud"), ...(revision && !isWords(shape) ? { revision } : {}) } : shape)) };
}

/** A shape just drawn takes the tool's last Fill: every Shape in `after` that `before` lacks and that has an inside. */
export function withNewShapesFill(before: Sheet, after: Sheet, fill: FillStyle | undefined): Sheet {
  if (!fill || fill.kind === "none" || after === before) return after;
  const old = new Set(before.shapes.map((shape) => shape.id));
  const clean = cleanFillStyle(fill);
  return { ...after, shapes: after.shapes.map((shape) => (!old.has(shape.id) && canFill(shape) ? withFill(shape, clean) : shape)) };
}
