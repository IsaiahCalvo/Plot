import type { Device } from "../device.ts";
import { typicalWiring } from "../typical-gen-input.ts";
import { findTypical, type Typical } from "../typicals.ts";
import { tagNumber, type TagHost } from "./tag-number.ts";

/**
 * PIM runs are numbered across a floor, not per Block: a C2 door (CR-2-01) and an M4 gateway (GW-2-01)
 * both used their own Device number and both ran PIM-02-01, so Issue warned "2 cables are tagged
 * PIM-02-01". Every Device on a floor that runs a PIM-xx-yy cable takes the next PIM number, in floor
 * then tag order, so the labels read PIM-02-01 and PIM-02-02 (ruling 2026-10-03, decisions audit 5).
 */

type Host = { readonly devices: readonly Device[]; readonly typicals: readonly Typical[] };

const PIM_HEAD = /^PIM-/i;

/** The rule or a wiring label names a PIM cable, "PIM-xx-yy". */
export function isPimRule(rule: string | undefined): boolean {
  return PIM_HEAD.test((rule ?? "").trim());
}

function runsPim(host: Host, device: Device): boolean {
  const ref = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  if (!ref) return false;
  if (isPimRule(ref.cableLabelRule)) return true;
  return (typicalWiring(ref)?.cables ?? []).some((cable) => isPimRule(cable.label));
}

function byTag(a: Device, b: Device): number {
  return a.buildingFloor - b.buildingFloor || a.seriesId.localeCompare(b.seriesId) || a.sequence - b.sequence || a.name.localeCompare(b.name);
}

/** Built once per Device list: a schedule asks for every Device. */
const cache = new WeakMap<readonly Device[], WeakMap<readonly Typical[], Map<string, number>>>();

function numbers(host: Host): Map<string, number> {
  let byTypicals = cache.get(host.devices);
  if (!byTypicals) cache.set(host.devices, (byTypicals = new WeakMap()));
  let out = byTypicals.get(host.typicals);
  if (out) return out;
  out = new Map();
  const count = new Map<number, number>();
  for (const device of host.devices.filter((d) => runsPim(host, d)).sort(byTag)) {
    const n = (count.get(device.buildingFloor) ?? 0) + 1;
    count.set(device.buildingFloor, n);
    out.set(device.id, n);
  }
  byTypicals.set(host.typicals, out);
  return out;
}

/** This Device's PIM number on its floor; its own Device number when it runs no PIM. */
export function pimNumber(host: Host, device: Device): number {
  return numbers(host).get(device.id) ?? device.sequence;
}

/**
 * The Device with its sequence swapped for the number its tags carry, for cableTag(rule, device):
 * its PIM number on a PIM label, else its tag number (tag-number.ts: its own, unless a clash moved it).
 */
export function numberedFor<T extends Device>(host: Host & Partial<TagHost>, device: T, rule: string): T {
  const n = isPimRule(rule) ? pimNumber(host, device) : tagNumber(host, device);
  return n === device.sequence ? device : { ...device, sequence: n };
}
