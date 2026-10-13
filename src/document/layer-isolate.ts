import { isLayerLocked, layerStateOf, setLayerStateOn, LAYER_UNDERLAY, type Layer, type SheetLayerState } from "./layers.ts";
import type { Sheet } from "./sheet.ts";

/**
 * AutoCAD's LAYISO and LAYUNISO on one Sheet. Isolate hides every Layer but
 * the ones he keeps and remembers how the Sheet's Layers were; Unisolate puts
 * the hidden ones back exactly as they were. The floor plan stays as it was:
 * it is where things are, not one of the things (ruling 2026-10-13).
 */

export type LayerIsolation = {
  /** The Layers he kept showing. */
  readonly layerIds: readonly string[];
  /** The Sheet's Layer settings just before the first Isolate. */
  readonly before: readonly SheetLayerState[];
};

/** The Layer the floor plan sits on: Isolate leaves it alone. */
function backdropOf(sheet: Pick<Sheet, "viewport">): string {
  return sheet.viewport.underlay?.layerId ?? LAYER_UNDERLAY;
}

export function isolateLayersOn(sheet: Sheet, layers: readonly Layer[], keep: readonly string[]): Sheet {
  const known = new Set(layers.map((layer) => layer.id));
  const ids = [...new Set(keep)].filter((id) => known.has(id));
  if (ids.length === 0) throw new Error("Pick something on the Layers to keep");
  // A second Isolate keeps the first one's memory, so Unisolate still goes all the way back.
  const before = sheet.layerIsolation?.before ?? sheet.layerStates;
  const backdrop = backdropOf(sheet);
  let states = sheet.layerStates;
  for (const layer of layers) {
    if (ids.includes(layer.id)) states = setLayerStateOn(states, layer.id, { hidden: false });
    else if (layer.id !== backdrop) states = setLayerStateOn(states, layer.id, { hidden: true });
  }
  return { ...sheet, layerStates: states, layerIsolation: { layerIds: ids, before } };
}

/**
 * Every Layer's Hide goes back to how it was before Isolate. A lock he
 * changed while isolated stays changed: Isolate never touched the locks.
 */
export function unisolateLayersOn(sheet: Sheet, layers: readonly Layer[]): Sheet {
  const iso = sheet.layerIsolation;
  if (!iso) throw new Error("No Layers are isolated on this Sheet");
  const known = new Set(layers.map((layer) => layer.id));
  let states: SheetLayerState[] = iso.before.filter((state) => known.has(state.layerId));
  for (const layer of layers) {
    const locked = isLayerLocked(sheet.layerStates, layer.id);
    if (locked !== layerStateOf(states, layer.id).locked) states = setLayerStateOn(states, layer.id, { locked });
  }
  const { layerIsolation: _gone, ...rest } = sheet;
  return { ...rest, layerStates: states };
}

/** The isolation a saved Sheet carries, or nothing when it is damaged or absent. */
export function parseLayerIsolation(value: unknown): { layerIsolation?: LayerIsolation } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const raw = value as { layerIds?: unknown; before?: unknown };
  if (!Array.isArray(raw.layerIds) || !Array.isArray(raw.before)) return {};
  const layerIds = raw.layerIds.filter((id): id is string => typeof id === "string" && id.length > 0);
  const before = raw.before.flatMap((item): SheetLayerState[] => {
    if (typeof item !== "object" || item === null || typeof (item as { layerId?: unknown }).layerId !== "string") return [];
    const state = item as { layerId: string; hidden?: unknown; locked?: unknown };
    return [{ layerId: state.layerId, hidden: state.hidden === true, locked: state.locked === true }];
  });
  return layerIds.length > 0 ? { layerIsolation: { layerIds, before } } : {};
}

/** The Layers kept by an Isolate on this Sheet, or an empty list. */
export function isolatedLayerIds(sheet: Pick<Sheet, "layerIsolation"> | undefined): readonly string[] {
  return sheet?.layerIsolation?.layerIds ?? [];
}
