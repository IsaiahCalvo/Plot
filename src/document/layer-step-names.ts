import type { PlotAction, PlotDocument } from "./model.ts";
import { drawingNumber } from "./sheet.ts";

/**
 * UI audit 36: History read "Show or hide a Layer" for both presses of the eye,
 * "Lock or unlock a Layer" for both of the lock, and "Set Layer Color" and
 * "Move Items To Layer" from the action's own name. Each step now says which
 * Layer and which way: "Hide Cameras on B01", "Unlock Doors on B01",
 * "Move Layer 2 down", "Don't print Layer 2".
 */
export function layerStepName(action: PlotAction, before: PlotDocument, next: PlotDocument): string | null {
  const nameIn = (document: PlotDocument, id: string): string | null => document.layers.find((layer) => layer.id === id)?.name ?? null;
  switch (action.type) {
    case "setSheetLayerHidden": {
      const name = nameIn(before, action.layerId);
      return name ? `${action.hidden ? "Hide" : "Show"} ${name} on ${drawingNumber(action.sheetId)}` : null;
    }
    case "setSheetLayerLocked": {
      const name = nameIn(before, action.layerId);
      return name ? `${action.locked ? "Lock" : "Unlock"} ${name} on ${drawingNumber(action.sheetId)}` : null;
    }
    case "setLayerPrint": {
      const name = nameIn(before, action.layerId);
      return name ? `${action.print ? "Print" : "Don't print"} ${name}` : null;
    }
    case "setLayerOpacity": {
      const name = nameIn(before, action.layerId);
      return name ? `Set ${name} to ${Math.round(action.opacity * 100)}% opacity` : null;
    }
    case "setLayerLine": {
      const name = nameIn(before, action.layerId);
      return name ? `Change the line of ${name}` : null;
    }
    case "setLayerColor": {
      const name = nameIn(before, action.layerId);
      return name ? `Change the color of ${name}` : null;
    }
    case "moveLayer": {
      const name = nameIn(before, action.layerId);
      const was = before.layers.findIndex((layer) => layer.id === action.layerId);
      const now = next.layers.findIndex((layer) => layer.id === action.layerId);
      if (!name || was === now) return null;
      return `Move ${name} ${now < was ? "up" : "down"}`;
    }
    case "addLayer": {
      const made = next.layers.find((layer) => !before.layers.some((old) => old.id === layer.id));
      return made ? `Add ${made.name}` : null;
    }
    case "deleteLayer": {
      const name = nameIn(before, action.layerId);
      return name ? `Delete ${name}` : null;
    }
    case "mergeLayer": {
      const name = nameIn(before, action.layerId);
      const into = nameIn(before, action.into);
      return name && into ? `Merge ${name} into ${into}` : null;
    }
    case "renameLayer": {
      const name = nameIn(before, action.layerId);
      const to = nameIn(next, action.layerId);
      return name && to ? `Rename ${name} to ${to}` : null;
    }
    case "moveItemsToLayer": {
      const name = nameIn(before, action.layerId);
      return name ? `Move to the ${name} Layer` : null;
    }
    case "isolateLayers": {
      const names = action.layerIds.map((id) => nameIn(before, id)).filter((name): name is string => name !== null);
      return names.length === 1 ? `Isolate ${names[0]} on ${drawingNumber(action.sheetId)}` : null;
    }
    case "saveLayerSet":
      return `Save the Layer set ${action.name.trim()}`;
    case "applyLayerSet": {
      const set = before.layerSets?.find((item) => item.id === action.setId);
      if (!set) return null;
      return action.sheetId === null ? `Apply ${set.name} to every plan Page` : `Apply ${set.name} to ${drawingNumber(action.sheetId)}`;
    }
    case "renameLayerSet": {
      const set = before.layerSets?.find((item) => item.id === action.setId);
      return set ? `Rename the Layer set ${set.name} to ${action.name.trim()}` : null;
    }
    case "deleteLayerSet": {
      const set = before.layerSets?.find((item) => item.id === action.setId);
      return set ? `Delete the Layer set ${set.name}` : null;
    }
    case "keepLayerWalk": {
      const names = action.layerIds.map((id) => nameIn(before, id)).filter((name): name is string => name !== null);
      return names.length === 1 ? `Show only ${names[0]} on ${drawingNumber(action.sheetId)}` : `Show ${names.length} Layers on ${drawingNumber(action.sheetId)}`;
    }
    default:
      return null;
  }
}
