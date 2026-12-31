import { parseDevice, type Device } from "./device.ts";
import type { PlotDocument } from "./model.ts";
import { allSheets, holdsDevices } from "./sheet.ts";

/**
 * Devices deleted here because the field deleted them (KAL-1055). The crew may bring one back with Undo. Survey then
 * holds its Tag, spot and words, but not its Typical, cable or Schedule facts, so the job keeps the whole Device.
 */

/** One that can go back: its Sheet and its Block are still in the job, and it isn't. */
export function fieldRemovedDevice(document: PlotDocument, deviceId: string): Device | undefined {
  const kept = document.fieldRemoved?.find((one) => one.id === deviceId);
  if (!kept || kept.placement.kind !== "placed" || document.devices.some((one) => one.id === deviceId)) return undefined;
  const { sheetId } = kept.placement;
  const sheet = allSheets(document).find((one) => one.id === sheetId);
  return sheet && holdsDevices(sheet) && document.stencil.blocks.some((block) => block.id === kept.blockId) ? kept : undefined;
}

/** From the job file. One that can't be read is left out: the job opens without it. */
export function parseFieldRemoved(raw: unknown): readonly Device[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out = raw.flatMap((one) => {
    try {
      return [parseDevice(one)];
    } catch {
      return [];
    }
  });
  return out.length ? out : undefined;
}
