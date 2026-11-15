import { CELLULAR_WORDS, systemHead } from "../closet-homes.ts";
import { deviceField, findBlock, type Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { findTypical } from "../typicals.ts";
import { specItems } from "../riser/riser-words.ts";
import { findCableType } from "../cable-types.ts";
import { loopLegFeet, zoneLine } from "../systems/paging-zones.ts";
import { sharedAnswer } from "./device-reads.ts";
import { jobKeyLessPlotPages } from "../job-key.ts";
import type { SetScheduleHost } from "./table.ts";
import { homeClosetOf } from "./where.ts";
import { panelJob } from "../panel-layout/index.ts";
import type { PanelHost } from "../panel-layout/doors.ts";
import { cableCodesOf } from "../systems/host.ts";

/**
 * Cable that passes from Device to Device instead of one home run each, as a 70 V speaker line does (paging-loop.ts):
 * - a cellular booster's coax trunk, from the booster (BDA) in its closet tap to tap through its antennas
 *   (Northern Valley, hub job 106 gaps 1-2: 87 home runs and 87 "Not landed" warnings; Mantua, job 117 gap 3);
 * - an alarm panel's RS-485 bus (D3), from the panel through its expanders and keypads (Midland Park, job 110 gap 5);
 * - a panel's wireless lock gateways, one RS-485 line hub to hub ("GWE-1 -> 2 -> 3 -> 4"), not a home run each
 *   (Somers Point, hub job 148 gap 1: 53 home runs, 9,760 ft, where EDC's calculator buys 5,500 ft).
 * The first Device on a chain runs home to the head as before; each next one runs from the one before it.
 */

export type ChainKind = "coax" | "bus" | "gateway";

export type ChainLink = {
  readonly prev: Device;
  /** The head the chain starts from: "WP-1-01" (the booster) or "BP-1-01" (the panel). */
  readonly feed: string;
  readonly feet: number | null;
  readonly code: string;
  readonly kind: ChainKind;
};

export type Chains = {
  /** Each chained Device after the first, by id. */
  readonly links: ReadonlyMap<string, ChainLink>;
  /** Every Device on a chain, the head and the first included: their coax or bus ends on gear Plot draws. */
  readonly members: ReadonlySet<string>;
};

const COAX = /^J2$/i;
const BUS = /^D3$/i;

function wordsOf(host: SetScheduleHost, device: Device): string {
  const block = findBlock(host.stencil, device.blockId);
  const category = block?.categoryId ? host.stencil.categories.find((one) => one.id === block.categoryId) : undefined;
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  return `${category?.name ?? ""} ${block?.name ?? ""} ${deviceField(device, "model")} ${typical?.title ?? ""} ${typical?.subtitle ?? ""}`;
}

function codesOf(host: SetScheduleHost, device: Device): string[] {
  return specItems(device.cable).flatMap((item) => findCableType(host.cableTypes, item.cableTypeId)?.code ?? []);
}

/** Which chain a Device rides, and whether it is the chain's head. */
function roleOf(host: SetScheduleHost, device: Device): { kind: ChainKind; code: string; head: boolean } | null {
  const codes = codesOf(host, device);
  const coax = codes.find((code) => COAX.test(code));
  if (coax) {
    const words = wordsOf(host, device);
    if (!CELLULAR_WORDS.test(words) && !/\bbda\b|booster|wilson/i.test(words)) return null;
    // The booster (BDA, WilsonPro head end) heads the trunk; antennas ride it. A Block named ANT says nothing more.
    return { kind: "coax", code: coax, head: !/antenna/i.test(words) && /\bbda\b|booster|wilson|amplifier|head end/i.test(words) };
  }
  const bus = codes.find((code) => BUS.test(code));
  if (bus) {
    const head = systemHead(host as never, device) === "bp" || /\balarm panel\b|\bbp\d\d\b/i.test(wordsOf(host, device));
    return { kind: "bus", code: bus, head };
  }
  return null;
}

const shared = sharedAnswer((host: SetScheduleHost): Chains => {
  const links = new Map<string, ChainLink>();
  const members = new Set<string>();
  const groups = new Map<string, { kind: ChainKind; code: string; heads: Device[]; rest: Device[] }>();
  for (const device of host.devices) {
    if (!isWork(device)) continue;
    const role = roleOf(host, device);
    if (!role) continue;
    const closet = homeClosetOf(host, device)?.id ?? "";
    const key = `${role.kind}|${closet}`;
    const group = groups.get(key) ?? { kind: role.kind, code: role.code, heads: [], rest: [] };
    (role.head ? group.heads : group.rest).push(device);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    // A chain needs its head, or at least two Devices to pass between.
    if (group.heads.length === 0 && group.rest.length < 2) continue;
    const head = group.heads[0];
    for (const device of [...group.heads, ...group.rest]) members.add(device.id);
    const line = zoneLine({ speakers: group.rest.map((device) => ({ device })) as never, ...(head ? { amp: { device: head } } : {}) });
    const feed = head?.name ?? line[0]!.name;
    line.slice(1).forEach((device, i) => links.set(device.id, { prev: line[i]!, feed, feet: loopLegFeet(host as never, line[i]!, device), code: group.code, kind: group.kind }));
  }
  // Each panel's gateways, in the order the wall layout puts them on the bus they share (panel-layout Landing.pimBus):
  // the first lands on the panel and takes its power there, each next one is "(chained)" on its own supply.
  for (const build of panelJob(host as unknown as PanelHost).builds) {
    const line = build.landings.filter((landing) => landing.pimBus !== undefined).sort((a, b) => a.pimBus! - b.pimBus!).map((landing) => landing.door.lead).filter((device) => isWork(device) && !links.has(device.id));
    if (line.length < 2) continue;
    const code = cableCodesOf(host as never, line[0]!)[0];
    if (!code) continue;
    for (const device of line) members.add(device.id);
    line.slice(1).forEach((device, i) => links.set(device.id, { prev: line[i]!, feed: build.panel.tag, feet: loopLegFeet(host as never, line[i]!, device), code, kind: "gateway" }));
  }
  return { links, members };
}, jobKeyLessPlotPages);

export function deviceChains(host: SetScheduleHost): Chains {
  return shared(host);
}

/** "Devices" (a booster and its antennas, a panel and its bus): what a chain's legs pass through, for "4 runs looped through 26 ...". */
export function chainNoun(code: string): string {
  // A 70 V speaker line is U1 or U1H; a gateway bus (L6) passes through Devices too.
  return /^U\d/i.test(code.trim()) || !code.trim() ? "speakers" : "Devices";
}

/** The Pathway words for a chained leg. */
export function chainPathway(kind: ChainKind, from: string): string {
  return kind === "coax" ? `Estimate: coax trunk from ${from}` : kind === "gateway" ? `Estimate: no route drawn, chained from ${from}` : `Estimate: RS-485 bus from ${from}`;
}
