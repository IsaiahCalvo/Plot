import type { Block, Device } from "../device.ts";
import { deviceField, withDeviceField } from "../device.ts";
import { isExisting, isWork } from "../device-status.ts";
import { closetNameIn, closetPlanOf } from "../closets.ts";
import { systemHead } from "../closet-homes.ts";
import { floorText } from "../floor-label.ts";
import { homeClosetOf } from "../links/closets.ts";
import { closetsOf, type Closet } from "../links/types.ts";
import type { PlotDocument } from "../model.ts";
import { dropInCloset, type PanelPlaceAction } from "../panel-layout/place-panels.ts";
import { ampLineSteps, outputsNeeded } from "../paging-amp-lines.ts";
import { newSpeakerTap, outsideRoom, zoneVoltageTap } from "../paging-speaker-default.ts";
import { isHornDevice } from "../plan-symbols.ts";
import { roomOf } from "../set-schedules/table.ts";
import { typicalOfDevice, type SystemHost } from "./host.ts";
import { hasTap, speakerTaps, tapsAt } from "./speaker-taps.ts";
import { ownersNyquistHead } from "./paging-addon.ts";
import { channelWatts, packZones } from "./paging-amp-sizing.ts";
import { purvisHeads } from "./paging-purvis.ts";
import { ampChannels, ampProduct, ampZoneLineVs, ampZones, isAmplifier, isCommandSpeaker, isIpSpeaker, isPagingSpeaker, isStationSpeaker, isVolumeControl, pagingZones, speakerTap, type Zone, zoneKey, zoneLineV } from "./paging-zones.ts";

/**
 * One press gives the speakers their zones and the amplifiers those zones take (KAL-1013), as `placePanels` does for
 * doors. A walk drops speakers with no Zone, and Plot then left him to type a zone on each one, drop an amplifier by
 * hand and list the zones on it.
 *
 * The first guess, by plain rules:
 * - A speaker's closet is the one its cable runs to. A zone never crosses closets, so it hangs on one amplifier there.
 * - In a closet, speakers share a zone by the kind of room their Location names: Outdoor, Gym, Cafeteria, Auditorium,
 *   Halls, and every other room together (paging-design.md 5b's names; Hawthorne's "General Interior" and "Common
 *   Interior", blind test set 3 job 04). A new speaker joins that closet's zone of the same kind when it still fits.
 * - An indoor speaker with no Tap takes the 25 V tap EDC sets by room, as `device add --zone` gives it (newSpeakerTap).
 *   In a zone that runs at 70 V it keeps its Typical's own tap.
 * - A gym horn starts at 15 W when its own part has that setting (gymHornTap).
 * - Amplifiers are `closet amps`' own pick for those zones (Bogen's NQ-A G2 rules). An amplifier with a free channel
 *   that carries the zone takes it before Plot adds one.
 * - Nyquist amplifiers page only through a Nyquist controller, so a job with none gets one PA head end in its main
 *   closet, and that head end's own amplifier feeds the first zones there.
 *
 * What Plot does not know it says, and leaves alone: a speaker with no tap watts gets a zone but no amplifier, and a
 * job on another maker's amplifiers, a Purvis head end or the owner's old head end gets zones only.
 */

type Job = PlotDocument;
type Area = "Outdoor" | "Gym" | "Cafeteria" | "Auditorium" | "Halls" | "Horns" | "Rooms";

const OFFICE = /\b(office|offices|reception|conference|principal|guidance|nurse|admin(istration)?)\b/i;
const SMALL_ROOM = /\b(storage|store ?room|closet|toilets?|rest ?rooms?|bathrooms?|wash ?rooms?|locker rooms?|w\.?c|mechanical|electrical|janitor|custodian|mdf|idf)\b/i;
const GYM = /\b(gym|gyms|gymnasium|field ?house)\b/i;
const CAFETERIA = /\b(cafeteria|cafetorium|cafe|lunch ?room|dining)\b/i;
const AUDITORIUM = /\b(auditorium|theat(er|re)|lecture hall)\b/i;
const HALL = /\b(halls?|hallways?|corridors?|lobby|vestibule|foyer|stairs?|stairwell|entrance|entry)\b/i;
const CLASS = /\b(class|classrooms?|labs?|laboratory)\b/i;

/** The kind of room a Location names. A horn with no Location is a horn: Plot does not know if it hangs inside or out. */
export function areaOf(location: string, horn = false): Area {
  const words = location.trim();
  if (!words) return horn ? "Horns" : "Rooms";
  if (outsideRoom(words)) return "Outdoor";
  // "Gym Office" is a small room by the big one.
  if (OFFICE.test(words)) return "Rooms";
  // Restrooms, closets and storage page with the halls: nobody teaches in them (EDC's OWNCS design, zones 5 and 8).
  if (SMALL_ROOM.test(words)) return "Halls";
  if (GYM.test(words)) return "Gym";
  if (CAFETERIA.test(words)) return "Cafeteria";
  if (AUDITORIUM.test(words)) return "Auditorium";
  if (HALL.test(words)) return "Halls";
  return "Rooms";
}

/** What EDC sets a gym's horns to (OWNCS Nyquist PA Rev G, p.7), where a horn's Typical draws 7.5 W. */
const GYM_HORN_W = 15;

/**
 * The tap a new horn in a gym starts at: 15 W, only when its own part has a 15 W setting on its zone's line voltage
 * (speaker-taps.ts). Null for any other room, a horn with a Tap typed, one whose settings Plot does not know, or one on
 * the owner's old line; its Typical's tap stands. He can type another.
 */
export function gymHornTap(job: Job, device: Device): string | null {
  const host = job as unknown as SystemHost;
  if (!isWork(device) || deviceField(device, "tap").trim() || !isPagingSpeaker(host, device) || !isHornDevice(job, device)) return null;
  if (isIpSpeaker(host, device) || areaOf(roomOf(device, job as never), true) !== "Gym") return null;
  const zone = zoneKey(deviceField(device, "zone"));
  if (zone && job.devices.some((other) => !isWork(other) && deviceField(other, "zone").split(",").some((one) => zoneKey(one) === zone))) return null;
  const lineV = zoneLineV(host as never, device) ?? (zoneVoltageTap(job, device, isWork, GYM_HORN_W) ? 25 : 70);
  const settings = tapsAt(speakerTaps(host, device), lineV);
  return settings && hasTap(settings, GYM_HORN_W) ? `${GYM_HORN_W} W @ ${lineV} V` : null;
}

export type NewZone = { readonly zone: string; readonly closet: Closet; readonly deviceIds: readonly string[]; readonly taps: readonly { readonly tap: string; readonly deviceIds: readonly string[] }[]; readonly joins?: true };
export type NewAmp = { readonly closet: Closet; readonly model: string; readonly zones: readonly string[] };
export type PagingPlaces = {
  /** The Zone each loose speaker takes. */
  readonly zones: readonly NewZone[];
  /** Amplifiers already on the job with a free channel, and the zones each one lists after. */
  readonly feeds: readonly { readonly device: Device; readonly zones: readonly string[] }[];
  readonly amps: readonly NewAmp[];
  /** The PA head end the new amplifiers page through. No zones: its own amplifier stays unused. */
  readonly head?: { readonly closet: Closet; readonly zones: readonly string[] };
  /** Speakers whose Tap Plot does not know, so their zones get no amplifier. */
  readonly noTap: readonly Device[];
  /** Zones past the biggest amplifier's channel. */
  readonly tooBig: readonly string[];
};

const tapV = (tap: string): 70 | 25 => (/@ 25 V/.test(tap) ? 25 : 70);

const EMPTY: PagingPlaces = { zones: [], feeds: [], amps: [], noTap: [], tooBig: [] };
const BIGGEST = "NQ-A4300-G2";
const HEAD_AMP = "NQ-A4060-G2";
const AMP_BLOCK = "block-amp";
const HEAD_BLOCK = "block-pa";

const byTag = (a: Device, b: Device): number => a.name.localeCompare(b.name, undefined, { numeric: true });
const wordsOf = (zone: Pick<Zone, "number" | "name">): string => [zone.number, zone.name].filter(Boolean).join(" ");
const inOrder = (zones: readonly string[]): string[] => [...zones].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
/** A Zone field's list: a name with a comma goes in quotes, as the field reads it. */
export const zoneListText = (zones: readonly string[]): string => zones.map((name) => (/[,;]/.test(name) ? `"${name}"` : name)).join(", ");

const known = new WeakMap<Job, PagingPlaces>();

/** What one press would do. Nothing when the job has no closet: Plot has nowhere to run a speaker to. */
export function pagingPlaces(job: Job): PagingPlaces {
  let places = known.get(job);
  if (!places) known.set(job, (places = pagingPlacesNow(job)));
  return places;
}

export const placesSomething = (places: PagingPlaces): boolean => places.zones.length + places.feeds.length + places.amps.length > 0;

type Open = { words: string; closet: Closet; area: Area; lineV: 70 | 25 | "ip"; watts: number; cap: number; ids: string[]; taps: Map<string, string[]>; unknown: boolean; line: boolean; fed: boolean; isNew: boolean };

function pagingPlacesNow(job: Job): PagingPlaces {
  const host = job as unknown as SystemHost;
  const closets = closetsOf(job as never);
  if (closets.length === 0) return EMPTY;
  const rides = (device: Device): boolean => isWork(device) && ((isPagingSpeaker(host, device) && !isStationSpeaker(host, device) && !isCommandSpeaker(host, device)) || isVolumeControl(host, device));
  const speakers = job.devices.filter(rides);
  if (speakers.length === 0) return EMPTY;
  const homes = new Map<string, Closet>();
  for (const device of speakers) {
    const home = homeClosetOf(job as never, device)?.closet;
    const closet = home && closets.find((one) => one.id === home.id);
    if (closet) homes.set(device.id, closet);
  }
  const areaFor = (device: Device): Area => areaOf(roomOf(device, job as never), isHornDevice(job, device));
  const lineOf = (device: Device): Open["lineV"] => (isIpSpeaker(host, device) ? "ip" : speakerTap(host, device).lineV ?? 70);
  /** Watts on the line: none for a network speaker or a volume control, null when its tap is not known. */
  const wattsOf = (device: Device): number | null => {
    if (isIpSpeaker(host, device) || isVolumeControl(host, device)) return 0;
    const watts = speakerTap(host, device).watts;
    return watts > 0 ? watts : null;
  };
  const capAt = (lineV: Open["lineV"]): number => (lineV === "ip" ? Infinity : channelWatts(BIGGEST, lineV));

  const open: Open[] = pagingZones(host).flatMap((zone): Open[] => {
    const own = zone.speakers.map((one) => one.device).filter((device) => homes.has(device.id));
    if (own.length === 0) return [];
    const line = zone.speakers.filter((one) => !one.ip && !one.station && !one.onLine);
    const lineV = line.length === 0 ? "ip" : zone.lineVs.length === 1 && zone.lineVs[0] === 25 ? 25 : 70;
    const amp = zone.amp?.device ?? zone.pastChannels;
    // The owner's old line, or an amplifier whose watts Plot cannot read: nobody knows what is left on it.
    const shut = zone.speakers.some((one) => !isWork(one.device)) || (amp !== undefined && (!isWork(amp) || !zone.amp?.rating));
    return [{
      words: wordsOf(zone), closet: most(own.map((device) => homes.get(device.id)!)), area: most(own.map(areaFor)), lineV, watts: zone.watts,
      cap: shut ? -1 : zone.amp?.rating ? 0.8 * zone.amp.rating : capAt(lineV), ids: [], taps: new Map(), unknown: line.some((one) => wattsOf(one.device) === null), line: line.length > 0, fed: amp !== undefined || shut, isNew: false,
    }];
  });

  const loose = speakers.filter((device) => !deviceField(device, "zone").trim() && homes.has(device.id)).sort(byTag);
  const homesUsed = new Set([...open.map((zone) => zone.closet.id), ...loose.map((device) => homes.get(device.id)!.id)]);
  const place = placeWords(closets.filter((closet) => homesUsed.has(closet.id)), closets);
  const bogen = bogenJob(job);
  /** The 25 V tap a speaker with none typed takes in a new zone; null when its own Typical's tap stands. */
  const roomTap = (device: Device): string | null => (bogen ? newSpeakerTap(job, withDeviceField(device, "zone", "a new zone"), isWork) : null);
  type Pick = { readonly lineV: Open["lineV"]; readonly watts: number | null; readonly tap?: string };
  const picksOf = (device: Device): Pick[] => {
    const gym = bogen ? gymHornTap(job, device) : null;
    if (gym) return [{ lineV: tapV(gym), watts: GYM_HORN_W, tap: gym }];
    const own: Pick = { lineV: lineOf(device), watts: wattsOf(device) };
    const tap = roomTap(device);
    return tap ? [{ lineV: 25, watts: Number.parseFloat(tap), tap }, own] : [own];
  };
  const started: Open[] = [];
  for (const device of loose) {
    const closet = homes.get(device.id)!;
    const area = areaFor(device);
    const picks = picksOf(device);
    const volume = isVolumeControl(host, device);
    let zone: Open | undefined;
    let pick = picks[0]!;
    for (const one of [...open, ...started]) {
      if (one.closet.id !== closet.id || one.area !== area) continue;
      const fits = picks.find((item) => (item.lineV === one.lineV || (volume && one.lineV !== "ip")) && one.watts + (item.watts ?? 0) <= one.cap);
      if (!fits) continue;
      zone = one;
      pick = fits;
      break;
    }
    if (!zone) started.push((zone = { words: "", closet, area, lineV: pick.lineV, watts: 0, cap: capAt(pick.lineV), ids: [], taps: new Map(), unknown: false, line: false, fed: false, isNew: true }));
    zone.ids.push(device.id);
    if (pick.tap) zone.taps.set(pick.tap, [...(zone.taps.get(pick.tap) ?? []), device.id]);
    zone.watts += pick.watts ?? 0;
    if (pick.watts === null) zone.unknown = true;
    if (pick.lineV !== "ip") zone.line = true;
  }
  const locations = new Map(loose.map((device) => [device.id, roomOf(device, job as never)]));
  let next = 1 + Math.max(0, ...[...pagingZones(host).map((zone) => zone.number), ...job.devices.filter((device) => isAmplifier(host, device)).flatMap(ampZones)].map((words) => Number(/^\d+/.exec(words)?.[0] ?? 0)));
  const floorOrder = (a: Open, b: Open) => closets.indexOf(a.closet) - closets.indexOf(b.closet) || AREAS.indexOf(a.area) - AREAS.indexOf(b.area);
  for (const zone of [...started].sort(floorOrder)) {
    zone.words = [next, areaName(zone, locations), place(zone.closet)].filter(Boolean).join(" ");
    next += 1;
  }
  const all = [...open, ...[...started].sort(floorOrder)];
  const zones = all.filter((zone) => zone.ids.length > 0).map((zone): NewZone => ({ zone: zone.words, closet: zone.closet, deviceIds: zone.ids, taps: [...zone.taps].map(([tap, deviceIds]) => ({ tap, deviceIds })), ...(zone.isNew ? {} : { joins: true as const }) }));

  const unfed = all.filter((zone) => zone.line && !zone.fed);
  const unknownZones = new Set(unfed.filter((zone) => zone.unknown).map((zone) => zone.words));
  const zoneAt = new Map(zones.flatMap((zone) => zone.deviceIds.map((id) => [id, zone.zone] as const)));
  const zoneOf = (device: Device): string => zoneAt.get(device.id) ?? pagingZoneWords(host, device);
  const tapped = new Set(zones.flatMap((zone) => zone.taps.flatMap((one) => one.deviceIds)));
  const noTap = speakers.filter((device) => !tapped.has(device.id) && wattsOf(device) === null && unknownZones.has(zoneOf(device))).sort(byTag);
  const sized = unfed.filter((zone) => !zone.unknown);
  const tooBig = sized.filter((zone) => zone.watts > capAt(zone.lineV)).map((zone) => zone.words);
  const wanted = sized.filter((zone) => zone.watts <= capAt(zone.lineV));
  const blocks = blocksFor(job);
  if (wanted.length === 0 || !blocks || !bogen) return { ...EMPTY, zones, noTap, tooBig };
  return { zones, noTap, tooBig, ...feedZones(job, wanted, closets) };
}

const AREAS: readonly Area[] = ["Rooms", "Halls", "Gym", "Cafeteria", "Auditorium", "Outdoor", "Horns"];

/** "Classrooms" when every Location is one, "Offices" the same way, else the kind's own word. */
function areaName(zone: Open, locations: ReadonlyMap<string, string>): string {
  if (zone.area !== "Rooms") return zone.area;
  const said = zone.ids.map((id) => locations.get(id) ?? "");
  if (said.every((words) => CLASS.test(words))) return "Classrooms";
  return said.every((words) => OFFICE.test(words)) ? "Offices" : "Rooms";
}

/** What tells one closet's zones from another's: nothing on a one-closet job, else its floor, or its name when a floor has two. */
function placeWords(used: readonly Closet[], closets: readonly Closet[]): (closet: Closet) => string {
  if (used.length < 2) return () => "";
  const clean = (words: string): string => words.replace(/[,;"“”@()]/g, " ").replace(/\s+/g, " ").trim();
  const building = (closet: Closet): string => (closet.building ?? "").trim();
  const many = new Set(used.map((closet) => building(closet).toLowerCase())).size > 1;
  return (closet) => {
    const twin = used.some((other) => other.id !== closet.id && other.buildingFloor === closet.buildingFloor && building(other).toLowerCase() === building(closet).toLowerCase());
    return clean(twin ? closetNameIn(closet, closets) : `${many ? `${building(closet)} ` : ""}${floorText(closet.buildingFloor)}`);
  };
}

const pagingZoneWords = (host: SystemHost, device: Device): string => {
  const zone = pagingZones(host).find((one) => one.speakers.some((speaker) => speaker.device.id === device.id));
  return zone ? wordsOf(zone) : "";
};

function most<T>(items: readonly T[]): T {
  const counts = new Map<T, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]![0];
}

/** The AMP and PA Blocks, while they still bring Bogen's Nyquist Typicals. A shop's own Block is not Plot's to size. */
function blocksFor(job: Job): { amp: Block; head: Block | undefined } | null {
  const brings = (id: string, libraryId: string): Block | undefined => {
    const block = job.stencil.blocks.find((one) => one.id === id);
    const typical = job.typicals.find((one) => one.id === block?.defaultTypicalId);
    // A library default waits in the Block by its library id until a first drop copies it in (block-defaults.ts).
    return block && (typical ? typical.library?.id : block.defaultTypicalId) === libraryId ? block : undefined;
  };
  const amp = brings(AMP_BLOCK, "lib-av-v18");
  return amp ? { amp, head: brings(HEAD_BLOCK, "lib-av-v17") } : null;
}

/** False on a job paged by something else: a Purvis head end, another maker's amplifier, or the owner's old head end. */
function bogenJob(job: Job): boolean {
  const host = job as unknown as SystemHost;
  if (purvisHeads(host).length > 0) return false;
  if (job.devices.some((device) => isWork(device) && isAmplifier(host, device) && !/^NQ-A\d/i.test(ampProduct(device, host)?.model ?? ""))) return false;
  const kept = job.devices.some((device) => isExisting(device) && ["pa", "amp"].includes(systemHead(job, device) ?? ""));
  return !kept || !!ownersNyquistHead(host);
}

function feedZones(job: Job, wanted: readonly Open[], closets: readonly Closet[]): Pick<PagingPlaces, "feeds" | "amps" | "head"> {
  const host = job as unknown as SystemHost;
  const gear = job.devices.filter((device) => isWork(device) && (isAmplifier(host, device) || systemHead(job, device) === "pa")).sort(byTag);
  const anyAmp = gear.some((device) => systemHead(job, device) === "amp");
  const headHere = gear.some((device) => systemHead(job, device) === "pa") || !!ownersNyquistHead(host);
  // Two buildings may each have a Zone 4: the bigger load counts, so a channel is never picked too small.
  const watts = new Map<string, number>();
  for (const [words, load] of [...pagingZones(host).map((zone) => [wordsOf(zone), zone.watts] as const), ...wanted.map((zone) => [zone.words, zone.watts] as const)]) watts.set(words, Math.max(load, watts.get(words) ?? 0));
  const feeds: { device: Device; zones: string[] }[] = [];
  const left = new Set(wanted);
  for (const device of gear) {
    const listed = ampZones(device);
    const head = systemHead(job, device) === "pa";
    // A head end with no zones beside amplifiers is not in use: the Bill of Materials buys it no amplifier.
    if (listed.length === 0 && head && anyAmp) continue;
    const product = ampProduct(device, host);
    if (!product || product.unbridged !== 4 || !typicalOfDevice(host, device)) continue;
    const home = homeClosetOf(job as never, device)?.closet.id;
    let used = outputsNeeded(host, device);
    // Its Typical draws fewer lines than it lists zones: `job check` says so, and a new zone would get no line either.
    if (listed.length > 0 && ampChannels(host, device) < listed.length) continue;
    const loads = listed.map((name) => ({ watts: watts.get(name) ?? Infinity, lineV: 70 as 70 | 25 }));
    ampZoneLineVs(host, device).forEach((lineV, i) => { if (lineV === 25) loads[i]!.lineV = 25; });
    const takes: Open[] = [];
    for (const zone of left) {
      const lineV: 70 | 25 = zone.lineV === 25 ? 25 : 70;
      const all = [...loads, { watts: zone.watts, lineV }];
      // Two zones or fewer run bridged; a third puts each 25 V zone on one channel at half the watts (closet amps).
      if (zone.closet.id !== home || used + (lineV === 25 ? 1 : 2) > 4 || (head && all.length > 2)) continue;
      if (all.some((one) => one.watts > channelWatts(product.model, all.length <= 2 ? 70 : one.lineV))) continue;
      loads.push({ watts: zone.watts, lineV });
      used += lineV === 25 ? 1 : 2;
      takes.push(zone);
    }
    if (takes.length === 0) continue;
    for (const zone of takes) left.delete(zone);
    feeds.push({ device, zones: [...listed, ...takes.map((zone) => zone.words)] });
  }
  const amps = closets.flatMap((closet): NewAmp[] => {
    const here = [...left].filter((zone) => zone.closet.id === closet.id);
    return packZones(here.map((zone) => ({ zone: zone.words, watts: zone.watts, lineV: zone.lineV === 25 ? 25 : 70 }))).map((amp) => ({ closet, model: amp.model, zones: inOrder(amp.zones) }));
  });
  if (amps.length === 0 || headHere || !blocksFor(job)?.head) return { feeds, amps };
  const main = closets.find((closet) => closet.id === closetPlanOf(job).mainId) ?? closets[0]!;
  // The head end brings its own NQ-A4060-G2: it feeds the main closet's zones that fit, and saves an amplifier.
  const own = anyAmp ? undefined : amps.find((amp) => amp.closet.id === main.id && amp.model === HEAD_AMP && amp.zones.length <= 2);
  return { feeds, amps: amps.filter((amp) => amp !== own), head: { closet: main, zones: own?.zones ?? [] } };
}

type Step = PanelPlaceAction | { readonly type: "editScheduleField"; readonly deviceId: string; readonly field: "zone" | "model"; readonly value: string } | { readonly type: "setDevicesField"; readonly deviceIds: readonly string[]; readonly field: "zone" | "tap"; readonly value: string } | ReturnType<typeof ampLineSteps>[number];

/** The press itself, through the document's own reducer. The same document back when nothing waits. */
export function placeAmpsOn(document: Job, apply: (current: Job, action: Step) => Job): Job {
  const places = pagingPlaces(document);
  if (!placesSomething(places)) return document;
  let doc = document;
  for (const zone of places.zones) {
    doc = apply(doc, { type: "setDevicesField", deviceIds: zone.deviceIds, field: "zone", value: zone.zone });
    for (const { tap, deviceIds } of zone.taps) doc = apply(doc, { type: "setDevicesField", deviceIds, field: "tap", value: tap });
  }
  for (const feed of places.feeds) doc = apply(doc, { type: "editScheduleField", deviceId: feed.device.id, field: "zone", value: zoneListText(feed.zones) });
  const drop = (blockId: string, closet: Closet, zones: readonly string[], model?: string): void => {
    const block = doc.stencil.blocks.find((one) => one.id === blockId)!;
    const { doc: next, made } = dropInCloset(doc as never, block, closet, apply as never) as unknown as { doc: Job; made: Device | undefined };
    if (!made) return;
    doc = next;
    if (model) doc = apply(doc, { type: "editScheduleField", deviceId: made.id, field: "model", value: model });
    if (zones.length > 0) doc = apply(doc, { type: "editScheduleField", deviceId: made.id, field: "zone", value: zoneListText(zones) });
  };
  if (places.head) drop(HEAD_BLOCK, places.head.closet, places.head.zones);
  for (const amp of places.amps) drop(AMP_BLOCK, amp.closet, amp.zones, amp.model);
  // An amplifier on three or four 25 V zones takes the four-output drawing (paging-amp-lines.ts).
  for (const step of ampLineSteps(doc)) doc = apply(doc, step);
  return doc;
}
