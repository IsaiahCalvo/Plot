import { plainZone } from "../zone-words.ts";
import { isDcSignalTypical } from "../dc-signal.ts";
import { deviceField, NO_HOME_CLOSET, type Device } from "../device.ts";
import { wattsText } from "./tap-text.ts";

export { wattsText };
import { isOffJob, isWork } from "../device-status.ts";
import type { PartSpec } from "../typical-gen/types.ts";
import { cableTypeByCode } from "../cable-types.ts";
import { cableCodesOf, gaugeOf, runLengths, seriesPrefix, typicalCodeOf, typicalOfDevice, type SystemHost } from "./host.ts";
import { maxRunFt } from "./paging-products.ts";
import { planScaleOf } from "../pathways.ts";
import { closetSpotOn, closetTagPoint, type Closet } from "../links/types.ts";
import { estimateFeet, squareAcross } from "../set-schedules/route-estimate.ts";
import { lensRole } from "./lens-roles.ts";
import { sharedAnswer } from "../set-schedules/device-reads.ts";
import { jobKeyLessPlotPages } from "../job-key.ts";
import { productNamedIn, SYSTEM_PRODUCTS, type SystemProduct } from "./products.ts";
import { isPurvisHead } from "./paging-purvis-head.ts";

/**
 * Paging zones read off the job (docs/reference/paging-design.md 5b, 5c):
 * each speaker's Zone field names its zone ("3 Halls"); each amplifier's Zone
 * field lists the zones its channels feed, in channel order ("1, 2"). A zone's
 * watts are its speakers' taps; its line voltage comes from the taps' words.
 */

export type ZoneSpeaker = {
  readonly device: Device; readonly watts: number; readonly lineV: 70 | 25 | null; readonly ip: boolean; readonly station?: boolean;
  /** Not a speaker but on the zone's line all the same: a voice-activated strobe on the 70 V loop (Specialty Steel gap 8). */
  readonly onLine?: boolean;
  /** A volume control on the zone: the line comes home from it, and its speakers loop on after it (zoneLine). */
  readonly attenuator?: true;
};

/**
 * A classroom intercom station (V14): a 25 V speaker and call switch on a port of its NQ-E7030 bridge, which
 * powers it (paging-design.md 2b, 5d). It never hangs on an amplifier channel, even when its zone is listed on
 * an AMP (bughunt 18).
 */
export function isStationSpeaker(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  return typicalCodeOf(host, device) === "V14";
}
export type Zone = {
  readonly key: string;
  readonly number: string;
  readonly name: string;
  readonly speakers: readonly ZoneSpeaker[];
  readonly watts: number;
  readonly lineVs: readonly (70 | 25)[];
  readonly amp?: {
    readonly device: Device; readonly channel: number; readonly product: SystemProduct | undefined;
    /** This channel's watts as the amplifier runs it (ampChannelPlan): half on a single channel of a four-channel amp. */
    readonly rating?: number; readonly bridged?: boolean;
  };
  /** The amplifier that lists this zone past its channels (decisions audit 6): no line, so no amp, and its own warning. */
  readonly pastChannels?: Device;
  readonly gauge: number;
  readonly code: string;
  readonly longestFt: number | null;
  readonly maxFt: number | null;
};

const SPEAKER_KINDS = new Set(["speaker", "horn"]);

function mainPart(host: SystemHost, device: Device): PartSpec | undefined {
  const typical = typicalOfDevice(host, device);
  // A 24 VDC gate horn on a relay is no paging speaker (Covenant House, hub job 70).
  if (isDcSignalTypical(typical)) return undefined;
  // A volume control (V9) draws the speakers after it, but the Device is the control, not a speaker (isVolumeControl).
  if (controlsVolume(typical?.wiring?.parts)) return undefined;
  return typical?.wiring?.parts.find((p) => SPEAKER_KINDS.has(p.kind) && p.role !== "remote" && !p.byOthers);
}

/**
 * A voice-activated relay on the speaker line (V36's Bogen VAR1: "70V IN" and COM across the loop, two form C contacts):
 * it listens to the zone's line as a speaker does, so its Device rides that line. Blind test set 11 job 03 bug 3: the
 * relay counted as a head end, so each V36 beacon ran its own home run on a tag another zone's line already held.
 */
const isLineRelay = (p: PartSpec): boolean => p.kind === "pagingInterface" && p.terminals.some((t) => t.name === "70V") && p.terminals.some((t) => t.role === "relayNO") && !p.terminals.some((t) => t.role === "audioOut");

const isOwnAttenuator = (p: PartSpec): boolean => p.kind === "attenuator" && p.role !== "remote" && !p.byOthers;
const isOwnSpeaker = (p: PartSpec): boolean => SPEAKER_KINDS.has(p.kind) && p.role !== "remote" && !p.byOthers;

/**
 * A Typical whose Device is the volume control: its own attenuator and no speaker of its own (V9 draws the speakers after
 * it as far parts). A network speaker that carries its own volume controller (V42, the AXIS C1710 with its C8310 wired
 * from the speaker's I/O) is the speaker: Worcester's 205 display speakers were priced as wall volume controls and asked
 * Issue for an amplifier on their PoE zone (blind test set 11 job 02, round 2 bugs B2 and B4).
 */
const controlsVolume = (parts: readonly PartSpec[] | undefined): boolean => !!parts?.some(isOwnAttenuator) && !parts.some(isOwnSpeaker);

/**
 * A wall volume control on a zone (V9, Bogen's AT10A or AT35A): the zone's line runs home from it and its speakers loop
 * on after it, as Bogen's Speaker Line Attenuator drawing wires it (70V RED in, GREEN out to the speakers). Bogen's
 * Kent Place plan sets 11 AT10A and the engineer's Fox Lane plans about 17 (blind test 8 job 01, E5.01 to E5.03).
 */
export function isVolumeControl(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  return controlsVolume(typicalOfDevice(host, device)?.wiring?.parts);
}

/**
 * A Verkada horn or speaker (V31's BZ11): Command sends its voice-down and alerts to it by name, so it rides no
 * paging zone and no amplifier (Lacey, Montgomery, hub jobs 68, 69, 83: "Give HN a Zone" on every BZ11).
 */
export function isCommandSpeaker(host: SystemHost, device: Device): boolean {
  return /^Verkada\b/i.test(mainPart(host, device)?.productId ?? "");
}

/** 0.5 -> "1/2", 0.25 -> "1/4", 0.125 -> "1/8", as Bogen's taps read; others plain. */
export function tapWords(w: number): string {
  const frac: Record<string, string> = { "0.5": "1/2", "0.25": "1/4", "0.125": "1/8" };
  return frac[String(w)] ?? String(Math.round(w * 100) / 100);
}

/** The tap typed on one speaker (its Tap field, Saddle River 6), in watts; null when blank or not a number. */
export function deviceTapWatts(device: Device): number | null {
  return wattsText(deviceField(device, "tap"));
}

/** The taps a speaker's own terminals offer ("4W", "1/2W"), in watts; empty for a selector or a lead set. */
export function offeredTaps(host: SystemHost, device: Device): number[] {
  return (mainPart(host, device)?.terminals ?? []).flatMap((t) => {
    const w = /W$/i.test(t.name) ? wattsText(t.name) : null;
    return w === null ? [] : [w];
  });
}

/** "Tap: 1 W @ 70 V" -> 1 W at 70 V; the part's tapWatts when it gives them; the Device's own Tap over both. */
export function speakerTap(host: SystemHost, device: Device): { watts: number; lineV: 70 | 25 | null } {
  const part = mainPart(host, device);
  const words = part?.tapText ?? "";
  const m = /([\d/.]+)\s*W\s*@\s*(70|25)\s*V/i.exec(words);
  const w = m ? m[1]!.split("/").reduce((a, b, i) => (i ? a / Number(b) : Number(b)), 0) : 0;
  const lineV = tapLineV(device) ?? (part ? zoneLineV(host, device) : null) ?? (m ? (Number(m[2]) as 70 | 25) : part ? 70 : null);
  return { watts: deviceTapWatts(device) ?? part?.tapWatts ?? w, lineV };
}

/** The line voltage typed in a speaker's own Tap field ("1 W @ 25 V"), if any. */
export function tapLineV(device: Device): 70 | 25 | null {
  const m = /\b(70|25)\s*V\b/i.exec(deviceField(device, "tap"));
  return m ? (Number(m[1]) as 70 | 25) : null;
}

/**
 * The line voltage the amplifier feeding a speaker's zone runs that zone at: its Zone list says "Classrooms @ 25 V"
 * (Schroth School, hub job 99 gap 3: the 2x2s read 1 W @ 70 V on a 25 V channel, so all 53 taps were typed).
 */
export function zoneLineV(host: FeedHost, device: Device): 70 | 25 | null {
  const amp = zoneFeeds(host).get(device.id);
  return amp ? ampZoneVolts(amp).get(zoneKey(deviceField(device, "zone"))) ?? null : null;
}

export function isPagingSpeaker(host: SystemHost, device: Device): boolean {
  const t = typicalOfDevice(host, device);
  if (t?.kind === "av") return !!mainPart(host, device);
  return /^(SPK|HS|WSP|IPS)$/i.test(seriesPrefix(host, device));
}

/** A speaker on the network (its Typical says IP, or it runs on a data cable): no amplifier channel feeds it. */
export function isIpSpeaker(host: SystemHost, device: Device): boolean {
  return /IP|NQ-S18/i.test(typicalOfDevice(host, device)?.subtitle ?? "") || cableCodesOf(host, device).includes("A1");
}

/** Every paging speaker EDC puts in is an IP speaker (and there is at least one): no 70 V line on the job. */
export function allIpPaging(host: SystemHost): boolean {
  if (!host.cableTypes) return false;
  const speakers = host.devices.filter((device) => isWork(device) && isPagingSpeaker(host, device));
  return speakers.length > 0 && speakers.every((device) => isIpSpeaker(host, device));
}

type AmpAsk = Pick<SystemHost, "stencil"> & { readonly typicals?: SystemHost["typicals"] };
const amplifiers = new WeakMap<Device, { readonly stencil: unknown; readonly typicals: unknown; readonly is: boolean }>();

/** Kept per Device: each schedule finds the job's amplifiers among all its Devices, over and over (KAL-981). */
export function isAmplifier(host: AmpAsk, device: Device): boolean {
  const known = amplifiers.get(device);
  if (known && known.stencil === host.stencil && known.typicals === host.typicals) return known.is;
  const is = isAmplifierNow(host, device);
  amplifiers.set(device, { stencil: host.stencil, typicals: host.typicals, is });
  return is;
}

function isAmplifierNow(host: AmpAsk, device: Device): boolean {
  if (/^AMP$/i.test(seriesPrefix(host, device)) || productNamedIn(deviceField(device, "model"), isAmpProduct)) return true;
  // The school's own PA head end, kept (Hazlet 1): new speakers tie into its zones, so it feeds the zones its Zone field lists.
  if (!isWork(device) && /^PA$/i.test(seriesPrefix(host, device)) && ampZones(device).length > 0) return true;
  // A head end with its own amplifier (V17's NQ-A4060-G2) feeds the zones its Zone field lists, as an AMP does (bughunt 17).
  // A speaker's Typical draws the amplifier it hangs on as a far part: that is not the speaker's own.
  if (!host.typicals || ampZones(device).length === 0 || isPagingSpeaker(host as SystemHost, device)) return false;
  return carriesAmp(host, device);
}

/** A Device whose own Typical draws an amplifier part (V17's NQ-A4060-G2), not one it hangs on. */
function carriesAmp(host: Pick<SystemHost, "stencil"> & { readonly typicals?: SystemHost["typicals"] }, device: Device): boolean {
  if (!host.typicals) return false;
  return !!ampPartOf(host as AmpHost, device);
}

/**
 * A head end with its own amplifier whose Zone field is blank, on a job where another amplifier feeds the zones
 * (bughunt 18): it runs no 70 V line, so the Cable Schedule has no "Zone 1 Speakers" run to nothing.
 */
export function isIdleHeadEnd(host: Pick<SystemHost, "stencil" | "devices"> & { readonly typicals?: SystemHost["typicals"] }, device: Device): boolean {
  if (ampZones(device).length > 0 || isAmplifier(host, device) || !carriesAmp(host, device) || isPagingSpeaker(host as SystemHost, device)) return false;
  return host.devices.some((other) => other !== device && isAmplifier(host, other) && ampZones(other).length > 0);
}

/**
 * A head end whose own amplifier the job does not use: its Zone field is blank and an AMP Device is on the job, so the
 * AMPs are the amplifiers (Schroth School, hub job 99 gap 1: V17's NQ-A4060-G2 was bought beside AMP-1-01's
 * NQ-A4120-G2). The Bill of Materials buys no amplifier for it, and its cabinet's amplifier space is free.
 */
export function headEndAmpUnused(host: Pick<SystemHost, "stencil" | "devices"> & { readonly typicals?: SystemHost["typicals"] }, device: Device): boolean {
  if (!carriesAmp(host, device) || isPagingSpeaker(host as SystemHost, device)) return false;
  // Every speaker on the job is on the network, each with its own amplifier: nothing runs on a 70 V line, so the head
  // end's amplifier is not bought (Newmark, hub job 142 gap 1).
  if (allIpPaging(host as SystemHost)) return true;
  if (ampZones(device).length > 0) return false;
  return host.devices.some((other) => other !== device && isAmplifier(host, other));
}

export { plainZone };

/** "2 Gym" and "2" are zone 2. A zone named in words is its whole words: "First Floor" and "First Aid" are two zones (bughunt 17). */
export const zoneKey = (text: string): string => {
  const words = plainZone(text).toLowerCase().replace(/\s+/g, " ");
  const first = words.split(" ")[0]!;
  return /^\d+$/.test(first) ? first : words;
};

type SiteSections = readonly { readonly sheets: readonly { readonly id: string; readonly ownSite?: true; readonly building?: string; readonly titleBlock?: { readonly site?: string } }[] }[];
type FeedHost = Pick<SystemHost, "stencil" | "devices"> & { readonly typicals?: SystemHost["typicals"]; readonly sections?: SiteSections };

/**
 * The site a Device's zone belongs to: the building of a Sheet with its own site, else "" (one site). Zones of the
 * same name at two own-site schools are two zones on two amplifiers (Elmwood Park, hub job 132 gap 2: "Classroom"
 * looped speakers of three schools together).
 * A Sheet of a building whose other plan has its own site is at that site too: North Hall's second floor, left on
 * the set's site, put its Zone 2 speakers in a zone of their own, apart from the amplifier on the first floor that
 * lists Zone 2, and Issue asked to feed Zone 2 from an amplifier (campus bughunt, Nov 17).
 */
function zoneSite(host: HeadEndHost, device: Device): string {
  if (device.placement.kind !== "placed" || !host.sections) return "";
  const sheetId = device.placement.sheetId;
  const sheets = host.sections.flatMap((section) => section.sheets);
  const sheet = sheets.find((one) => one.id === sheetId);
  if (!sheet) return "";
  if (sheet.ownSite) return `@${((sheet.building ?? "").trim() || sheet.titleBlock?.site?.trim() || sheet.id).toLowerCase()}`;
  const building = (sheet.building ?? "").trim().toLowerCase();
  if (building && sheets.some((one) => one.ownSite && (one.building ?? "").trim().toLowerCase() === building)) return `@${building}`;
  // Two buildings that each hold a paging head end or amplifier run zones of their own, even on one campus: Zone 4 in
  // each building is two zones on two amplifiers. Keyed by number alone, both buildings' exterior horns made one Zone 4
  // row, and closet amps put all their watts on the first building's closet (Brigantine, blind test set 4 job 04 bug 1).
  const heads = headEnds(host);
  if (heads.buildings.size === 0) return "";
  const own = ((device.building ?? "").trim() || building).toLowerCase();
  if (heads.listing.has(device.id)) return heads.buildings.has(own) ? `@${own}` : "";
  // A speaker joins its own building's zone of that number; a zone only one building's amplifiers list feeds the
  // speakers of every building, as one amplifier across the yard does.
  const listers = heads.listers.get(zoneKey(deviceField(device, "zone"))) ?? NO_BUILDINGS;
  if (listers.has(own)) return `@${own}`;
  if (listers.size === 1) return `@${[...listers][0]!}`;
  return own && heads.buildings.has(own) ? `@${own}` : "";
}

type HeadEndHost = { readonly sections?: SiteSections; readonly devices?: readonly Device[]; readonly stencil?: SystemHost["stencil"]; readonly typicals?: SystemHost["typicals"] };
type HeadEnds = { readonly buildings: ReadonlySet<string>; readonly listing: ReadonlySet<string>; readonly listers: ReadonlyMap<string, ReadonlySet<string>> };

const headEndMemo = new WeakMap<readonly Device[], { sections: SiteSections | undefined; heads: HeadEnds }>();
const NO_HEAD_ENDS: HeadEnds = { buildings: new Set(), listing: new Set(), listers: new Map() };

/**
 * The buildings that hold a paging head end or amplifier of their own (a PA or AMP, new or kept), when two or more do,
 * the head ends that list zones, and the buildings whose head ends list each zone. One building with the head end
 * feeds the whole campus by zone number, as before: no buildings says so.
 */
function headEnds(host: HeadEndHost): HeadEnds {
  if (!host.devices || !host.stencil || !host.sections) return NO_HEAD_ENDS;
  const known = headEndMemo.get(host.devices);
  if (known && known.sections === host.sections) return known.heads;
  const bySheet = new Map(host.sections.flatMap((section) => section.sheets.map((sheet) => [sheet.id, (sheet.building ?? "").trim().toLowerCase()] as const)));
  const found = new Set<string>();
  const listing = new Set<string>();
  const listers = new Map<string, Set<string>>();
  for (const device of host.devices) {
    if (device.placement.kind !== "placed" || isOffJob(device)) continue;
    const zones = ampZones(device);
    const headEnd = /^(PA|AMP)$/i.test(seriesPrefix(host as Pick<SystemHost, "stencil">, device)) ? isWork(device) || zones.length > 0 : isAmplifier(host as Pick<SystemHost, "stencil">, device);
    if (!headEnd) continue;
    const building = (device.building ?? "").trim().toLowerCase() || bySheet.get(device.placement.sheetId) || "";
    if (!building) continue;
    found.add(building);
    if (zones.length) listing.add(device.id);
    for (const zone of zones) listers.set(zoneKey(zone), new Set([...(listers.get(zoneKey(zone)) ?? []), building]));
  }
  const heads = found.size >= 2 ? { buildings: found, listing, listers } : NO_HEAD_ENDS;
  headEndMemo.set(host.devices, { sections: host.sections, heads });
  return heads;
}

const NO_BUILDINGS: ReadonlySet<string> = new Set();

/**
 * The amplifier on the plan that feeds each zoned Device: its Zone ("1 Halls")
 * named in an AMP's Zone list ("1, 2"). A Device with no zone, or a zone no
 * AMP lists, is left out. So is a zone listed past the amplifier's channels
 * (V18: two), which runs no line (decisions audit 6): `pastChannelFeeds` has
 * those. The wall layouts and the riser home speaker lines here.
 */
export function zoneFeeds(host: FeedHost): Map<string, Device> {
  return feedsOf(host).fed;
}

/** Zoned Devices whose zone an amplifier lists only past its channels: on no channel, so on no amplifier. */
export function pastChannelFeeds(host: FeedHost): Map<string, Device> {
  return feedsOf(host).past;
}

/** One answer per job: every closet's wall layout and every schedule asks (Watchung: 11 closets, 500 Devices). */
const feedsMemo = new WeakMap<readonly Device[], { stencil: FeedHost["stencil"]; typicals: FeedHost["typicals"]; sections: FeedHost["sections"]; feeds: { fed: Map<string, Device>; past: Map<string, Device> } }>();

function feedsOf(host: FeedHost): { fed: Map<string, Device>; past: Map<string, Device> } {
  const known = feedsMemo.get(host.devices);
  if (known && known.stencil === host.stencil && known.typicals === host.typicals && known.sections === host.sections) return known.feeds;
  const feeds = feedsOfNow(host);
  feedsMemo.set(host.devices, { stencil: host.stencil, typicals: host.typicals, sections: host.sections, feeds });
  return feeds;
}

function feedsOfNow(host: FeedHost): { fed: Map<string, Device>; past: Map<string, Device> } {
  const amps = new Map<string, Device>();
  const pastAmps = new Map<string, Device>();
  for (const device of host.devices.filter((d) => isAmplifier(host, d))) {
    const channels = (host.typicals ? ampChannels(host as Pick<SystemHost, "stencil" | "typicals">, device) : 0) || Infinity;
    const site = zoneSite(host, device);
    ampZones(device).forEach((z, i) => {
      const key = zoneKey(z) + site;
      if (i < channels) { if (!amps.has(key)) amps.set(key, device); }
      else if (!pastAmps.has(key)) pastAmps.set(key, device);
    });
  }
  const fed = new Map<string, Device>();
  const past = new Map<string, Device>();
  if (amps.size === 0 && pastAmps.size === 0) return { fed, past };
  for (const device of host.devices) {
    const zone = deviceField(device, "zone").trim();
    if (!zone || isAmplifier(host, device) || (host.typicals && isStationSpeaker(host as Pick<SystemHost, "stencil" | "typicals">, device))) continue;
    const key = zoneKey(zone) + zoneSite(host, device);
    const amp = amps.get(key);
    if (amp) fed.set(device.id, amp);
    else if (pastAmps.has(key)) past.set(device.id, pastAmps.get(key)!);
  }
  return { fed, past };
}

/** The amplifiers Plot knows: the paging parts with a channel count. */
export const isAmpProduct = (product: SystemProduct): boolean => product.system === "paging" && product.channels !== undefined;

type AmpHost = Pick<SystemHost, "stencil" | "typicals">;

/** The amplifier part a Device's own Typical draws (a head end's TPU600-G2), not one it hangs on. */
export function ampPartOf(host: AmpHost, device: Device): PartSpec | undefined {
  const parts = typicalOfDevice(host, device)?.wiring?.parts ?? [];
  return parts.find((p) => p.kind === "amplifier" && p.role !== "remote" && !p.byOthers) ?? parts.find((p) => p.role !== "remote" && !p.byOthers && /NQ-A\d|TPU-?\d/i.test(`${p.productId} ${p.keyText ?? ""}`));
}

/**
 * The amplifier a Device is: the Model typed on it, else the amplifier part its Typical draws, as a whole model
 * name (Specialty Steel gap 1: a TPU600-G2 read as a TPU60B, and any other amplifier as an NQ-A4060-G2). An
 * amplifier Plot has no figures for keeps its own maker, model and the watts its words give ("600 W"), on one
 * line. Only an AMP with nothing typed and no amplifier part is the AMP Block's V18 NQ-A4060-G2.
 */
export function ampProduct(device: Device, host?: AmpHost): SystemProduct | undefined {
  const typed = deviceField(device, "model").trim();
  const part = host ? ampPartOf(host, device) : undefined;
  const row = part && host ? typicalOfDevice(host, device)?.parts.find((r) => r.partNumber && `${part.productId} ${part.keyText ?? ""}`.toUpperCase().includes(r.partNumber.toUpperCase())) : undefined;
  // An existing amplifier is the owner's: only a model typed on it names it, never the Block's drawing of a new one
  // (NWR7, blind test 05 gap 2: "Bogen Nyquist (existing)" printed V18's NQ-A4060-G2, 4.00 A on the wall layout).
  const existing = !isWork(device);
  // A model typed that names an amplifier Plot has no figures for (a Bogen M300) is that amplifier, not the one its
  // Typical draws: "Bogen M300" on V18 still read as the NQ-A4060-G2, so the job bought a Nyquist call license and an
  // amplifier closet shelf for it (blind test 8 job 01). Words with no model in them ("Nyquist amp") keep the part's.
  const ownModel = !!typed && /\d/.test(typed) && !productNamedIn(typed, isAmpProduct);
  for (const text of [typed, part && !existing && !ownModel ? `${part.productId} ${part.keyText ?? ""} ${row?.partNumber ?? ""}` : ""]) {
    if (!text) continue;
    const known = productNamedIn(text, isAmpProduct);
    if (known) return known;
  }
  // An existing head end Plot knows nothing of: no rating to check against, one channel per zone it feeds. The words
  // typed on it print as they are ("Bogen Nyquist (existing)"); with none, "Existing PA".
  if (existing) {
    return { id: "amp:existing", system: "paging", maker: "", model: typed || "Existing PA", description: "Existing paging amplifier", channels: Math.max(1, ampZones(device).length), source: "the school's existing head end" };
  }
  if (typed || part) {
    const words = `${typed} ${part?.keyText ?? ""} ${row?.description ?? ""}`;
    const watts = /(\d+(?:\.\d+)?)\s*W\b/i.exec(words);
    const maker = row?.maker || (part?.keyText ?? part?.productId ?? "").split(/[ ,]+/)[0] || "";
    const model = typed || row?.partNumber || (part?.productId ?? "").replace(new RegExp(`^${maker}\\s*`), "") || "Amplifier";
    return {
      id: `amp:${model}`, system: "paging", maker, model, description: row?.description || part?.label || "Paging Amplifier",
      ...(watts ? { rating: Number(watts[1]) } : {}), channels: 1, source: "the amplifier's Typical",
    };
  }
  return SYSTEM_PRODUCTS.get("nq-a4060");
}

/** The zones an amplifier's Zone field lists, in channel order: "1, 2" is ["1", "2"]. */
export function ampZones(device: Device): string[] {
  return zoneEntries(device).map((entry) => entry.name);
}

/** A Zone list entry's line voltage: "Classrooms @ 25 V", "Gym (70 V)". */
const ZONE_VOLTS = /\s*(?:@\s*|\(\s*)(70|25)\s*V\s*\)?\s*$/i;

type ZoneEntry = { readonly name: string; readonly volts: 70 | 25 | null };

/** Each Zone text read once: every speaker's Zone was read again for each amplifier and each zone, 11 ms of a settle on Watchung. */
const entriesByText = new Map<string, readonly ZoneEntry[]>();

function zoneEntries(device: Device): readonly ZoneEntry[] {
  const text = deviceField(device, "zone");
  let known = entriesByText.get(text);
  if (!known) {
    if (entriesByText.size > 4000) entriesByText.clear();
    entriesByText.set(text, (known = Object.freeze(zoneEntriesOf(text))));
  }
  return known;
}

function zoneEntriesOf(text: string): ZoneEntry[] {
  // A zone whose name holds a comma is written in quotes: "Classrooms, Offices and Hallways", Gym (hub job 99 gap 2).
  return [...text.matchAll(/"([^"]*)"([^,;]*)|\u201c([^\u201d]*)\u201d([^,;]*)|([^,;"\u201c]+)/g)].flatMap((m) => {
    const raw = `${m[1] ?? m[3] ?? m[5] ?? ""}${m[2] ?? m[4] ?? ""}`;
    const volts = ZONE_VOLTS.exec(raw);
    const name = plainZone(raw.replace(ZONE_VOLTS, ""));
    return name ? [{ name, volts: volts ? (Number(volts[1]) as 70 | 25) : null }] : [];
  });
}

/** The line voltage an amplifier's Zone list gives each zone, by zone key. */
export function ampZoneVolts(device: Device): Map<string, 70 | 25> {
  return new Map(zoneEntries(device).flatMap((entry) => (entry.volts ? [[zoneKey(entry.name), entry.volts] as const] : [])));
}

export function zoneOutputVoltage(zone: Zone): 25 | 70 | null {
  const name = [zone.number, zone.name].filter(Boolean).join(" ");
  const amp = zone.amp;
  if (!amp) return null;
  const typed = ampZoneVolts(amp.device).get(zoneKey(name));
  if (typed) return typed;
  const reference = new Set(zone.speakers.flatMap(({ device, ip, station, lineV }) =>
    !ip && !station && lineV !== null && tapLineV(device) === null ? [lineV] : []));
  if (reference.size === 1) return [...reference][0]!;
  // A bridged NQ-A G2 channel runs 70 V or 25 V (Bogen spec sheets 740-00153C and 740-00152D: "2-Ch. Bridged Mode (per
  // Ch.) 120W @ 70V/25V/8 ohms"), so bridging says nothing of the voltage; only the unbridged channels are 25 V alone
  // ("4-Ch. Mode ... 60W @ 25V/4 ohms"). Ravenwood's 33 kept speakers failed as 25 V on a 70 V line (blind test set 10
  // job 03, round 3 bug B1; KAL-612 fix 169).
  if (amp.product?.unbridged && amp.bridged === false) return 25;
  return null;
}

export function zoneTapVoltageWarnings(zone: Zone): string[] {
  const output = zoneOutputVoltage(zone);
  if (output === null) return [];
  return zone.speakers.flatMap(({ device, ip, station }) => {
    const tap = tapLineV(device);
    return !ip && !station && tap !== null && tap !== output
      ? [`${device.name}: ${tap} V tap conflicts with ${output} V amplifier output`]
      : [];
  });
}

/** How many 70 V channels an amplifier's Typical draws (V18: two); 0 when its Typical draws none. */
export function ampChannels(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): number {
  const drawn = drawnChannels(host, device);
  // A Purvis head end feeds each zone it lists from an ARXM zone output, and buys an ARXM for each 8 (paging-purvis.ts):
  // its one drawn Zone 1 line is no limit (blind test set 11 job 03 bug 2: 26 of 27 zones "got no 70 V line").
  if (isPurvisHead(host, device)) return Math.max(drawn, ampZones(device).length);
  // The owner's head end runs a line to every zone it lists (ownersHeadEndLines).
  if (ownersHeadEndLines(host, device) || switchedByOwnersHead(host, device)) return Math.max(drawn, ampZones(device).length);
  // Nor more than the amplifier itself has: Kent Place's AMP-1-05, an NQ-A2120-G2 (one bridged 240 W line) on a
  // two-channel Typical, fed a second zone on the riser that the Amplifier Schedule had no row for (look pass 11).
  const made = drawn > 1 ? modelChannels(host, device) : 0;
  return made ? Math.min(drawn, made) : drawn;
}

/**
 * The owner's existing head end, kept, that Plot knows no channels of: a PA marked existing, or an existing amplifier
 * of no model Plot has figures for. It runs one line to each zone its Zone field lists, as an analog intercom head end
 * runs one station line to each room: the Fox Lane spec has every room's line labeled by room number on the 66 blocks
 * beside the rack, and its plans extend the existing Bogen Multicom 2000 to 48 room zones and more (blind test 8 job
 * 01, spec 27 51 16.10 3.02 G, E5.01 to E5.03). Its Typical drew a new head end's two lines, so 46 of the rooms read
 * "no 70 V line" and the job got an amplifier it did not need.
 */
export function ownersHeadEndLines(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  if (isWork(device) || isOffJob(device) || ampZones(device).length === 0) return false;
  return /^PA$/i.test(seriesPrefix(host, device)) || ampProduct(device, host)?.id === "amp:existing";
}

/**
 * A new amplifier of no model Plot has channel figures for ("Bogen M300"), in the closet of the owner's analog head end:
 * it feeds that head end's room switching, as an analog school intercom's page and program amplifiers feed its station
 * switching, one port a room, so every zone it lists has a line. Blind test 8 job 01 added a 300 W Bogen amplifier for 12
 * new zones in the existing Multicom 2000 rack; its two-channel Typical made 10 of them read "no 70 V line".
 */
export function switchedByOwnersHead(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): boolean {
  // The closet each was typed to (--closet): the amplifier and the head end in the same rack.
  const closet = device.homeClosetId;
  if (!closet || closet === NO_HOME_CLOSET || !isWork(device) || ampZones(device).length === 0 || modelChannels(host, device) > 0) return false;
  const devices = (host as { readonly devices?: readonly Device[] }).devices ?? [];
  return devices.some((other) => other.id !== device.id && other.homeClosetId === closet && ownersHeadEndLines(host, other));
}

/** The 70 V lines an amplifier's Typical draws. */
export function drawnChannels(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): number {
  return typicalOfDevice(host, device)?.wiring?.cables.filter((c) => c.code.toUpperCase() === "U1").length ?? 0;
}

/** The channels of an amplifier Plot has figures for, by its typed Model or its Typical's part; 0 when it knows none. */
export function modelChannels(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): number {
  const product = ampProduct(device, host);
  if (product && twoChannelMode(host, device, product)) return 2;
  return product && SYSTEM_PRODUCTS.get(product.id) === product ? product.unbridged ?? product.channels ?? 0 : 0;
}

/** Bogen's 2-channel NQ-A G2 amplifiers (spec sheet 740-00152D). */
const TWO_CHANNEL_AMPS = new Set(["nq-a2060", "nq-a2120", "nq-a2300"]);

/**
 * A 2-channel NQ-A G2 run in 2-channel mode: it lists two zones and both are 25 V. Bogen spec sheet 740-00152D gives
 * "2-Channel Mode 60W / 120W / 300W @ 25V/4 ohms" beside one bridged channel of 120, 240 or 600 W at 70 V or 25 V, so
 * two 25 V zones take a channel each at half the bridged watts. EDC buys an NQ-A2120-G2 for the Pavilion's two zones
 * (Hawthorne Christian proposal Rev 2.0 p3: interior and exterior). A 70 V zone needs the bridged line, so an amplifier
 * with one stays one line (Kent Place's NQ-A2120-G2 on two 70 V zones, look pass 11).
 */
export function twoChannelMode(host: Pick<SystemHost, "stencil" | "typicals">, device: Device, product = ampProduct(device, host)): boolean {
  if (!product || !TWO_CHANNEL_AMPS.has(product.id) || SYSTEM_PRODUCTS.get(product.id) !== product) return false;
  if (ampZones(device).length !== 2) return false;
  // Each zone's voltage from its speakers' own taps or the amplifier's Zone list, never through the zone's feed: the feed
  // asks this amplifier how many channels it has.
  const typed = ampZoneVolts(device);
  const full = host as Partial<SystemHost>;
  const site = full.devices ? zoneSite(full as SystemHost, device) : "";
  return ampZones(device).every((name) => {
    const key = zoneKey(name);
    const speakers = (full.devices ?? []).filter((one) => zoneKey(deviceField(one, "zone").trim()) === key && isPagingSpeaker(full as SystemHost, one) && zoneSite(full as SystemHost, one) === site);
    if (speakers.length === 0) return typed.get(key) === 25;
    return speakers.every((one) => (tapLineV(one) ?? typed.get(key) ?? partLineV(full as SystemHost, one)) === 25);
  });
}

/** The line voltage a speaker's Typical part taps at ("1 W @ 25 V"); 70 V when it says none. */
function partLineV(host: SystemHost, device: Device): 70 | 25 {
  const m = /@\s*(70|25)\s*V/i.exec(mainPart(host, device)?.tapText ?? "");
  return m ? (Number(m[1]) as 70 | 25) : 70;
}

/** One amplifier channel as it runs: its watts and whether it is a bridged pair. */
export type AmpChannel = { readonly rating: number | undefined; readonly bridged: boolean };

/**
 * The channels an amplifier runs, in order. An NQ-A G2 four-channel amp feeding two zones runs two bridged pairs;
 * three zones on a Typical that draws three lines run CH1+CH2 bridged and CH3, CH4 single at half the watts; four
 * run four single channels (New Hanover, hub job 107 gap 1). Every other amplifier runs `channels` at its rating.
 */
export function ampChannelPlan(host: Pick<SystemHost, "stencil" | "typicals">, device: Device, product = ampProduct(device, host)): AmpChannel[] {
  const base = Math.max(1, product?.channels ?? 2);
  const rating = product?.rating;
  // A Purvis head end switches its amplifier's line onto each zone through the ARXM: one output a zone it lists.
  if (isPurvisHead(host, device)) return Array.from({ length: Math.max(1, ampZones(device).length) }, () => ({ rating, bridged: false }));
  if (product && rating !== undefined && twoChannelMode(host, device, product)) return [{ rating: rating / 2, bridged: false }, { rating: rating / 2, bridged: false }];
  if (!product?.unbridged || SYSTEM_PRODUCTS.get(product.id) !== product) return Array.from({ length: base }, () => ({ rating, bridged: /^NQ-A\d/.test(product?.model ?? "") }));
  const fed = Math.min(ampZones(device).length, ampChannels(host, device) || Infinity, product.unbridged);
  if (fed <= base) return Array.from({ length: base }, () => ({ rating, bridged: true }));
  const pairs = product.unbridged - fed;
  const half = rating === undefined ? undefined : rating / 2;
  return Array.from({ length: fed }, (_, i) => (i < pairs ? { rating, bridged: true } : { rating: half, bridged: false }));
}

/** One zone's place on an NQ-A G2's outputs A to D (1 to 4): a bridged pair at 70 V, one output at 25 V. */
export type AmpOutput = AmpChannel & { readonly channel: number; readonly outputs: readonly number[]; readonly zoneAt: number | null };

/** The line voltage of each zone an amplifier lists, in list order: its speakers' taps, else "@ 25 V" in the list; null when neither says. */
export function ampZoneLineVs(host: Pick<SystemHost, "stencil" | "typicals" | "devices"> & { readonly sections?: SiteSections }, device: Device): (70 | 25 | null)[] {
  const site = zoneSite(host, device);
  const typed = ampZoneVolts(device);
  const found = new Map<string, Set<70 | 25>>();
  for (const one of host.devices) {
    const text = deviceField(one, "zone").trim();
    if (!text || !isPagingSpeaker(host as SystemHost, one)) continue;
    const v = speakerTap(host as SystemHost, one).lineV;
    if (v === null) continue;
    const key = zoneKey(text) + zoneSite(host, one);
    found.set(key, (found.get(key) ?? new Set()).add(v));
  }
  return ampZones(device).map((name) => {
    const seen = found.get(zoneKey(name) + site);
    return typed.get(zoneKey(name)) ?? (seen?.size === 1 ? [...seen][0]! : null);
  });
}

/**
 * Bogen's NQ-A G2 install manual (step 4 and 5): the amplifier is two pairs, A+B and C+D, each set bridged for 70 V
 * (the line across A+ and B−, 2 x 120 W on an NQ-A4060-G2) or as two channels for 25 V (A and B, 60 W each). So a
 * 70 V zone takes a whole pair and a 25 V zone one output, and the amplifier runs in 2, 3 or 4 channel mode. EDC's
 * OWNCS riser draws it so: AMP 2 runs the gym on "A+/B− bridged" and two 25 V zones on C and D (Nyquist PA Rev G, p.6).
 * Each zone in list order gets its outputs: 70 V zones the first free pair, 25 V zones the next free output of a pair
 * not bridged. Spare outputs follow, one entry each. Null when the amplifier is no four-output NQ-A G2, when it lists
 * two zones or fewer (two bridged channels, which carry 25 V too), when it runs no 25 V zone (all bridged:
 * ampChannelPlan's two channels), or when the zones need more than four outputs.
 */
export function ampOutputPlan(host: Pick<SystemHost, "stencil" | "typicals" | "devices"> & { readonly sections?: SiteSections }, device: Device, product = ampProduct(device, host)): AmpOutput[] | null {
  if (!product?.unbridged || product.unbridged !== 4 || SYSTEM_PRODUCTS.get(product.id) !== product) return null;
  const drawn = ampChannels(host, device);
  const names = ampZones(device);
  // Two zones run as two bridged channels, 25 V or 70 V, as the manual allows (Schroth, hub job 99: Ch 1 and Ch 2).
  if (names.length <= 2 || (drawn && names.length > drawn)) return null;
  const volts = ampZoneLineVs(host, device).map((v) => v ?? 70);
  if (!volts.includes(25) || volts.reduce((n, v) => n + (v === 70 ? 2 : 1), 0) > 4) return null;
  const rating = product.rating;
  const half = rating === undefined ? undefined : rating / 2;
  const used = new Set<number>();
  const bridgedPairs = new Set<number>();
  const out: AmpOutput[] = [];
  // 70 V zones first take whole pairs, so a 25 V zone listed before them never splits the pair they need.
  const place = new Map<number, AmpOutput>();
  volts.forEach((v, at) => {
    if (v !== 70) return;
    const pair = [1, 3].find((first) => !used.has(first) && !used.has(first + 1))!;
    used.add(pair).add(pair + 1);
    bridgedPairs.add(pair);
    place.set(at, { rating, bridged: true, channel: pair, outputs: [pair, pair + 1], zoneAt: at });
  });
  volts.forEach((v, at) => {
    if (v !== 25) return;
    const one = [1, 2, 3, 4].find((n) => !used.has(n))!;
    used.add(one);
    place.set(at, { rating: half, bridged: false, channel: one, outputs: [one], zoneAt: at });
  });
  names.forEach((_, at) => out.push(place.get(at)!));
  for (const n of [1, 2, 3, 4]) if (!used.has(n)) out.push({ rating: half, bridged: false, channel: n, outputs: [n], zoneAt: null });
  return out;
}

/**
 * The zones an amplifier lists by name that no speaker drawn is on, each with its channel: the school's existing wiring.
 * By name, not place in the list: with a 70 V zone and two 25 V ones the channels run 1, 3, 4, and the riser then
 * printed a zone with new speakers a second time as existing wiring (KAL-1013).
 */
export function zonesOnExistingWiring(host: SystemHost, amp: Device, zones: readonly Zone[] = pagingZones(host)): { readonly name: string; readonly channel: number }[] {
  const drawn = new Set(zones.filter((zone) => zone.amp?.device.id === amp.id).map((zone) => zoneKey(zone.number || zone.name)));
  const plan = ampOutputPlan(host, amp);
  return ampZones(amp).flatMap((name, at) =>
    /^\d+$/.test(name.trim()) || drawn.has(zoneKey(name)) ? [] : [{ name, channel: plan?.find((one) => one.zoneAt === at)?.channel ?? at + 1 }],
  );
}

/**
 * An amplifier runs one 70 V line per zone its Zone field lists (bughunt 7): "1, 2" is two U1 runs, so the
 * cable schedule, the labels and the parts list count both. Never more lines than its Typical has channels
 * (V18: two), never fewer than one. A cable he set by hand stays his. It is part of the cable that follows
 * the Typical, so it runs in the same step as that sync and when a saved job opens: an older job's two-zone
 * amplifier gets its second line on open. Same array back when nothing changes.
 */
export function withAmpZoneLines(host: Pick<SystemHost, "stencil" | "typicals" | "cableTypes" | "devices">): readonly Device[] {
  const line = cableTypeByCode(host.cableTypes, "U1");
  if (!line) return host.devices;
  let changed = false;
  const devices = host.devices.map((device) => {
    const cable = device.cable;
    if (!cable || cable.override || cable.kind !== "list") return device;
    // The head end's LENS input (V17's "From LENS Relay (Type V15)") runs only when the job has LENS (bughunt 18).
    const lens = lensLine(host, device);
    if (lens && cable.items.some((one) => one.cableTypeId === lens)) {
      changed = true;
      const items = cable.items.filter((one) => one.cableTypeId !== lens);
      device = { ...device, cable: { ...cable, items } };
    }
    const now = device.cable as typeof cable;
    const item = now.items.find((one) => one.cableTypeId === line.id);
    if (!item) return device;
    if (isIdleHeadEnd(host, device)) {
      changed = true;
      return { ...device, cable: { ...now, items: now.items.filter((one) => one !== item) } };
    }
    if (!isAmplifier(host, device)) return device;
    const channels = ampChannels(host, device);
    const want = Math.max(1, Math.min(ampZones(device).length, channels || Infinity));
    if (item.count === want) return device;
    changed = true;
    return { ...device, cable: { ...now, items: now.items.map((one) => (one === item ? { ...one, count: want } : one)) } };
  });
  return changed ? devices : host.devices;
}

/**
 * The Cable Type id of a Device's LENS input line ("From LENS Relay"), when its Typical has one and the job has
 * no LENS Device to drive it; null otherwise.
 */
function lensLine(host: Pick<SystemHost, "stencil" | "typicals" | "cableTypes" | "devices">, device: Device): string | null {
  const cable = typicalOfDevice(host, device)?.wiring?.cables.find((c) => /from lens relay/i.test(c.home ?? ""));
  if (!cable) return null;
  if (host.devices.some((d) => d !== device && lensRole(host, d) !== null)) return null;
  return cableTypeByCode(host.cableTypes, cable.code)?.id ?? null;
}

/**
 * A zone's 70 V line, in the order it loops (Specialty Steel gap 3, Fort Lee gap 8): from its amplifier to the
 * nearest Device, then on to the nearest one left, square across (along the walls), and the order then tidied by
 * reversing any stretch that shortens it (2-opt), as a cabler walks the line. Devices on another plan than the
 * amplifier's, or not placed, follow by floor and tag. IP speakers and classroom stations ride no line.
 */
/** Where a closet's line enters another plan Sheet: its spot there (the riser), by Sheet id. */
type Entry = (sheetId: string) => { xIn: number; yIn: number } | null;

/**
 * Each Sheet's closet spot, where a zone's line from an amplifier on another floor comes up the riser (Berkeley
 * Heights, hub job 139 gap 1). The closet the amp's Location names wins; else any closet spot on that Sheet.
 */
export function riserEntries(host: SystemHost, amp: Device | undefined): Entry {
  const closets = (host as { readonly closets?: readonly (Closet & { readonly name: string })[] }).closets ?? [];
  const sheets = ((host as { readonly sections?: readonly { readonly sheets: readonly { readonly id: string; readonly shapes: readonly { readonly id: string; readonly geom: { readonly kind: string } }[] }[] }[] }).sections ?? []).flatMap((section) => section.sheets);
  // The amp's own closet by its Patching switch's closet is not known here; the closet whose name its Location gives wins.
  const named = amp ? deviceField(amp, "location").trim().toLowerCase() : "";
  return (sheetId) => {
    const sheet = sheets.find((one) => one.id === sheetId);
    if (!sheet) return null;
    const on = closets.filter((closet) => closetSpotOn(closet, sheetId));
    const pick = on.find((closet) => named && closet.name.trim().toLowerCase() === named) ?? on[0];
    const spot = pick ? closetSpotOn(pick, sheetId) : undefined;
    return spot ? closetTagPoint(sheet.shapes.find((shape) => shape.id === spot.shapeId)) : null;
  };
}

export function zoneLine(zone: { readonly speakers: readonly ZoneSpeaker[]; readonly amp?: { readonly device: Device }; readonly entries?: Entry }): Device[] {
  // One zone's line is asked for by its Zone Schedule row, the cable runs' loop and the paging riser, each in the
  // same page settle: worked out once per zone (22 ms of every edit on a job of 537 Devices, 2026-11-10).
  const known = lines.get(zone.speakers);
  if (known && known.amp === zone.amp?.device) return [...known.line];
  const line = zoneLineNow(zone);
  lines.set(zone.speakers, { amp: zone.amp?.device, line });
  return [...line];
}

const lines = new WeakMap<readonly ZoneSpeaker[], { readonly amp: Device | undefined; readonly line: readonly Device[] }>();

function zoneLineNow(zone: { readonly speakers: readonly ZoneSpeaker[]; readonly amp?: { readonly device: Device }; readonly entries?: Entry }): Device[] {
  const byTag = (a: Device, b: Device) => a.buildingFloor - b.buildingFloor || a.seriesId.localeCompare(b.seriesId) || a.sequence - b.sequence || a.name.localeCompare(b.name);
  const all = zone.speakers.filter((s) => !s.ip && !s.station).map((s) => s.device).sort(byTag);
  const start = zone.amp?.device.placement;
  // Each Device's place is read once: the loop below asks for it many thousands of times on a long line, and a
  // watched Device notes every read (a third of a 640 ms page settle on a job of 537 Devices, 2026-11-10).
  const placed = new Map(all.map((d) => [d, d.placement] as const));
  const first = all.map((d) => placed.get(d)!).find((place) => place.kind === "placed");
  const sheetId = start?.kind === "placed" ? start.sheetId : first?.kind === "placed" ? first.sheetId : null;
  const at = (d: Device) => {
    const place = placed.get(d)!;
    return place.kind === "placed" && place.sheetId === sheetId ? place : null;
  };
  const near = all.filter((d) => at(d));
  const controls = new Set(zone.speakers.filter((s) => s.attenuator).map((s) => s.device));
  const rest = otherSheets(all.filter((d) => !at(d)), placed, zone.entries, controls);
  if (near.length < 2) return [...near, ...rest];
  const gap = (a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }) => Math.abs(a.xIn - b.xIn) + Math.abs(a.yIn - b.yIn);
  // An amplifier not yet placed on this plan: the line comes up where its closet's riser lands here, not at the first
  // speaker by tag. From there the home run crossed the floor at the zone's full load, and the loss check split a zone
  // EDC runs whole (blind test 2, job 08: OWNCS third floor teaching, 865 ft from SPK-3-01 against EDC's 641 ft tree).
  const origin = start?.kind === "placed" && start.sheetId === sheetId ? start : (sheetId && zone.entries?.(sheetId)) || at(near[0]!)!;
  // Add-on speakers on a zone whose existing speakers are drawn go on from the existing speaker nearest them, as a
  // cabler extends the old line, not on a new run from the closet (Elmwood Park, hub job 132 gap 4). The existing
  // line is already there and buys nothing, so its order matters only to the drop check.
  // A volume control on the zone takes the line home: the speakers loop on from it, nearest first (isVolumeControl).
  const control = near.filter((d) => controls.has(d)).sort((a, b) => gap(origin, at(a)!) - gap(origin, at(b)!))[0];
  if (control) return [control, ...walkLine(at(control)!, near.filter((d) => d !== control), at, gap), ...rest];
  const old = near.filter((d) => !isWork(d));
  const fresh = near.filter((d) => isWork(d));
  if (old.length && fresh.length) {
    const oldOrder = walkLine(origin, old, at, gap);
    const from = oldOrder.reduce((best, d) => (Math.min(...fresh.map((f) => gap(at(d)!, at(f)!))) < Math.min(...fresh.map((f) => gap(at(best)!, at(f)!))) ? d : best), oldOrder[0]!);
    return [...oldOrder.filter((d) => d !== from), from, ...walkLine(at(from)!, fresh, at, gap), ...rest];
  }
  return [...walkLine(origin, near, at, gap), ...rest];
}

/**
 * Speakers on other Sheets than the amplifier's, Sheet by Sheet in floor and tag order, each Sheet's walked nearest
 * next from where the line comes up the riser there, else from its first speaker by tag. They went in tag order, so
 * a hall zone placed out of order jumped 275 and 480 ft between speakers (Berkeley Heights, hub job 139 gap 1).
 */
function otherSheets(devices: readonly Device[], placed: ReadonlyMap<Device, Device["placement"]>, entries: Entry | undefined, controls: ReadonlySet<Device> = new Set()): Device[] {
  const unplaced = devices.filter((d) => placed.get(d)!.kind !== "placed");
  const sheetIds = [...new Set(devices.flatMap((d) => { const place = placed.get(d)!; return place.kind === "placed" ? [place.sheetId] : []; }))];
  const gap = (a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }) => Math.abs(a.xIn - b.xIn) + Math.abs(a.yIn - b.yIn);
  const walked = sheetIds.flatMap((sheetId) => {
    const at = (d: Device) => {
      const place = placed.get(d)!;
      return place.kind === "placed" && place.sheetId === sheetId ? place : null;
    };
    const group = devices.filter((d) => at(d));
    if (group.length < 2) return group;
    const origin = entries?.(sheetId) ?? at(group[0]!)!;
    // A volume control on this floor takes the line first and its speakers loop on from it, as on the amplifier's own
    // floor. Fox Lane MS's music room (blind test set 9 job 01 bug 3) looped VC-2-01 off its last speaker.
    const control = group.filter((d) => controls.has(d)).sort((a, b) => gap(origin, at(a)!) - gap(origin, at(b)!))[0];
    if (control) return [control, ...walkLine(at(control)!, group.filter((d) => d !== control), at, gap)];
    return walkLine(origin, group, at, gap);
  });
  return [...walked, ...unplaced];
}

/** Nearest next, then reversing any stretch that shortens the open path from `origin` (2-opt). */
function walkLine(origin: { xIn: number; yIn: number }, devices: readonly Device[], at: (d: Device) => { xIn: number; yIn: number } | null, gap: (a: { xIn: number; yIn: number }, b: { xIn: number; yIn: number }) => number): Device[] {
  const order: Device[] = [];
  const left = [...devices];
  let here = origin;
  while (left.length) {
    let best = 0;
    left.forEach((d, i) => { if (gap(here, at(d)!) < gap(here, at(left[best]!)!)) best = i; });
    const [next] = left.splice(best, 1);
    order.push(next!);
    here = at(next!)!;
  }
  // 2-opt on the open path from the amplifier: reverse order[i..j] when that shortens the line.
  const pt = (i: number) => (i < 0 ? origin : at(order[i]!)!);
  for (let pass = 0, better = true; better && pass < 50; pass += 1) {
    better = false;
    for (let i = 0; i < order.length - 1; i += 1) {
      for (let j = i + 1; j < order.length; j += 1) {
        const before = gap(pt(i - 1), pt(i)) + (j + 1 < order.length ? gap(pt(j), pt(j + 1)) : 0);
        const after = gap(pt(i - 1), pt(j)) + (j + 1 < order.length ? gap(pt(i), pt(j + 1)) : 0);
        if (after < before - 1e-9) {
          order.splice(i, j - i + 1, ...order.slice(i, j + 1).reverse());
          better = true;
        }
      }
    }
  }
  return order;
}

/**
 * Feet of 70 V line from one Device on a loop to the next: square across on the plan they share (along the walls,
 * as an estimate with no drawn route is), with an estimate's slack, up to the next 5 ft. Null when they are not on
 * one scaled plan.
 */
export function loopLegFeet(host: Pick<SystemHost, "sections">, from: Device, to: Device): number | null {
  const a = from.placement;
  const b = to.placement;
  if (a.kind !== "placed" || b.kind !== "placed" || a.sheetId !== b.sheetId) return null;
  const sheet = (host.sections ?? []).flatMap((section) => section.sheets).find((one) => one.id === a.sheetId);
  const scale = sheet ? planScaleOf(sheet) : null;
  return scale && sheet ? estimateFeet(squareAcross(a, b, sheet) / scale / 12) : null;
}

function withPlan(host: SystemHost, amp: { device: Device; channel: number }): NonNullable<Zone["amp"]> {
  const product = ampProduct(amp.device, host);
  const outputs = ampOutputPlan(host, amp.device, product);
  const one = outputs ? outputs.find((entry) => entry.zoneAt !== null && entry.channel === amp.channel) : ampChannelPlan(host, amp.device, product)[amp.channel - 1];
  return { ...amp, product, ...(one?.rating !== undefined ? { rating: one.rating } : {}), ...(one ? { bridged: one.bridged } : {}) };
}

/**
 * How many zones the job pages: the zones its speakers name, and every zone an amplifier lists, existing-wiring zones
 * with no new speaker too (Linwood, hub job 112 gap 1: eight zones on old speakers counted none).
 */
/** The words a zone with no name prints in its Name cell (KAL-694). */
export const UNNAMED_ZONE_WORDS = "Name to confirm";

/**
 * "3 ?" on an amplifier's Zone list: zone 3, sold but not named yet. A bare "3" stays what it was, a zone the speakers
 * name (or a spare channel's number), so a job that numbers its amp channels gets no question for each.
 */
export const isUnnamedZone = (text: string): boolean => /^\d+\s*\?$/.test(text.trim());

/** The number of a "3 ?" zone. */
export const unnamedZoneNumber = (text: string): string => text.trim().replace(/\s*\?$/, "");

/**
 * Zones an amplifier lists as "3 ?", with no speaker naming them (KAL-694): the sale has them (Amity: "three zones
 * controller", "What are the 3 zones?", PAGING Bethany p3) and nobody has named them yet. Each is a Pending RFI row.
 */
export function unnamedZones(host: SystemHost): { readonly amp: Device; readonly channel: number; readonly number: string; readonly site: string }[] {
  const named = new Set(pagingZones(host).filter((z) => z.name.trim()).map((z) => z.key));
  return host.devices.filter((d) => isWork(d) && isAmplifier(host, d)).flatMap((amp) => {
    const site = zoneSite(host, amp);
    return ampZones(amp).flatMap((text, at) => (isUnnamedZone(text) && !named.has(zoneKey(unnamedZoneNumber(text)) + site) ? [{ amp, channel: at + 1, number: unnamedZoneNumber(text), site }] : []));
  });
}

export function jobZoneCount(host: SystemHost, amps?: (amp: Device) => boolean): number {
  const keys = new Set(amps ? [] : pagingZones(host).map((z) => z.key));
  // An amplifier's zone is keyed with its site, as a speaker's is: without it, each of Amity's two schools counted
  // its zones twice (blind test 04, KAL-672).
  for (const amp of host.devices.filter((d) => isAmplifier(host, d) && (!amps || amps(d)))) for (const name of ampZones(amp)) keys.add(zoneKey(name) + zoneSite(host, amp));
  return keys.size;
}

export function pagingZones(host: SystemHost): Zone[] {
  // Nothing in a job is changed in place, so one job's zones hold for as long as the job does.
  let zones = zonesByHost.get(host);
  if (!zones) zonesByHost.set(host, (zones = withDevices(sharedZones(host), host)));
  return [...zones];
}

const zonesByHost = new WeakMap<SystemHost, readonly Zone[]>();

// A Device in a zone, by id: a shared answer holds no Device, since inside a schedule's watch
// (set-schedules/device-reads.ts) each Device is that watch's own Proxy.
type PlainSpeaker = Omit<ZoneSpeaker, "device"> & { readonly deviceId: string };
type PlainZone = Omit<Zone, "speakers" | "amp" | "pastChannels"> & {
  readonly speakers: readonly PlainSpeaker[];
  readonly amp?: Omit<NonNullable<Zone["amp"]>, "device"> & { readonly deviceId: string };
  readonly pastChannelsId?: string;
  /** The zone's line in loop order (zoneLine), so each watch's copy of the zone need not walk it again. */
  readonly lineIds: readonly string[];
};

// Each schedule is worked out over its own copy of the job, so the Zone Schedule, the Cable Schedule, the BOM,
// the wall layouts and the paging riser each worked the zones out again: five times in a page settle, 45 ms of
// every Device move on a job of 537 Devices (2026-11-14). Worked out once a job and shared, with its reads noted.
const sharedZones = sharedAnswer((host: SystemHost): PlainZone[] =>
  pagingZonesNow(host).map(({ speakers, amp, pastChannels, ...rest }) => ({
    ...rest,
    speakers: speakers.map(({ device, ...one }) => ({ ...one, deviceId: device.id })),
    ...(amp ? { amp: { channel: amp.channel, product: amp.product, ...(amp.rating !== undefined ? { rating: amp.rating } : {}), ...(amp.bridged !== undefined ? { bridged: amp.bridged } : {}), deviceId: amp.device.id } } : {}),
    ...(pastChannels ? { pastChannelsId: pastChannels.id } : {}),
    lineIds: zoneLine({ speakers, ...(amp ? { amp } : {}) }).map((device) => device.id),
  })),
  // Zones read only the Sheets he drew (a speaker's plan, its site, its run lengths), never a page Plot lays out:
  // keyed on the whole job, the settle's new schedule pages missed it again, 26 ms a drag on Watchung (2026-11-15).
  jobKeyLessPlotPages,
);

function withDevices(plain: readonly PlainZone[], host: SystemHost): Zone[] {
  if (plain.length === 0) return [];
  const byId = new Map(host.devices.map((device) => [device.id, device] as const));
  const of = (id: string): Device => byId.get(id)!;
  return plain.map(({ speakers, amp, pastChannelsId, lineIds, ...rest }) => {
    const zone: Zone = {
      ...rest,
      speakers: speakers.map(({ deviceId, ...one }) => ({ ...one, device: of(deviceId) })),
      // The channel's own watts and mode ride along: without them the Zone Schedule read the bridged 120 W for a single
      // 60 W channel at 25 V (blind test 2, job 08 bug 4).
      ...(amp ? { amp: { channel: amp.channel, product: amp.product, ...(amp.rating !== undefined ? { rating: amp.rating } : {}), ...(amp.bridged !== undefined ? { bridged: amp.bridged } : {}), device: of(amp.deviceId) } } : {}),
      ...(pastChannelsId ? { pastChannels: of(pastChannelsId) } : {}),
    };
    lines.set(zone.speakers, { amp: zone.amp?.device, line: lineIds.map(of) });
    return zone;
  });
}

function pagingZonesNow(host: SystemHost): Zone[] {
  const runs = runLengths(host);
  const byKey = new Map<string, { number: string; name: string; speakers: ZoneSpeaker[] }>();
  for (const device of host.devices) {
    if (!isPagingSpeaker(host, device)) continue;
    const text = plainZone(deviceField(device, "zone"));
    if (!text) continue;
    const key = zoneKey(text) + zoneSite(host, device);
    // "2 Gym" is zone 2, Gym. A zone named in words ("First Floor") has no number: its words are its name (bughunt 17).
    const [first, ...rest] = text.split(/\s+/);
    const numbered = /^\d+$/.test(first!);
    const number = numbered ? first! : "";
    const name = numbered ? rest.join(" ") : text;
    const entry = byKey.get(key) ?? { number, name, speakers: [] };
    if (!entry.name && name) entry.name = name;
    const tap = speakerTap(host, device);
    const ip = isIpSpeaker(host, device);
    entry.speakers.push({ device, watts: tap.watts, lineV: tap.lineV, ip, ...(isStationSpeaker(host, device) ? { station: true } : {}) });
    byKey.set(key, entry);
  }
  // A Device with a Zone that rides the speakers' 70 V line (U1) but is no speaker, amplifier or head end: a
  // voice-activated strobe. It is on the zone's line, its tap (if any) on the load, and on the Zone Schedule.
  for (const device of host.devices) {
    if (isPagingSpeaker(host, device) || isAmplifier(host, device) || carriesAmp(host, device)) continue;
    const text = deviceField(device, "zone").trim();
    const entry = text ? byKey.get(zoneKey(text) + zoneSite(host, device)) : undefined;
    if (!entry) continue;
    // A volume control rides the zone's line on whatever speaker cable it takes, and adds no watts of its own.
    if (isVolumeControl(host, device)) {
      entry.speakers.push({ device, watts: 0, lineV: tapLineV(device), ip: false, onLine: true, attenuator: true });
      continue;
    }
    if (!cableCodesOf(host, device).some((c) => /^U1/.test(c)) || typicalOfDevice(host, device)?.wiring?.parts.some((p) => p.kind === "pagingInterface" && !p.byOthers && !isLineRelay(p))) continue;
    const watts = typicalOfDevice(host, device)?.wiring?.parts.reduce((sum, p) => sum + (p.role !== "remote" && !p.byOthers ? p.tapWatts ?? 0 : 0), 0) ?? 0;
    entry.speakers.push({ device, watts, lineV: null, ip: false, onLine: true });
  }
  const amps = new Map<string, { device: Device; channel: number }>();
  const past = new Map<string, Device>();
  for (const device of host.devices.filter((d) => isAmplifier(host, d))) {
    // A zone past the Typical's channels (V18: two) runs no line, so it is on no channel: "Ch 3" named a channel the
    // amplifier lacks (decisions audit 6). paging-check says so once.
    const channels = ampChannels(host, device) || Infinity;
    const site = zoneSite(host, device);
    // A four-output NQ-A G2 that runs 25 V zones numbers each zone by its first output, A to D as 1 to 4: the gym
    // bridged on 1 and 2 puts the next zones on Ch 3 and Ch 4, not Ch 2 and Ch 3 (blind test 2, job 08 bug 4).
    const outputs = ampOutputPlan(host, device);
    ampZones(device).forEach((z, i) => (i < channels ? amps.set(zoneKey(z) + site, { device, channel: outputs?.[i]?.channel ?? i + 1 }) : past.set(zoneKey(z) + site, device)));
  }
  for (const key of amps.keys()) past.delete(key);
  return [...byKey.entries()].sort((a, b) => a[1].number.localeCompare(b[1].number, undefined, { numeric: true })).map(([key, z]) => {
    const watts = z.speakers.reduce((s, x) => s + x.watts, 0);
    const lineVs = [...new Set(z.speakers.map((s) => s.lineV).filter((v): v is 70 | 25 => v !== null))];
    // A zone looped on the station cable (U5, West Penn 25357B: blind test 8 job 01) is judged on that cable's gauge.
    const code = z.speakers.flatMap((s) => cableCodesOf(host, s.device)).find((c) => /^U1/.test(c)) ?? z.speakers.filter((s) => !s.station && !s.ip).flatMap((s) => cableCodesOf(host, s.device)).find((c) => c === "U5") ?? "U1";
    const gauge = gaugeOf(host, code) ?? 18;
    // A zone of classroom stations only rides its bridges: no amplifier channel feeds it (bughunt 18).
    const amp = z.speakers.every((s) => s.station) ? undefined : amps.get(key);
    // The line loops (zoneLine): the farthest speaker is the first one's run home plus every leg after it. IP speakers
    // and stations each run their own cable, so their longest run is their own.
    const line = zoneLine({ speakers: z.speakers, ...(amp ? { amp } : {}), entries: riserEntries(host, amp?.device) });
    const own = z.speakers.filter((s) => s.ip || s.station).map((s) => runs.get(s.device.id)).filter((f): f is number => f !== undefined);
    const first = line[0] ? runs.get(line[0].id) : undefined;
    const legs = line.slice(1).map((d, i) => loopLegFeet(host, line[i]!, d));
    const loop = first !== undefined && legs.every((f) => f !== null) ? legs.reduce((sum: number, f) => sum + f!, first) : undefined;
    const feet = [...own, ...(loop !== undefined ? [loop] : [])];
    return {
      key, number: z.number, name: z.name, speakers: z.speakers, watts, lineVs,
      ...(amp ? { amp: withPlan(host, amp) } : past.has(key) ? { pastChannels: past.get(key)! } : {}),
      gauge, code,
      longestFt: feet.length ? Math.max(...feet) : null,
      maxFt: maxRunFt(watts, gauge, lineVs.length === 1 && lineVs[0] === 25 ? 25 : 70),
    };
  });
}
