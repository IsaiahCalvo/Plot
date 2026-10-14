import type { Device } from "./device.ts";
import {
  isBuiltinLayer,
  isLayerColor,
  LAYER_SWATCHES,
  LAYER_NOTES,
  LAYER_OPENINGS,
  LAYER_UNDERLAY,
  type Layer,
} from "./layers.ts";
import { isolateLayersOn, unisolateLayersOn } from "./layer-isolate.ts";
import type { PickItem } from "./select.ts";
import type { Section } from "./model.ts";
import type { Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

/**
 * Rayon's Layers panel, in Plot's words: add a Layer, rename it (model.ts),
 * delete it with a choice of where its things go, drag it up or down the
 * list, give it a color, and move picked things onto it. A Layer is the
 * Project's, so every Sheet sees the same list; hide and lock stay per Sheet.
 */
export type LayerAction =
  | { readonly type: "addLayer"; readonly id?: string; readonly name?: string; readonly color?: string }
  | { readonly type: "deleteLayer"; readonly layerId: string; readonly moveTo: string | null }
  | { readonly type: "moveLayer"; readonly layerId: string; readonly toIndex: number }
  | { readonly type: "setLayerColor"; readonly layerId: string; readonly color: string }
  | { readonly type: "moveItemsToLayer"; readonly sheetId: string; readonly items: readonly PickItem[]; readonly layerId: string }
  /** AutoCAD's Plot / No Plot: shown on the desk, left out of the issued PDF, on every Sheet. */
  | { readonly type: "setLayerPrint"; readonly layerId: string; readonly print: boolean }
  /** LAYISO: hide every other Layer on the Sheet (the floor plan stays), remembering how they were. */
  | { readonly type: "isolateLayers"; readonly sheetId: string; readonly layerIds: readonly string[] }
  /** LAYUNISO: every Layer's Hide back to how it was before Isolate. */
  | { readonly type: "unisolateLayers"; readonly sheetId: string };

export const LAYER_ACTION_TYPES = ["addLayer", "deleteLayer", "moveLayer", "setLayerColor", "moveItemsToLayer", "setLayerPrint", "isolateLayers", "unisolateLayers"] as const;

/** The parts of a Project a Layer edit touches. */
export type LayerHost = {
  readonly layers: readonly Layer[];
  readonly devices: readonly Device[];
  readonly sections: readonly Section[];
};

/** "Layer 1", "Layer 2"… the first name not taken, as Rayon names a new layer. */
export function nextLayerName(layers: readonly Layer[]): string {
  const taken = new Set(layers.map((layer) => layer.name.toLowerCase()));
  for (let n = 1; ; n += 1) {
    if (!taken.has(`layer ${n}`)) return `Layer ${n}`;
  }
}

function requireLayerIn(layers: readonly Layer[], layerId: string): Layer {
  const layer = layers.find((item) => item.id === layerId);
  if (!layer) throw new Error("That Layer is not in this Project");
  return layer;
}

function mapSheets(host: LayerHost, fn: (sheet: Sheet) => Sheet): Section[] {
  return host.sections.map((section) => ({ ...section, sheets: section.sheets.map(fn) }));
}

function addLayer(host: LayerHost, action: Extract<LayerAction, { type: "addLayer" }>): Partial<LayerHost> {
  const name = (action.name ?? "").trim().replace(/\s+/g, " ") || nextLayerName(host.layers);
  if (name.length > 60) throw new Error("Keep a Layer name under 60 letters");
  if (host.layers.some((layer) => layer.name.toLowerCase() === name.toLowerCase())) {
    throw new Error(`A Layer named ${name} already exists. Pick another name.`);
  }
  const id = action.id ?? `layer-${crypto.randomUUID()}`;
  if (host.layers.some((layer) => layer.id === id)) throw new Error("That Layer is already in this Project");
  const color = isLayerColor(action.color)
    ? action.color.toLowerCase()
    : LAYER_SWATCHES[host.layers.filter((layer) => !isBuiltinLayer(layer.id)).length % LAYER_SWATCHES.length]!;
  // Rayon adds the new layer at the top of the list.
  return { layers: [{ id, name, color }, ...host.layers] };
}

function moveLayer(host: LayerHost, layerId: string, toIndex: number): Partial<LayerHost> {
  const layer = requireLayerIn(host.layers, layerId);
  if (!Number.isInteger(toIndex)) throw new Error("Move the Layer to a place in the list");
  const rest = host.layers.filter((item) => item.id !== layerId);
  const at = Math.max(0, Math.min(rest.length, toIndex));
  return { layers: [...rest.slice(0, at), layer, ...rest.slice(at)] };
}

function setColor(host: LayerHost, layerId: string, color: string): Partial<LayerHost> {
  requireLayerIn(host.layers, layerId);
  if (!isLayerColor(color)) throw new Error("Pick a color for the Layer");
  return { layers: host.layers.map((layer) => (layer.id === layerId ? { ...layer, color: color.toLowerCase() } : layer)) };
}

function setPrint(host: LayerHost, layerId: string, print: boolean): Partial<LayerHost> {
  requireLayerIn(host.layers, layerId);
  return {
    layers: host.layers.map((layer) => {
      if (layer.id !== layerId) return layer;
      const { noPrint: _was, ...rest } = layer;
      return print ? rest : { ...rest, noPrint: true as const };
    }),
  };
}

/** One Sheet changed by `fn`; a Sheet that is not there is an error. */
function onSheet(host: LayerHost, sheetId: string, fn: (sheet: Sheet) => Sheet): Partial<LayerHost> {
  let found = false;
  const sections = mapSheets(host, (sheet) => {
    if (sheet.id !== sheetId) return sheet;
    found = true;
    return fn(sheet);
  });
  if (!found) throw new Error("That Sheet is not in this Project");
  return { sections };
}

/** Every Opening on a Wall carries its own Layer, so a Wall's holes follow a delete too. */
function relayerOpenings(shape: Shape, from: string, to: string): Shape {
  if (shape.geom.kind !== "wall" || !shape.geom.openings.some((opening) => opening.layerId === from)) return shape;
  const openings = shape.geom.openings.map((opening) => (opening.layerId === from ? { ...opening, layerId: to } : opening));
  return { ...shape, geom: { ...shape.geom, openings } } as Shape;
}

/**
 * Delete a Layer he made. Its things move to `moveTo`, or, with `null`, go
 * with it; Notes, the Underlay and Wall Openings are never thrown away, they
 * go back to their own Layers. Plot's built-in Layers stay: new Devices and
 * Shapes land on them.
 */
function deleteLayer(host: LayerHost, layerId: string, moveTo: string | null): Partial<LayerHost> {
  const layer = requireLayerIn(host.layers, layerId);
  if (isBuiltinLayer(layerId)) {
    throw new Error(`Plot puts new things on ${layer.name}, so it stays. Move its things to another Layer instead`);
  }
  if (moveTo !== null) {
    requireLayerIn(host.layers, moveTo);
    if (moveTo === layerId) throw new Error("Pick another Layer for its things");
  }
  const to = (fallback: string): string => moveTo ?? fallback;
  const left = host.layers.filter((item) => item.id !== layerId);
  // The last Layer an Isolate kept, deleted: the Sheet goes back as it was before the Isolate (bughunt 24).
  const settled = (sheet: Sheet): Sheet => (sheet.layerIsolation?.layerIds.length === 0 ? unisolateLayersOn(sheet, left) : sheet);
  const sections = mapSheets(host, (sheet) => settled({
    ...sheet,
    viewport: sheet.viewport.underlay?.layerId === layerId
      ? { ...sheet.viewport, underlay: { ...sheet.viewport.underlay, layerId: to(LAYER_UNDERLAY) } }
      : sheet.viewport,
    notes: sheet.notes?.layerId === layerId ? { ...sheet.notes, layerId: to(LAYER_NOTES) } : sheet.notes,
    markers: moveTo === null
      ? sheet.markers.filter((marker) => marker.layerId !== layerId)
      : sheet.markers.map((marker) => (marker.layerId === layerId ? { ...marker, layerId: moveTo } : marker)),
    shapes: (moveTo === null ? sheet.shapes.filter((shape) => shape.layerId !== layerId) : sheet.shapes.map((shape) => (shape.layerId === layerId ? { ...shape, layerId: moveTo } : shape)))
      .map((shape) => relayerOpenings(shape, layerId, to(LAYER_OPENINGS))),
    layerStates: sheet.layerStates.filter((state) => state.layerId !== layerId),
    ...(sheet.layerIsolation
      ? { layerIsolation: { layerIds: sheet.layerIsolation.layerIds.filter((id) => id !== layerId), before: sheet.layerIsolation.before.filter((state) => state.layerId !== layerId) } }
      : {}),
  }));
  const devices = moveTo === null
    ? host.devices.filter((device) => device.layerId !== layerId)
    : host.devices.map((device) => (device.layerId === layerId ? { ...device, layerId: moveTo } : device));
  return { layers: host.layers.filter((item) => item.id !== layerId), devices, sections };
}

/** Rayon's Layer select on a pick, and Visio's Assign to Layer. */
function moveItems(host: LayerHost, sheetId: string, items: readonly PickItem[], layerId: string): Partial<LayerHost> {
  requireLayerIn(host.layers, layerId);
  if (items.length === 0) throw new Error("Pick something to move to that Layer");
  const ids = (kind: PickItem["kind"]): Set<string> => new Set(items.filter((item) => item.kind === kind).map((item) => item.id));
  const devices = ids("device");
  const shapes = ids("shape");
  const markers = ids("marker");
  const notes = ids("note").size > 0;
  let found = false;
  const sections = mapSheets(host, (sheet) => {
    if (sheet.id !== sheetId) return sheet;
    found = true;
    return {
      ...sheet,
      shapes: sheet.shapes.map((shape) => (shapes.has(shape.id) ? { ...shape, layerId } : shape)),
      markers: sheet.markers.map((marker) => (markers.has(marker.id) ? { ...marker, layerId } : marker)),
      notes: notes && sheet.notes ? { ...sheet.notes, layerId } : sheet.notes,
    };
  });
  if (!found) throw new Error("That Sheet is not in this Project");
  return {
    sections,
    devices: host.devices.map((device) => (devices.has(device.id) ? { ...device, layerId } : device)),
  };
}

export function isLayerAction(action: { readonly type: string }): action is LayerAction {
  return (LAYER_ACTION_TYPES as readonly string[]).includes(action.type);
}

/** One undo step. Returns only the parts that changed. */
export function applyLayerAction(host: LayerHost, action: LayerAction): Partial<LayerHost> {
  switch (action.type) {
    case "addLayer":
      return addLayer(host, action);
    case "deleteLayer":
      return deleteLayer(host, action.layerId, action.moveTo);
    case "moveLayer":
      return moveLayer(host, action.layerId, action.toIndex);
    case "setLayerColor":
      return setColor(host, action.layerId, action.color);
    case "moveItemsToLayer":
      return moveItems(host, action.sheetId, action.items, action.layerId);
    case "setLayerPrint":
      return setPrint(host, action.layerId, action.print);
    case "isolateLayers":
      return onSheet(host, action.sheetId, (sheet) => isolateLayersOn(sheet, host.layers, action.layerIds));
    case "unisolateLayers":
      return onSheet(host, action.sheetId, (sheet) => unisolateLayersOn(sheet, host.layers));
  }
}

/** How many things sit on a Layer across the Project: the delete dialog says so. */
export function layerContentCount(host: LayerHost, layerId: string): number {
  let count = host.devices.filter((device) => device.layerId === layerId).length;
  for (const section of host.sections) {
    for (const sheet of section.sheets) {
      count += sheet.shapes.filter((shape) => shape.layerId === layerId).length;
      count += sheet.markers.filter((marker) => marker.layerId === layerId).length;
      count += sheet.notes?.layerId === layerId ? 1 : 0;
    }
  }
  return count;
}
