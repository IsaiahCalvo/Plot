import type { Device } from "../device.ts";

/**
 * One Typical on two Blocks: each Block's cables take their own tag letters. I29's rule MS-xx-yy printed MS-01-01 for
 * both glass break GB-1-01 and motion sensor MS-1-01 when the GB Block shared I29, and job check failed "Two cables
 * share tag MS-01-01" (blind test set 9, job 03 bug 4). A cable tag reads as its Device's tag does (C-1-01 runs C-01-01),
 * so GB-1-01 runs GB-01-01. The speaker and sensor heads already work this way (resolve.ts speakerHead).
 *
 * Only when the label's letters are another Block's on the same Typical, and the label is letters then placeholders
 * (MS-xx-yy). A door's CR-D-xx-yy has its own middle and stays: a reader-led door CR-1-01 beside Door D-1-01 on A1
 * keeps both on CR-D-, kept apart by number (tag-number.ts).
 */

const SHAPE = /^([A-Za-z][A-Za-z0-9]*)(?:-[a-z]{2,})+$/;
const HEAD = /^([A-Za-z][A-Za-z0-9]*)-/;

const headsCache = new WeakMap<readonly Device[], Map<string, Set<string>>>();

/** Each Typical's Devices' tag heads, upper case, read once per Device list. */
function headsOnTypicals(devices: readonly Device[]): Map<string, Set<string>> {
  let known = headsCache.get(devices);
  if (!known) {
    known = new Map();
    for (const device of devices) {
      if (device.typical?.kind !== "ref") continue;
      const head = HEAD.exec(device.name.trim())?.[1]?.toUpperCase();
      if (!head) continue;
      const set = known.get(device.typical.typicalId) ?? new Set<string>();
      set.add(head);
      known.set(device.typical.typicalId, set);
    }
    headsCache.set(devices, known);
  }
  return known;
}

/** The head `device`'s cable takes under `label` (its head `head`): its own tag's letters on a shared Typical, else `head`. */
export function sharedTypicalHead(host: { readonly devices: readonly Device[] }, device: Device, head: string | undefined, label: string): string | undefined {
  if (!head || device.typical?.kind !== "ref" || !SHAPE.test(label.trim())) return head;
  const own = HEAD.exec(device.name.trim())?.[1];
  if (!own || !/^[A-Za-z]+$/.test(own) || own.toUpperCase() === head.toUpperCase()) return head;
  const heads = headsOnTypicals(host.devices).get(device.typical.typicalId);
  return heads?.has(head.toUpperCase()) ? own.toUpperCase() : head;
}

/** `label` with its head as `sharedTypicalHead` gives it. */
export function labelOnSharedTypical(host: { readonly devices: readonly Device[] }, device: Device, label: string): string {
  const head = HEAD.exec(label.trim())?.[1];
  const next = sharedTypicalHead(host, device, head, label);
  return head && next && next !== head ? `${next}${label.trim().slice(head.length)}` : label;
}
