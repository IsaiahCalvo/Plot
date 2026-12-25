import type { Zone } from "../systems/paging-zones.ts";
import type { Device } from "../device.ts";
import { groupNamesZone, zoneColorAt, zoneNameKey, type PagingPlan } from "../paging-plan.ts";

/** Where each zone is: a speaker's building, and the zones each building's amplifiers list with no speaker drawn. */
export type GroupPlaces = { readonly buildingOf: (device: Device) => string; readonly listed: readonly { readonly building: string; readonly words: string }[] };

/**
 * The Zone Schedule's zone groups (paging-plan.ts): one row a group, naming the zones it pages and how many speakers
 * that reaches. A group is software on the Nyquist controller, so it has no amplifier, line, taps or cable of its own.
 * Cells follow the schedule's 13 columns.
 */
export function groupRows(plan: PagingPlan | undefined, zones: readonly Zone[], at?: GroupPlaces): { deviceIds: string[]; cells: string[] }[] {
  return (plan?.groups ?? []).map((group) => {
    // A building's page-all reaches only that building's zones: each school's "4 Exterior" read 16 horns, both
    // buildings' together (blind test set 4, job 04, round 2 bug 2).
    const want = group.building?.trim().toLowerCase();
    const inBuilding = (zone: Zone) => !want || !at || zone.speakers.some((s) => at.buildingOf(s.device).trim().toLowerCase() === want);
    const members = zones.filter((zone) => inBuilding(zone) && group.zones.some((words) => groupNamesZone(words, zone)));
    // A zone an amplifier there lists with no speaker drawn runs on the existing wiring: named as it is, no "(no speaker)".
    const listed = (at?.listed ?? []).filter((one) => !want || one.building.trim().toLowerCase() === want).map((one) => one.words);
    const named = group.zones.map((words) => {
      const zone = members.find((one) => groupNamesZone(words, one));
      if (zone) return zone.number ? `${zone.number}${zone.name && zone.name !== zone.number ? ` ${zone.name}` : ""}` : zone.name;
      return listed.some((one) => zoneNameKey(one) === zoneNameKey(words)) ? words : `${words} (no speaker)`;
    });
    const speakers = new Set(members.flatMap((zone) => zone.speakers.filter((s) => !s.onLine).map((s) => s.device.id)));
    // The speakers are the zones' rows already: a group row holds none, so nothing counts them twice.
    return {
      deviceIds: [],
      cells: ["", group.name, "Zone group", `Zones ${[...new Set(named)].join(", ")}`, "", String(speakers.size), "", "", "", "", "", "", "", "Yes"],
    };
  });
}

/** A zone's Name cell with its plan color, when the plans show zone colors: "Gym (Green)". */
export function coloredName(plan: PagingPlan | undefined, zones: readonly Zone[], zone: Zone): string {
  if (!plan?.zoneColors) return zone.name;
  const at = zones.findIndex((one) => one.key === zone.key);
  return at < 0 ? zone.name : `${zone.name || zone.number} (${zoneColorAt(at).name})`;
}
