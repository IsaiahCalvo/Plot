import { parseFireAlarmInterface } from "../document/systems/paging-backup.ts";
import { applyAction, type PlotDocument } from "../document/model.ts";
import { pagingPlaces } from "../document/systems/place-amps.ts";

import { homeClosetOf } from "../document/links/index.ts";
import { deviceBuilding } from "../document/closet-homes.ts";
import { isWork } from "../document/device-status.ts";
import { cleanPlan, groupNamesZone, pagingPlanOf, setPagingPlanAction, zoneNameKey, type PagingGroup, type PagingPlan } from "../document/paging-plan.ts";
import { ampProduct, ampZones, headEndAmpUnused, isAmplifier, pagingZones } from "../document/systems/paging-zones.ts";
import { typicalOfDevice } from "../document/systems/host.ts";
import { ArgsError, bool, flag, flags, need } from "./args.ts";
import { read, write, type Command } from "./command-types.ts";
import { findClosetRef } from "./refs.ts";

/**
 * `plot paging group|colors|outdoor|music`: the paging plan past the wired zones (paging-plan.ts), as EDC's Hawthorne proposal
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
    const drawn = picked.map(({ zone }) => (zone.number && zone.name !== zone.number ? `${zone.number} ${zone.name}` : zone.name || zone.number));
    // A zone an amplifier lists with no speaker drawn (the school's existing wiring) is paged too: "all" kept only the
    // zone with new horns, "4 Exterior", and left out Zones 1 to 3 (blind test set 4, job 04, round 2 bug 2).
    const listed = doc.devices.filter((device) => isWork(device) && isAmplifier(doc as never, device) && (!want || deviceBuilding(doc, device).trim().toLowerCase() === want))
      .flatMap((amp) => ampZones(amp)).filter((words) => !/^\d+\s*\??$/.test(words.trim()) && !picked.some(({ zone }) => groupNamesZone(words, zone)));
    if (listed.length === 0 && drawn.length) return drawn;
    const named = [...new Map([...drawn, ...listed].map((words) => [zoneNameKey(words), words.trim()])).values()];
    if (named.length === 0) throw new ArgsError(want ? `No speaker zone is in the building "${building}". plot schedule show <job> zones lists the zones.` : "The job has no speaker zones yet. Give speakers a --zone first.");
    const number = (words: string) => Number(/^(\d+)\b/.exec(words)?.[1] ?? Number.POSITIVE_INFINITY);
    return named.sort((a, b) => number(a) - number(b));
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

const groupLine = (group: PagingGroup) => ({ name: group.name, zones: group.zones, ...(group.building ? { building: group.building } : {}) });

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
    name: "paging place",
    usage: "plot paging place <job>",
    summary: "Give the job's paging speakers their zones and those zones their amplifiers, in one undo step. A speaker with no Zone joins the others of its closet and kind of room (Rooms, Halls, Gym, Cafeteria, Auditorium, Outdoor); a zone never crosses closets. Each zone goes on a free channel of an amplifier in its closet, else on a new Bogen NQ-A G2 sized as closet amps does, and a job with no paging head end gets one PA in its main closet. A Zone, Model or amplifier someone set stays as it is. Speakers with no tap watts get a zone and no amplifier (the reply's noTap). A job on another maker's amplifiers, a Purvis head end or the owner's old head end gets zones only.",
    run: (ctx, args) => {
      let start: PlotDocument | undefined;
      let end: PlotDocument | undefined;
      const result = write(ctx, args, (doc) => {
        start = doc;
        end = applyAction({ document: doc, action: { type: "placeAmps" } });
        return [{ type: "placeAmps" }];
      });
      if (!start || !end) return result;
      const doc = end;
      const places = pagingPlaces(start);
      const tagOf = new Map(doc.devices.map((device) => [device.id, device.name]));
      const had = new Set(start.devices.map((device) => device.id));
      const fed = new Set(places.feeds.map((feed) => feed.device.id));
      const gear = doc.devices.filter((device) => !had.has(device.id) || fed.has(device.id)).map((device) => ({
        tag: device.name,
        ...(had.has(device.id) ? {} : { new: true }),
        // A head end that feeds no zone buys no amplifier of its own.
        model: headEndAmpUnused(doc as never, device) ? null : ampProduct(device, doc as never)?.model ?? null,
        closet: homeClosetOf(doc as never, device)?.closet.name ?? null,
        zones: ampZones(device),
        ...(device.placement.kind === "placed" ? {} : { note: "Its closet has no tag on a plan, so it waits in Unplaced." }),
      }));
      return {
        ...result,
        zones: places.zones.map((zone) => ({ zone: zone.zone, closet: zone.closet.name, speakers: zone.deviceIds.map((id) => tagOf.get(id)), ...(zone.joins ? { joins: true } : {}) })),
        amplifiers: gear,
        ...(places.noTap.length > 0 ? { noTap: places.noTap.map((device) => tagOf.get(device.id)) } : {}),
        ...(places.tooBig.length > 0 ? { tooBig: places.tooBig } : {}),
      };
    },
  },
  {
    name: "paging fire-alarm",
    usage: "plot paging fire-alarm <job> [--relay ID --contact NO|NC --supervision TEXT --priority TEXT --cause TEXT --effect TEXT --sheet PAGE | --clear]",
    summary: "Read or set the fire alarm relay and its cause and effect on the paging riser.",
    run: (ctx, args) => {
      const relayId = flag(args, "relay");
      const clear = bool(args, "clear");
      const other = ["contact", "supervision", "priority", "cause", "effect", "sheet"].find((one) => flag(args, one) !== undefined);
      if (!relayId && !clear && other) throw new ArgsError(`Give --relay and --contact NO or NC with --${other}.`);
      if (!relayId && !clear) return read(ctx, args, (doc) => planOf(doc).fireAlarmInterface ?? null);
      const contactState = flag(args, "contact")?.toUpperCase();
      const fireAlarmInterface = clear ? undefined : parseFireAlarmInterface({
        relayId, contactState, supervision: flag(args, "supervision"), priority: flag(args, "priority"),
        cause: flag(args, "cause"), effect: flag(args, "effect"), sheetRef: flag(args, "sheet"),
      });
      if (!clear && !fireAlarmInterface) throw new ArgsError("Give --relay and --contact NO or NC");
      return write(ctx, args, (doc) => [setPagingPlanAction({ ...planOf(doc), fireAlarmInterface })], "Set paging fire alarm interface");
    },
  },
  {
    name: "paging group",
    usage: 'plot paging group <job> [--name "Page All Pavilion" --zones 7,8 | --zones all [--building Pavilion]] [--remove]',
    summary: "Name a zone group the Nyquist controller pages as one: a combined zone (--zones 1,2) or a page-all (--zones all, or all in one --building). Zones go by the speakers' Zone field (its number or name). A group is set up in the controller's software, so it adds no wire: the Paging Zone Schedule lists it under its zones. The same --name again replaces that group; --remove takes it off. With no --name, lists the groups.",
    run: (ctx, args) => {
      const name = flag(args, "name");
      const other = ["zones", "building", "remove"].find((one) => flag(args, one) !== undefined);
      if (name === undefined && other) throw new ArgsError(`Give the group's --name with --${other}, like --name "Page All".`);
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
        const building = flag(args, "building");
        const zones = groupZones(doc, typed, building);
        const id = (plan.groups ?? []).find((one) => one.name.trim().toLowerCase() === name.trim().toLowerCase())?.id ?? nextGroupId(plan);
        // A building's page-all keeps its building, so another building's zones of the same numbers stay out of it.
        const own = building?.trim() && building !== "true" ? { building: building.trim() } : {};
        return [setPagingPlanAction(withGroup(plan, { id, name: name.trim(), zones, ...own }, name) ?? {})];
      }, remove ? "Remove zone group" : "Zone group");
      return { ...result, groups: (read(ctx, args, (doc) => planOf(doc).groups) ?? []).map(groupLine) };
    },
  },
  {
    name: "paging colors",
    usage: "plot paging colors <job> on|off",
    summary: "Show each paging zone in its own color on the plans, as zone diagrams do: each speaker prints on a pale disc of its zone's color, and the Paging Zone Schedule names each zone's color. off takes the colors away. One undo step.",
    run: (ctx, args) => {
      const word = (args.positional[1] ?? "on").trim().toLowerCase();
      if (!["on", "off"].includes(word)) throw new ArgsError(`Say on or off, not "${word}".`);
      const on = word === "on";
      // The rest of the plan (groups, high rooms, outdoor horn counts) stays as it is.
      return write(ctx, args, (doc) => [setPagingPlanAction({ ...planOf(doc), zoneColors: on ? true : undefined })], on ? "Show zone colors" : "Hide zone colors");
    },
  },
  {
    name: "paging outdoor",
    usage: 'plot paging outdoor <job> [--building "North Campus"] [--horns 0 | --clear]',
    summary: "Record how many outdoor horns a building gets, from the paging survey or the sale's PA diagram: 0 when the owner wants none. job check's outside horn hint then follows the count: quiet at 0, and with a count it asks only while fewer horns hang outside. With no --building the count holds for every building. --clear takes the count off. With no --horns, lists the counts.",
    run: (ctx, args) => {
      const building = (flag(args, "building") ?? "").trim();
      if (building === "true") throw new ArgsError('Give --building a name, like --building "Main Building", or leave it out for every building.');
      const horns = flag(args, "horns");
      const clear = bool(args, "clear");
      const list = (plan: PagingPlan) => Object.entries(plan.outdoorHorns ?? {}).map(([name, count]) => ({ building: name || "every building", horns: count }));
      if (horns === undefined && !clear) return read(ctx, args, (doc) => ({ outdoorHorns: list(planOf(doc)) }));
      if (horns !== undefined && clear) throw new ArgsError("Give --horns or --clear, not both.");
      if (horns !== undefined && !/^\d{1,3}$/.test(horns.trim())) throw new ArgsError(`--horns takes a whole number, like 0 or 6. "${horns}" is not one.`);
      const result = write(ctx, args, (doc) => {
        const plan = planOf(doc);
        const known = [...new Set(doc.sections.flatMap((section) => section.sheets).map((sheet) => (sheet.building ?? "").trim()).filter(Boolean))];
        if (building && known.length && !known.some((name) => name.toLowerCase() === building.toLowerCase())) throw new ArgsError(`No Sheet is in a building named "${building}". The buildings: ${known.join(", ")}.`);
        const others = Object.entries(plan.outdoorHorns ?? {}).filter(([name]) => name.trim().toLowerCase() !== building.toLowerCase());
        const outdoorHorns = Object.fromEntries(clear ? others : [...others, [building, Number(horns)]]);
        return [setPagingPlanAction({ ...plan, outdoorHorns })];
      }, clear ? "Clear outdoor horn count" : "Outdoor horn count");
      return { ...result, outdoorHorns: list(read(ctx, args, planOf)) };
    },
  },
  {
    name: "paging music",
    usage: 'plot paging music <job> --closet "MDF" [--qty 1]',
    summary: "Add a Bluetooth music input in a closet: a W29-US Bluetooth adapter into a Bogen NQ-P0100 matrix mixer pre-amp, which brings the music onto the Nyquist network for the zones you pick in the controller. A job with a new Nyquist head end (Type V17) uses that head end's own NQ-P0100, so it adds the adapter only. Both go on the Bill of Materials under Other Items. One undo step.",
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
