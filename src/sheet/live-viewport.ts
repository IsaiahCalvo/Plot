import { findViewport, viewportScaleLabel, type PlotViewport } from "../document/viewports.ts";
import { drawingScaleLabel, type Sheet } from "../document/sheet.ts";
import { drawingScaleForSheet, scaleLabelOnPaper, scaleOfLabel, standardScales } from "../document/scale.ts";
import { planScaleOf } from "../document/plan-furniture.ts";
import { sheetSeenBy } from "../document/print-enlarged.ts";
import type { PlotDocument } from "../document/model.ts";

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

/**
 * The scale the floor plan will print at if he leaves its Viewport at this zoom
 * (AutoCAD: an unlocked viewport's scale follows its zoom). The words come from
 * the same namer the title block uses, so a zoom that lands on 1/8" says so.
 */
export function liveViewScaleLabel(sheet: Sheet, printPaper: string | undefined, zoom: number): string {
  const plan = planScaleOf(sheet);
  if (!plan || !(zoom > 0) || Math.abs(zoom - 1) < 1e-9) return deskScaleLabel(sheet, printPaper, false);
  return scaleLabelOnPaper(plan * zoom, printPaper === "ansiB" ? "half" : "arch-d");
}

/**
 * The standard scale nearest a printed one that is not standard, and the zoom
 * step that reaches it. A wheel roll in an unlocked Viewport left the plan at
 * 1" = 6'-8 1/2"" with no way back to 1/16" = 1'-0"" (real-user audit, Nov 17).
 * Null when the scale is already standard or can't be read.
 */
export function nearestStandardScale(label: string): { readonly label: string; readonly factor: number } | null {
  const now = scaleOfLabel(label);
  if (!now || !(now > 0)) return null;
  const all = [...standardScales("architectural"), ...standardScales("engineering")];
  if (all.some((scale) => scale.label === label)) return null;
  let best = all[0]!;
  for (const scale of all) if (Math.abs(Math.log(scale.paperInPerWorldIn / now)) < Math.abs(Math.log(best.paperInPerWorldIn / now))) best = scale;
  const factor = best.paperInPerWorldIn / now;
  // Already on it, to the label's rounding; or so far off that a jump would surprise more than help.
  if (Math.abs(factor - 1) < 1e-6 || factor > 4 || factor < 0.25) return null;
  return { label: best.label, factor };
}

export function liveCamFor(): string | null {
  return camFor;
}

export function noteLiveCam(id: string | null): void {
  camFor = id;
}

/**
 * The Sheet and job the live layers draw from: inside an added view, the Sheet as that view sees
 * it (its hidden Layers stay hidden); in the main view, the Sheet and job as they are.
 */
export function liveLayersOf(sheet: Sheet, document: PlotDocument): { sheet: Sheet; document: PlotDocument } {
  const live = liveExtraViewport(sheet);
  const seen = live ? sheetSeenBy(sheet, live) : sheet;
  if (seen === sheet) return { sheet, document };
  return {
    sheet: seen,
    document: {
      ...document,
      sections: document.sections.map((section) =>
        section.sheets.some((item) => item.id === sheet.id) ? { ...section, sheets: section.sheets.map((item) => (item.id === sheet.id ? seen : item)) } : section,
      ),
    },
  };
}
