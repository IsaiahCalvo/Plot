import { closetKeyOf, type ClosetBook, type ClosetSetting, type NetworkBy, type WallKind } from "./closets.ts";

/**
 * His closet edits: an existing wall nobody has measured (decision 1), who
 * furnishes the network gear (decision 5), and which closet a Device or a
 * whole floor homes to (riser decision 4). Each is one undo step; clearing an
 * override puts the Device back on the rule.
 */

export type ClosetAction =
  | { readonly type: "setClosetSetting"; readonly closetKey: string; readonly wall?: WallKind; readonly network?: NetworkBy }
  | { readonly type: "setDeviceCloset"; readonly deviceIds: readonly string[]; readonly closetKey: string | null }
  | { readonly type: "setFloorCloset"; readonly floor: number; readonly closetKey: string | null };

export const CLOSET_ACTION_TYPES: readonly ClosetAction["type"][] = ["setClosetSetting", "setDeviceCloset", "setFloorCloset"];

export function isClosetAction(action: { readonly type: string }): action is ClosetAction {
  return (CLOSET_ACTION_TYPES as readonly string[]).includes(action.type);
}

const WALLS: readonly WallKind[] = ["new", "existing"];
const NETWORKS: readonly NetworkBy[] = ["edc", "others"];

function without(map: Readonly<Record<string, string>> | undefined, keys: readonly string[]): Record<string, string> {
  const next = { ...(map ?? {}) };
  for (const key of keys) delete next[key];
  return next;
}

export function applyClosetAction(book: ClosetBook | undefined, action: ClosetAction): ClosetBook {
  const base: ClosetBook = book ?? {};
  switch (action.type) {
    case "setClosetSetting": {
      const key = closetKeyOf(action.closetKey);
      const old = base.settings?.find((s) => s.key === key) ?? { key };
      const next: ClosetSetting = {
        ...old,
        ...(action.wall && WALLS.includes(action.wall) ? { wall: action.wall } : {}),
        ...(action.network && NETWORKS.includes(action.network) ? { network: action.network } : {}),
      };
      return { ...base, settings: [...(base.settings ?? []).filter((s) => s.key !== key), next] };
    }
    case "setDeviceCloset": {
      const homes = without(base.homes, action.deviceIds);
      if (action.closetKey) for (const id of action.deviceIds) homes[id] = closetKeyOf(action.closetKey);
      return { ...base, homes };
    }
    case "setFloorCloset": {
      const floors = without(base.floors, [String(action.floor)]);
      if (action.closetKey) floors[String(action.floor)] = closetKeyOf(action.closetKey);
      return { ...base, floors };
    }
  }
}

function stringMap(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== "object") return undefined;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) if (typeof v === "string" && v) out[k] = v;
  return Object.keys(out).length ? out : undefined;
}

/** A PLT's closet book; anything malformed is dropped, never fatal. Absent stays absent. */
export function parseClosetBook(value: unknown): ClosetBook | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as Record<string, unknown>;
  const settings = Array.isArray(raw.settings)
    ? raw.settings.flatMap((s): ClosetSetting[] => {
        if (!s || typeof s !== "object" || typeof (s as ClosetSetting).key !== "string") return [];
        const one = s as ClosetSetting;
        return [{ key: one.key, ...(WALLS.includes(one.wall!) ? { wall: one.wall } : {}), ...(NETWORKS.includes(one.network!) ? { network: one.network } : {}) }];
      })
    : undefined;
  const homes = stringMap(raw.homes);
  const floors = stringMap(raw.floors);
  return { ...(settings?.length ? { settings } : {}), ...(homes ? { homes } : {}), ...(floors ? { floors } : {}) };
}
