import { ellipseRing, isEllipse } from "../document/ellipse.ts";
import { polygonCentroid } from "../document/dimension-format.ts";
import { polylinePath } from "../document/polyline-arcs.ts";
import { boldWidthIn, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PT } from "../document/print-text.ts";
import type { Point } from "../document/geom.ts";
import { isLayerHidden } from "../document/layers.ts";
import type { PlotAction } from "../document/model.ts";
import { cloudOutline } from "../document/cloud.ts";
import { geomContainsPoint, rectCorners, type Shape } from "../document/shapes.ts";
import type { Sheet } from "../document/sheet.ts";
import { annotate, annotateModes } from "./annotate-state.ts";
import { measureReadout } from "./annotate-overlay.ts";
import { angleBetweenLines } from "../document/measure-geom.ts";
import { geometryForSnap, lineUnder, type SnapHit } from "../document/snap.ts";
import { lineAt } from "./measure-lines.ts";
import { frameReadsPlan } from "../document/measure-frame.ts";

/**
 * Measure, Rayon's Distance and Area plus AutoCAD MEASUREGEOM's Angle and
 * Quick: clicks give a running total, a click inside a closed Shape (or a
 * traced outline) gives its area and adds it to or takes it from the Area
 * total, three points or two lines give an angle, and Quick reads the gaps
 * round the pointer with no click at all. Nothing is saved unless he presses
 * Keep as text, which drops a Text box with the number.
 */

/** The outline of a closed Shape, as points. Null for kinds with no inside. */
export function closedOutline(shape: Shape): Point[] | null {
  const geom = shape.geom;
  if (geom.kind === "rectangle") {
    return rectCorners(geom.a, geom.b);
  }
  if (geom.kind === "polyline" && geom.closed) {
    return polylinePath(geom);
  }
  if (geom.kind === "cloud") {
    return cloudOutline(geom.a, geom.b, geom.points, shape.stroke.bumpIn);
  }
  if (isEllipse(geom)) {
    return ellipseRing(geom);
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

/** Where the click went and what it snapped to, for Angle's choice between a corner and a line. */
export type MeasurePick = { snap: SnapHit | null; apertureIn: number; /** The pointer itself, before any snap. */ raw?: Point };

/** A snap that names a spot (an end, a middle, a crossing), not a place somewhere along a line. */
function spotSnap(snap: SnapHit | null): boolean {
  return snap !== null && snap.kind !== "nearest" && snap.kind !== "perpendicular" && snap.kind !== "extension" && snap.kind !== "parallel";
}

/**
 * The line a fresh Angle click would take, or null when it would set the corner instead.
 * A floor plan has an end or a crossing in reach almost everywhere, so a press right on a line set a
 * corner at a spot beside it (KAL-972): a spot takes the press only when the pointer is on it. On one
 * of his own lines only its end does: every plan line that crosses it makes a spot too, and two picked lines give the
 * same angle as their crossing.
 */
export function angleLineAt(sheet: Sheet, point: Point, pick: MeasurePick) {
  if (!frameReadsPlan(annotate.frame)) return null;
  if (!spotSnap(pick.snap)) return lineAt(sheet, point, pick.apertureIn);
  const { raw } = pick;
  if (!raw) return null;
  const near = (spot: Point): boolean => Math.hypot(raw.xIn - spot.xIn, raw.yIn - spot.yIn) <= pick.apertureIn * 0.4;
  const own = lineUnder(geometryForSnap({ sheet, devices: [] }).straight, raw, pick.apertureIn * 0.25);
  if (own) return near(own.a) || near(own.b) ? null : own;
  return near(pick.snap!.point) ? null : lineAt(sheet, raw, pick.apertureIn * 0.25);
}

function closeArea(points: Point[]): void {
  annotate.pieces = [...annotate.pieces, { points, sign: annotateModes.areaSign === "subtract" ? -1 : 1 }];
  annotate.done = { kind: "area", points };
  annotate.points = [];
}

/** The whole way round: the first point comes again at the end, so the run counts the closing side. */
function closePerimeter(points: Point[]): void {
  const first = points[0]!;
  const last = points[points.length - 1]!;
  annotate.done = { kind: "perimeter", points: Math.hypot(first.xIn - last.xIn, first.yIn - last.yIn) < 1e-6 ? points : [...points, first] };
  annotate.points = [];
}

function angleClick(sheet: Sheet, point: Point, pick: MeasurePick): void {
  if (annotate.done) {
    annotate.done = null;
    annotate.points = [];
  }
  if (annotate.line) {
    const seg = lineAt(sheet, pick.raw ?? point, pick.apertureIn);
    if (!seg) {
      annotate.note = "Click a line, or press Esc to start again";
      return;
    }
    const got = angleBetweenLines(annotate.line.seg, annotate.line.pick, seg, pick.raw ?? point);
    if (!got) {
      annotate.note = "Those lines are parallel. Click another line";
      return;
    }
    annotate.done = { kind: "angle", points: [got.vertex, got.a, got.b] };
    annotate.line = null;
    annotate.hoverLine = null;
    return;
  }
  if (annotate.points.length === 0) {
    const seg = angleLineAt(sheet, point, pick);
    if (seg) {
      annotate.line = { seg, pick: pick.raw ?? point };
      annotate.hoverLine = null;
      return;
    }
  }
  const last = annotate.points[annotate.points.length - 1];
  if (last && Math.hypot(last.xIn - point.xIn, last.yIn - point.yIn) < 1e-4) {
    return;
  }
  const next = [...annotate.points, point];
  if (next.length === 3) {
    annotate.done = { kind: "angle", points: next };
    annotate.points = [];
    return;
  }
  annotate.points = next;
}

/** One click in Measure. `closeTolIn` is how near the first point counts as closing. */
export function measureClick(sheet: Sheet, point: Point, closeTolIn: number, pick: MeasurePick = { snap: null, apertureIn: closeTolIn }): void {
  annotate.note = null;
  const mode = annotateModes.measure;
  if (mode === "quick") {
    return;
  }
  if (mode === "angle") {
    angleClick(sheet, point, pick);
    return;
  }
  if (annotate.done) {
    annotate.done = null;
    annotate.points = [];
  }
  if (mode === "area" || mode === "perimeter") {
    const close = mode === "area" ? closeArea : closePerimeter;
    if (annotate.points.length === 0) {
      // On the bare paper the point is paper inches, so no plan Shape is under it.
      const outline = frameReadsPlan(annotate.frame) ? closedShapeAt(sheet, point) : null;
      if (outline) {
        close(outline);
        return;
      }
    }
    const first = annotate.points[0];
    if (first && annotate.points.length >= 3 && Math.hypot(first.xIn - point.xIn, first.yIn - point.yIn) <= closeTolIn) {
      close(annotate.points);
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
  const mode = annotateModes.measure;
  if (mode === "area" && annotate.points.length >= 3) {
    closeArea(annotate.points);
    return true;
  }
  if (mode === "perimeter" && annotate.points.length >= 3) {
    closePerimeter(annotate.points);
    return true;
  }
  if (mode === "distance" && annotate.points.length >= 2) {
    annotate.done = { kind: "distance", points: annotate.points };
    annotate.points = [];
    return true;
  }
  return false;
}

/** Backspace: take the last point back. */
export function undoMeasurePoint(): boolean {
  annotate.note = null;
  if (annotate.line) {
    annotate.line = null;
    return true;
  }
  if (annotateModes.measure === "area" && annotate.points.length === 0 && annotate.pieces.length > 0) {
    // In an Area run, Backspace takes the last piece off the total.
    annotate.pieces = annotate.pieces.slice(0, -1);
    annotate.done = null;
    return true;
  }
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
  const text = read.angle ? read.text : annotate.done.kind === "perimeter" ? `Perimeter ${read.text}` : read.area ? `Area ${read.text.replace(/^Total /, "").replace(/ · .*$/, "")}` : read.text.replace(/^Total /, "");
  // Wide enough for one line of the Text box's own bold face, with room for the screen font's wider cut.
  const widthIn = Math.max(0.6, boldWidthIn(text, SHAPE_TEXT_PT) * 1.15 + SHAPE_TEXT_PAD_X_IN * 2 + 0.12);
  const heightIn = 0.35;
  const anchor = read.area ? polygonCentroid(read.points) : read.angle ? read.points[0]! : read.points[read.points.length - 1]!;
  const origin = read.area
    ? { xIn: anchor.xIn - widthIn / 2, yIn: anchor.yIn - heightIn / 2 }
    : { xIn: anchor.xIn + 0.08, yIn: anchor.yIn - heightIn - 0.08 };
  return { type: "drawText", sheetId: sheet.id, origin, widthIn, heightIn, text };
}
