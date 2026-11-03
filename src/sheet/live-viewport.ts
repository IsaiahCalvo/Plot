import { findViewport, viewportScaleLabel, type PlotViewport } from "../document/viewports.ts";
import { drawingScaleLabel, type Sheet } from "../document/sheet.ts";
import { drawingScaleForSheet } from "../document/scale.ts";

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

/** What the scale button names: the Sheet's Drawing Scale, or inside an added view that view's scale, on the set's paper. */
export function deskScaleLabel(sheet: Sheet, printPaper: string | undefined, inViewport: boolean): string {
  const paper = printPaper === "ansiB" ? "half" : "arch-d";
  const view = inViewport ? liveExtraViewport(sheet) : null;
  // A Sheet with no floor plan still has the scale typed for it (Camden gap 12).
  return view ? viewportScaleLabel(view, paper) : (drawingScaleForSheet(sheet, paper) ?? (sheet.viewport.underlay ? "None" : drawingScaleLabel(sheet, paper)));
}

export function liveCamFor(): string | null {
  return camFor;
}

export function noteLiveCam(id: string | null): void {
  camFor = id;
}
