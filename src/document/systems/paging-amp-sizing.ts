import type { Device } from "../device.ts";
import { isExisting, isWork } from "../device-status.ts";
import { homeClosetOf } from "../links/closets.ts";
import { closetNameIn, type NamedCloset } from "../closets.ts";
import { cliRef } from "./lens-sign-typicals.ts";
import { blockNameOf, type SystemHost } from "./host.ts";
import { SYSTEM_PRODUCTS } from "./products.ts";
import { nqAmpUnits } from "./paging-products.ts";
import { ampOutputPlan, ampProduct, ampZones, ampZoneVolts, isAmplifier, isPagingSpeaker, pagingZones, zoneKey, type Zone } from "./paging-zones.ts";
import { PURVIS_AMP_WATTS, PURVIS_ARXM_ZONES, purvisAmps, purvisCountWords, purvisCounts, purvisHeads, purvisVoltageWarning } from "./paging-purvis.ts";

/**
 * Nyquist amplifiers sized per closet (blind test set 2, job 05 gap 5: Eastern Regional HS ended with two NQ-A4120-G2
 * and three NQ-A4060-G2 where EDC's calculator buys five and one, one A4120 in each amplifier area of the layout).
 *
 * The rule is Bogen's NQ-A G2 manual (NQ-A4060-G2, NQ-A4120-G2, NQ-A4300-G2, 2023):
 * - At 70 V an NQ-A G2 runs bridged only: two channels of 120, 240 or 600 W. A 70 V zone takes one bridged channel,
 *   two of the amplifier's four outputs.
 * - At 25 V it runs four channels of 60, 120 or 300 W. A 25 V zone takes one channel, one output.
 * - "The combined total power of each speaker tap must not exceed 80% of the rated amplifier power": a channel carries
 *   80% of its watts at most.
 * - Bridged mode is "120W @ 70V/25V/8 ohms" (spec sheet 740-00153C): an amplifier that feeds two zones or fewer runs
 *   each on a bridged channel, 25 V too, as the Zone Schedule prints it (ampOutputPlan, Schroth: Ch 1 and Ch 2). Only
 *   three or four zones put a 25 V zone on one single channel at half the watts (blind test set 3, job 04 bug 1:
 *   closet amps sized the Pavilion's two 25 V zones at 60 W while the Zone Schedule printed 120 W bridged).
 *
 * A zone sits in the closet most of its speakers home to. Zones pack onto amplifiers largest first; each amplifier is
 * the smallest model all its zones fit. A zone past an NQ-A4300-G2 channel says to split it.
 */

const MODELS = ["nq-a4060", "nq-a4120", "nq-a4300"].map((id) => SYSTEM_PRODUCTS.get(id)!).map((product) => ({ model: product.model, bridged: product.rating ?? 0 }));
const LOAD = 0.8;
const OUTPUTS = 4;

export type SizedZone = { readonly zone: string; readonly watts: number; readonly lineV: 70 | 25; readonly feed: string; readonly split?: true; readonly existing?: true };
export type SizedAmp = { readonly model: string; readonly zones: readonly string[]; readonly load: string; readonly twoChannel?: string };
export type ClosetAmps = {
  readonly closet: string;
  readonly zones: readonly SizedZone[];
  readonly now: readonly { readonly amp: string; readonly model: string }[];
  readonly suggested: readonly SizedAmp[];
  readonly commands: readonly string[];
  readonly notes: readonly string[];
};

const zoneWords = (zone: Zone): string => [zone.number, zone.name].filter(Boolean).join(" ");
const quote = (text: string): string => (/[\s,"]/.test(text) ? `"${text.replace(/"/g, '\\"')}"` : text);
const zoneList = (names: readonly string[]): string => quote(names.map((name) => (name.includes(",") ? `"${name}"` : name)).join(", "));

/** The watts one channel may carry: 80% of a bridged channel at 70 V, of a single channel at 25 V. */
export function channelWatts(model: string, lineV: 70 | 25): number {
  const bridged = MODELS.find((one) => one.model === model)?.bridged ?? 0;
  return LOAD * (lineV === 70 ? bridged : bridged / 2);
}

/** The smallest NQ-A G2 one channel of which carries `watts`, or the largest (to split) when none does. */
function tierFor(watts: number, lineV: 70 | 25): { tier: number; split: boolean } {
  const tier = MODELS.findIndex((one) => channelWatts(one.model, lineV) >= watts);
  return tier < 0 ? { tier: MODELS.length - 1, split: true } : { tier, split: false };
}

/** The smallest NQ-A G2 that carries these zones on one amplifier: bridged channels for two zones or fewer, else Bogen's mixed mode. */
function tierOfAmp(zones: readonly { readonly watts: number; readonly lineV: 70 | 25 }[]): number {
  const fits = (model: string) => zones.every((zone) => zone.watts <= channelWatts(model, zones.length <= 2 ? 70 : zone.lineV));
  const tier = MODELS.findIndex((one) => fits(one.model));
  return tier < 0 ? MODELS.length - 1 : tier;
}

type PackZone = { readonly zone: string; readonly watts: number; readonly lineV: 70 | 25; readonly existing?: true };
/** An amplifier on existing wiring: the zones it keeps, and its model. */
type Seed = { readonly zones: readonly PackZone[]; readonly model?: string | undefined };

/**
 * Amplifiers for these zones: largest first, onto the first amplifier with outputs left. Each seed is an amplifier
 * already holding zones on existing wiring, whose watts nobody knows: they stay on it, and new zones fill its spare outputs.
 */
export function packZones(zones: readonly PackZone[], seeds: readonly Seed[] = []): SizedAmp[] {
  const need = (zone: PackZone) => (zone.lineV === 70 ? 2 : 1);
  // An amplifier on existing wiring keeps its zones, and takes no new one: Plot can't count its watts, so it can't know
  // what is left on it. It keeps its model for the same reason.
  // It holds only the zones its four outputs carry: a 70 V zone takes a bridged pair, so four 70 V zones need two
  // amplifiers, as `job check` counts them (blind test set 9 job 02 bug 1: four existing zones on one NQ-A4060-G2, then
  // the check failed two of them). The zones past its outputs go on another amplifier of the same model, in list order.
  const amps: { used: number; zones: PackZone[]; keep?: string }[] = seeds.flatMap((seed) => {
    const out: { used: number; zones: PackZone[]; keep?: string }[] = seed.zones.length ? [] : [{ used: 0, zones: [], ...(seed.model ? { keep: seed.model } : {}) }];
    let used = OUTPUTS;
    for (const zone of seed.zones) {
      if (used + need(zone) > OUTPUTS) {
        out.push({ used: 0, zones: [], ...(seed.model ? { keep: seed.model } : {}) });
        used = 0;
      }
      used += need(zone);
      out[out.length - 1]!.zones.push(zone);
    }
    return out.map((amp) => ({ ...amp, used: OUTPUTS }));
  });
  const order = [...zones].sort((a, b) => (b.lineV === 70 ? 2 : 1) - (a.lineV === 70 ? 2 : 1) || b.watts - a.watts);
  for (const zone of order) {
    const amp = amps.find((one) => one.used + need(zone) <= OUTPUTS) ?? (amps.push({ used: 0, zones: [] }), amps[amps.length - 1]!);
    amp.used += need(zone);
    amp.zones.push(zone);
  }
  return amps.filter((amp) => amp.zones.length > 0).map((amp) => {
    const model = MODELS.find((one) => one.model === amp.keep) ?? MODELS[tierOfAmp(amp.zones)]!;
    const watts = amp.zones.reduce((sum, zone) => sum + zone.watts, 0);
    // One zone fits a 2-channel amp's bridged line; two 25 V zones fit its two channels (Bogen 740-00152D).
    const pair = amp.zones.length === 2 && amp.zones.every((zone) => zone.lineV === 25);
    // A zone on existing wiring has no watts to size a 2-channel amplifier by.
    const one = amp.zones.some((zone) => zone.existing) ? undefined : amp.zones.length === 1 ? twoChannelFor(amp.zones[0]!.watts) : pair ? twoChannelPairFor(Math.max(...amp.zones.map((zone) => zone.watts))) : undefined;
    return { model: model.model, zones: amp.zones.map((zone) => zone.zone), load: `${Math.round(watts)} of ${Math.round(LOAD * model.bridged * 2)} W (80% of ${model.bridged * 2} W)`, ...(one ? { twoChannel: one } : {}) };
  });
}

/**
 * Bogen's 2-channel NQ-A G2 amplifiers (spec sheet 740-00152D: NQ-A2060-G2, NQ-A2120-G2, NQ-A2300-G2, one bridged
 * channel of 120, 240 or 600 W "@ 70V/25V/8 ohms", 1U for the two smaller). EDC buys an NQ-A2060-G2 for the YMC's
 * front exterior zone "on its own amp" (Hawthorne Christian proposal Rev 2.0 p3 and zone diagram p2). The smallest one
 * whose bridged channel carries a lone zone at 80%; none past an NQ-A2300-G2.
 */
const TWO_CHANNEL = ["nq-a2060", "nq-a2120", "nq-a2300"].map((id) => SYSTEM_PRODUCTS.get(id)!).map((product) => ({ model: product.model, bridged: product.rating ?? 0 }));
export function twoChannelFor(watts: number): string | undefined {
  return TWO_CHANNEL.find((one) => watts <= LOAD * one.bridged)?.model;
}

/**
 * The smallest 2-channel NQ-A G2 whose two 25 V channels carry two zones at 80%: Bogen spec sheet 740-00152D,
 * "2-Channel Mode 60W / 120W / 300W @ 25V/4 ohms". EDC buys an NQ-A2120-G2 for the Pavilion's two zones (Hawthorne
 * Christian proposal Rev 2.0 p3: Pavilion interior and exterior).
 */
export function twoChannelPairFor(watts: number): string | undefined {
  return TWO_CHANNEL.find((one) => watts <= LOAD * (one.bridged / 2))?.model;
}

/**
 * A closet as closet amps names it: "MDF", or "MDF, Bethany Campus" when another building has an MDF too. By name alone,
 * the two schools' MDFs on separate sites were one closet, sized as one (Amity, rechecked for blind test set 4 job 04).
 */
function closetName(host: SystemHost, device: Device): string {
  const home = homeClosetOf(host as never, device);
  return home ? closetNameIn(home.closet, (host as { readonly closets?: readonly NamedCloset[] }).closets ?? []) : "No closet";
}

/** The closet most of a zone's speakers home to. */
function zoneCloset(host: SystemHost, zone: Zone): string {
  const counts = new Map<string, number>();
  for (const speaker of zone.speakers) counts.set(closetName(host, speaker.device), (counts.get(closetName(host, speaker.device)) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "No closet";
}

/** Each closet's 70 V and 25 V zones, the amplifiers there now, and the NQ-A G2 amplifiers the zones take. */
export function closetAmps(host: SystemHost, job: string, only?: string, perArea = false): ClosetAmps[] {
  const byCloset = new Map<string, Zone[]>();
  for (const zone of pagingZones(host)) {
    const speakers = zone.speakers.filter((one) => !one.onLine && !one.ip && !one.station);
    if (speakers.length === 0) continue;
    const closet = zoneCloset(host, { ...zone, speakers });
    byCloset.set(closet, [...(byCloset.get(closet) ?? []), zone]);
  }
  const amps = host.devices.filter((device) => isWork(device) && isAmplifier(host, device)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const block = amps[0] ? blockNameOf(host, amps[0]) : "AMP";
  // A zone an amplifier lists by name with no speaker on the plan runs on the school's existing wiring (the Zone
  // Schedule prints it "Existing"). It still takes a channel, in its amplifier's closet: left out, closet amps moved
  // the amplifier to another zone and told you to delete the one that feeds it (Brigantine, blind test set 4 job 04 bug 3).
  const onWiring = existingWiringZones(host, amps);
  for (const closet of onWiring.byCloset.keys()) if (!byCloset.has(closet)) byCloset.set(closet, []);
  const out: ClosetAmps[] = [];
  const purvis = purvisHeads(host);
  for (const [closet, zones] of [...byCloset].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))) {
    if (only && closet.toLowerCase() !== only.toLowerCase()) continue;
    // A Purvis head end feeds the zones itself, from its ARXM outputs: no Bogen amplifier (paging-purvis.ts; blind test
    // set 11 job 03 bug 1: closet amps picked 8 NQ-A4060-G2, which job check then said need a Nyquist controller).
    const head = purvis.find((one) => closetName(host, one) === closet) ?? (purvis.length === 1 ? purvis[0] : undefined);
    if (head) {
      out.push(purvisCloset(host, job, closet, head, zones, amps.filter((amp) => amp.id !== head.id && closetName(host, amp) === closet)));
      continue;
    }
    const wiring = onWiring.byCloset.get(closet) ?? [];
    const fedBy = new Map<SizedZone, string>();
    const drawn: SizedZone[] = zones.map((zone) => {
      const lineV: 70 | 25 = zone.lineVs.includes(70) || zone.lineVs.length === 0 ? 70 : 25;
      const split = tierFor(zone.watts, lineV).split;
      const sized: SizedZone = { zone: zoneWords(zone), watts: Math.round(zone.watts * 10) / 10, lineV, feed: zone.amp ? `${zone.amp.device.name} Ch ${zone.amp.channel}` : "", ...(split ? { split: true as const } : {}) };
      if (zone.amp) fedBy.set(sized, zone.amp.device.id);
      return sized;
    });
    const sized = [...drawn, ...wiring];
    // The amplifiers holding zones on existing wiring come first, so each suggestion lines up with the amplifier it keeps.
    const onAmp = (amp: Device) => wiring.filter((zone) => onWiring.ampOf.get(zone) === amp.id);
    const listed = amps.filter((amp) => closetName(host, amp) === closet);
    const here = wiring.length ? [...listed.filter((amp) => onAmp(amp).length), ...listed.filter((amp) => !onAmp(amp).length)] : listed;
    // Such an amplifier keeps the drawn zones it feeds now too, as listed.
    const seeds = wiring.length ? here.filter((amp) => onAmp(amp).length).map((amp) => ({ zones: [...drawn.filter((zone) => fedBy.get(zone) === amp.id), ...onAmp(amp)], model: ampProduct(amp, host)?.model })) : [];
    const kept = new Set(seeds.flatMap((seed) => seed.zones));
    const packed = packZones(drawn.filter((zone) => !kept.has(zone)), seeds);
    const suggested = perArea ? areaLayout(packed) : packed;
    const now = listed.map((amp) => ({ amp: amp.name, model: ampProduct(amp, host)?.model ?? "" }));
    const commands = suggested.map((amp, at) => here[at]
      ? `plot device set ${quote(job)} ${cliRef(host, here[at]!)} --model ${amp.model} --zone ${zoneList(amp.zones)}`
      : `plot device add ${quote(job)} --block ${quote(block)} --model ${amp.model} --zone ${zoneList(amp.zones)} --closet ${quote(closet)}`);
    const notes = [
      ...(wiring.length ? [`${wiring.length === 1 ? `Zone ${wiring[0]!.zone} runs` : `Zones ${andList(wiring.map((zone) => zone.zone))} run`} on the existing wiring, so Plot can't count ${wiring.length === 1 ? "its" : "their"} watts. Each still takes a channel here. Check the existing taps before you pick the amplifier.`] : []),
      ...sized.filter((zone) => zone.split).map((zone) => `Zone ${zone.zone} is ${zone.watts} W, more than one ${MODELS[MODELS.length - 1]!.model} channel carries at 80%. Split it into two zones.`),
      ...here.slice(suggested.length).map((amp) => `${amp.name} feeds no zone here once the suggested amplifiers are set. Delete it or move its zones.`),
      ...suggested.flatMap((amp) => (amp.twoChannel && amp.zones.length === 1 ? [`Zone ${amp.zones[0]} is alone on its amplifier, so a 2-channel ${amp.twoChannel} (${nqAmpUnits(amp.twoChannel)}U) carries it too, as EDC buys for a zone on its own amplifier. To use it, put --model ${amp.twoChannel} in that line.`] : [])),
      ...suggested.flatMap((amp) => (amp.twoChannel && amp.zones.length === 2 ? [pairNote(amp.zones, amp.twoChannel)] : [])),
    ];
    out.push({ closet, zones: sized, now, suggested, commands, notes });
  }
  return out;
}

/** A closet whose zones a Purvis head end feeds: list them on it, and let its own amplifiers and ARXMs carry them. */
function purvisCloset(host: SystemHost, job: string, closet: string, head: Device, zones: readonly Zone[], others: readonly Device[]): ClosetAmps {
  const names = zones.map(zoneWords);
  const sized: SizedZone[] = zones.map((zone) => ({ zone: zoneWords(zone), watts: Math.round(zone.watts * 10) / 10, lineV: zone.lineVs.includes(70) || zone.lineVs.length === 0 ? 70 : 25, feed: zone.amp ? `${zone.amp.device.name} Ch ${zone.amp.channel}` : "" }));
  const listed = ampZones(head);
  const same = listed.length === names.length && names.every((name) => listed.some((one) => zoneKey(one) === zoneKey(name)));
  const watts = sized.reduce((sum, zone) => sum + zone.watts, 0);
  const amps = Math.max(1, Math.ceil(watts / (LOAD * PURVIS_AMP_WATTS)));
  const counts = purvisCounts(host, head);
  const after = { ...counts, zoneNames: names, watts: Math.round(watts * 10) / 10, amps, arxm: Math.max(1, Math.ceil(Math.max(names.length, counts.relays) / PURVIS_ARXM_ZONES)) };
  return {
    closet,
    zones: sized,
    now: others.map((amp) => ({ amp: amp.name, model: ampProduct(amp, host)?.model ?? "" })),
    suggested: [{ model: `Purvis head end ${head.name}`, zones: names, load: `${Math.round(watts)} of ${Math.round(LOAD * PURVIS_AMP_WATTS * amps)} W (80% of ${amps} x ${PURVIS_AMP_WATTS} W)` }],
    commands: same ? [] : [`plot device set ${quote(job)} ${cliRef(host, head)} --zone ${zoneList(names)}`],
    notes: [purvisCountWords(after), ...purvisVolts(host, head, zones, same, amps), ...others.map((amp) => `${amp.name} feeds no zone here once ${head.name} lists them. Delete it.`)],
  };
}

/** 25 V and 70 V zones on one Purvis amplifier output (fixes 181): its amplifiers once it lists the zones, else the one it will need. */
function purvisVolts(host: SystemHost, head: Device, zones: readonly Zone[], listed: boolean, amps: number): string[] {
  const lines = (zone: Zone): (25 | 70)[] => (zone.lineVs.length ? [...zone.lineVs] : [70]);
  const groups = listed ? purvisAmps(host, head) : amps === 1 ? [{ zones, watts: 0, volts: [...new Set(zones.flatMap(lines))].sort((a, b) => a - b) }] : [];
  return groups.flatMap((group, at) => purvisVoltageWarning(head, group, groups.length > 1 ? ` ${at + 1}` : "") ?? []);
}

/** The zones each closet's amplifiers list by name with no speaker on the plan: 0 W counted, on the amplifier that lists them. */
function existingWiringZones(host: SystemHost, amps: readonly Device[]): { byCloset: Map<string, SizedZone[]>; ampOf: Map<SizedZone, string> } {
  const fed = new Set(pagingZones(host).flatMap((zone) => (zone.amp ? [`${zone.amp.device.id}#${zone.amp.channel}`] : [])));
  const out = new Map<string, SizedZone[]>();
  // The amplifier each zone is on, by id: two schools' AMP-1-02 share a tag.
  const ampOf = new Map<SizedZone, string>();
  // Only a job that keeps paging of the owner's (an existing speaker, horn or amplifier, as Brigantine keeps its
  // exterior horns), or a zone named for it ("Bethany existing speakers", Amity), runs zones on existing wiring. On an
  // all-new job a listed zone with no speakers is one still to draw, or left over after its speakers moved, and is
  // sized as before (kal612-fixes-52).
  const keeps = host.devices.some((device) => isExisting(device) && (isPagingSpeaker(host, device) || isAmplifier(host, device)));
  for (const amp of amps) {
    const volts = ampZoneVolts(amp);
    const outputs = ampOutputPlan(host, amp);
    ampZones(amp).forEach((name, at) => {
      const channel = outputs?.[at]?.channel ?? at + 1;
      // A bare number ("1, 2") is a zone still to be drawn, and "3 ?" one still to be named: neither is on existing wiring.
      if (fed.has(`${amp.id}#${channel}`) || /^\d+\s*\??$/.test(name.trim()) || !(keeps || /\bexisting\b/i.test(name))) return;
      const closet = closetName(host, amp);
      const zone: SizedZone = { zone: name, watts: 0, lineV: volts.get(zoneKey(name)) ?? 70, feed: `${amp.name} Ch ${channel}`, existing: true };
      ampOf.set(zone, amp.id);
      out.set(closet, [...(out.get(closet) ?? []), zone]);
    });
  }
  return { byCloset: out, ampOf };
}

const andList = (items: readonly string[]): string => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

/** The note for two 25 V zones that fit a 2-channel amplifier's two channels. */
function pairNote(zones: readonly string[], model: string): string {
  const watts = (TWO_CHANNEL.find((one) => one.model === model)?.bridged ?? 0) / 2;
  return `Zones ${zones[0]} and ${zones[1]} both run at 25 V, so a 2-channel ${model} (${nqAmpUnits(model)}U) carries them too, one on each ${watts} W channel. To use it, put --model ${model} in that line.`;
}

/**
 * EDC's area layout (`closet amps --per-area`): Bogen's packing, then each amplifier closet's first amplifier is at least
 * an NQ-A4120-G2. Eastern Regional HS hangs an NQ-A4120-G2 in each of its five amplifier areas plus one NQ-A4060-G2
 * (System Surveyor layout p.1; Nyquist calculator B36, B37), and Amity buys two NQ-A4120-G2 for its one closet a school
 * (PAGING Bethany p3). Rumson (hub job 145) runs six NQ-A4060-G2 and no A4120, so it is a choice, not Plot's rule
 * (docs/research/rule-evidence-audit.md, owner's call).
 */
export function areaLayout(amps: readonly SizedAmp[]): SizedAmp[] {
  const floor = MODELS.findIndex((one) => one.model === "NQ-A4120-G2");
  if (amps.length === 0 || amps.some((amp) => MODELS.findIndex((one) => one.model === amp.model) >= floor)) return [...amps];
  const [{ twoChannel: _, ...first }, ...rest] = amps as [SizedAmp, ...SizedAmp[]];
  const model = MODELS[floor]!;
  const watts = Number(/^(\d+) of/.exec(first.load)?.[1] ?? 0);
  return [{ ...first, model: model.model, load: `${watts} of ${Math.round(LOAD * model.bridged * 2)} W (80% of ${model.bridged * 2} W)` }, ...rest];
}

/** The rule `--per-area` follows, for the reply. */
export const AMP_AREA_RULE = "EDC's area layout: Bogen's rule, and each closet's first amplifier is at least an NQ-A4120-G2, as Eastern Regional HS hangs one in every amplifier area.";

/** The rule a Purvis head end's closet follows, for the reply (paging-purvis.ts). */
export const PURVIS_AMP_RULE = "Purvis station alerting: the head end's ARXM modules feed the zones, 8 zones and 8 beacon relays each, from Purvis's 250 W amplifiers loaded to 80%. Its DRG gateways take 8 dorm remotes each.";

/** The rule the suggestion follows, for the reply. */
export const AMP_SIZING_RULE =
  "Bogen NQ-A G2 manual: an amplifier that feeds one or two zones runs each on a bridged channel (2 x 120, 240 or 600 W, at 70 V or 25 V). With three or four zones, a 70 V zone takes a bridged channel and a 25 V zone one single channel (60, 120 or 300 W). A channel carries 80% of its watts at most.";

/**
 * The amplifiers that feed a zone on the school's existing wiring (closet amps' 0 W zones): their indoor speakers stay and
 * are not drawn, so the rooms those zones serve are covered already (blind test set 4, job 04, round 2: the paging
 * rooms hint asked for speakers in every stair, toilet and office of two schools whose indoor speakers stay).
 */
export function ampsOnExistingWiring(host: SystemHost): Device[] {
  const amps = host.devices.filter((device) => isWork(device) && isAmplifier(host, device));
  const { ampOf } = existingWiringZones(host, amps);
  const ids = new Set(ampOf.values());
  return amps.filter((amp) => ids.has(amp.id));
}
