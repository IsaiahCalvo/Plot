// Ported from CADCraft (storytold/cadcraft), © the ArtCraft Team and the CADCraft contributors, MIT OR Apache-2.0
// (crates/engine/src/cmd/layer.rs: run_state_save, run_state_restore, run_state_rename, run_state_delete, restore_layers).
import { cleanLayerOpacity, isLayerHidden, isLayerLocked, setLayerStateOn, type Layer, type SheetLayerState } from "./layers.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Saved Layer sets, AutoCAD's Layer States: every Layer's show, lock and print
 * under a name ("Cameras only"), put back on one Page or on every plan Page in
 * one step. Show and lock are each Page's own; print and opacity are the job's,
 * so applying a set sets them for every Page. A Layer made after the set was saved is left
 * as it is, and a Layer the set names that is gone is skipped (restore_layers).
 */
export type LayerSetEntry = {
  readonly layerId: string;
  readonly hidden: boolean;
  readonly locked: boolean;
  readonly noPrint: boolean;
  /** The Layer's opacity, 0 to 1, like print the job's. A set saved before Layers had one leaves it as it is. */
  readonly opacity?: number;
};

export type LayerSet = {
  readonly id: string;
  readonly name: string;
  readonly layers: readonly LayerSetEntry[];
};

const NAME_MAX = 60;

/** How every Layer is on this Page now. */
export function captureLayerSet(sheet: Pick<Sheet, "layerStates">, layers: readonly Layer[]): LayerSetEntry[] {
  return layers.map((layer) => ({
    layerId: layer.id,
    hidden: isLayerHidden(sheet.layerStates, layer.id),
    locked: isLayerLocked(sheet.layerStates, layer.id),
    noPrint: layer.noPrint === true,
    opacity: cleanLayerOpacity(layer.opacity),
  }));
}

function squeeze(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** A set's name, checked: not empty, not too long, and no other set has it (any case). */
export function layerSetName(name: string, sets: readonly LayerSet[], exceptId: string | null = null): string {
  const clean = squeeze(name);
  if (!clean) throw new Error("Give the Layer set a name");
  if (clean.length > NAME_MAX) throw new Error(`Keep a Layer set name under ${NAME_MAX} letters`);
  if (sets.some((set) => set.id !== exceptId && set.name.toLowerCase() === clean.toLowerCase())) {
    throw new Error(`A Layer set named ${clean} already exists. Pick another name.`);
  }
  return clean;
}

/** The set by that name, any case, if there is one: saving under it again updates it. */
export function layerSetNamed(sets: readonly LayerSet[], name: string): LayerSet | undefined {
  const want = squeeze(name).toLowerCase();
  return sets.find((set) => set.name.toLowerCase() === want);
}

/**
 * Save how this Page's Layers are now. A name already in the list (any case)
 * updates that set in its place and keeps its name, as run_state_save
 * replaces a state of the same name.
 */
export function saveLayerSet(sets: readonly LayerSet[], sheet: Pick<Sheet, "layerStates">, layers: readonly Layer[], name: string, id?: string): LayerSet[] {
  const same = layerSetNamed(sets, name);
  const clean = layerSetName(name, sets, same?.id ?? null);
  const entries = captureLayerSet(sheet, layers);
  if (same) return sets.map((set) => (set.id === same.id ? { ...set, layers: entries } : set));
  const newId = id ?? `layer-set-${crypto.randomUUID()}`;
  if (sets.some((set) => set.id === newId)) throw new Error("That Layer set is already saved");
  return [...sets, { id: newId, name: clean, layers: entries }];
}

export function requireLayerSet(sets: readonly LayerSet[] | undefined, setId: string): LayerSet {
  const set = sets?.find((item) => item.id === setId);
  if (!set) throw new Error("That Layer set is not in this job");
  return set;
}

export function renameLayerSet(sets: readonly LayerSet[], setId: string, name: string): LayerSet[] {
  requireLayerSet(sets, setId);
  const clean = layerSetName(name, sets, setId);
  return sets.map((set) => (set.id === setId ? { ...set, name: clean } : set));
}

export function deleteLayerSet(sets: readonly LayerSet[], setId: string): LayerSet[] {
  requireLayerSet(sets, setId);
  return sets.filter((set) => set.id !== setId);
}

/**
 * One Page's show and lock from the set. An Isolate on the Page is let go: the
 * set says how every Layer is, so Unisolate has nothing to put back.
 */
export function applyLayerSetToSheet(sheet: Sheet, set: LayerSet, layers: readonly Layer[]): Sheet {
  const known = new Set(layers.map((layer) => layer.id));
  let states: SheetLayerState[] = [...sheet.layerStates];
  for (const entry of set.layers) {
    if (known.has(entry.layerId)) states = setLayerStateOn(states, entry.layerId, { hidden: entry.hidden, locked: entry.locked });
  }
  const { layerIsolation: _gone, ...rest } = sheet;
  return { ...rest, layerStates: states };
}

/** Each Layer's print and opacity from the set; the job's Layers the set does not name stay as they are. */
export function applyLayerSetPrint(layers: readonly Layer[], set: LayerSet): Layer[] {
  const entries = new Map(set.layers.map((entry) => [entry.layerId, entry]));
  return layers.map((layer) => {
    const entry = entries.get(layer.id);
    if (!entry) return layer;
    const opacity = entry.opacity === undefined ? cleanLayerOpacity(layer.opacity) : cleanLayerOpacity(entry.opacity);
    if (entry.noPrint === (layer.noPrint === true) && opacity === cleanLayerOpacity(layer.opacity)) return layer;
    const { noPrint: _was, opacity: _fade, ...rest } = layer;
    return { ...rest, ...(entry.noPrint ? { noPrint: true as const } : {}), ...(opacity < 1 ? { opacity } : {}) };
  });
}

/** The sets a saved job carries; a damaged set or entry is dropped, so the job still opens. */
export function parseLayerSets(value: unknown): LayerSet[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((raw): LayerSet[] => {
    if (typeof raw !== "object" || raw === null) return [];
    const item = raw as { id?: unknown; name?: unknown; layers?: unknown };
    if (typeof item.id !== "string" || !item.id || seen.has(item.id) || typeof item.name !== "string" || !squeeze(item.name)) return [];
    seen.add(item.id);
    const layers = (Array.isArray(item.layers) ? item.layers : []).flatMap((entry): LayerSetEntry[] => {
      if (typeof entry !== "object" || entry === null || typeof (entry as { layerId?: unknown }).layerId !== "string") return [];
      const e = entry as { layerId: string; hidden?: unknown; locked?: unknown; noPrint?: unknown; opacity?: unknown };
      return [{ layerId: e.layerId, hidden: e.hidden === true, locked: e.locked === true, noPrint: e.noPrint === true, ...(typeof e.opacity === "number" ? { opacity: cleanLayerOpacity(e.opacity) } : {}) }];
    });
    return [{ id: item.id, name: squeeze(item.name).slice(0, NAME_MAX), layers }];
  });
}
