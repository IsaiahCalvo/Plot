import { PX_PER_IN } from "./camera.ts";

/** Local camera inside the Viewport, the way the sheet sketch zooms the plan. */
export type ViewportCam = {
  readonly zoom: number;
  readonly xIn: number;
  readonly yIn: number;
  /**
   * The view's turn, degrees clockwise (docs/ui/viewports/DESIGN.md, working
   * inside a turned view). Absent is 0. The plan turns about the frame's
   * corner after the zoom: local = (xIn, yIn) + R(turn) (plan * zoom).
   */
  readonly rotationDeg?: number;
};

/**
 * How far the plan zooms inside a Viewport, from the view it opened at. AutoCAD
 * sets no working limit (Isaiah, 2026-11-13: "it stops at a certain distance");
 * these only keep the numbers sane: 1/500 to 500 times.
 */
export const VP_MIN_ZOOM = 0.002;
export const VP_MAX_ZOOM = 500;
export const VP_ZOOM_STEP = 1.09;

export const IDENTITY_VIEWPORT_CAM: ViewportCam = { zoom: 1, xIn: 0, yIn: 0 };

/**
 * The zoom the live view starts at: 1 for the main view, its own zoom for an
 * added view (docs/ui/viewports/DESIGN.md), so a view at four times the plan
 * zooms in and out by the same steps as the main one.
 */
let zoomBase = 1;

export function setViewportZoomBase(base: number): void {
  zoomBase = Number.isFinite(base) && base > 0 ? base : 1;
}

/** The live view's own zoom (its k): the zoom readout reads 100% at its printed framing. */
export function viewportZoomBase(): number {
  return zoomBase;
}

export function clampViewportZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) {
    return zoomBase;
  }
  return Math.min(VP_MAX_ZOOM * zoomBase, Math.max(VP_MIN_ZOOM * zoomBase, zoom));
}

export function viewportWorldTransform(cam: ViewportCam): string {
  const turn = cam.rotationDeg ? ` rotate(${cam.rotationDeg}deg)` : "";
  return `translate(${cam.xIn * PX_PER_IN}px, ${cam.yIn * PX_PER_IN}px)${turn} scale(${cam.zoom})`;
}

const rad = (deg: number): number => (deg * Math.PI) / 180;

/** Turn a vector by `deg` clockwise (screen y runs down). */
export function turnVector(dx: number, dy: number, deg: number): { x: number; y: number } {
  if (!deg) return { x: dx, y: dy };
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  return { x: dx * c - dy * s, y: dx * s + dy * c };
}

/** A plan point to the frame's own inches (unturned paper inches from the frame's corner). */
export function viewportWorldToLocal(cam: ViewportCam, p: { xIn: number; yIn: number }): { xIn: number; yIn: number } {
  const t = turnVector(p.xIn * cam.zoom, p.yIn * cam.zoom, cam.rotationDeg ?? 0);
  return { xIn: cam.xIn + t.x, yIn: cam.yIn + t.y };
}

/** The frame's own inches to the plan point under them: the inverse of `viewportWorldToLocal`. */
export function viewportLocalToWorld(cam: ViewportCam, local: { xIn: number; yIn: number }): { xIn: number; yIn: number } {
  const t = turnVector(local.xIn - cam.xIn, local.yIn - cam.yIn, -(cam.rotationDeg ?? 0));
  return { xIn: t.x / cam.zoom, yIn: t.y / cam.zoom };
}

/**
 * The one screen-to-plan mapping. `frame` is the live frame's client rect: the
 * frame itself never turns on the paper (only what it shows does), so its
 * corner is the local origin at any turn.
 */
export function clientToViewportWorldInches(input: {
  frame: { left: number; top: number };
  sheetZoom: number;
  cam: ViewportCam;
  clientX: number;
  clientY: number;
}): { xIn: number; yIn: number } {
  const localX = (input.clientX - input.frame.left) / input.sheetZoom / PX_PER_IN;
  const localY = (input.clientY - input.frame.top) / input.sheetZoom / PX_PER_IN;
  return viewportLocalToWorld(input.cam, { xIn: localX, yIn: localY });
}

/** Keep the world point under the cursor still while the plan zoom changes. */
export function zoomViewportAbout(input: {
  cam: ViewportCam;
  nextZoom: number;
  aboutXIn: number;
  aboutYIn: number;
}): ViewportCam {
  const zoom = clampViewportZoom(input.nextZoom);
  const d = turnVector(input.aboutXIn * (input.cam.zoom - zoom), input.aboutYIn * (input.cam.zoom - zoom), input.cam.rotationDeg ?? 0);
  return { ...input.cam, zoom, xIn: input.cam.xIn + d.x, yIn: input.cam.yIn + d.y };
}

/** The camera at `zoom` that puts plan point `world` at the frame's local point `at`. */
export function viewportCamCentered(cam: ViewportCam, world: { xIn: number; yIn: number }, at: { xIn: number; yIn: number }, zoom: number): ViewportCam {
  const t = turnVector(world.xIn * zoom, world.yIn * zoom, cam.rotationDeg ?? 0);
  return { ...cam, zoom, xIn: at.xIn - t.x, yIn: at.yIn - t.y };
}

/**
 * The live view's turn (degrees clockwise), for the gestures that measure a
 * move on screen: the desk sets it with its plan camera. 0 outside a turned view.
 */
let liveTurn = 0;
let liveCam: ViewportCam = IDENTITY_VIEWPORT_CAM;

/** The desk hands over its plan camera each time it sets one: the live view's turn comes with it. */
export function noteLiveViewportCam(cam: ViewportCam): void {
  liveCam = cam;
  const deg = cam.rotationDeg;
  liveTurn = deg !== undefined && Number.isFinite(deg) ? ((deg % 360) + 360) % 360 : 0;
}

/** The plan camera the desk last set, for a tool that has no desk at hand (a library drop). */
export function liveViewportCam(): ViewportCam {
  return liveCam;
}

export function liveViewportTurn(): number {
  return liveTurn;
}

/**
 * A move on screen to the same move along the plan's own axes, in the same
 * unit: every drag that measures pixels moved goes through this, then divides
 * by its zoom. At no turn it hands the move back unchanged.
 */
export function screenDeltaToPlan(dx: number, dy: number, turnDeg = liveTurn): { dx: number; dy: number } {
  const t = turnVector(dx, dy, -turnDeg);
  return { dx: t.x, dy: t.y };
}

/** A move along the plan's axes to the same move on screen: the inverse of `screenDeltaToPlan`. */
export function planDeltaToScreen(dx: number, dy: number, turnDeg = liveTurn): { dx: number; dy: number } {
  const t = turnVector(dx, dy, turnDeg);
  return { dx: t.x, dy: t.y };
}

/** A heading on screen (degrees clockwise from +x) to the same heading in the plan. */
export function screenAngleToPlan(deg: number, turnDeg = liveTurn): number {
  return deg - turnDeg;
}

/**
 * Screen px per layout px of a world element, both cameras at once, read off
 * its painted box. A turned world paints a bigger box (the box around the
 * turned rectangle); this undoes that.
 */
export function paintedScale(world: HTMLElement, turnDeg = liveTurn): number {
  const box = world.getBoundingClientRect();
  const c = Math.abs(Math.cos(rad(turnDeg)));
  const s = Math.abs(Math.sin(rad(turnDeg)));
  const across = world.offsetWidth * c + world.offsetHeight * s;
  return across > 0 ? box.width / across : 0;
}

export function panViewport(cam: ViewportCam, dxIn: number, dyIn: number): ViewportCam {
  return { ...cam, xIn: cam.xIn + dxIn, yIn: cam.yIn + dyIn };
}

export function nextViewportWheelZoom(zoom: number, deltaY: number): number {
  const factor = deltaY > 0 ? 1 / VP_ZOOM_STEP : VP_ZOOM_STEP;
  return clampViewportZoom(zoom * factor);
}

/**
 * An arrow key's screen step to the plan axis nearest it: in a view turned
 * 90° Right moves the plan's down, and at 30° it still moves along a plan
 * axis, so a nudge is always a whole step (ruling 2026-10-06).
 */
export function arrowToPlanAxis(dx: number, dy: number, turnDeg = liveTurn): { dx: number; dy: number } {
  if (!turnDeg) return { dx, dy };
  const t = screenDeltaToPlan(dx, dy, turnDeg);
  const len = Math.hypot(dx, dy);
  if (Math.abs(t.dx) >= Math.abs(t.dy)) return { dx: Math.sign(t.dx) * len, dy: 0 };
  return { dx: 0, dy: Math.sign(t.dy) * len };
}

/** The measured bounds of the plan ink and furniture in client pixels. */
export function unionClientBounds(nodes: Iterable<Element>): { left: number; top: number; right: number; bottom: number } | null {
  let box: { left: number; top: number; right: number; bottom: number } | null = null;
  for (const node of nodes) {
    const rect = node.getBoundingClientRect();
    if (!rect.width && !rect.height || getComputedStyle(node).visibility === "hidden") continue;
    box = box ? { left: Math.min(box.left, rect.left), top: Math.min(box.top, rect.top), right: Math.max(box.right, rect.right), bottom: Math.max(box.bottom, rect.bottom) } : rect;
  }
  return box;
}
