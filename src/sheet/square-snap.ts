/**
 * A Rectangle, an Ellipse or a Cloud whose sides come close settles on a true
 * square or circle, as it is drawn and as it is resized, and lets go as the
 * pull goes on (KAL-1061). The rule and its numbers are Survey's own
 * squareSnap.js; this file only speaks Plot's paper inches to it.
 */
import { isEllipse } from "../document/ellipse.ts";
import type { Point } from "../document/geom.ts";
import { isTurnedRectangle, turnPoint, type Box, type Shape } from "../document/shapes.ts";
import {
  createSquareSnapGate,
  snapDrawToSquare,
  snapToSquare,
  squareGuide,
  SQUARE_GUIDE_STROKE_PX,
  type SquareGate,
} from "../vendor/survey-feel/squareSnap.js";
import { handleAxesOf, type HandleId } from "./handles.ts";
import { PX_PER_IN } from "./camera.ts";

/** What drew or dragged: a finger or a pen gets a longer reach, and Alt draws freely. */
export type SquarePress = { readonly coarse: boolean; readonly free: boolean };
/** The corner-to-corner line that shows while a square or circle holds. */
export type SquareLine = { readonly a: Point; readonly b: Point };

export function squarePress(event: { readonly pointerType?: string; readonly altKey: boolean }): SquarePress {
  return { coarse: event.pointerType === "touch" || event.pointerType === "pen", free: event.altKey };
}

/** Paper inches one screen px covers. */
const inPerPx = (zoom: number): number => 1 / (PX_PER_IN * Math.max(zoom, 1e-6));

/** The far corner of a box drag from `from`, settled. `turnDeg` is the turn the box draws at. */
export function settleDrawnSquare(from: Point, to: Point, turnDeg: number, zoom: number, coarse: boolean): { point: Point; square: SquareLine | null } {
  const local = turnPoint(to, -turnDeg, from);
  const settled = snapDrawToSquare({ x: from.xIn, y: from.yIn }, { x: local.xIn, y: local.yIn }, { unitsPerPx: inPerPx(zoom), coarse });
  if (!settled.square) return { point: to, square: null };
  const point = turnPoint({ xIn: settled.point.x, yIn: settled.point.y }, turnDeg, from);
  return { point, square: { a: from, b: point } };
}

/** The Shapes a resize settles: the ones the Rectangle, Ellipse and Cloud tools draw. */
export function settlesSquare(shape: Shape | null): boolean {
  if (!shape) return false;
  return shape.geom.kind === "rectangle" || shape.geom.kind === "cloud" || isEllipse(shape.geom) || isTurnedRectangle(shape);
}

/**
 * One frame of a box resize, settled. `start` is the box the drag began with,
 * `next` the one this frame asks for, both upright; `anchor` is the point that
 * holds still. `held` says which sides already line up with another mark.
 */
export function settleResizedBox(input: {
  readonly handle: HandleId;
  readonly start: Box;
  readonly next: Box;
  readonly anchor: Point;
  readonly gate: SquareGate | null;
  readonly zoom: number;
  readonly coarse: boolean;
  readonly heldX: boolean;
  readonly heldY: boolean;
}): { box: Box; corner: "tl" | "tr" | "bl" | "br" | null; gate: SquareGate } {
  const { next, anchor } = input;
  const axes = handleAxesOf(input.handle);
  const pointer = { unitsPerPx: inPerPx(input.zoom), coarse: input.coarse };
  const gate = input.gate ?? createSquareSnapGate({ width: input.start.widthIn, height: input.start.heightIn, corner: axes.x && axes.y, ...pointer });
  const settled = snapToSquare({
    width: next.widthIn,
    height: next.heightIn,
    affectsX: axes.x,
    affectsY: axes.y,
    heldX: input.heldX,
    heldY: input.heldY,
    gate,
    ...pointer,
  });
  if (!settled.square) return { box: next, corner: null, gate };
  // The side nearer the still point stays; the other one moves.
  const growsRight = axes.x ? Math.abs(next.xIn - anchor.xIn) <= Math.abs(next.xIn + next.widthIn - anchor.xIn) : true;
  const growsDown = axes.y ? Math.abs(next.yIn - anchor.yIn) <= Math.abs(next.yIn + next.heightIn - anchor.yIn) : true;
  const box = {
    xIn: growsRight ? next.xIn : next.xIn + next.widthIn - settled.width,
    yIn: growsDown ? next.yIn : next.yIn + next.heightIn - settled.height,
    widthIn: settled.width,
    heightIn: settled.height,
  };
  return { box, corner: `${growsDown ? "b" : "t"}${growsRight ? "r" : "l"}`, gate };
}

/** The line across a settled box, turned about its middle. */
export function squareLineOf(box: Box, deg: number, corner: "tl" | "tr" | "bl" | "br"): SquareLine {
  const line = squareGuide({ left: box.xIn, top: box.yIn, width: box.widthIn, height: box.heightIn, angle: deg }, corner);
  return { a: { xIn: line.x1, yIn: line.y1 }, b: { xIn: line.x2, yIn: line.y2 } };
}

/** The line as SVG in the overlay's units. `zoom` is screen px per unit. */
export function squareLineSvg(line: SquareLine | null | undefined, zoom: number): string {
  if (!line) return "";
  const at = (value: number): string => (value * PX_PER_IN).toFixed(3);
  return `<line class="square-line" data-square-guide="true" x1="${at(line.a.xIn)}" y1="${at(line.a.yIn)}" x2="${at(line.b.xIn)}" y2="${at(line.b.yIn)}" stroke-width="${SQUARE_GUIDE_STROKE_PX / Math.max(zoom, 0.01)}" />`;
}
