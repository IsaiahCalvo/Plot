import { MIN_ZOOM } from "../document/drawing-geometry.ts";
import { textBoxOf, type Box, type Shape } from "../document/shapes.ts";
import { quietRoundVertices, quietSide } from "../document/round-grips.ts";
import { vertexMidpoints, vertexRunLength, vertexSpec } from "../document/vertex-edit.ts";
import { armPx, kitFactor, kitFrame, kitTier, padBasePx, pinPoint, type Pin } from "./handle-kit.ts";

/**
 * Every draggable handle in one place, as pure geometry.
 *
 * Spec 5.2 fixes the sizes in screen pixels and 5.3 fixes the set per kind.
 * Handles live inside the paper SVG, which the camera then scales by zoom, so
 * a screen-pixel size has to be converted to user units with `px / zoom`.
 * The box kit then grows its sizes with Survey's `sqrt` rule (handle-kit.ts
 * `kitFactor`): Survey's overlay lives in page units, so its handles grow
 * with the square root of the zoom on screen (handles v2, research section 7).
 */

/**
 * Screen-pixel sizes. A line's two ends and the vertex grips are Survey's
 * round dots, 11 px across (HANDLE_RADIUS 5.5, KAL-989). The box set -- corners,
 * edges, the rotate handle and the pin -- is Survey's, and its sizes live in
 * handle-kit.ts (Isaiah, 2026-10-07: "Study my app called Survey").
 */
export const HANDLE_PX = 11;
export const ENDPOINT_PX = 11;
export const SECONDARY_PX = 7;
export const EDGE_BAR_PX = { length: 24, thickness: 6 };
export const ROTATE_R_PX = 5.5;
export const RING_PX = 1;
/** The blue ring round a point grip (Survey HANDLE_RING_WIDTH). */
export const GRIP_RING_PX = 1.5;
/** Survey shows no + on a side shorter than three of its dots. */
export const GHOST_SIDE_PX = 33;
export const HANDLE_GAP_PX = 4;

/**
 * The rotate handle's stem, in screen pixels, measured from the top-center box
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

/**
 * The unseen grab pad under a lone round grip (a route point, a cone's turn
 * handle): Survey's pad, the grip plus 4 px a side and never under 20 px for a
 * mouse, 44 for a finger (handle-kit.ts `padBasePx`). It carries the grip's own
 * data attributes, so a press on it is a press on the grip. Paint it before the
 * grip, so the grip wins a direct hit where two pads overlap.
 */
export function gripPadSvg(own: string, cx: number, cy: number, visPx: number, zoom: number, maxRadiusPx = Infinity): string {
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  const radiusPx = Math.max(visPx / 2, Math.min(padBasePx(coarse, visPx) / 2, maxRadiusPx));
  return `<circle class="grip-pad" ${own} cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${handleSize(radiusPx, zoom).toFixed(3)}" />`;
}

/**
 * A grip you see (a line's ends, a vertex, the bend), sized by Survey's zoom
 * rule: it grows with the square root of the zoom (handle-kit.ts `kitFactor`).
 */
export function gripSize(basePx: number, zoom: number): number {
  return handleSize(basePx * kitFactor(zoom), zoom);
}

/** What `handleSize` paints on screen after the camera applies zoom. */
export function handleScreenSize(screenPx: number, zoom: number): number {
  return handleSize(screenPx, zoom) * Math.max(zoom, MIN_ZOOM);
}

/** A screen-pixel length in user units at this zoom, with the zoom floored. */
function unitsFor(screenPx: number, zoom: number): number {
  return screenPx / Math.max(zoom, MIN_ZOOM);
}

/** How far above the top-center handle the rotate dot sits, in user units. */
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

export type HandleId = "tl" | "mt" | "tr" | "mr" | "br" | "mb" | "bl" | "ml" | "mtr" | "pin" | "p1" | "p2" | "bend" | `v${number}` | `m${number}`;

/** `vertex` is a grip on a vertex; `ghost` sits on a side's middle and adds one. */
export type HandleShape = "square" | "endpoint" | "diamond" | "bar-h" | "bar-v" | "rotate" | "pin" | "vertex" | "ghost";

/** The index a `v3` or `m3` handle names, or null for any other handle. */
export function gripIndex(id: string | null, prefix: "v" | "m"): number | null {
  if (!id || id[0] !== prefix || !/^[vm][0-9]+$/.test(id)) {
    return null;
  }
  return Number(id.slice(1));
}

/** Survey's second size (HANDLE_RADIUS_SECONDARY): a Line's middle, and the + that adds a corner. */
export const GHOST_PX = 8;

export type Handle = {
  readonly id: HandleId;
  readonly shape: HandleShape;
  /** Center, in inches. */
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
  return shape.geom.kind === "line" || shape.geom.kind === "arrow" || shape.geom.kind === "wall" || shape.geom.kind === "divider" || shape.geom.kind === "matchline" ? "ends" : "box";
}

/** Spec 5.3 -- the set degrades rather than letting grabbers overlap. Survey's tiers. */
export type HandleSpec = "all" | "corners" | "single";

export function adaptiveHandleSpec(input: { box: Box; zoom: number; alwaysAll?: boolean }): HandleSpec {
  if (input.alwaysAll === true) {
    return "all";
  }
  const px = (inches: number): number => inches * 96 * Math.max(input.zoom, MIN_ZOOM);
  return kitTier(px(input.box.widthIn), px(input.box.heightIn), input.zoom);
}

/**
 * The box handles for a selection box, already culled for its size: Survey's
 * set (selection-handles ruling 1). Round corners, a pill on each edge, the
 * rotate handle below the bottom middle (turn-side.ts moves it above when that spot is taken), and Visio's pin (ruling 2).
 * `pin` is where the pin sits inside the box; the center when left out.
 */
export function boxHandles(input: { box: Box; zoom: number; rotation?: boolean; alwaysAll?: boolean; pin?: Pin | null }): Handle[] {
  // Survey draws its grabbers on a frame 2 points outside the box, and asks the fit question of that frame.
  const frame = kitFrame(input.box);
  const spec = adaptiveHandleSpec({ box: frame, zoom: input.zoom, alwaysAll: input.alwaysAll });
  const x0 = frame.xIn;
  const y0 = frame.yIn;
  const x1 = frame.xIn + frame.widthIn;
  const y1 = frame.yIn + frame.heightIn;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  // Survey's last tier keeps one grabber, the bottom right corner; the rotate handle stays on its stem.
  const corners: Handle[] = spec === "single" ? [{ id: "br", shape: "square", xIn: x1, yIn: y1 }] : [
    { id: "tl", shape: "square", xIn: x0, yIn: y0 },
    { id: "tr", shape: "square", xIn: x1, yIn: y0 },
    { id: "br", shape: "square", xIn: x1, yIn: y1 },
    { id: "bl", shape: "square", xIn: x0, yIn: y1 },
  ];
  const edges: Handle[] =
    spec === "all"
      ? [
          { id: "mt", shape: "bar-h", xIn: cx, yIn: y0 },
          { id: "mr", shape: "bar-v", xIn: x1, yIn: cy },
          { id: "mb", shape: "bar-h", xIn: cx, yIn: y1 },
          { id: "ml", shape: "bar-v", xIn: x0, yIn: cy },
        ]
      : [];
  if (input.rotation === false) {
    return [...edges, ...corners];
  }
  const arm = unitsFor(armPx(spec, input.zoom), input.zoom) / 96;
  const pin = pinPoint(input.box, input.pin);
  const rotate: Handle = { id: "mtr", shape: "rotate", xIn: cx, yIn: y1 + arm };
  // The pin rides along in every tier. It stays out of sight until the pointer
  // rests on the rotate handle, as in Visio (pin-show.ts), so it never covers
  // the body he grabs to move the thing, and a small camera can still have its
  // pin dragged onto its lens.
  return [...edges, ...corners, rotate, { id: "pin", shape: "pin", xIn: pin.xIn, yIn: pin.yIn }];
}

/**
 * Spec 5.3 -- the whole set for one Shape, in inches, ready to draw.
 *
 * A Shape made of points (polyline, polygon, Zone, Cloud, Callout tip,
 * Dimension ends) shows a grip on every vertex and a ghost on every side that
 * can take one (draw.io). `boxMode` swaps that for the box handles, Survey's
 * double-click state. Line, Arrow and Wall keep their two ends and the bend.
 */
export function handlesForShape(input: { shape: Shape; box: Box; zoom: number; boxMode?: boolean; pin?: Pin | null }): Handle[] {
  const geom = input.shape.geom;
  if (geom.kind === "line" || geom.kind === "arrow") {
    // draw.io's edge: its two ends, a grip on the bend point when there is one,
    // and a pale ghost on the middle of each side that a drag turns into a new
    // vertex. The rest of the stroke moves the Line (feel audit 4).
    const spec = vertexSpec(geom)!;
    // A short one keeps its middle clear, so it can still be picked up and moved.
    const long = Math.hypot(geom.b.xIn - geom.a.xIn, geom.b.yIn - geom.a.yIn) * 96 * Math.max(input.zoom, MIN_ZOOM) >= GHOST_SIDE_PX;
    const ghosts: Handle[] = (long ? vertexMidpoints(spec) : []).map((mid) => ({
      id: `m${mid.after}` as HandleId,
      shape: "ghost" as HandleShape,
      xIn: mid.point.xIn,
      yIn: mid.point.yIn,
    }));
    const bend: Handle[] = geom.mid ? [{ id: "v1", shape: "vertex", xIn: geom.mid.xIn, yIn: geom.mid.yIn }] : [];
    return [
      ...ghosts,
      { id: "p1", shape: "endpoint", xIn: geom.a.xIn, yIn: geom.a.yIn },
      { id: "p2", shape: "endpoint", xIn: geom.b.xIn, yIn: geom.b.yIn },
      ...bend,
    ];
  }
  if (geom.kind === "wall" || geom.kind === "divider" || geom.kind === "matchline") {
    // A Wall is edited by its two ends; its neighbors follow (wall-actions.ts).
    return [
      { id: "p1", shape: "endpoint", xIn: geom.a.xIn, yIn: geom.a.yIn },
      { id: "p2", shape: "endpoint", xIn: geom.b.xIn, yIn: geom.b.yIn },
    ];
  }
  const spec = vertexSpec(geom);
  // A Dimension has no box to scale: its ends are the only grips it has.
  if (spec && (input.boxMode !== true || geom.kind === "dimension")) {
    // The run's fixed end (a Callout's box end) has no grip; a Callout's extra arrow tips after it do.
    const fixed = spec.fixedLast ? vertexRunLength(spec) - 1 : -1;
    // A Polyline's rounded corner keeps AutoCAD's three arc grips, not one per step.
    const quiet = geom.kind === "polyline" ? quietRoundVertices(spec.points, spec.closed) : new Set<number>();
    const grips: Handle[] = spec.points.flatMap((point, index) =>
      quiet.has(index) || index === fixed ? [] : [{ id: `v${index}` as HandleId, shape: "vertex" as HandleShape, xIn: point.xIn, yIn: point.yIn }],
    );
    const sides = vertexMidpoints(spec).filter((mid) => !quietSide(quiet, mid.after, spec.points.length));
    const roomFor = (after: number): boolean => {
      const from = spec.points[after]!;
      const to = spec.points[(after + 1) % spec.points.length]!;
      return Math.hypot(to.xIn - from.xIn, to.yIn - from.yIn) * 96 * Math.max(input.zoom, MIN_ZOOM) >= GHOST_SIDE_PX;
    };
    const ghosts: Handle[] = sides.filter((mid) => roomFor(mid.after)).map((mid) => ({
      id: `m${mid.after}` as HandleId,
      shape: "ghost" as HandleShape,
      xIn: mid.point.xIn,
      yIn: mid.point.yIn,
    }));
    // Survey's callout: its words' box has the box handles too, so it sizes on its own while the tip stays put.
    const words = geom.kind === "callout" ? boxHandles({ box: textBoxOf(geom), zoom: input.zoom, rotation: false }) : [];
    // Ghosts first, so a vertex grip paints on top and wins where they meet.
    return [...words, ...ghosts, ...grips];
  }
  // A Cloud keeps every handle: losing an axis on a revision cloud is a bug.
  // A Text box or Callout keeps its words square to the page: no turn.
  const turns = geom.kind !== "callout";
  return boxHandles({ box: input.box, zoom: input.zoom, rotation: turns, pin: input.pin });
}
