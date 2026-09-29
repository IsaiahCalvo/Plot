import type { Device } from "./device.ts";
import type { Sheet } from "./sheet.ts";
import { translateShape } from "./shapes.ts";

/**
 * Move plan (critique 4, finding 1). The Underlay is the architect's drawing
 * that every Device, Shape and Marker was put on, so moving it alone strands
 * all of them off their rooms. Move plan carries them along by default, the
 * way Rayon, AutoCAD and Bluebeam move a view's contents together.
 *
 * Positions are Viewport inches. Nothing is clamped to the frame: a plan slid
 * half out of the frame keeps its Devices on their rooms, and sliding it back
 * puts every one of them exactly where it was.
 */
export function shiftPlanContents(input: {
  sheet: Sheet;
  devices: readonly Device[];
  dxIn: number;
  dyIn: number;
}): { sheet: Sheet; devices: Device[] } {
  const { sheet, dxIn, dyIn } = input;
  if (!Number.isFinite(dxIn) || !Number.isFinite(dyIn)) {
    throw new Error("Move the plan by a real distance");
  }
  const devices = input.devices.map((device) => {
    const place = device.placement;
    if (place.kind !== "placed" || place.sheetId !== sheet.id) {
      return device;
    }
    return { ...device, placement: { ...place, xIn: place.xIn + dxIn, yIn: place.yIn + dyIn } };
  });
  return {
    devices,
    sheet: {
      ...sheet,
      shapes: sheet.shapes.map((shape) => translateShape(shape, dxIn, dyIn)),
      markers: sheet.markers.map((marker) => ({ ...marker, xIn: marker.xIn + dxIn, yIn: marker.yIn + dyIn })),
    },
  };
}
