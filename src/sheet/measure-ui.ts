import { polygonCentroid } from "../document/dimension-format.ts";
import { boldWidthIn, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PT } from "../document/print-text.ts";
import type { Point } from "../document/geom.ts";
import { isLayerHidden } from "../document/layers.ts";
import type { PlotAction } from "../document/model.ts";
import { cloudOutline } from "../document/cloud.ts";
import { geomContainsPoint, rectCorners, type Shape } from "../document/shapes.ts";
import type { Sheet } from "../document/sheet.ts";
import { annotate, annotateModes } from "./annotate-state.ts";
import { measureReadout } from "./annotate-overlay.ts";

/**
 * Measure, Rayon's Distance and Area: clicks give a running total, or a click
 * inside a closed Shape (or a traced outline) gives its area. Nothing is saved
 * unless he presses Keep as text, which drops a Text box with the number.
 */

/** The outline of a closed Shape, as points. Null for kinds with no inside. */
export function closedOutline(shape: Shape): Point[] | null {
  const geom = shape.geom;
  if (geom.kind === "rectangle") {
    return rectCorners(geom.a, geom.b);
  }
  if (geom.kind === "polyline" && geom.closed) {
    return [...geom.points];
  }
  if (geom.kind === "cloud") {
    return cloudOutline(geom.a, geom.b, geom.points);
  }
  if (geom.kind === "circle") {
    return Array.from({ length: 96 }, (_, i) => {
      const t = (i / 96) * Math.PI * 2;
      return { xIn: geom.cx + Math.cos(t) * geom.r, yIn: geom.cy + Math.sin(t) * geom.r };
    });
  }
  return null;
}

/** The top closed Shape under a point, the one he sees on top. */
export function closedShapeAt(sheet: Sheet, point: Point): Point[] | null {
  for (let i = sheet.shapes.length - 1; i >= 0; i -= 1) {
    const shape = sheet.shapes[i]!;
    if (isLayerHidden(sheet.layerStates, shape.layerId) || shape.geom.kind === "dimension") {
      continue;
    }
    const outline = closedOutline(shape);
    if (outline && geomContainsPoint(shape.geom, point)) {
      return outline;
    }
  }
  return null;
}

/** One click in Measure. `closeTolIn` is how near the first point counts as closing. */
export function measureClick(sheet: Sheet, point: Point, closeTolIn: number): void {
  if (annotate.done) {
    annotate.done = null;
    annotate.points = [];
  }
  if (annotateModes.measure === "area") {
    if (annotate.points.length === 0) {
      const outline = closedShapeAt(sheet, point);
      if (outline) {
        annotate.done = { kind: "area", points: outline };
        return;
      }
    }
    const first = annotate.points[0];
    if (first && annotate.points.length >= 3 && Math.hypot(first.xIn - point.xIn, first.yIn - point.yIn) <= closeTolIn) {
      annotate.done = { kind: "area", points: annotate.points };
      annotate.points = [];
      return;
    }
  }
  const last = annotate.points[annotate.points.length - 1];
  if (last && Math.hypot(last.xIn - point.xIn, last.yIn - point.yIn) < 1e-4) {
    return;
  }
  annotate.points = [...annotate.points, point];
}

/** Enter or Done: close what is running. True when there was something to finish. */
export function finishMeasure(): boolean {
  const need = annotateModes.measure === "area" ? 3 : 2;
  if (annotate.points.length >= need) {
    annotate.done = { kind: annotateModes.measure, points: annotate.points };
    annotate.points = [];
    return true;
  }
  return false;
}

/** Backspace: take the last point back. */
export function undoMeasurePoint(): boolean {
  if (annotate.done || annotate.points.length === 0) {
    return false;
  }
  annotate.points = annotate.points.slice(0, -1);
  return true;
}

/** The Text box Keep as text drops: the number, beside the run's end or in the area's middle. */
export function keepMeasureAction(sheet: Sheet): PlotAction | null {
  const read = measureReadout(sheet);
  if (!annotate.done || !read) {
    return null;
  }
  const text = read.area ? `Area ${read.text}` : read.text.replace(/^Total /, "");
  // Wide enough for one line of the Text box's own bold face, with room for the screen font's wider cut.
  const widthIn = Math.max(0.6, boldWidthIn(text, SHAPE_TEXT_PT) * 1.15 + SHAPE_TEXT_PAD_X_IN * 2 + 0.12);
  const heightIn = 0.35;
  const anchor = read.area ? polygonCentroid(read.points) : read.points[read.points.length - 1]!;
  const origin = read.area
    ? { xIn: anchor.xIn - widthIn / 2, yIn: anchor.yIn - heightIn / 2 }
    : { xIn: anchor.xIn + 0.08, yIn: anchor.yIn - heightIn - 0.08 };
  return { type: "drawText", sheetId: sheet.id, origin, widthIn, heightIn, text };
}
