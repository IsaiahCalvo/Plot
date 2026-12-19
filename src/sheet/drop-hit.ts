import { CANVAS_REACH_IN } from "../document/sheet.ts";
import { PX_PER_IN } from "./camera.ts";

export type ClientRect = {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
};

export type ViewportInches = {
  readonly xIn: number;
  readonly yIn: number;
};

export type ViewportBox = {
  readonly w: number;
  readonly h: number;
};

export type StencilDropTarget = "unplaced" | "viewport" | "title-block" | "notes" | "pick" | "miss";

export const STENCIL_PICK_SLOP_PX = 8;

export function pointInClientRect(rect: ClientRect, clientX: number, clientY: number): boolean {
  return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
}

export function clientRectOf(element: Element | null | undefined): ClientRect | null {
  if (!element) {
    return null;
  }
  const box = element.getBoundingClientRect();
  return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
}

export function stencilDropTarget(input: {
  clientX: number;
  clientY: number;
  startX: number;
  startY: number;
  viewport: ClientRect | null;
  titleBlock: ClientRect | null;
  unplaced: ClientRect | null;
  notes: ClientRect | null;
  pickSlopPx?: number;
  /** A panel or drawer stands over the desk here, so the paper under it is out of reach. */
  covered?: boolean;
}): StencilDropTarget {
  // A tap on a tile picks it. On a phone the Stencil drawer stands over the
  // paper, so without this a tap dropped a Device under the tile.
  const slop = input.pickSlopPx ?? STENCIL_PICK_SLOP_PX;
  if (Math.hypot(input.clientX - input.startX, input.clientY - input.startY) < slop) {
    return "pick";
  }
  if (input.covered) {
    return input.unplaced && pointInClientRect(input.unplaced, input.clientX, input.clientY) ? "unplaced" : "miss";
  }
  if (input.notes && pointInClientRect(input.notes, input.clientX, input.clientY)) {
    return "notes";
  }
  if (input.viewport && pointInClientRect(input.viewport, input.clientX, input.clientY)) {
    return "viewport";
  }
  if (input.unplaced && pointInClientRect(input.unplaced, input.clientX, input.clientY)) {
    return "unplaced";
  }
  if (input.titleBlock && pointInClientRect(input.titleBlock, input.clientX, input.clientY)) {
    return "title-block";
  }
  return "miss";
}

export function clientToViewportInches(
  rect: ClientRect,
  zoom: number,
  clientX: number,
  clientY: number,
): ViewportInches {
  const scale = PX_PER_IN * zoom;
  return {
    xIn: (clientX - rect.left) / scale,
    yIn: (clientY - rect.top) / scale,
  };
}

export function clampViewportInches(point: ViewportInches, box: ViewportBox): ViewportInches {
  // The canvas inside a Viewport is endless (document/sheet.ts CANVAS_REACH_IN): a point stops only at its reach.
  return {
    xIn: Math.min(box.w + CANVAS_REACH_IN, Math.max(-CANVAS_REACH_IN, point.xIn)),
    yIn: Math.min(box.h + CANVAS_REACH_IN, Math.max(-CANVAS_REACH_IN, point.yIn)),
  };
}

export function placeInchesFromClient(input: {
  viewport: ClientRect;
  zoom: number;
  clientX: number;
  clientY: number;
  box: ViewportBox;
}): ViewportInches {
  return clampViewportInches(
    clientToViewportInches(input.viewport, input.zoom, input.clientX, input.clientY),
    input.box,
  );
}
