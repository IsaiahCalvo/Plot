import type { PlotDocument } from "../document/model.ts";
import { deviceBuilding } from "../document/closet-homes.ts";
import { isWork } from "../document/device-status.ts";
import { cleanPlan, groupNamesZone, pagingPlanOf, setPagingPlanAction, type PagingGroup, type PagingPlan } from "../document/paging-plan.ts";
import { pagingZones } from "../document/systems/paging-zones.ts";
import { typicalOfDevice } from "../document/systems/host.ts";
import { ArgsError, bool, flag, flags, need } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import { findClosetRef } from "./refs.ts";

/**
 * `plot paging group|colors|music`: the paging plan past the wired zones (paging-plan.ts), as EDC's Hawthorne proposal
 * sets it up (blind test set 3, job 04): combined zones and a page-all per building, zone colors on the plans, and a
 * Bluetooth music input.
 */

const planOf = (doc: PlotDocument): PagingPlan => pagingPlanOf(doc);

/** The job's zones, each with the buildings its speakers are in. */
function zonesWithBuildings(doc: PlotDocument) {
  return pagingZones(doc as never).map((zone) => ({ zone, buildings: new Set(zone.speakers.map((s) => deviceBuilding(doc, s.device).toLowerCase())) }));
}

/** The zone words a group takes: the typed list, or every zone (in one building, with --building). */
function groupZones(doc: PlotDocument, typed: readonly string[], building: string | undefined): string[] {
  const zones = zonesWithBuildings(doc);
  const all = typed.length === 1 && typed[0]!.toLowerCase() === "all";
  if (all) {
    const want = building?.trim().toLowerCase();
    const picked = zones.filter((one) => !want || one.buildings.has(want));
    if (picked.length === 0) throw new ArgsError(want ? `No speaker zone is in the building "${building}". plot schedule show <job> zones lists the zones.` : "The job has no speaker zones yet. Give speakers a --zone first.");
    return picked.map(({ zone }) => (zone.number && zone.name !== zone.number ? `${zone.number} ${zone.name}` : zone.name || zone.number));
  }
  if (building !== undefined) throw new ArgsError("--building goes with --zones all: it picks every zone in that building.");
  const missing = typed.filter((words) => !zones.some(({ zone }) => groupNamesZone(words, zone)));
  if (missing.length) throw new ArgsError(`No speaker is on zone ${missing.map((w) => `"${w}"`).join(", ")}. Name zones as the speakers' Zone field does, like 1 or Gym.`);
  return [...typed];
}

/** "pg1", "pg2": the next id no group has. */
function nextGroupId(plan: PagingPlan): string {
  const taken = new Set((plan.groups ?? []).map((one) => one.id));
  let n = 1;
  while (taken.has(`pg${n}`)) n += 1;
  return `pg${n}`;
}

const groupLine = (group: PagingGroup) => ({ name: group.name, zones: group.zones });

/** The plan with one more group, or a group of the same name replaced; null when the plan ends up empty. */
function withGroup(plan: PagingPlan, group: PagingGroup | null, name: string): PagingPlan | null {
  const others = (plan.groups ?? []).filter((one) => one.name.trim().toLowerCase() !== name.trim().toLowerCase());
  return cleanPlan({ ...plan, groups: group ? [...others, group] : others });
}

/** A Nyquist head end the job buys new (the library's V17): its own NQ-P0100 takes the music in. */
function newHeadWithPreamp(doc: PlotDocument): boolean {
  return doc.devices.some((device) => isWork(device) && typicalOfDevice(doc as never, device)?.library?.id === "lib-av-v17");
}

export const PAGING_COMMANDS: Command[] = [
  {
    name: "paging group",
    usage: 'plot paging group <job> [--name "Page All Pavilion" --zones 7,8 | --zones all [--building Pavilion]] [--remove]',
    summary: "Name a zone group the Nyquist controller pages as one: a combined zone (--zones 1,2) or a page-all (--zones all, or all in one --building). Zones go by the speakers' Zone field (its number or name). A group is set up in the controller's software, so it adds no wire: the Paging Zone Schedule lists it under its zones. The same --name again replaces that group; --remove takes it off. With no --name, lists the groups.",
    run: (ctx, args) => {
      const name = flag(args, "name");
      if (name === undefined) return read(ctx, args, (doc) => ({ groups: (planOf(doc).groups ?? []).map(groupLine) }));
      if (!name.trim() || name === "true") throw new ArgsError('Give --name a name, like "Page All Pavilion".');
      const remove = bool(args, "remove");
      const result = write(ctx, args, (doc) => {
        const plan = planOf(doc);
        if (remove) {
          if (!(plan.groups ?? []).some((one) => one.name.trim().toLowerCase() === name.trim().toLowerCase())) throw new ArgsError(`No zone group is "${name}". plot paging group <job> lists them.`);
          return [setPagingPlanAction(withGroup(plan, null, name) ?? {})];
        }
        const typed = flags(args, "zones");
        if (typed.length === 0) throw new ArgsError('Give --zones, like --zones 1,2 or --zones all.');
        const zones = groupZones(doc, typed, flag(args, "building"));
        const id = (plan.groups ?? []).find((one) => one.name.trim().toLowerCase() === name.trim().toLowerCase())?.id ?? nextGroupId(plan);
        return [setPagingPlanAction(withGroup(plan, { id, name: name.trim(), zones }, name) ?? {})];
      }, remove ? "Remove zone group" : "Zone group");
      return { ...result, groups: (read(ctx, args, (doc) => planOf(doc).groups) ?? []).map(groupLine) };
    },
  },
  {
    name: "paging colors",
    usage: "plot paging colors <job> on|off",
    summary: "Show each paging zone in its own color on the plans, as EDC's zone diagrams do: each speaker prints on a pale disc of its zone's color, and the Paging Zone Schedule names each zone's color. off takes the colors away. One undo step.",
    run: (ctx, args) => {
      const word = (args.positional[1] ?? "on").trim().toLowerCase();
      if (!["on", "off"].includes(word)) throw new ArgsError(`Say on or off, not "${word}".`);
      const on = word === "on";
      return write(ctx, args, (doc) => [setPagingPlanAction({ ...(planOf(doc).groups ? { groups: planOf(doc).groups } : {}), ...(on ? { zoneColors: true as const } : {}) })], on ? "Show zone colors" : "Hide zone colors");
    },
  },
  {
    name: "paging music",
    usage: 'plot paging music <job> --closet "MDF" [--qty 1]',
    summary: "Add a Bluetooth music input in a closet, as EDC sells one: a W29-US Bluetooth adapter into a Bogen NQ-P0100 matrix mixer pre-amp, which brings the music onto the Nyquist network for the zones you pick in the controller. A job with a new Nyquist head end (Type V17) uses that head end's own NQ-P0100, so it adds the adapter only. Both go on the Bill of Materials under Other Items. One undo step.",
    run: (ctx, args) => {
      const ref = need(args, "closet", 'the closet the music input goes in, like --closet "MDF"');
      const qty = flag(args, "qty") ?? "1";
      if (!/^[1-9]\d{0,2}$/.test(qty.trim())) throw new ArgsError(`--qty takes a whole number, like 1. "${qty}" is not one.`);
      let preamp = false;
      const result = write(ctx, args, (doc) => {
        const closet = findClosetRef(doc, ref);
        preamp = !newHeadWithPreamp(doc);
        const where = closet.name;
        const line = (id: string, item: string, description: string, maker: string, part: string) => [
          { id, field: "item" as const, value: item }, { id, field: "system" as const, value: "Paging" }, { id, field: "description" as const, value: description },
          { id, field: "maker" as const, value: maker }, { id, field: "partNumber" as const, value: part }, { id, field: "qty" as const, value: qty.trim() }, { id, field: "note" as const, value: where },
        ];
        const adapter = line("new-w29", "Bluetooth music input", "Bluetooth Music Streaming Adapter, into the NQ-P0100's line input", "Esinkin", "W29-US");
        const mixer = preamp ? line("new-p0100", "Music pre-amp", "Nyquist 4-Channel Matrix Mixer Pre-Amp, brings the Bluetooth music onto the Nyquist network", "Bogen", "NQ-P0100") : [];
        return [{ type: "setBomItems", edits: [...adapter, ...mixer] }];
      }, "Bluetooth music input");
      return { ...result, note: preamp ? "Added a W29-US Bluetooth adapter and an NQ-P0100 pre-amp to the Bill of Materials. Pick the zones the music plays in when you set up the controller." : "Added a W29-US Bluetooth adapter. It plugs into the head end's own NQ-P0100." };
    },
  },
];
