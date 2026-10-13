import { findViewport, viewportRef, type PlotViewport } from "../document/viewports.ts";
import type { Sheet } from "../document/sheet.ts";
import { enlargedPlanApply } from "./enlarged-plan-bind.ts";
import { pickedEnlargedPlan } from "./enlarged-plan-ui.ts";
import { liveExtraViewport } from "./live-viewport.ts";
import { editDesk } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";

/**
 * Hide a Layer in one view only (AutoCAD's VP Freeze), from the Layers panel,
 * the view's right-click menu and the canvas menu. The view is the one he
 * works in (Viewport mode in an added view) or the one he picked. The main
 * view takes the Sheet's own Hide: every desk tool reads the Sheet's Layers
 * there (ruling 2026-10-13).
 */

/** The added view the Layers panel speaks for now, or null. */
export function layerViewOf(sheet: Sheet | undefined): PlotViewport | null {
  if (!sheet) return null;
  const live = liveExtraViewport(sheet);
  if (live) return live;
  const picked = pickedEnlargedPlan();
  const vp = picked ? findViewport(sheet, picked) : undefined;
  return vp && vp.kind !== "main" ? vp : null;
}

/** "the Front doors view", by the name he gave it; "view B01/2" when it has none (UI audit 25). */
export function layerViewName(sheet: Sheet, vp: PlotViewport): string {
  const title = vp.title.trim();
  return title ? `the ${title} view` : `view ${viewportRef(sheet, vp)}`;
}

/** Hide or show Layers in one view: one undo step. */
export function setViewLayers(vp: PlotViewport, layerIds: readonly string[], hidden: boolean, word: string): void {
  const now = new Set(vp.hiddenLayerIds);
  for (const id of layerIds) {
    if (hidden) now.add(id);
    else now.delete(id);
  }
  enlargedPlanApply.peek()?.({ op: "layers", id: vp.id, hiddenLayerIds: [...now] }, word);
}

/** LAYISO on the open Sheet: one undo step. */
export function isolateLayers(layerIds: readonly string[], names: readonly string[]): boolean {
  const desk = editDesk();
  const host = editHost.peek();
  if (!desk || !host) return false;
  if (layerIds.length === 0) {
    host.say("Pick something on the Layers to keep first", "error");
    return false;
  }
  const word = names.length === 1 ? `Isolated ${names[0]}. Unisolate brings the rest back.` : `Isolated ${names.length} Layers. Unisolate brings the rest back.`;
  return host.run({ type: "isolateLayers", sheetId: desk.sheet.id, layerIds }, word);
}

/** LAYUNISO on the open Sheet. */
export function unisolateLayers(): boolean {
  const desk = editDesk();
  const host = editHost.peek();
  if (!desk || !host) return false;
  if (!desk.sheet.layerIsolation) {
    host.say("No Layers are isolated on this Sheet", "error");
    return false;
  }
  return host.run({ type: "unisolateLayers", sheetId: desk.sheet.id }, "Every Layer is back as it was");
}

/** Don't print on or off for one Layer, on every Sheet. */
export function setLayerPrint(layerId: string, print: boolean): boolean {
  const desk = editDesk();
  const host = editHost.peek();
  const name = desk?.document.layers.find((layer) => layer.id === layerId)?.name ?? "That Layer";
  if (!host) return false;
  return host.run({ type: "setLayerPrint", layerId, print }, print ? `${name} prints again` : `${name} stays on the desk and won't print`);
}
