import { MIN_ZOOM } from "../document/drawing-geometry.ts";
import type { Box, Shape } from "../document/shapes.ts";

/**
 * Every draggable handle in one place, as pure geometry.
 *
 * Spec 5.2 fixes the sizes in screen pixels and 5.3 fixes the set per kind.
 * Handles live inside the paper SVG, which the camera then scales by zoom, so
 * a screen-pixel size has to be converted to user units with `px / zoom`.
 * Survey's `sqrt(1 / zoom)` is for handles that already live in screen space;
 * applying it here as well shrank Fit-sheet corners to 3 px (audit A-1).
 */

/**
 * Screen-pixel sizes. Version 3 takes Rayon's measured handle: an 8 x 8 white
 * square with a 1 px blue border at every corner of the box, and a line gets
 * the same square on its two ends only (rayon-live-study.md section 6). Rayon
 * has no edge bars and no rotate arm; turning is a zone just outside a corner.
 */
export const HANDLE_PX = 8;
export const ENDPOINT_PX = 8;
export const SECONDARY_PX = 7;
export const EDGE_BAR_PX = { length: 24, thickness: 6 };
export const ROTATE_R_PX = 5.5;
export const RING_PX = 1;
export const HANDLE_GAP_PX = 4;

/** The invisible turn zone off each corner: its radius and how far out it sits. */
export const ROTATE_ZONE_R_PX = 9;
export const ROTATE_ZONE_OFFSET_PX = 12;

/**
 * The rotate handle's stem, in screen pixels, measured from the top-centre box
 * handle. Survey's `Math.max(36, rotationR + topHandleHalfHeight + minGap)`.
 * Because it is a screen-pixel length divided by the zoom, the dot stays the
 * same distance off the paper at 4% and at 800%.
 */
export const ROTATE_ARM_PX = 36;

/** The grab radius under the rotate dot, in screen pixels. */
export const ROTATE_GRAB_R_PX = 11;

/** Survey's clampInverseScale(inv, 3). Spec 5.2. */
export const MAX_INVERSE_SCALE = 3;

export function clampInverseScale(zoom: number): number {
  return Math.min(MAX_INVERSE_SCALE, 1 / Math.max(zoom, MIN_ZOOM));
}

/**
 * A screen-pixel handle size in the paper's user units (inch * 96).
 * After the camera multiplies by zoom, the painted size is `screenPx` at 25%,
 * 100% and 400%.
 */
export function handleSize(screenPx: number, zoom: number): number {
  return screenPx / Math.max(zoom, MIN_ZOOM);
}

/** What `handleSize` paints on screen after the camera applies zoom. */
export function handleScreenSize(screenPx: number, zoom: number): number {
  return handleSize(screenPx, zoom) * Math.max(zoom, MIN_ZOOM);
}

/** A screen-pixel length in user units at this zoom, with the zoom floored. */
function unitsFor(screenPx: number, zoom: number): number {
  return screenPx / Math.max(zoom, MIN_ZOOM);
}

/** How far above the top-centre handle the rotate dot sits, in user units. */
export function rotateArmUnits(zoom: number): number {
  return unitsFor(Math.max(ROTATE_ARM_PX, ROTATE_R_PX + HANDLE_PX / 2 + HANDLE_GAP_PX), zoom);
}

/**
 * The rotate handle's grab radius, in user units.
 *
 * The painted dot is r 5.5 screen px (11 across). The grab circle under it
 * keeps a screen-pixel floor so a thumb can still land on it, capped one gap
 * short of the stem so it can never reach back down into the body it turns.
 */
export function rotateGrabUnits(zoom: number): number {
  const drawnPx = handleSize(ROTATE_R_PX, zoom) * Math.max(zoom, MIN_ZOOM);
  const px = Math.min(Math.max(drawnPx, ROTATE_GRAB_R_PX), ROTATE_ARM_PX - HANDLE_GAP_PX);
  return unitsFor(px, zoom);
}

export type HandleId = "tl" | "mt" | "tr" | "mr" | "br" | "mb" | "bl" | "ml" | "mtr" | "p1" | "p2" | "bend" | `v${number}`;

export type HandleShape = "square" | "endpoint" | "diamond" | "bar-h" | "bar-v" | "rotate";

export type Handle = {
  readonly id: HandleId;
  readonly shape: HandleShape;
  /** Centre, in inches. */
  readonly xIn: number;
  readonly yIn: number;
};

export const CORNER_IDS: readonly HandleId[] = ["tl", "tr", "br", "bl"];
export const EDGE_IDS: readonly HandleId[] = ["mt", "mr", "mb", "ml"];

/** Which axes a handle drives: corners both, edge bars one. Spec 5.5. */
export function handleAxesOf(id: HandleId): { x: boolean; y: boolean } {
  if (id === "mt" || id === "mb") {
    return { x: false, y: true };
  }
  if (id === "ml" || id === "mr") {
    return { x: true, y: false };
  }
  return { x: true, y: true };
}

/** Spec 5.3 -- how a Shape kind is edited: as a box, or as two ends. */
export type HandleMode = "box" | "ends";

export function handleModeFor(shape: Shape): HandleMode {
  return shape.geom.kind === "line" || shape.geom.kind === "arrow" || shape.geom.kind === "wall" ? "ends" : "box";
}

/** Spec 5.3 -- the set degrades rather than letting grabbers overlap. */
export type HandleSpec = "all" | "corners" | "single";

export function adaptiveHandleSpec(input: { box: Box; zoom: number; alwaysAll?: boolean }): HandleSpec {
  if (input.alwaysAll === true) {
    return "all";
  }
  const px = (inches: number): number => inches * 96 * Math.max(input.zoom, MIN_ZOOM);
  const boxW = px(input.box.widthIn);
  const boxH = px(input.box.heightIn);
  const r = HANDLE_PX / 2;
  const gap = HANDLE_GAP_PX;
  if (!(boxW >= r * 2 + gap && boxH >= r * 2 + gap)) {
    return "single";
  }
  const allFit = boxW >= r * 2 + EDGE_BAR_PX.length + gap * 2 && boxH >= r * 2 + EDGE_BAR_PX.length + gap * 2;
  return allFit ? "all" : "corners";
}

/** The box handles for a selection box, already culled for its size. Spec 5.3. */
export function boxHandles(input: { box: Box; zoom: number; rotation?: boolean; alwaysAll?: boolean }): Handle[] {
  const spec = adaptiveHandleSpec({ box: input.box, zoom: input.zoom, alwaysAll: input.alwaysAll });
  const x0 = input.box.xIn;
  const y0 = input.box.yIn;
  const x1 = input.box.xIn + input.box.widthIn;
  const y1 = input.box.yIn + input.box.heightIn;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  if (spec === "single") {
    return [{ id: "br", shape: "square", xIn: x1, yIn: y1 }];
  }
  const corners: Handle[] = [
    { id: "tl", shape: "square", xIn: x0, yIn: y0 },
    { id: "tr", shape: "square", xIn: x1, yIn: y0 },
    { id: "br", shape: "square", xIn: x1, yIn: y1 },
    { id: "bl", shape: "square", xIn: x0, yIn: y1 },
  ];
  if (spec === "corners" || input.rotation === false) {
    return corners;
  }
  // Rayon draws no rotate arm. A turn starts from a zone just outside any
  // corner, as in Figma; the zones paint nothing and only change the cursor.
  const out = unitsFor(ROTATE_ZONE_OFFSET_PX, input.zoom) / 96 / Math.SQRT2;
  const zones: Handle[] = corners.map((corner) => ({
    id: "mtr",
    shape: "rotate",
    xIn: corner.xIn + (corner.xIn < cx ? -out : out),
    yIn: corner.yIn + (corner.yIn < cy ? -out : out),
  }));
  return [...zones, ...corners];
}

/** Spec 5.3 -- the whole set for one Shape, in inches, ready to draw. */
export function handlesForShape(input: { shape: Shape; box: Box; zoom: number; vertexMode?: boolean }): Handle[] {
  const geom = input.shape.geom;
  // A Dimension is edited by its offset and its ties, not by a box.
  if (geom.kind === "dimension") {
    return [];
  }
  if (geom.kind === "line" || geom.kind === "arrow") {
    const mid = geom.mid ?? { xIn: (geom.a.xIn + geom.b.xIn) / 2, yIn: (geom.a.yIn + geom.b.yIn) / 2 };
    return [
      { id: "p1", shape: "endpoint", xIn: geom.a.xIn, yIn: geom.a.yIn },
      { id: "p2", shape: "endpoint", xIn: geom.b.xIn, yIn: geom.b.yIn },
      { id: "bend", shape: "diamond", xIn: mid.xIn, yIn: mid.yIn },
    ];
  }
  if (geom.kind === "wall") {
    // A Wall is edited by its two ends; its neighbours follow (wall-actions.ts).
    return [
      { id: "p1", shape: "endpoint", xIn: geom.a.xIn, yIn: geom.a.yIn },
      { id: "p2", shape: "endpoint", xIn: geom.b.xIn, yIn: geom.b.yIn },
    ];
  }
  if (input.vertexMode === true && geom.kind === "polyline") {
    return geom.points.map((point, index) => ({
      id: `v${index}` as HandleId,
      shape: "diamond" as HandleShape,
      xIn: point.xIn,
      yIn: point.yIn,
    }));
  }
  // A Cloud keeps every handle: losing an axis on a revision cloud is a bug.
  return boxHandles({ box: input.box, zoom: input.zoom, alwaysAll: geom.kind === "cloud" });
}
