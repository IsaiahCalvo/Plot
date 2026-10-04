import { findViewport, type PlotViewport } from "../document/viewports.ts";
import type { Sheet } from "../document/sheet.ts";

/**
 * Which view Viewport mode works in (docs/ui/viewports/DESIGN.md): null is
 * the main view, as always; an id is an added view on the open Sheet. The
 * desk's double-click sets it just before it enters the mode; leaving the
 * mode clears it.
 */
let liveId: string | null = null;
/** The view whose camera the desk last put on the plan, so a repaint keeps his look-around. */
let camFor: string | null = null;

export function setLiveViewport(id: string | null): void {
  liveId = id && id !== "main" ? id : null;
}

export function liveViewportId(): string | null {
  return liveId;
}

/** The added view Viewport mode works in on this Sheet, or null for the main view. */
export function liveExtraViewport(sheet: Sheet): PlotViewport | null {
  if (!liveId) return null;
  const vp = findViewport(sheet, liveId);
  return vp && vp.kind !== "main" ? vp : null;
}

export function liveCamFor(): string | null {
  return camFor;
}

export function noteLiveCam(id: string | null): void {
  camFor = id;
}
