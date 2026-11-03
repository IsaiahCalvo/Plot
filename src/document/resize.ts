import type { Device } from "./device.ts";
import { isLayerLocked } from "./layers.ts";
import { requireSize, scaleShape, type Shape } from "./shapes.ts";
import type { Sheet } from "./sheet.ts";

export const MIN_RESIZE_RATIO = 1e-4;
export const MAX_RESIZE_RATIO = 40;

function requireRatio(ratio: number): number {
  if (typeof ratio !== "number" || !Number.isFinite(ratio)) {
    throw new Error("Type a resize ratio");
  }
  if (ratio <= 0) {
    throw new Error("Type a resize ratio above 0");
  }
  if (ratio < MIN_RESIZE_RATIO) {
    throw new Error("Resize ratio is too small");
  }
  if (ratio > MAX_RESIZE_RATIO) {
    throw new Error("Resize ratio is too large");
  }
  return ratio;
}

export function resizeDeviceOn(input: {
  devices: readonly Device[];
  sheet: Sheet;
  deviceId: string;
  widthIn: number;
  heightIn: number;
  /** Where its center goes: a corner drag holds the far corner still (Survey), so the center moves. */
  center?: { xIn: number; yIn: number };
}): Device[] {
  const current = input.devices.find((device) => device.id === input.deviceId);
  if (!current) {
    throw new Error("That Device is not in this Project");
  }
  if (current.placement.kind !== "placed" || current.placement.sheetId !== input.sheet.id) {
    throw new Error("Resize a Device that is on this Sheet");
  }
  if (isLayerLocked(input.sheet.layerStates, current.layerId)) {
    throw new Error("That Layer is locked on this Sheet");
  }
  const size = requireSize(input.widthIn, input.heightIn, "Device");
  return input.devices.map((device) => {
    if (device.id !== current.id || device.placement.kind !== "placed") {
      return device;
    }
    const at = input.center ? { xIn: input.center.xIn, yIn: input.center.yIn } : {};
    return { ...device, sizeOverride: true as const, placement: { ...device.placement, ...at, widthIn: size.widthIn, heightIn: size.heightIn } };
  });
}

export function resizeBlockOnSheetOn(input: {
  devices: readonly Device[];
  sheet: Sheet;
  blockId: string;
  widthIn: number;
  heightIn: number;
}): Device[] {
  const size = requireSize(input.widthIn, input.heightIn, "Block");
  let found = false;
  const next = input.devices.map((device) => {
    if (device.blockId !== input.blockId || device.placement.kind !== "placed" || device.placement.sheetId !== input.sheet.id) {
      return device;
    }
    found = true;
    if (isLayerLocked(input.sheet.layerStates, device.layerId)) {
      throw new Error("That Layer is locked on this Sheet");
    }
    return { ...device, sizeOverride: true as const, placement: { ...device.placement, widthIn: size.widthIn, heightIn: size.heightIn } };
  });
  if (!found) {
    throw new Error("That Block has no drop on this Sheet");
  }
  return next;
}

export function resizeSheetByRatioOn(input: {
  devices: readonly Device[];
  sheet: Sheet;
  ratio: number;
}): { devices: Device[]; sheet: Sheet } {
  const ratio = requireRatio(input.ratio);
  const devices = input.devices.map((device) => {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== input.sheet.id) {
      return device;
    }
    if (isLayerLocked(input.sheet.layerStates, device.layerId)) {
      throw new Error("That Layer is locked on this Sheet");
    }
    const widthIn = device.placement.widthIn * ratio;
    const heightIn = device.placement.heightIn * ratio;
    const size = requireSize(widthIn, heightIn, "Device");
    return { ...device, sizeOverride: true as const, placement: { ...device.placement, widthIn: size.widthIn, heightIn: size.heightIn } };
  });
  const shapes: Shape[] = input.sheet.shapes.map((shape) => {
    if (isLayerLocked(input.sheet.layerStates, shape.layerId)) {
      throw new Error("That Layer is locked on this Sheet");
    }
    return scaleShape(shape, ratio);
  });
  return { devices, sheet: { ...input.sheet, shapes } };
}
