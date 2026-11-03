import { deviceField, type Device } from "../device.ts";
import type { PartSpec } from "../typical-gen/types.ts";
import { cableTypeByCode } from "../cable-types.ts";
import { cableCodesOf, gaugeOf, runLengths, seriesPrefix, typicalCodeOf, typicalOfDevice, type SystemHost } from "./host.ts";
import { maxRunFt } from "./paging-products.ts";
import { lensRole } from "./lens-roles.ts";
import { SYSTEM_PRODUCTS, type SystemProduct } from "./products.ts";

/**
 * Paging zones read off the job (docs/reference/paging-design.md 5b, 5c):
 * each speaker's Zone field names its zone ("3 Halls"); each amplifier's Zone
 * field lists the zones its channels feed, in channel order ("1, 2"). A zone's
 * watts are its speakers' taps; its line voltage comes from the taps' words.
 */

export type ZoneSpeaker = { readonly device: Device; readonly watts: number; readonly lineV: 70 | 25 | null; readonly ip: boolean; readonly station?: boolean };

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
  readonly amp?: { readonly device: Device; readonly channel: number; readonly product: SystemProduct | undefined };
  /** The amplifier that lists this zone past its channels (decisions audit 6): no line, so no amp, and its own warning. */
  readonly pastChannels?: Device;
  readonly gauge: number;
  readonly code: string;
  readonly longestFt: number | null;
  readonly maxFt: number | null;
};

const SPEAKER_KINDS = new Set(["speaker", "horn"]);

function mainPart(host: SystemHost, device: Device): PartSpec | undefined {
  return typicalOfDevice(host, device)?.wiring?.parts.find((p) => SPEAKER_KINDS.has(p.kind) && p.role !== "remote" && !p.byOthers);
}

/** "Tap: 1 W @ 70 V" -> 1 W at 70 V; the part's tapWatts when it gives them. */
export function speakerTap(host: SystemHost, device: Device): { watts: number; lineV: 70 | 25 | null } {
  const part = mainPart(host, device);
  const words = part?.tapText ?? "";
  const m = /([\d/.]+)\s*W\s*@\s*(70|25)\s*V/i.exec(words);
  const w = m ? m[1]!.split("/").reduce((a, b, i) => (i ? a / Number(b) : Number(b)), 0) : 0;
  return { watts: part?.tapWatts ?? w, lineV: m ? (Number(m[2]) as 70 | 25) : part ? 70 : null };
}

export function isPagingSpeaker(host: SystemHost, device: Device): boolean {
  const t = typicalOfDevice(host, device);
  if (t?.kind === "av") return !!mainPart(host, device);
  return /^(SPK|HS|WSP|IPS)$/i.test(seriesPrefix(host, device));
}

export function isAmplifier(host: Pick<SystemHost, "stencil"> & { readonly typicals?: SystemHost["typicals"] }, device: Device): boolean {
  if (/^AMP$/i.test(seriesPrefix(host, device)) || /NQ-A4|TPU/i.test(deviceField(device, "model"))) return true;
  // A head end with its own amplifier (V17's NQ-A4060-G2) feeds the zones its Zone field lists, as an AMP does (bughunt 17).
  // A speaker's Typical draws the amplifier it hangs on as a far part: that is not the speaker's own.
  if (!host.typicals || ampZones(device).length === 0 || isPagingSpeaker(host as SystemHost, device)) return false;
  return carriesAmp(host, device);
}

/** A Device whose own Typical draws an amplifier part (V17's NQ-A4060-G2), not one it hangs on. */
function carriesAmp(host: Pick<SystemHost, "stencil"> & { readonly typicals?: SystemHost["typicals"] }, device: Device): boolean {
  if (!host.typicals) return false;
  return typicalOfDevice(host as Pick<SystemHost, "typicals" | "stencil">, device)?.wiring?.parts.some((p) => p.role !== "remote" && !p.byOthers && /NQ-A4|TPU-?\d/i.test(`${p.productId} ${p.keyText ?? ""}`)) ?? false;
}

/**
 * A head end with its own amplifier whose Zone field is blank, on a job where another amplifier feeds the zones
 * (bughunt 18): it runs no 70 V line, so the Cable Schedule has no "Zone 1 Speakers" run to nothing.
 */
export function isIdleHeadEnd(host: Pick<SystemHost, "stencil" | "devices"> & { readonly typicals?: SystemHost["typicals"] }, device: Device): boolean {
  if (ampZones(device).length > 0 || isAmplifier(host, device) || !carriesAmp(host, device) || isPagingSpeaker(host as SystemHost, device)) return false;
  return host.devices.some((other) => other !== device && isAmplifier(host, other) && ampZones(other).length > 0);
}

/** "2 Gym" and "2" are zone 2. A zone named in words is its whole words: "First Floor" and "First Aid" are two zones (bughunt 17). */
const zoneKey = (text: string): string => {
  const words = text.trim().toLowerCase().replace(/\s+/g, " ");
  const first = words.split(" ")[0]!;
  return /^\d+$/.test(first) ? first : words;
};

type FeedHost = Pick<SystemHost, "stencil" | "devices"> & { readonly typicals?: SystemHost["typicals"] };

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
const feedsMemo = new WeakMap<readonly Device[], { stencil: FeedHost["stencil"]; typicals: FeedHost["typicals"]; feeds: { fed: Map<string, Device>; past: Map<string, Device> } }>();

function feedsOf(host: FeedHost): { fed: Map<string, Device>; past: Map<string, Device> } {
  const known = feedsMemo.get(host.devices);
  if (known && known.stencil === host.stencil && known.typicals === host.typicals) return known.feeds;
  const feeds = feedsOfNow(host);
  feedsMemo.set(host.devices, { stencil: host.stencil, typicals: host.typicals, feeds });
  return feeds;
}

function feedsOfNow(host: FeedHost): { fed: Map<string, Device>; past: Map<string, Device> } {
  const amps = new Map<string, Device>();
  const pastAmps = new Map<string, Device>();
  for (const device of host.devices.filter((d) => isAmplifier(host, d))) {
    const channels = (host.typicals ? ampChannels(host as Pick<SystemHost, "stencil" | "typicals">, device) : 0) || Infinity;
    ampZones(device).forEach((z, i) => {
      const key = zoneKey(z);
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
    const key = zoneKey(zone);
    const amp = amps.get(key);
    if (amp) fed.set(device.id, amp);
    else if (pastAmps.has(key)) past.set(device.id, pastAmps.get(key)!);
  }
  return { fed, past };
}

export function ampProduct(device: Device): SystemProduct | undefined {
  const model = deviceField(device, "model");
  const id = /4120/.test(model) ? "nq-a4120" : /4300/.test(model) ? "nq-a4300" : /TPU-?100/i.test(model) ? "tpu100b" : /TPU-?60/i.test(model) ? "tpu60b" : "nq-a4060";
  return SYSTEM_PRODUCTS.get(id);
}

/** The zones an amplifier's Zone field lists, in channel order: "1, 2" is ["1", "2"]. */
export function ampZones(device: Device): string[] {
  return deviceField(device, "zone").split(/[,;]/).map((z) => z.trim()).filter(Boolean);
}

/** How many 70 V channels an amplifier's Typical draws (V18: two); 0 when its Typical draws none. */
export function ampChannels(host: Pick<SystemHost, "stencil" | "typicals">, device: Device): number {
  return typicalOfDevice(host, device)?.wiring?.cables.filter((c) => c.code.toUpperCase() === "U1").length ?? 0;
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

export function pagingZones(host: SystemHost): Zone[] {
  const runs = runLengths(host);
  const byKey = new Map<string, { number: string; name: string; speakers: ZoneSpeaker[] }>();
  for (const device of host.devices) {
    if (!isPagingSpeaker(host, device)) continue;
    const text = deviceField(device, "zone").trim();
    if (!text) continue;
    const key = zoneKey(text);
    // "2 Gym" is zone 2, Gym. A zone named in words ("First Floor") has no number: its words are its name (bughunt 17).
    const [first, ...rest] = text.split(/\s+/);
    const numbered = /^\d+$/.test(first!);
    const number = numbered ? first! : "";
    const name = numbered ? rest.join(" ") : text;
    const entry = byKey.get(key) ?? { number, name, speakers: [] };
    if (!entry.name && name) entry.name = name;
    const tap = speakerTap(host, device);
    const ip = /IP|NQ-S18/i.test(typicalOfDevice(host, device)?.subtitle ?? "") || cableCodesOf(host, device).includes("A1");
    entry.speakers.push({ device, watts: tap.watts, lineV: tap.lineV, ip, ...(isStationSpeaker(host, device) ? { station: true } : {}) });
    byKey.set(key, entry);
  }
  const amps = new Map<string, { device: Device; channel: number }>();
  const past = new Map<string, Device>();
  for (const device of host.devices.filter((d) => isAmplifier(host, d))) {
    // A zone past the Typical's channels (V18: two) runs no line, so it is on no channel: "Ch 3" named a channel the
    // amplifier lacks (decisions audit 6). paging-check says so once.
    const channels = ampChannels(host, device) || Infinity;
    ampZones(device).forEach((z, i) => (i < channels ? amps.set(zoneKey(z), { device, channel: i + 1 }) : past.set(zoneKey(z), device)));
  }
  for (const key of amps.keys()) past.delete(key);
  return [...byKey.entries()].sort((a, b) => a[1].number.localeCompare(b[1].number, undefined, { numeric: true })).map(([key, z]) => {
    const watts = z.speakers.reduce((s, x) => s + x.watts, 0);
    const lineVs = [...new Set(z.speakers.map((s) => s.lineV).filter((v): v is 70 | 25 => v !== null))];
    const code = z.speakers.flatMap((s) => cableCodesOf(host, s.device)).find((c) => /^U1/.test(c)) ?? "U1";
    const gauge = gaugeOf(host, code) ?? 18;
    const feet = z.speakers.map((s) => runs.get(s.device.id)).filter((f): f is number => f !== undefined);
    // A zone of classroom stations only rides its bridges: no amplifier channel feeds it (bughunt 18).
    const amp = z.speakers.every((s) => s.station) ? undefined : amps.get(key);
    return {
      key, number: z.number, name: z.name, speakers: z.speakers, watts, lineVs,
      ...(amp ? { amp: { ...amp, product: ampProduct(amp.device) } } : past.has(key) ? { pastChannels: past.get(key)! } : {}),
      gauge, code,
      longestFt: feet.length ? Math.max(...feet) : null,
      maxFt: maxRunFt(watts, gauge, lineVs.length === 1 && lineVs[0] === 25 ? 25 : 70),
    };
  });
}
