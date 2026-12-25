import { closetSettingOf, closetSwitchByOthers, type NetworkHost } from "../closet-network.ts";
import { equipmentOf, type Equipment, type LinkLists } from "./types.ts";

type Host = LinkLists & NetworkHost;

/** A closet id any case and spacing, as the wall fields key closets. */
function keyOf(id: string): string {
  return id.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Who furnishes this switch by its wall box, when he said so: `gear set <closet> SW-1 --by others` (or `--by edc`).
 * The closet's first switch is the box `sw1`; a switch he added is `add#<n>`, tagged as he typed it or SW-1, SW-2 in
 * the order added (land-all.ts addedSwitches). Undefined when he set nothing.
 */
function boxByOthers(host: Host, eq: Equipment): boolean | undefined {
  if (!eq.closetId) return undefined;
  const store = (host.overrides ?? {}) as Record<string, { value?: unknown } | undefined>;
  const prefixes = [...new Set([`wall/${eq.closetId}/`, `wall/${keyOf(eq.closetId)}/`])];
  const read = (slot: string): boolean | undefined => {
    for (const prefix of prefixes) {
      const value = store[`${prefix}${slot}/byOthers`]?.value;
      if (typeof value === "boolean") return value;
    }
    return undefined;
  };
  const first = equipmentOf(host).find((item) => item.kind === "switch" && item.closetId === eq.closetId);
  if (first?.id === eq.id) {
    const said = read("sw1");
    if (said !== undefined) return said;
  }
  const name = eq.name.trim().toUpperCase();
  const added = prefixes.flatMap((prefix) => addedSwitchBoxes(store).get(prefix) ?? []).sort((a, b) => a.n - b.n);
  const at = added.findIndex((box, index) => (box.tag?.trim() || `SW-${index + 1}`).toUpperCase() === name);
  return at >= 0 ? read(`add#${added[at]!.n}`) : undefined;
}

const addedCache = new WeakMap<object, Map<string, { n: number; tag?: string }[]>>();

/** The switch boxes he added, by their `wall/<closet>/` prefix, read once per store (every cable asks). */
function addedSwitchBoxes(store: Record<string, { value?: unknown } | undefined>): Map<string, { n: number; tag?: string }[]> {
  const cached = addedCache.get(store);
  if (cached) return cached;
  const out = new Map<string, { n: number; tag?: string }[]>();
  for (const [key, item] of Object.entries(store)) {
    const hit = /^(wall\/.+\/)add#(\d+)\/box$/.exec(key);
    const box = item?.value as { id?: string; tag?: string } | undefined;
    if (!hit || !/^SW\d+$/i.test(box?.id ?? "")) continue;
    out.set(hit[1]!, [...(out.get(hit[1]!) ?? []), { n: Number(hit[2]), ...(box?.tag ? { tag: box.tag } : {}) }]);
  }
  addedCache.set(store, out);
  return out;
}

/**
 * The owner's switch, whose IT gives each port: Land all numbers none there (fixes 29; blind test 2, job 05 bug B1). It
 * is a switch in the owner's rack on the owner's network (`closet wall --rack existing --network others`), the first
 * switch or one he added there, unless he set it EDC's (`gear set --by edc`). A switch by others in a new rack still
 * takes Plot's port numbers, as Land all gave them before.
 */
export function isOwnersSwitch(host: Host, eq: Equipment | null | undefined): boolean {
  if (!eq || eq.kind !== "switch") return false;
  if (boxByOthers(host, eq) === false) return false;
  if (!eq.closetId || eq.deviceId) return false;
  return closetSettingOf(host, eq.closetId)?.rack === "existing" && closetSwitchByOthers(host, eq.closetId);
}

/**
 * Whether a blank port on this switch is landed, "port by owner IT": the owner's switch above, or any switch marked by
 * others that he has not set EDC's (Issue and the schedules read it so since fixes 29).
 */
export function ownerGivesPort(host: Host, eq: Equipment | null | undefined): boolean {
  if (!eq || eq.kind !== "switch") return false;
  const said = boxByOthers(host, eq);
  if (said !== undefined) return said;
  return eq.byOthers === true || isOwnersSwitch(host, eq);
}
