import { deviceBuilding } from "../closet-homes.ts";
import type { Device } from "../device.ts";
import { planScaleOf } from "../pathways.ts";
import { typicalOfDevice, type SystemHost } from "./host.ts";
import { isHead, lensDevices } from "./lens-roles.ts";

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

/** X8's note 1: the 18/2 from the LENS relay to the integrator's Input 1 stays at 15 ft or less (American Time). */
const BESIDE_HEAD_FT = 15;

/**
 * X8 Devices that stand for the integrator alone: drawn within 15 ft of their system's LENS head end, where X8's own
 * note 1 mounts it, while the system has other signs. Each such one buys the integrator but no display, as each sign
 * mark buys one display: the integrator beside LENS in each of Brigantine's two buildings bought 15 displays for 13
 * signs (blind test set 4, job 04, round 2 bug 3; American Time PS03188 sells the integrator and each display apart).
 */
export function integratorOnlyIds(host: SystemHost): Set<string> {
  const out = new Set<string>();
  const all = lensDevices(host);
  const sheets = (host.sections ?? []).flatMap((section) => section.sheets);
  for (const group of atsBySystem(host).values()) {
    if (group.length < 2) continue;
    const building = (device: Device) => (all.find((one) => one.device === device)?.building ?? "").toLowerCase();
    const heads = all.filter((one) => isHead(one.role) && (one.building ?? "").toLowerCase() === building(group[0]!)).map((one) => one.device);
    for (const device of group) {
      if (!onX8(host, device) || device.placement.kind !== "placed") continue;
      const sheet = sheets.find((one) => one.id === (device.placement as { sheetId: string }).sheetId);
      if (!sheet) continue;
      const scale = planScaleOf(sheet);
      const at = device.placement;
      const near = (head: Device) => head.placement.kind === "placed" && head.placement.sheetId === sheet.id && Math.hypot(head.placement.xIn - at.xIn, head.placement.yIn - at.yIn) / (scale! * 12) <= BESIDE_HEAD_FT;
      if (scale && scale > 0 && heads.some(near)) out.add(device.id);
    }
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
