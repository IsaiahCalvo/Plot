import { routeInchesBetween, routeTakesBus } from "../panel-layout/bus-route.ts";
import { planScaleOf } from "../pathways.ts";
import { estimateFeet } from "./route-estimate.ts";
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
import { coaxLegs, coaxLinks, insidePorts } from "./coax-legs.ts";
import { intrusionPlan } from "../systems/intrusion-points.ts";

/**
 * Cable that passes from Device to Device instead of one home run each, as a 70 V speaker line does (paging-loop.ts):
 * - a cellular booster's coax trunk, from the booster (BDA) in its closet tap to tap through its antennas
 *   (Northern Valley, hub job 106 gaps 1-2: 87 home runs and 87 "Not landed" warnings; Mantua, job 117 gap 3);
 * - an alarm panel's RS-485 bus (D3), from the panel through its expanders and keypads (Midland Park, job 110 gap 5);
 * - a panel's wireless lock gateways, one RS-485 line hub to hub ("GWE-1 -> 2 -> 3 -> 4"), not a home run each
 *   (Somers Point, hub job 148 gap 1: 53 home runs, 9,760 ft, where EDC's calculator buys 5,500 ft);
 * - a Bosch B299's POPIT data loop, single-point module to module, as intrusion-points.ts orders it (blind test set 10
 *   job 04, answer E401: one multi-drop bus "TO ADDITIONAL DEVICES"; KAL-612 fixes 162 item 1), and a NAPCO panel's
 *   BSLC loop the same way, GEMC-BSLC-1PT to module (KAL-612 fixes 167 item 1).
 * The first Device on a chain runs home to the head as before; each next one runs from the one before it.
 * A booster's trunk runs in legs, one per INSIDE port, each from the head end itself (coax-legs.ts, hub job 169 gap 2).
 */

export type ChainKind = "coax" | "bus" | "gateway" | "popit" | "bslc";

export type ChainLink = {
  readonly prev: Device;
  /** The head the chain starts from: "WP-1-01" (the booster) or "BP-1-01" (the panel). */
  readonly feed: string;
  readonly feet: number | null;
  readonly code: string;
  readonly kind: ChainKind;
  /** On a coax leg's first antenna, whose prev is the head end: the port the leg leaves it by, "INSIDE 2". */
  readonly port?: string;
  /** On a Device fed from a splitter Device: the output it leaves the splitter by, "OUTPUT 2" (coax-legs.ts, hub job 174). */
  readonly out?: string;
  /** A gateway leg measured along the route drawn on the plan, not square across (fixes 46). */
  readonly routed?: true;
};

/**
 * A gateway leg's feet along the route drawn on its Sheet, or null when either end is off the route. On a bus the route
 * takes (`line`: two or more of its gateways on it), an end just off the route hangs on at its nearest point, so every
 * leg of the bus measures the same way (blind test 5 job 02 round 7).
 */
function routedLegFeet(host: SetScheduleHost, from: Device, to: Device, line: readonly Device[] = []): number | null {
  const a = from.placement;
  if (a.kind !== "placed") return null;
  const sheet = host.sections.flatMap((section) => section.sheets).find((one) => one.id === a.sheetId);
  const scale = sheet ? planScaleOf(sheet) : null;
  const inches = sheet && scale ? (routeInchesBetween(sheet, from, to) ?? (routeTakesBus(sheet, line) ? routeInchesBetween(sheet, from, to, true) : null)) : null;
  return inches !== null && scale ? estimateFeet(inches / scale / 12) : null;
}

export type Chains = {
  /** Each chained Device after the first, by id. */
  readonly links: ReadonlyMap<string, ChainLink>;
  /** Every Device on a chain, the head and the first included: their coax or bus ends on gear Plot draws. */
  readonly members: ReadonlySet<string>;
  /** The boosters that head a coax trunk of antenna Devices, by id. */
  readonly heads: ReadonlySet<string>;
  /** The antennas on a coax trunk, by id: each runs one coax in, its tap's THRU being the next one's in. */
  readonly antennas: ReadonlySet<string>;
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
  const heads = new Set<string>();
  const antennas = new Set<string>();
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
    if (group.kind === "coax") {
      if (head && group.rest.length > 0) heads.add(head.id);
      for (const device of group.rest) antennas.add(device.id);
      const ports = head ? insidePorts(host, head, codesOf(host, head).filter((code) => COAX.test(code)).length) : 0;
      const feed = head?.name ?? "";
      // Splitter Devices branch the trunk (hub job 174 gap 4); with none, one leg per INSIDE port as before.
      const legs = coaxLegs(host, head, group.rest);
      for (const link of coaxLinks(host, head, group.rest, ports)) {
        const start = feed || legs.find((leg) => leg.includes(link.device))?.[0]?.name || link.prev.name;
        links.set(link.device.id, { prev: link.prev, feed: start, feet: loopLegFeet(host as never, link.prev, link.device), code: group.code, kind: "coax", ...(link.port ? { port: link.port } : {}), ...(link.out ? { out: link.out } : {}) });
      }
      continue;
    }
    const line = zoneLine({ speakers: group.rest.map((device) => ({ device })) as never, ...(head ? { amp: { device: head } } : {}) });
    const feed = head?.name ?? line[0]!.name;
    line.slice(1).forEach((device, i) => links.set(device.id, { prev: line[i]!, feed, feet: loopLegFeet(host as never, line[i]!, device), code: group.code, kind: group.kind }));
  }
  // Each panel's gateways, in the order the wall layout puts them on the bus they share (panel-layout Landing.pimBus):
  // the first lands on the panel and takes its power there, each next one is "(chained)" on its own supply.
  // A Mercury controller may run a second bus on another reader port (fixes 46): each bus is its own line.
  const buses = panelJob(host as unknown as PanelHost).builds.flatMap((build) => {
    const by = new Map<string, typeof build.landings[number][]>();
    for (const landing of build.landings) if (landing.pimBus !== undefined) by.set(`${landing.board?.position ?? ""}|${landing.port}`, [...(by.get(`${landing.board?.position ?? ""}|${landing.port}`) ?? []), landing]);
    return [...by.values()].map((landings) => ({ build, landings }));
  });
  for (const { build, landings } of buses) {
    const line = landings.sort((a, b) => a.pimBus! - b.pimBus!).map((landing) => landing.door.lead).filter((device) => isWork(device) && !links.has(device.id));
    if (line.length < 2) continue;
    const code = cableCodesOf(host as never, line[0]!)[0];
    if (!code) continue;
    for (const device of line) members.add(device.id);
    line.slice(1).forEach((device, i) => {
      const routed = routedLegFeet(host, line[i]!, device, line);
      links.set(device.id, { prev: line[i]!, feed: build.panel.tag, feet: routed ?? loopLegFeet(host as never, line[i]!, device), code, kind: "gateway", ...(routed !== null ? { routed: true as const } : {}) });
    });
  }
  // Each B299's POPITs, one after the other on its data loop: the plan already ordered them and counted the B299s by it.
  for (const [id, link] of intrusionPlan(host as never).popitLinks ?? []) {
    if (!link.prev || links.has(id)) continue;
    const device = host.devices.find((one) => one.id === id);
    const code = device ? popitLoopCode(host, device) : "";
    if (!device || !code) continue;
    members.add(id).add(link.prev.id);
    // A NAPCO GEMC-BSLC-1PT rides its panel's BSLC loop the same way (KAL-612 fixes 167 item 1).
    const bslc = link.bus === "BSLC";
    links.set(id, { prev: link.prev, feed: `${link.board} ${bslc ? "BSLC" : "POPIT bus"}`, feet: link.feet, code, kind: bslc ? "bslc" : "popit" });
  }
  return { links, members, heads, antennas };
}, jobKeyLessPlotPages);

/** The cable a POPIT's data loop is: the first coded cable its Typical draws (I38's G1). */
function popitLoopCode(host: SetScheduleHost, device: Device): string {
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  return typical?.wiring?.cables.find((cable) => cable.code)?.code ?? "";
}

export function deviceChains(host: SetScheduleHost): Chains {
  return shared(host);
}

/** "Blocks" (a booster and its antennas, a panel and its bus): what a chain's legs pass through, for "4 runs looped through 26 ...". */
export function chainNoun(code: string): string {
  // A 70 V speaker line is U1 or U1H; a gateway bus (L6) passes through Blocks too.
  return /^U\d/i.test(code.trim()) || !code.trim() ? "speakers" : "Blocks";
}

/** The Pathway words for a chained leg. */
export function chainPathway(kind: ChainKind, from: string, routed = false): string {
  if (kind === "gateway" && routed) return `Estimate: along the drawn route, chained from ${from}`;
  if (kind === "popit") return `Estimate: POPIT data loop from ${from}`;
  if (kind === "bslc") return `Estimate: BSLC loop from ${from}`;
  return kind === "coax" ? `Estimate: coax trunk from ${from}` : kind === "gateway" ? `Estimate: no route drawn, chained from ${from}` : `Estimate: RS-485 bus from ${from}`;
}
