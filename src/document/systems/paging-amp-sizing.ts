import type { Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { homeClosetOf } from "../links/closets.ts";
import { blockNameOf, type SystemHost } from "./host.ts";
import { SYSTEM_PRODUCTS } from "./products.ts";
import { ampProduct, isAmplifier, pagingZones, type Zone } from "./paging-zones.ts";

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
 *
 * A zone sits in the closet most of its speakers home to. Zones pack onto amplifiers largest first; each amplifier is
 * the smallest model its biggest zone fits. A zone past an NQ-A4300-G2 channel says to split it.
 */

const MODELS = ["nq-a4060", "nq-a4120", "nq-a4300"].map((id) => SYSTEM_PRODUCTS.get(id)!).map((product) => ({ model: product.model, bridged: product.rating ?? 0 }));
const LOAD = 0.8;
const OUTPUTS = 4;

export type SizedZone = { readonly zone: string; readonly watts: number; readonly lineV: 70 | 25; readonly feed: string; readonly split?: true };
export type SizedAmp = { readonly model: string; readonly zones: readonly string[]; readonly load: string };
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

/** Amplifiers for these zones: largest first, onto the first amplifier with outputs left. */
export function packZones(zones: readonly { readonly zone: string; readonly watts: number; readonly lineV: 70 | 25 }[]): SizedAmp[] {
  const amps: { tier: number; used: number; zones: string[]; watts: number }[] = [];
  const order = [...zones].sort((a, b) => (b.lineV === 70 ? 2 : 1) - (a.lineV === 70 ? 2 : 1) || b.watts - a.watts);
  for (const zone of order) {
    const need = zone.lineV === 70 ? 2 : 1;
    const { tier } = tierFor(zone.watts, zone.lineV);
    const amp = amps.find((one) => one.used + need <= OUTPUTS) ?? (amps.push({ tier, used: 0, zones: [], watts: 0 }), amps[amps.length - 1]!);
    amp.tier = Math.max(amp.tier, tier);
    amp.used += need;
    amp.zones.push(zone.zone);
    amp.watts += zone.watts;
  }
  return amps.map((amp) => {
    const model = MODELS[amp.tier]!;
    return { model: model.model, zones: amp.zones, load: `${Math.round(amp.watts)} of ${Math.round(LOAD * model.bridged * 2)} W (80% of ${model.bridged * 2} W)` };
  });
}

const closetName = (host: SystemHost, device: Device): string => homeClosetOf(host as never, device)?.closet.name ?? "No closet";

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
  const out: ClosetAmps[] = [];
  for (const [closet, zones] of [...byCloset].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))) {
    if (only && closet.toLowerCase() !== only.toLowerCase()) continue;
    const sized: SizedZone[] = zones.map((zone) => {
      const lineV: 70 | 25 = zone.lineVs.includes(70) || zone.lineVs.length === 0 ? 70 : 25;
      const split = tierFor(zone.watts, lineV).split;
      return { zone: zoneWords(zone), watts: Math.round(zone.watts * 10) / 10, lineV, feed: zone.amp ? `${zone.amp.device.name} Ch ${zone.amp.channel}` : "", ...(split ? { split: true as const } : {}) };
    });
    const suggested = perArea ? areaLayout(packZones(sized)) : packZones(sized);
    const here = amps.filter((amp) => closetName(host, amp) === closet);
    const now = here.map((amp) => ({ amp: amp.name, model: ampProduct(amp, host)?.model ?? "" }));
    const commands = suggested.map((amp, at) => here[at]
      ? `plot device set ${quote(job)} ${here[at]!.name} --model ${amp.model} --zone ${zoneList(amp.zones)}`
      : `plot device add ${quote(job)} --block ${quote(block)} --model ${amp.model} --zone ${zoneList(amp.zones)} --closet ${quote(closet)}`);
    const notes = [
      ...sized.filter((zone) => zone.split).map((zone) => `Zone ${zone.zone} is ${zone.watts} W, more than one ${MODELS[MODELS.length - 1]!.model} channel carries at 80%. Split it into two zones.`),
      ...here.slice(suggested.length).map((amp) => `${amp.name} feeds no zone here once the suggested amplifiers are set. Delete it or move its zones.`),
    ];
    out.push({ closet, zones: sized, now, suggested, commands, notes });
  }
  return out;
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
  const [first, ...rest] = amps;
  const model = MODELS[floor]!;
  const watts = Number(/^(\d+) of/.exec(first!.load)?.[1] ?? 0);
  return [{ ...first!, model: model.model, load: `${watts} of ${Math.round(LOAD * model.bridged * 2)} W (80% of ${model.bridged * 2} W)` }, ...rest];
}

/** The rule `--per-area` follows, for the reply. */
export const AMP_AREA_RULE = "EDC's area layout: Bogen's rule, and each closet's first amplifier is at least an NQ-A4120-G2, as Eastern Regional HS hangs one in every amplifier area.";

/** The rule the suggestion follows, for the reply. */
export const AMP_SIZING_RULE =
  "Bogen NQ-A G2 manual: at 70 V each zone takes one bridged channel (2 x 120, 240 or 600 W), at 25 V one single channel (4 x 60, 120 or 300 W), and a channel carries 80% of its watts at most.";
