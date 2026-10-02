import type { Device } from "./device.ts";
import { headingBetween } from "./range-geometry.ts";
import { patchDeviceRange, type DeviceRangePatch } from "./range.ts";

/**
 * The two coverage edits (docs/ui/build-v4/TOOLS-2.md), pure over the Device
 * list so model.ts only wires them: typed coverage on one Device, and "Aim
 * at", which turns two radios to face each other in one step.
 */

export function withDeviceRange(devices: readonly Device[], deviceId: string, patch: DeviceRangePatch): Device[] {
  const at = devices.findIndex((device) => device.id === deviceId);
  if (at < 0) throw new Error("That Device is gone");
  const device = devices[at]!;
  const range = patchDeviceRange(device.range, patch);
  const { range: _old, ...rest } = device;
  const next: Device = range ? { ...rest, range } : rest;
  return devices.map((item, i) => (i === at ? next : item));
}

/**
 * Point `deviceId` at `targetId` and `targetId` back at it, and remember the
 * pair. Each radio drops any older pairing it had, so a third radio left
 * behind stops naming either one.
 */
export function aimRadioPair(devices: readonly Device[], deviceId: string, targetId: string): Device[] {
  if (deviceId === targetId) throw new Error("Pick another radio. A radio can't aim at itself.");
  const a = devices.find((device) => device.id === deviceId);
  const b = devices.find((device) => device.id === targetId);
  if (!a || !b) throw new Error("That radio is gone");
  if (a.placement.kind !== "placed" || b.placement.kind !== "placed") throw new Error("Place both radios on a plan first.");
  if (a.placement.sheetId !== b.placement.sheetId) throw new Error("Put both radios on one Sheet to aim them.");
  const pa = { xIn: a.placement.xIn, yIn: a.placement.yIn };
  const pb = { xIn: b.placement.xIn, yIn: b.placement.yIn };
  if (Math.hypot(pa.xIn - pb.xIn, pa.yIn - pb.yIn) < 1e-6) throw new Error("The two radios sit on one spot. Move one first.");
  const there = headingBetween(pa, pb);
  const back = (there + 180) % 360;
  let out = devices.map((device) => {
    if (device.id !== a.id && device.id !== b.id && (device.range?.linkTo === a.id || device.range?.linkTo === b.id)) {
      return withDeviceRange([device], device.id, { linkTo: null })[0]!;
    }
    return device;
  });
  out = withDeviceRange(out, a.id, { headingDeg: there, linkTo: b.id });
  out = withDeviceRange(out, b.id, { headingDeg: back, linkTo: a.id });
  return out;
}
