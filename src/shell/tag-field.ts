import { formatDeviceName, type Device, type Stencil } from "../document/device.ts";
import type { PlotAction } from "../document/model.ts";

/** What the Tag field shows while it is empty: clear a Tag and Plot gives the number back. */
export const TAG_PLACEHOLDER = "Plot numbers it";

export const TAG_TIP = "Type a Tag to rename this Block. Clear it and Plot numbers it again.";

/** The Tag Plot gives this Device from its Series, floor and number, or none when its Series is gone. */
export function plotsOwnTag(stencil: Pick<Stencil, "series">, device: Pick<Device, "seriesId" | "buildingFloor" | "sequence">): string | null {
  const series = stencil.series.find((item) => item.id === device.seriesId);
  return series ? formatDeviceName(series, device.buildingFloor, device.sequence) : null;
}

/**
 * A Tag typed in the Block panel. It sends the Schedule's own rename, so the
 * same checks run: no blank, and no Tag another Block in the Project has.
 * An emptied field asks for Plot's own number back. `null` means no change.
 */
export function tagFieldEdit(
  host: { readonly stencil: Pick<Stencil, "series">; readonly devices: readonly Device[] },
  deviceId: string,
  typed: string,
): { action: PlotAction; done: string } | string | null {
  const device = host.devices.find((item) => item.id === deviceId);
  if (!device) return "That Block is gone";
  const value = typed.trim();
  if (value === "") {
    const own = plotsOwnTag(host.stencil, device);
    if (!own) return "Type a Tag";
    if (own === device.name) return null;
    return { action: { type: "editScheduleField", deviceId, field: "tag", value: own }, done: `Plot numbers it ${own} again` };
  }
  if (value === device.name) return null;
  return { action: { type: "editScheduleField", deviceId, field: "tag", value }, done: `Block renamed ${value}` };
}
