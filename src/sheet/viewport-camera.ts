import { PX_PER_IN } from "./camera.ts";

/** Local camera inside the Viewport, the way the sheet sketch zooms the plan. */
export type ViewportCam = {
  readonly zoom: number;
  readonly xIn: number;
  readonly yIn: number;
};

export const VP_MIN_ZOOM = 0.35;
export const VP_MAX_ZOOM = 3.2;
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
  return `translate(${cam.xIn * PX_PER_IN}px, ${cam.yIn * PX_PER_IN}px) scale(${cam.zoom})`;
}

export function clientToViewportWorldInches(input: {
  frame: { left: number; top: number };
  sheetZoom: number;
  cam: ViewportCam;
  clientX: number;
  clientY: number;
}): { xIn: number; yIn: number } {
  const localX = (input.clientX - input.frame.left) / input.sheetZoom / PX_PER_IN;
  const localY = (input.clientY - input.frame.top) / input.sheetZoom / PX_PER_IN;
  return {
    xIn: (localX - input.cam.xIn) / input.cam.zoom,
    yIn: (localY - input.cam.yIn) / input.cam.zoom,
  };
}

/** Keep the world point under the cursor still while the plan zoom changes. */
export function zoomViewportAbout(input: {
  cam: ViewportCam;
  nextZoom: number;
  aboutXIn: number;
  aboutYIn: number;
}): ViewportCam {
  const zoom = clampViewportZoom(input.nextZoom);
  return {
    zoom,
    xIn: input.cam.xIn + input.aboutXIn * (input.cam.zoom - zoom),
    yIn: input.cam.yIn + input.aboutYIn * (input.cam.zoom - zoom),
  };
}

export function panViewport(cam: ViewportCam, dxIn: number, dyIn: number): ViewportCam {
  return { ...cam, xIn: cam.xIn + dxIn, yIn: cam.yIn + dyIn };
}

export function nextViewportWheelZoom(zoom: number, deltaY: number): number {
  const factor = deltaY > 0 ? 1 / VP_ZOOM_STEP : VP_ZOOM_STEP;
  return clampViewportZoom(zoom * factor);
}
