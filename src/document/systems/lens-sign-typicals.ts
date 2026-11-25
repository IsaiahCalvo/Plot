import { deviceBuilding } from "../closet-homes.ts";
import type { Device } from "../device.ts";
import { typicalOfDevice, type SystemHost } from "./host.ts";
import { lensDevices } from "./lens-roles.ts";

/**
 * ATS signboards and their integrator, as American Time sells them: one EverAlert Integrator per system, beside the
 * LENS head end, and any number of EverAlert displays on Wi-Fi (American Time PS03188; docs/reference/lens-design.md 4
 * and T8). X8 is the first sign with its integrator; X15 is each sign past it. Thirteen signs on X8 bought 13
 * integrators and 2,920 ft of 18/2 (blind test set 4, job 04 bug 2).
 */

export const ATS_INTEGRATOR_ID = "lib-lens-x8";
export const ATS_SIGN_ID = "lib-lens-x15";
export const ATS_SIGN_CODE = "X15";

const onX8 = (host: SystemHost, device: Device): boolean => typicalOfDevice(host, device)?.library?.id === ATS_INTEGRATOR_ID;

/** Each LENS system's ATS Devices, by the building or own site they sit in (lens-roles.ts). */
function atsBySystem(host: SystemHost): Map<string, Device[]> {
  const out = new Map<string, Device[]>();
  for (const one of lensDevices(host)) {
    if (one.role !== "ats") continue;
    const key = (one.building ?? "").toLowerCase();
    out.set(key, [...(out.get(key) ?? []), one.device]);
  }
  return out;
}

/**
 * The new ATS Devices (ids in `fresh`) on X8 that should be X15: each one in a system that already has an ATS on X8,
 * from before this batch or earlier in it. The first in a system keeps the integrator.
 */
export function newSignsPastIntegrator(host: SystemHost, fresh: ReadonlySet<string>): Device[] {
  const out: Device[] = [];
  for (const group of atsBySystem(host).values()) {
    let held = group.some((device) => !fresh.has(device.id) && onX8(host, device));
    for (const device of group) {
      if (!fresh.has(device.id) || !onX8(host, device)) continue;
      if (held) out.push(device);
      held = true;
    }
  }
  return out;
}

/** Each system with more than one ATS on X8: the one that keeps the integrator, and the rest, which buy one each. */
export function extraIntegrators(host: SystemHost): { keep: Device; extra: Device[] }[] {
  const out: { keep: Device; extra: Device[] }[] = [];
  for (const group of atsBySystem(host).values()) {
    const on = group.filter((device) => onX8(host, device));
    if (on.length > 1) out.push({ keep: on[0]!, extra: on.slice(1) });
  }
  return out;
}

/** A Device as the command line names it: "Middle School/ATS-1-02" when another building has the same tag. */
export function cliRef(host: SystemHost, device: Device): string {
  const shared = host.devices.filter((one) => one.name === device.name).length > 1;
  const building = shared ? deviceBuilding(host as never, device).trim() : "";
  const ref = building ? `${building}/${device.name}` : device.name;
  return /\s/.test(ref) ? `"${ref}"` : ref;
}
