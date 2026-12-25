import { isLayerLocked, LAYER_SHAPES } from "./layers.ts";
import type { PickItem } from "./model.ts";
import type { PlotSelection } from "./notes.ts";
import type { Group } from "./select.ts";
import type { Sheet } from "./sheet.ts";
import { parseShapes, type Shape } from "./shapes.ts";

/**
 * Imported Annotations onto a Page as one step (SVG import, svg-shapes.ts):
 * the Shapes land, become one group when there are two or more, and come
 * picked, so a drag moves the whole drawing and one Undo takes it all back.
 */

export type PlaceShapesAction = {
  readonly type: "placeImportedShapes";
  readonly sheetId: string;
  readonly shapes: readonly Shape[];
  /** The group's id; left out, Plot makes one. */
  readonly groupId?: string;
};

export function placeImportedShapesOn(input: {
  sheet: Sheet;
  groups: readonly Group[];
  action: PlaceShapesAction;
}): { sheet: Sheet; groups: readonly Group[]; selection: PlotSelection } {
  const { sheet, action } = input;
  if (isLayerLocked(sheet.layerStates, LAYER_SHAPES)) throw new Error("The Annotations Layer is locked on this Page. Unlock it in Layers to import a drawing.");
  // Each one read as a saved Shape is, so a damaged one is refused before it lands.
  const added = parseShapes(action.shapes);
  if (added.length === 0) throw new Error("There is nothing to place.");
  const taken = new Set(sheet.shapes.map((shape) => shape.id));
  const ids = new Set<string>();
  for (const shape of added) {
    if (taken.has(shape.id) || ids.has(shape.id)) throw new Error("An imported Annotation's id is taken on this Page.");
    ids.add(shape.id);
  }
  const items: PickItem[] = added.map((shape) => ({ kind: "shape", id: shape.id }));
  const group: Group | null = added.length > 1 ? { id: action.groupId ?? crypto.randomUUID(), sheetId: sheet.id, members: items } : null;
  return {
    sheet: { ...sheet, shapes: [...sheet.shapes, ...added] },
    groups: group ? [...input.groups, group] : input.groups,
    selection: { kind: "pick", sheetId: sheet.id, items },
  };
}
