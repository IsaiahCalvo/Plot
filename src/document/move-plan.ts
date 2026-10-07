import type { Device } from "./device.ts";
import { isLayerLocked } from "./layers.ts";
import type { Sheet } from "./sheet.ts";
import { translateShape } from "./shapes.ts";
import { nudgeUnderlayPlacement } from "./underlay.ts";

/**
 * Move plan. The Viewport's contents are one drawing: the architect's
 * Underlay and every Device, Shape and Marker put on it. Moving the plan
 * slides all of it together, the way Rayon, AutoCAD and Bluebeam move a
 * view's contents, so nothing is stranded off its room.
 *
 * A locked Layer stays put. That is the one control, the same lock the
 * Layers panel shows (layers.ts): lock the Underlay to keep the PDF still
 * and slide the work over it, or lock the work and slide a replaced plan
 * under it until the two line up.
 *
 * Positions are Viewport inches. Nothing is clamped to the frame here: a
 * plan slid half out keeps its Devices on their rooms, and sliding it back
 * puts every one of them exactly where it was. What it pushes out of the
 * frame shows in the Markups list (frame-keep.ts).
 */

/** True when at least one Layer inside the Viewport would move. */
export function planCanMove(sheet: Sheet, devices: readonly Device[]): boolean {
  const free = (layerId: string): boolean => !isLayerLocked(sheet.layerStates, layerId);
  const underlay = sheet.viewport.underlay;
  return (
    Boolean(underlay && free(underlay.layerId)) ||
    sheet.shapes.some((shape) => free(shape.layerId)) ||
    sheet.markers.some((marker) => free(marker.layerId)) ||
    devices.some((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && free(device.layerId))
  );
}

export function movePlanContents(input: {
  sheet: Sheet;
  devices: readonly Device[];
  dxIn: number;
  dyIn: number;
}): { sheet: Sheet; devices: Device[] } {
  const { sheet, dxIn, dyIn } = input;
  if (!Number.isFinite(dxIn) || !Number.isFinite(dyIn)) {
    throw new Error("Move the plan by a real distance");
  }
  if (!planCanMove(sheet, input.devices)) {
    throw new Error("Every Layer in this Viewport is locked");
  }
  const free = (layerId: string): boolean => !isLayerLocked(sheet.layerStates, layerId);
  const devices = input.devices.map((device) => {
    const place = device.placement;
    if (place.kind !== "placed" || place.sheetId !== sheet.id || !free(device.layerId)) {
      return device;
    }
    const from = device.movedFrom ? { movedFrom: { xIn: device.movedFrom.xIn + dxIn, yIn: device.movedFrom.yIn + dyIn } } : {};
    return { ...device, placement: { ...place, xIn: place.xIn + dxIn, yIn: place.yIn + dyIn }, ...from };
  });
  const underlay = sheet.viewport.underlay;
  const movedUnderlay =
    underlay && free(underlay.layerId)
      ? nudgeUnderlayPlacement(underlay, underlay.placement.xIn + dxIn, underlay.placement.yIn + dyIn)
      : underlay;
  return {
    devices,
    sheet: {
      ...sheet,
      viewport: { ...sheet.viewport, underlay: movedUnderlay },
      shapes: sheet.shapes.map((shape) => (free(shape.layerId) ? translateShape(shape, dxIn, dyIn) : shape)),
      markers: sheet.markers.map((marker) => (free(marker.layerId) ? { ...marker, xIn: marker.xIn + dxIn, yIn: marker.yIn + dyIn } : marker)),
      ...(sheet.pathways
        ? {
            pathways: sheet.pathways.map((pathway) =>
              free(pathway.layerId) ? { ...pathway, points: pathway.points.map((point) => ({ xIn: point.xIn + dxIn, yIn: point.yIn + dyIn })) } : pathway,
            ),
          }
        : {}),
    },
  };
}
