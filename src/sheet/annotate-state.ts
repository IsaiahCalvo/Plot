import { DEFAULT_DIMENSION_STYLE, type DimensionGeom, type DimensionLink, type DimensionStyle } from "../document/dimension.ts";
import type { Point } from "../document/geom.ts";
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
export type MeasureMode = "distance" | "area";

/** The choices he makes once and keeps: the mode card and the next Dimension's style. */
export const annotateModes: {
  chain: DimensionChain;
  orient: DimensionOrient;
  measure: MeasureMode;
  style: DimensionStyle;
} = {
  chain: "single",
  orient: "linear",
  measure: "distance",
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
  done: { kind: "distance" | "area"; points: Point[] } | null;
};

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
  };
}

/** Throw away whatever is half done. The mode card and style stay. */
export function resetAnnotate(sheetId: string | null = null): void {
  Object.assign(annotate, blank(sheetId));
}

/** True while there is something Esc would throw away. */
export function annotateInProgress(): boolean {
  return annotate.step !== "start" || annotate.points.length > 0 || annotate.done !== null || annotate.chainLine !== null;
}

/** Rayon's prompts, with "Set" for a point as the draw tools say it (UI audit 31). */
export function annotatePrompt(tool: AnnotateTool): string {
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
  if (annotate.done) {
    return annotate.done.kind === "area" ? "Area measured. Keep as text or click to start again" : "Distance measured. Keep as text or click to start again";
  }
  if (annotateModes.measure === "area") {
    return annotate.points.length === 0
      ? "Click inside a closed shape, or set the first point"
      : annotate.points.length < 3
        ? "Set the next point"
        : "Set the next point, or the first point to close";
  }
  return annotate.points.length === 0 ? "Set the first point" : "Set the next point or press Done";
}
