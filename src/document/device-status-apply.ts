import type { Device } from "./device.ts";
import type { DeviceStatus } from "./device-status.ts";

/**
 * Set many Devices' status at once (one undo step). New drops the field, as
 * an old job reads. Relocate keeps the spot the Device stands on as its old
 * spot (dashed on the plan); `to` puts the Device at its new spot. A Device
 * already relocated keeps its old spot, so marking it again never loses it.
 * Leaving Relocate drops the old spot and the Device stays where it is.
 *
 * A tagged camera found to be existing (EDC's Bellmawr set, KAL-685): set from new work to Existing, its tag
 * leaves the plan and prints in the Removed box on its Sheet (`removedTag`). `dropsTag` says which Devices do
 * that; set back to new work, the tag prints on the plan again.
 */
export function withDeviceStatus(devices: readonly Device[], ids: readonly string[], status: DeviceStatus, to?: { readonly xIn: number; readonly yIn: number }, relocatedFrom?: string, dropsTag?: (device: Device) => boolean): readonly Device[] {
  const want = new Set(ids);
  let changed = false;
  const next = devices.map((device) => {
    if (!want.has(device.id)) return device;
    const { status: _s, movedFrom: _m, relocatedFrom: _r, removedTag: _t, ...rest } = device;
    let out: Device = rest;
    if (status === "relocate") {
      const p = device.placement;
      const from = device.movedFrom ?? (p.kind === "placed" ? { xIn: p.xIn, yIn: p.yIn } : undefined);
      const placement = to && p.kind === "placed" ? { ...p, xIn: to.xIn, yIn: to.yIn } : p;
      // Where it came from in words: typed now, else kept from before (a second relocate keeps the first words).
      const words = relocatedFrom === undefined ? device.relocatedFrom : relocatedFrom.trim() || undefined;
      out = { ...rest, placement, status, ...(from ? { movedFrom: from } : {}), ...(words ? { relocatedFrom: words } : {}) };
    } else if (status === "existing") {
      const removed = device.status === "existing" ? device.removedTag : dropsTag?.(device) ? device.name : undefined;
      // The owner's unit kept but moved here, its lines reconnected (`existing --from "Storage 101"`): Fox Lane MS moves
      // its existing PA rack and reconnects every line (blind test set 9 job 01, E5.01 key note 3). It stays the owner's,
      // so nothing is bought; the Bill of Materials' Relocate line names the move.
      const words = relocatedFrom === undefined ? (device.status === "existing" ? device.relocatedFrom : undefined) : relocatedFrom.trim() || undefined;
      out = { ...rest, status, ...(removed ? { removedTag: removed } : {}), ...(words ? { relocatedFrom: words } : {}) };
    } else if (status === "replace") {
      // Where the old unit hangs, when the new one goes elsewhere: typed now, else kept from before.
      const words = relocatedFrom === undefined ? (device.status === "replace" ? device.relocatedFrom : undefined) : relocatedFrom.trim() || undefined;
      out = { ...rest, status, ...(words ? { relocatedFrom: words } : {}) };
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
  return a.status === b.status && a.removedTag === b.removedTag && a.relocatedFrom === b.relocatedFrom && a.movedFrom?.xIn === b.movedFrom?.xIn && a.movedFrom?.yIn === b.movedFrom?.yIn && spot;
}
