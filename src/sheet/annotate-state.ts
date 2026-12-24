import { DEFAULT_DIMENSION_STYLE, type DimensionGeom, type DimensionLink, type DimensionStyle } from "../document/dimension.ts";
import type { Point } from "../document/geom.ts";
import type { AreaPiece, Seg } from "../document/measure-geom.ts";
import { PLAN_FRAME, type MeasureFrame } from "../document/measure-frame.ts";
import type { SnapHit } from "../document/snap.ts";

/**
 * The state of the two annotate commands between pointer events: Dimension
 * and Measure. It lives here, not in the document, because nothing about a
 * half-placed Dimension or a running tape is saved. A repaint of `#app` keeps
 * it, so the command survives the full renders a commit causes.
 */

export type AnnotateTool = "dimension" | "measure";

export function isAnnotateTool(tool: string): tool is AnnotateTool {
  return tool === "dimension" || tool === "measure";
}

export type DimensionChain = "single" | "chained" | "baseline";
export type DimensionOrient = "aligned" | "linear";
/** What the next Dimension measures: a length, or AutoCAD's DIMANGULAR, DIMRADIUS, DIMDIAMETER. */
export type DimensionKind = "length" | "angle" | "radius" | "diameter";
export type MeasureMode = "distance" | "perimeter" | "area" | "angle" | "quick";
export type AreaSign = "add" | "subtract";

/** The choices he makes once and keeps: the mode card and the next Dimension's style. */
export const annotateModes: {
  chain: DimensionChain;
  orient: DimensionOrient;
  kind: DimensionKind;
  measure: MeasureMode;
  /** Area: whether the next closed outline adds to the running total or takes away from it. */
  areaSign: AreaSign;
  style: DimensionStyle;
} = {
  chain: "single",
  orient: "linear",
  kind: "length",
  measure: "distance",
  areaSign: "add",
  style: { ...DEFAULT_DIMENSION_STYLE },
};

export type DimensionStep = "start" | "end" | "place";

export type AnnotateSession = {
  sheetId: string | null;
  cursor: Point | null;
  snap: SnapHit | null;
  step: DimensionStep;
  a: Point | null;
  aLink: DimensionLink | null;
  b: Point | null;
  bLink: DimensionLink | null;
  /** What the cursor's snap would tie to, for a chain's live preview. */
  snapLink: DimensionLink | null;
  /** After the first Dimension of a chain: the held direction and a point on the shared line. */
  chainLine: { angleRad: number; through: Point } | null;
  /** The run's last placed Dimension, so a switch between Chained and Baseline goes on from it. */
  last: DimensionGeom | null;
  /** Measure: the picked points, and a finished outline or run he can keep. */
  points: Point[];
  done: { kind: "distance" | "perimeter" | "area" | "angle"; points: Point[] } | null;
  /** Area: the outlines measured so far in this run, each added or taken away. */
  pieces: AreaPiece[];
  /** Angle: the first line he clicked, and where on it. */
  line: { seg: Seg; pick: Point } | null;
  /** Angle: the line under the pointer while he looks for the second one. */
  hoverLine: Seg | null;
  /** A short word on the last click that did nothing, such as two parallel lines. */
  note: string | null;
  /** Angle dimension: the corner he set, or both lines he clicked. */
  vertex: Point | null;
  lines: { a: Seg; b: Seg } | null;
  /** Radius or diameter: the Circle or Arc he clicked, and the one under the pointer. */
  ring: Ring | null;
  hoverRing: Ring | null;
  /** Measure: the drawing the run reads, the floor plan, a view or the paper (measure-frame.ts). */
  frame: MeasureFrame;
};

/** A Circle, or an Arc with its sweep, that a radius or diameter measures. */
export type Ring = { c: Point; r: number; startRad?: number; sweepRad?: number };

export const annotate: AnnotateSession = blank(null);

function blank(sheetId: string | null): AnnotateSession {
  return {
    sheetId,
    cursor: null,
    snap: null,
    step: "start",
    a: null,
    aLink: null,
    b: null,
    bLink: null,
    snapLink: null,
    chainLine: null,
    last: null,
    points: [],
    done: null,
    pieces: [],
    line: null,
    hoverLine: null,
    note: null,
    vertex: null,
    lines: null,
    ring: null,
    hoverRing: null,
    frame: PLAN_FRAME,
  };
}

/** Throw away whatever is half done. The mode card and style stay. */
export function resetAnnotate(sheetId: string | null = null): void {
  Object.assign(annotate, blank(sheetId));
}

/** True while there is something Esc would throw away. */
export function annotateInProgress(): boolean {
  return annotate.step !== "start" || annotate.points.length > 0 || annotate.done !== null || annotate.chainLine !== null || annotate.pieces.length > 0 || annotate.line !== null || annotate.vertex !== null || annotate.ring !== null;
}

/** Rayon's prompts, with "Set" for a point as the draw tools say it (UI audit 31). */
export function annotatePrompt(tool: AnnotateTool): string {
  if (tool === "dimension" && annotateModes.kind !== "length") {
    return kindPrompt(annotateModes.kind);
  }
  if (tool === "dimension") {
    if (annotate.chainLine) {
      return "Set the next point or press Done";
    }
    if (annotate.step === "end") {
      return "Set the end point or type a distance";
    }
    if (annotate.step === "place") {
      return "Place the dimension or type an offset";
    }
    return "Set the start point";
  }
  if (annotate.note) {
    return annotate.note;
  }
  const mode = annotateModes.measure;
  if (mode === "quick") {
    return "Point at a space to read its width and height";
  }
  if (mode === "angle") {
    if (annotate.done) {
      return "Angle measured. Keep as text or click to start again";
    }
    if (annotate.line) {
      return "Click the second line";
    }
    return annotate.points.length === 0 ? "Click the corner, or click a line" : annotate.points.length === 1 ? "Set a point on one side" : "Set a point on the other side";
  }
  if (annotate.done) {
    if (annotate.done.kind === "area") {
      return annotate.pieces.length > 1 ? "Area totaled. Keep as text, or measure the next area" : "Area measured. Keep as text, or measure the next area";
    }
    return `${annotate.done.kind === "perimeter" ? "Perimeter" : "Distance"} measured. Keep as text or click to start again`;
  }
  if (mode === "perimeter") {
    return annotate.points.length === 0 ? "Click inside a closed shape, or set the first point" : annotate.points.length < 3 ? "Set the next point" : "Set the next point, or the first point to close";
  }
  if (mode === "area") {
    const verb = annotateModes.areaSign === "subtract" ? "take away" : "add";
    return annotate.points.length === 0
      ? annotate.pieces.length > 0
        ? `Click inside a closed shape to ${verb} it, or set the first point`
        : "Click inside a closed shape, or set the first point"
      : annotate.points.length < 3
        ? "Set the next point"
        : "Set the next point, or the first point to close";
  }
  return annotate.points.length === 0 ? "Set the first point" : "Set the next point or press Done";
}

/** The steps of an angle, radius or diameter, in AutoCAD's order. */
function kindPrompt(kind: Exclude<DimensionKind, "length">): string {
  if (annotate.note) {
    return annotate.note;
  }
  if (kind !== "angle") {
    return annotate.step === "place" ? "Place the words" : "Click a circle or an arc";
  }
  if (annotate.step === "place") {
    return "Place the arc";
  }
  if (annotate.line) {
    return "Click the second line";
  }
  if (annotate.vertex) {
    return annotate.a ? "Set a point on the other side" : "Set a point on one side";
  }
  return "Click a line, or set the corner";
}
