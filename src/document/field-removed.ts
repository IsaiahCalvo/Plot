import { deviceSuiteId, parseDevice, type Device } from "./device.ts";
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

/**
 * The shared ids this job deleted, after a change to its Devices. Only one another app made is kept: a crew's own Device
 * goes on coming whole in each file from Survey until Survey reads Plot's job, and was offered again after it was deleted
 * here (KAL-1055). The same list when nothing went.
 */
export function goneForField(document: PlotDocument, devices: readonly Device[]): readonly string[] | undefined {
  const here = new Set(devices.map(deviceSuiteId));
  const was = document.fieldGone ?? [];
  const went = document.devices.filter((one) => one.suiteId && one.suiteId !== one.id && !here.has(one.suiteId)).map((one) => one.suiteId!);
  if (!went.length && !was.some((id) => here.has(id))) return document.fieldGone;
  const now = [...new Set([...was.filter((id) => !here.has(id)), ...went])];
  return now.length ? now : undefined;
}

/** From the job file. */
export function parseFieldGone(raw: unknown): readonly string[] | undefined {
  const out = Array.isArray(raw) ? raw.filter((id): id is string => typeof id === "string" && id !== "") : [];
  return out.length ? out : undefined;
}
