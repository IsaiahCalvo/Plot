import { requireViewportPoint, type Block, type Device } from "./device.ts";
import { normalAim, withPartSpot } from "./part-spots.ts";
import type { Sheet } from "./sheet.ts";
import type { Typical } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

/** What `setDevicePartSpot` asks: a spot for one part of a Device's Typical, or null to take it off the plan. */
export type PartSpotInput = { readonly sheetId: string; readonly xIn: number; readonly yIn: number; readonly tag: string; readonly aim?: string };

type Host = {
  readonly devices: readonly Device[];
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
  readonly typicals: readonly Typical[];
  readonly stencil: { readonly blocks: readonly Block[] };
};

/** The parts of a Device's Typical that can take a spot on a plan: every part its wiring names. */
export function placeableParts(host: Host, device: Device): { id: string; label: string; kind: string }[] {
  const wiring = deviceTypical(host, device)?.wiring;
  return (wiring?.parts ?? []).map((part) => ({ id: part.id, label: part.label, kind: String(part.kind) }));
}

/** The Devices after one part's spot is set or cleared. Refuses a part the Typical lacks, a missing Sheet or a spot off it. */
export function applyPartSpot(host: Host, deviceId: string, partId: string, spot: PartSpotInput | null): Device[] {
  const at = host.devices.findIndex((device) => device.id === deviceId);
  if (at < 0) throw new Error("That Block is gone");
  const device = host.devices[at]!;
  const parts = placeableParts(host, device);
  if (spot && !parts.some((part) => part.id === partId)) {
    throw new Error(parts.length ? `${device.name}'s Typical has no part ${partId}. Its parts: ${parts.map((part) => part.id).join(", ")}.` : `${device.name} has no Typical with parts to place.`);
  }
  let next: Device;
  if (!spot) next = withPartSpot(device, partId, null);
  else {
    const sheet = host.sections.flatMap((section) => section.sheets).find((item) => item.id === spot.sheetId);
    if (!sheet) throw new Error("That Page is gone");
    requireViewportPoint(sheet, spot.xIn, spot.yIn);
    const aim = spot.aim === undefined ? null : normalAim(spot.aim);
    if (spot.aim !== undefined && spot.aim.trim() && !aim) throw new Error(`Aim ${spot.aim} is no direction. Give a compass point (N, E, SW) or degrees from north (95).`);
    next = withPartSpot(device, partId, { partId, sheetId: sheet.id, xIn: spot.xIn, yIn: spot.yIn, tag: spot.tag.trim().slice(0, 40), ...(aim ? { aim } : {}) });
  }
  return host.devices.map((item, i) => (i === at ? next : item));
}
