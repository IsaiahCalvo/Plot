import type { Device } from "./device.ts";

/**
 * A tag names one Device inside its Building (Isaiah, 2026-11-16: tags restart per building, KAL-632). EDC's
 * Bellmawr set restarts INT-1 and EXT-1 in each school (blind test 02), so the same tag in two Buildings is fine.
 * A Device's Building is its plan Sheet's. A Device with no Building (unplaced, or on a Sheet with none) could be
 * anywhere, so its tag must differ from every other Device's, as before.
 */

type Sections = readonly { readonly sheets: readonly { readonly id: string; readonly building?: string }[] }[];
type Tagged = Pick<Device, "id" | "name"> & { readonly placement?: Device["placement"]; readonly building?: string };

const key = (name: string | undefined): string => (name ?? "").trim().replace(/\s+/g, " ").toUpperCase();

const kept = new WeakMap<object, ReadonlyMap<string, string>>();

/** Each Sheet's Building as typed, by Sheet id ("" for none). Kept per page list: a big job asks once per cable and Device (KAL-973). */
function buildingsBySheet(sections: Sections | undefined): ReadonlyMap<string, string> {
  const known = sections && kept.get(sections);
  if (known) return known;
  const out = new Map<string, string>();
  if (sections) kept.set(sections, out);
  for (const section of sections ?? []) for (const sheet of section.sheets) if ((sheet.building ?? "").trim()) out.set(sheet.id, sheet.building!.trim());
  return out;
}

/** A Device's Building as typed on its Sheet, "" for none. */
export function tagBuildingOf(device: Tagged, sections: Sections | undefined, bySheet = buildingsBySheet(sections)): string {
  const place = device.placement;
  if (place?.kind !== "placed") return "";
  // A part of the plan that shows another Building (floor-areas.ts) names it on the Device.
  return device.building?.trim() || bySheet.get(place.sheetId) || "";
}

/** Whether two Devices' tags must differ: the same Building, or either has none. */
function clash(a: string, b: string): boolean {
  return !a || !b || key(a) === key(b);
}

/** Another Device that already holds this tag where `device` is, or undefined. Capitals do not count (bughunt 5). */
export function tagTakenBy<T extends Tagged>(devices: readonly T[], device: Tagged, tag: string, sections: Sections | undefined): T | undefined {
  const bySheet = buildingsBySheet(sections);
  const own = tagBuildingOf(device, sections, bySheet);
  const wanted = key(tag);
  return devices.find((item) => item.id !== device.id && key(item.name) === wanted && clash(own, tagBuildingOf(item, sections, bySheet)));
}

/** Devices that share one tag inside one Building, each group with its Building's name ("" for none). */
export function sameTagGroups<T extends Tagged>(devices: readonly T[], sections: Sections | undefined): { readonly building: string; readonly devices: readonly T[] }[] {
  const bySheet = buildingsBySheet(sections);
  const byTag = new Map<string, T[]>();
  for (const device of devices) {
    const tag = key(device.name);
    byTag.set(tag, [...(byTag.get(tag) ?? []), device]);
  }
  const out: { building: string; devices: T[] }[] = [];
  for (const same of byTag.values()) {
    if (same.length < 2) continue;
    const loose = same.filter((device) => !tagBuildingOf(device, sections, bySheet));
    const named = new Map<string, { building: string; devices: T[] }>();
    for (const device of same) {
      const building = tagBuildingOf(device, sections, bySheet);
      if (!building) continue;
      const group = named.get(key(building)) ?? { building, devices: [] };
      group.devices.push(device);
      named.set(key(building), group);
    }
    // A Device with no Building clashes with the tag in every Building.
    if (named.size === 0) out.push({ building: "", devices: loose });
    for (const group of named.values()) if (group.devices.length + loose.length > 1) out.push({ building: named.size > 1 || loose.length === 0 ? group.building : "", devices: [...group.devices, ...loose] });
  }
  return out;
}

/**
 * Items that share one tag, split by Building: a cable tag repeats only inside one Building, as a Device tag does
 * (KAL-692: PA-01-01 on each school's head end, blind test 04). An item with no Building joins every group.
 */
export function byBuilding<T>(items: readonly T[], buildingOf: (item: T) => string): T[][] {
  const loose = items.filter((item) => !buildingOf(item).trim());
  const named = new Map<string, T[]>();
  for (const item of items) {
    const building = key(buildingOf(item));
    if (building) named.set(building, [...(named.get(building) ?? []), item]);
  }
  if (named.size === 0) return [loose];
  return [...named.values()].map((group) => [...group, ...loose]);
}
