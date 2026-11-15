import type { Device } from "./device.ts";
import type { DeviceStatus } from "./device-status.ts";

/**
 * Set many Devices' status at once (one undo step). New drops the field, as
 * an old job reads. Relocate keeps the spot the Device stands on as its old
 * spot (dashed on the plan); `to` puts the Device at its new spot. A Device
 * already relocated keeps its old spot, so marking it again never loses it.
 * Leaving Relocate drops the old spot and the Device stays where it is.
 */
export function withDeviceStatus(devices: readonly Device[], ids: readonly string[], status: DeviceStatus, to?: { readonly xIn: number; readonly yIn: number }, relocatedFrom?: string): readonly Device[] {
  const want = new Set(ids);
  let changed = false;
  const next = devices.map((device) => {
    if (!want.has(device.id)) return device;
    const { status: _s, movedFrom: _m, relocatedFrom: _r, ...rest } = device;
    let out: Device = rest;
    if (status === "relocate") {
      const p = device.placement;
      const from = device.movedFrom ?? (p.kind === "placed" ? { xIn: p.xIn, yIn: p.yIn } : undefined);
      const placement = to && p.kind === "placed" ? { ...p, xIn: to.xIn, yIn: to.yIn } : p;
      // Where it came from in words: typed now, else kept from before (a second relocate keeps the first words).
      const words = relocatedFrom === undefined ? device.relocatedFrom : relocatedFrom.trim() || undefined;
      out = { ...rest, placement, status, ...(from ? { movedFrom: from } : {}), ...(words ? { relocatedFrom: words } : {}) };
    } else if (status !== "new") {
      out = { ...rest, status };
    }
    if (same(device, out)) return device;
    changed = true;
    return out;
  });
  return changed ? next : devices;
}

function same(a: Device, b: Device): boolean {
  const pa = a.placement;
  const pb = b.placement;
  const spot = pa.kind !== "placed" || pb.kind !== "placed" || (pa.xIn === pb.xIn && pa.yIn === pb.yIn);
  return a.status === b.status && a.relocatedFrom === b.relocatedFrom && a.movedFrom?.xIn === b.movedFrom?.xIn && a.movedFrom?.yIn === b.movedFrom?.yIn && spot;
}
