import { liveViewportTurn } from "./viewport-camera.ts";
import { isLayerHidden, isLayerLocked, isDeviceHidden } from "../document/layers.ts";
import type { PlotDocument, PickItem } from "../document/model.ts";
import { expandGroups, isMemberPick, pickByMarquee, selectionItems, togglePick } from "../document/select.ts";
import { boxContains, deviceBox, type Shape } from "../document/shapes.ts";
import type { Sheet } from "../document/sheet.ts";
import { interiorShapeUnderPointer, topShapeUnderPointer } from "./hit.ts";
import { canOffset } from "../document/edit-offset.ts";
import { deskDocument, deskSheet } from "./object-view.ts";

/**
 * What an edit command works on: the current selection (select, then
 * command), or what he clicks and drags round while the command waits
 * (command, then select). Only Shapes and Devices take edit verbs.
 */

export function editableItems(document: PlotDocument | undefined, sheet: Sheet): PickItem[] {
  if (!document || document.selection.kind === "none" || document.selection.sheetId !== sheet.id) return [];
  const editable = (item: PickItem): boolean => item.kind === "shape" || item.kind === "device" || item.kind === "pathway";
  const items = selectionItems(document.selection).filter(editable);
  // A Shape picked inside its group is edited alone (select.ts isMemberPick).
  if (isMemberPick(document.groups, items)) return items;
  return expandGroups(document.groups, items).filter(editable);
}

/**
 * Rayon's Offset: "Select the objects. Then set offset distance." One Shape
 * Offset can copy, picked before the command, is the one it offsets, so the
 * command goes straight to the side and does not ask for the Shape again.
 */
export function offsetPreset(document: PlotDocument | undefined, sheet: Sheet): string | null {
  const items = editableItems(document, sheet);
  if (items.length !== 1 || items[0]!.kind !== "shape") return null;
  const shape = sheet.shapes.find((one) => one.id === items[0]!.id);
  return shape && canOffset(shape) && !isLayerLocked(sheet.layerStates, shape.layerId) ? shape.id : null;
}

// Shapes and Devices hidden by Show only these (object-view.ts) are not there to pick.
function visibleShapes(sheet: Sheet): Shape[] {
  return deskSheet(sheet).shapes.filter((shape) => !isLayerHidden(sheet.layerStates, shape.layerId));
}

/** The Shape under the pointer: its stroke first, then a closed Shape's inside. */
export function shapeAt(sheet: Sheet, point: { xIn: number; yIn: number }, zoom: number): Shape | null {
  const shapes = visibleShapes(sheet);
  return topShapeUnderPointer({ shapes, point, zoom }) ?? interiorShapeUnderPointer({ shapes, point, zoom });
}

/** A Device box or a Shape under the pointer. Devices sit on top, so they win. */
export function itemAt(whole: PlotDocument, sheet: Sheet, point: { xIn: number; yIn: number }, zoom: number): PickItem | null {
  const document = deskDocument(whole, sheet.id);
  for (let i = document.devices.length - 1; i >= 0; i -= 1) {
    const device = document.devices[i]!;
    const place = device.placement;
    if (place.kind !== "placed" || place.sheetId !== sheet.id || isDeviceHidden(sheet.layerStates, device)) continue;
    if (boxContains(deviceBox(place), point.xIn, point.yIn)) return { kind: "device", id: device.id };
  }
  const shape = shapeAt(sheet, point, zoom);
  return shape ? { kind: "shape", id: shape.id } : null;
}

/** A click while the command waits for a pick: adds, or takes back, one thing (and its Group). */
export function clickPick(document: PlotDocument, sheet: Sheet, current: readonly PickItem[], item: PickItem): PickItem[] {
  const members = expandGroups(document.groups, [item]);
  const already = current.some((entry) => entry.kind === item.kind && entry.id === item.id);
  let next = [...current];
  for (const member of members) {
    const has = next.some((entry) => entry.kind === member.kind && entry.id === member.id);
    if (already === has) next = togglePick(next, member);
  }
  return next;
}

/** A drag while the command waits: Window left to right, Crossing right to left, added to the pick. */
export function dragPick(document: PlotDocument, sheet: Sheet, current: readonly PickItem[], a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }, flip = false): PickItem[] {
  const picked = pickByMarquee({
    sheet: deskSheet(sheet),
    devices: deskDocument(document, sheet.id).devices,
    groups: document.groups,
    existing: current,
    // A command asks for objects until Enter, so each box adds.
    modifiers: { shiftKey: true },
    flip,
    x0: a.xIn,
    y0: a.yIn,
    x1: b.xIn,
    y1: b.yIn,
    // A turned view's box is square to the screen: it picks what looks inside it.
    turnDeg: liveViewportTurn(),
  });
  return picked.items.filter((item) => item.kind === "shape" || item.kind === "device");
}

/** True when a picked thing sits on a locked Layer, so the prompt can say so before he tries. */
export function anyLocked(document: PlotDocument, sheet: Sheet, items: readonly PickItem[]): boolean {
  return items.some((item) => {
    const layerId =
      item.kind === "shape"
        ? sheet.shapes.find((shape) => shape.id === item.id)?.layerId
        : document.devices.find((device) => device.id === item.id)?.layerId;
    return layerId ? isLayerLocked(sheet.layerStates, layerId) : false;
  });
}
