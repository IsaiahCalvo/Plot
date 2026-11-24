import type { Zone } from "../systems/paging-zones.ts";
import { groupNamesZone, zoneColorAt, type PagingPlan } from "../paging-plan.ts";

/**
 * The Zone Schedule's zone groups (paging-plan.ts): one row a group, naming the zones it pages and how many speakers
 * that reaches. A group is software on the Nyquist controller, so it has no amplifier, line, taps or cable of its own.
 * Cells follow the schedule's 13 columns.
 */
export function groupRows(plan: PagingPlan | undefined, zones: readonly Zone[]): { deviceIds: string[]; cells: string[] }[] {
  return (plan?.groups ?? []).map((group) => {
    const members = zones.filter((zone) => group.zones.some((words) => groupNamesZone(words, zone)));
    const named = group.zones.map((words) => {
      const zone = members.find((one) => groupNamesZone(words, one));
      return zone ? (zone.number ? `${zone.number}${zone.name && zone.name !== zone.number ? ` ${zone.name}` : ""}` : zone.name) : `${words} (no speaker)`;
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
