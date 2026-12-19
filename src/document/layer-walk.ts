import { isDisplayOnlyLayer, setLayerStateOn, LAYER_UNDERLAY, type Layer, type SheetLayerState } from "./layers.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Layer Walk, the rules (Open CAD Studio's layer-walk.md, behaviour only): the
 * Layers he picks show, the others hide, and nothing is written to the job
 * while he looks. The floor plan stays as it is, as Isolate leaves it (ruling
 * 2026-10-13), and so do the Layers that hold no things of their own (tags,
 * view cones, the status Layers): they ride on what shows. Keep writes the
 * same answer to the Page as one undo step, so what he kept is what he saw.
 */

function backdropOf(sheet: Pick<Sheet, "viewport">): string {
  return sheet.viewport.underlay?.layerId ?? LAYER_UNDERLAY;
}

/** Hidden or shown for each Layer the walk decides; a Layer it leaves alone is not in the map. */
export function walkHidden(sheet: Pick<Sheet, "viewport">, layers: readonly Layer[], picked: readonly string[]): Map<string, boolean> {
  const shown = new Set(picked);
  const backdrop = backdropOf(sheet);
  const out = new Map<string, boolean>();
  for (const layer of layers) {
    if (shown.has(layer.id)) out.set(layer.id, false);
    else if (layer.id !== backdrop && !isDisplayOnlyLayer(layer.id)) out.set(layer.id, true);
  }
  return out;
}

/** Keep: the Page's Hide set to what the walk shows; locks stay, and an Isolate's memory goes. */
export function keepLayerWalkOn(sheet: Sheet, layers: readonly Layer[], picked: readonly string[]): Sheet {
  const known = new Set(layers.map((layer) => layer.id));
  const ids = picked.filter((id) => known.has(id));
  if (ids.length === 0) throw new Error("Pick a Layer to keep");
  let states: SheetLayerState[] = [...sheet.layerStates];
  for (const [layerId, hidden] of walkHidden(sheet, layers, ids)) states = setLayerStateOn(states, layerId, { hidden });
  const { layerIsolation: _gone, ...rest } = sheet;
  return { ...rest, layerStates: states };
}

/** Click picks one, Ctrl or Cmd adds or takes one off, Shift takes the run from the last click. */
export function walkPick(picked: readonly string[], anchor: string | null, layerId: string, how: "only" | "toggle" | "range", order: readonly string[]): string[] {
  if (how === "toggle") return picked.includes(layerId) ? picked.filter((id) => id !== layerId) : [...picked, layerId];
  if (how === "range" && anchor !== null) {
    const a = order.indexOf(anchor);
    const b = order.indexOf(layerId);
    if (a >= 0 && b >= 0) return order.slice(Math.min(a, b), Math.max(a, b) + 1);
  }
  return [layerId];
}

/** Up and Down: the one Layer above or below the last one picked, stopping at the ends. */
export function walkStep(anchor: string | null, step: 1 | -1, order: readonly string[]): string | null {
  if (order.length === 0) return null;
  const at = anchor === null ? -1 : order.indexOf(anchor);
  if (at < 0) return step === 1 ? order[0]! : order[order.length - 1]!;
  return order[Math.max(0, Math.min(order.length - 1, at + step))]!;
}
