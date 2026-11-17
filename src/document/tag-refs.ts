import { deviceField, withDeviceField, type Device } from "./device.ts";

/**
 * Fields that name another Device by its tag: a door's Panel (its ACP, a subpanel's controller, a wireless
 * lock's gateway) and a Device's switch when that is field gear on the plan (a Gridless Sentry, a radio).
 * A tag that changes (typed, renumbered, a gap closed by a delete) takes these with it (bughunt nov17): a door
 * whose Panel still named "ACP-2-01" after its ACP became ACP-2-05 lost the name on the next open and slid onto
 * another panel. The same list back when no tag changed.
 */
export function withTagRefsFollowing(before: readonly Device[], after: readonly Device[]): readonly Device[] {
  const now = new Map(after.map((device) => [device.id, device.name]));
  const renamed = new Map<string, string>();
  for (const device of before) {
    const next = now.get(device.id);
    if (next !== undefined && next !== device.name) renamed.set(device.name.trim().toLowerCase(), next);
  }
  if (renamed.size === 0) return after;
  // A name a gone Device had, now another's: a door's Panel that named the gone one must not slide onto the new
  // holder. A switch does: deleting a closet's Switch Device hands its cables to the Switch Device that takes
  // its tag (bughunt 6), so the switch field only follows true renames.
  const taken = new Set(after.map((device) => device.name.trim().toLowerCase()));
  const goneTaken = new Set<string>();
  for (const device of before) {
    const key = device.name.trim().toLowerCase();
    if (!now.has(device.id) && taken.has(key) && !renamed.has(key)) goneTaken.add(key);
  }
  const follow = (value: string, clearGone: boolean): string | null => {
    const text = value.trim();
    if (!text) return null;
    // "Main/ACP-1-01": a tag written with its building (KAL-632).
    const cut = text.lastIndexOf("/");
    const building = cut >= 0 ? text.slice(0, cut + 1) : "";
    const key = text.slice(cut + 1).trim().toLowerCase();
    const next = renamed.get(key) ?? (clearGone && goneTaken.has(key) ? "" : undefined);
    if (next === undefined) return null;
    return next ? `${building}${next}` : "";
  };
  let changed = false;
  const out = after.map((device) => {
    let next = device;
    const panel = follow(deviceField(device, "panel"), true);
    if (panel !== null) next = withDeviceField(next, "panel", panel);
    const sw = device.patch ? follow(device.patch.switch ?? "", false) : null;
    if (sw !== null) next = { ...next, patch: { ...next.patch, switch: sw } };
    if (next !== device) changed = true;
    return next;
  });
  return changed ? out : after;
}
