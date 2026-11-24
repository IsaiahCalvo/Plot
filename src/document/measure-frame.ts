import { formatArea, formatDimensionLength } from "./dimension-format.ts";
import { CANVAS_TO_11X17 } from "./paper-tokens.ts";
import type { Sheet } from "./sheet.ts";
import { findViewport, paperToPlan, viewportAt, viewportScaleLabel, viewportTitle, type PlanPoint } from "./viewports.ts";

/**
 * Which drawing a Measure run reads (Rayon, June 2026): the floor plan, an
 * added view or enlarged plan at its own scale, or the bare paper. The view
 * under the first click picks it, and the run keeps it to the end.
 *
 * In a view the points are plan inches, the same as on the floor plan, so
 * snaps, lines and closed shapes still work. The reading turns them into the
 * view's paper inches (times k) and reads those at the view's own scale. On
 * the paper the points are paper inches and read as printed inches.
 */

export type MeasureFrame =
  | { readonly kind: "plan" }
  | { readonly kind: "view"; readonly viewId: string; readonly name: string; readonly k: number; readonly scale: number | null; readonly scaleLabel: string; readonly share: number }
  | { readonly kind: "paper"; readonly share: number };

export const PLAN_FRAME: MeasureFrame = { kind: "plan" };

/** Printed inches per canvas inch: 11x17 prints the canvas at 11/24, Arch D at full size. */
export function printShare(printPaper: string | undefined): number {
  return printPaper === "ansiB" ? CANVAS_TO_11X17 : 1;
}

/** The frame a paper point stands in: the top view there, the floor plan, else the paper. */
export function measureFrameAt(sheet: Sheet, q: PlanPoint, printPaper?: string): MeasureFrame {
  const share = printShare(printPaper);
  const vp = viewportAt(sheet, q);
  if (!vp) return { kind: "paper", share };
  if (vp.kind === "main") return PLAN_FRAME;
  const name = vp.title.trim() || viewportTitle(vp);
  const scaleLabel = viewportScaleLabel(vp, printPaper === "ansiB" ? "half" : "arch-d");
  return { kind: "view", viewId: vp.id, name, k: vp.k, scale: vp.paperInPerWorldIn, scaleLabel, share };
}

/** A paper point in the frame's own inches: plan inches in a view, paper inches on the paper. */
export function frameInches(sheet: Sheet, frame: MeasureFrame, q: PlanPoint): PlanPoint {
  if (frame.kind !== "view") return q;
  const vp = findViewport(sheet, frame.viewId);
  return vp ? paperToPlan(vp, q) : q;
}

/** How many frame inches one paper inch holds: 1/k in a view, 1 elsewhere. */
export function frameInchesPerPaperInch(frame: MeasureFrame): number {
  return frame.kind === "view" ? 1 / frame.k : 1;
}

function printed(paperIn: number, share: number): string {
  return `${(paperIn * share).toFixed(2)}"`;
}

/** A length in frame inches as Measure reads it. `planScale` is the floor plan's, for the plan frame. */
export function frameLength(frame: MeasureFrame, lengthIn: number, planScale: number | null): string {
  if (frame.kind === "plan") return formatDimensionLength(lengthIn, planScale, 1 / 8);
  if (frame.kind === "paper") return printed(lengthIn, frame.share);
  const paperIn = lengthIn * frame.k;
  return frame.scale ? formatDimensionLength(paperIn, frame.scale, 1 / 8) : printed(paperIn, frame.share);
}

/** An area in square frame inches as Measure reads it. */
export function frameArea(frame: MeasureFrame, areaIn2: number, planScale: number | null): string {
  if (frame.kind === "plan") return formatArea(areaIn2, planScale);
  const paperIn2 = frame.kind === "view" ? areaIn2 * frame.k * frame.k : areaIn2;
  if (frame.kind === "view" && frame.scale) return formatArea(paperIn2, frame.scale);
  const printedIn2 = paperIn2 * frame.share * frame.share;
  return `${printedIn2.toFixed(2)} sq in`;
}

/** What the readout adds after the number: which view and its scale, or that it reads the paper. */
export function frameWhere(frame: MeasureFrame): string {
  if (frame.kind === "plan") return "";
  if (frame.kind === "paper") return " on paper";
  return frame.scale ? ` in ${frame.name} (${frame.scaleLabel})` : ` on paper in ${frame.name}`;
}

/** Snaps, lines and closed shapes only mean something where the points are plan inches. */
export function frameReadsPlan(frame: MeasureFrame): boolean {
  return frame.kind !== "paper";
}
