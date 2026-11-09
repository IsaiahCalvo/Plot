import { findCableType, type CableType } from "../cable-types.ts";
import { deviceSystem, isHeadEnd, systemHead, type HomeHost, type SystemHead } from "../closet-homes.ts";
import { closetPlanOf, RISER_SYSTEM_LABELS, type RiserSystem } from "../closets.ts";
import { deviceField, findBlock, findCategory, type Block, type Device } from "../device.ts";
import { isExisting, isOffJob } from "../device-status.ts";
import type { Equipment } from "../links/types.ts";
import { deviceSymbol, parseSymbolKey, symbolStyleOf, SYMBOL_WORDS, type BlockSymbolStyles, type PlanSymbolId, type SymbolKey, type SymbolStyle } from "../plan-symbols.ts";
import { deviceCoverage, isWirelessLock } from "../range-resolve.ts";
import { specItems } from "../riser/riser-words.ts";
import { deviceTypical } from "../view-cone-resolve.ts";

/**
 * The system diagram as data (Schneider's SE-011 SEC-D01): the network as one
 * bar, the gear that runs the systems above it, the gear out in the building
 * under it, and under each of those whatever hangs off it on its own cable or
 * by radio. Every box is a group of the job's own Devices, so its counts and
 * models trace back to them, as the riser's do.
 */

export type DiagramHost = HomeHost & {
  readonly cableTypes: readonly CableType[];
  readonly equipment?: readonly Equipment[];
  readonly lineSymbols?: true;
  readonly symbolStyles?: BlockSymbolStyles;
};

/** SEC-D01's legend: a heavy line is the network, a thin one any other cable, a dotted one a radio link. */
export type LinkKind = "network" | "cable" | "wireless";

export type DiagramNode = {
  readonly key: string;
  /** The bold name: "Security Cameras". */
  readonly name: string;
  /** Under the name, in plain weight: "Verkada CD52-E (21)". */
  readonly lines: readonly string[];
  readonly figure: SymbolKey;
  readonly style: SymbolStyle;
  readonly deviceIds: readonly string[];
  /** How it joins what it hangs from: the bar for a top node, its parent for a child. */
  readonly link: LinkKind;
  readonly children: readonly DiagramNode[];
};

export type DiagramModel = {
  readonly title: string;
  /** "Local Area Network (LAN)", with "(By Others)" when the owner's switches carry it. */
  readonly lanLabel: string;
  readonly byOthers: boolean;
  /** The cloud services the job's products report to, named under the WAN cloud; empty: no WAN is drawn. */
  readonly cloud: readonly string[];
  /** Workstations and servers, over the bar. */
  readonly above: readonly DiagramNode[];
  /** Field gear on the network, under the bar, each with what hangs off it. */
  readonly below: readonly DiagramNode[];
  /** Systems that never touch the network, drawn past the bar's end as SEC-D01 draws its Area of Refuge system. */
  readonly apart: readonly DiagramNode[];
};

type Names = readonly [one: string, many: string];

const CAMERA: Names = ["Security Camera", "Security Cameras"];
const NAMES: Partial<Record<PlanSymbolId, Names>> = {
  camera: CAMERA, cameraBullet: CAMERA, cameraPtz: CAMERA, cameraDual: CAMERA, camera180: CAMERA, camera270: CAMERA, camera360: CAMERA,
  cardReader: ["Access Controlled Door", "Access Controlled Doors"],
  wirelessLock: ["Online Wireless Lock", "Online Wireless Locks"],
  pim: ["Wireless Panel Interface", "Wireless Panel Interfaces"],
  contact: ["Door Contact", "Door Contacts"],
  rex: ["Request-to-Exit Sensor", "Request-to-Exit Sensors"],
  acp: ["Access Control Panel", "Access Control Panels"],
  intercom: ["Intercom Station", "Intercom Stations"],
  deskStation: ["Intercom Desk Station", "Intercom Desk Stations"],
  viewingStation: ["Video Viewing Station", "Video Viewing Stations"],
  switch: ["Network Switch", "Network Switches"],
  wap: ["Wireless Access Point", "Wireless Access Points"],
  gateway: ["Wireless Lock Gateway", "Wireless Lock Gateways"],
  alarmPanel: ["Intrusion Alarm Panel", "Intrusion Alarm Panels"],
  lensPanel: ["LENS Cabinet", "LENS Cabinets"],
  clockMaster: ["Master Clock", "Master Clocks"],
};
const HEAD_NAMES: Record<SystemHead, Names> = {
  lens: ["LENS Lockdown Head End", "LENS Lockdown Head End"],
  amp: ["Paging Amplifier", "Paging Amplifiers"],
  pa: ["Paging Head End", "Paging Head End"],
  mc: ["Master Clock", "Master Clocks"],
  bp: ["Intrusion Alarm Panel", "Intrusion Alarm Panels"],
  be: ["Alarm Expander", "Alarm Expanders"],
};

/** Symbols that sit on the network by what they are, when no cable code says otherwise. */
const ON_NETWORK = new Set<PlanSymbolId>(["camera", "cameraBullet", "cameraPtz", "cameraDual", "camera180", "camera270", "camera360", "intercom", "wap", "switch", "clockIp", "dataOutlet", "viewingStation", "deskStation", "airSensor"]);
/** Workstations sit over the bar with the servers, as SEC-D01's do. */
const DESK = new Set<PlanSymbolId>(["viewingStation", "deskStation"]);
const SERVER = /\b(svr|server|nvr|recorder|workstation)\b/i;

/** The cloud service a maker's products report to. Only the ones we can name for sure. */
const CLOUDS: readonly (readonly [RegExp, string])[] = [
  [/\bverkada\b/i, "Verkada Command"],
  [/\bmeraki\b/i, "Meraki Dashboard"],
  [/\brhombus\b/i, "Rhombus Console"],
  [/\bbrivo\b/i, "Brivo Access"],
];

const title = (words: string): string => words.replace(/(^|[\s-])([a-z])/g, (_all, gap: string, letter: string) => `${gap}${letter.toUpperCase()}`);

function plural(word: string): string {
  if (/(s|x|ch|sh)$/i.test(word)) return `${word}es`;
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
}

type Fact = {
  readonly device: Device;
  readonly block: Block | undefined;
  readonly system: RiserSystem;
  readonly id: PlanSymbolId;
  readonly head: SystemHead | null;
  readonly isHead: boolean;
  readonly codes: readonly string[];
  readonly wireless: boolean;
  readonly gateway: boolean;
  readonly existing: boolean;
  readonly words: string;
  /** Its Typical's own words. */
  readonly said: string;
};

function systemOf(host: DiagramHost, device: Device, id: PlanSymbolId): RiserSystem | null {
  // A desk's intercom station and viewing station carry no Category words the riser reads; here they are part of their system.
  return deviceSystem(host, device) ?? (id === "deskStation" ? "intercom" : id === "viewingStation" ? "video" : null);
}

function factOf(host: DiagramHost, device: Device): Fact | null {
  if (isOffJob(device)) return null;
  const block = findBlock(host.stencil, device.blockId);
  if (!block) return null;
  const typical = deviceTypical(host, device);
  const key = deviceSymbol(host, device, block);
  const parsed = parseSymbolKey(key).id;
  const coverage = deviceCoverage(host, device);
  const gateway = coverage?.role === "gateway" && (parsed === "gateway" || parsed === "hub" || parsed === "pim");
  // A lock with no cable of its own talks to its gateway by radio: "Wireless Exit Trim on its Hub", cable "none".
  const wireless = !gateway && (isWirelessLock(host, device) || (device.cable?.kind === "none" && /wireless/i.test(`${typical?.title ?? ""} ${typical?.subtitle ?? ""}`)));
  // A door whose Typical holds a wireless lock is drawn as the lock, the far end of a radio link.
  const id: PlanSymbolId = wireless && (parsed === "cardReader" || parsed === "lock") ? "wirelessLock" : parsed;
  const system = systemOf(host, device, id);
  if (!system) return null;
  const category = block.categoryId ? findCategory(host.stencil, block.categoryId) : undefined;
  const codes = specItems(device.cable).flatMap((item) => findCableType(host.cableTypes, item.cableTypeId)?.code ?? []);
  return {
    device,
    block,
    system,
    id,
    head: systemHead(host, device),
    isHead: isHeadEnd(host, device),
    codes,
    wireless,
    gateway,
    existing: isExisting(device),
    said: `${typical?.title ?? ""} ${typical?.subtitle ?? ""}`,
    words: `${block.name} ${category?.name ?? ""} ${deviceField(device, "model")} ${typical?.title ?? ""} ${typical?.subtitle ?? ""}`,
  };
}

/** What the Device is, in a product's words: its typed Model, a Block named for a product, else the product its Typical names last. */
function productOf(fact: Fact, host: DiagramHost): string {
  const model = deviceField(fact.device, "model").trim();
  // "Existing (field verify)" in the Model column is a note, not a product; the name already says Existing.
  if (model && !/^existing\b/i.test(model)) return model;
  const name = fact.block?.name.trim() ?? "";
  if (/\s/.test(name) && /\d/.test(name)) return name;
  const said = /\(([^()]+)\)\s*$/.exec(deviceTypical(host, fact.device)?.subtitle ?? "")?.[1] ?? "";
  const first = said.split(",")[0]!.trim();
  return (/\d/.test(first) || /\b[A-Z]{2,}\b/.test(first)) && !/\b(others|typ|poe|vdc|vac)\b/i.test(first) ? first : "";
}

function namesOf(fact: Fact, host: DiagramHost): Names {
  if (fact.head) return HEAD_NAMES[fact.head];
  if (fact.id === "equipment") {
    if (/\bnvr\b|recorder/i.test(fact.words) && !/\bsvr\b|server/i.test(fact.block?.name ?? "")) return ["Network Video Recorder", "Network Video Recorders"];
    if (SERVER.test(fact.words)) return [`${title(RISER_SYSTEM_LABELS[fact.system])} Server`, `${title(RISER_SYSTEM_LABELS[fact.system])} Servers`];
  }
  if (fact.id === "hub" && fact.system === "access") return ["Wireless Lock Hub", "Wireless Lock Hubs"];
  if (fact.id === "keypad" && fact.system === "intrusion") return ["Alarm Keypad", "Alarm Keypads"];
  const known = NAMES[fact.id];
  if (known) return known;
  // His own Block with no symbol of its own reads by its Category ("Duress Buttons"), else the symbol's Legend words.
  const category = fact.block?.categoryId ? findCategory(host.stencil, fact.block.categoryId)?.name.trim() : "";
  if (fact.id === "equipment" && category) return [title(category), title(category)];
  const one = title(SYMBOL_WORDS[fact.id]);
  return [one, plural(one)];
}

type Group = {
  readonly key: string;
  readonly facts: Fact[];
  readonly names: Names;
};

const MAX_LINES = 6;

function linesOf(group: Group, host: DiagramHost): string[] {
  const counts = new Map<string, number>();
  for (const fact of group.facts) {
    const product = productOf(fact, host);
    counts.set(product, (counts.get(product) ?? 0) + 1);
  }
  const named = [...counts].filter(([product]) => product).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const bare = counts.get("") ?? 0;
  const total = group.facts.length;
  if (named.length === 0) return total > 1 ? [`(Typ. of ${total})`] : [];
  const lines = named.slice(0, MAX_LINES).map(([product, count]) => `${product} (${count})`);
  const rest = named.slice(MAX_LINES).reduce((sum, [, count]) => sum + count, 0) + bare;
  if (rest > 0) lines.push(`and ${rest} more`);
  return lines;
}

const net = (codes: readonly string[]): boolean => codes.some((code) => /^A\d/.test(code));

function groupLink(group: Group): { onBar: boolean; wireless: boolean } {
  const first = group.facts[0]!;
  const codes = [...new Set(group.facts.flatMap((fact) => fact.codes))];
  const wireless = group.facts.every((fact) => fact.wireless);
  const byKind = codes.length === 0 && !wireless && (first.isHead || ON_NETWORK.has(first.id) || SERVER.test(first.words));
  return { onBar: net(codes) || byKind || DESK.has(first.id), wireless };
}

function isAbove(group: Group): boolean {
  const first = group.facts[0]!;
  return DESK.has(first.id) || first.head === "pa" || first.id === "switch" || (first.id === "equipment" && !first.head && SERVER.test(first.words));
}

/** The order SEC-D01 reads in, left to right: access control, video, intercom, then the rest. */
const SYSTEM_ORDER: readonly RiserSystem[] = ["access", "video", "intercom", "intrusion", "paging", "lens", "clock", "network"];

function titleOf(systems: ReadonlySet<RiserSystem>): string {
  const real = [...systems].filter((system) => system !== "network");
  if (real.length === 1) return real[0] === "paging" ? "Paging System Diagram" : `${title(RISER_SYSTEM_LABELS[real[0]!])} System Diagram`;
  return "Security Systems Diagram";
}

export function buildDiagramModel(host: DiagramHost): DiagramModel {
  const groups = new Map<string, Group>();
  const systems = new Set<RiserSystem>();
  const clouds = new Set<string>();
  const facts = (host.devices as readonly Device[]).flatMap((device) => factOf(host, device) ?? []);
  // "Wireless Lock on its Gateway (..., GWE)" names the radio it talks to: the gateway Block whose tag its Typical says.
  const tags = [...new Set(facts.filter((fact) => fact.gateway).map((fact) => fact.block?.name.replace(/[^A-Za-z0-9]/g, "") ?? ""))].filter((tag) => tag.length >= 2);
  const radioOf = (fact: Fact): string => (fact.wireless ? tags.find((tag) => new RegExp(`\\b${tag}`, "i").test(fact.said)) ?? "" : "");
  for (const fact of facts) {
    systems.add(fact.system);
    for (const [maker, service] of CLOUDS) if (maker.test(fact.words)) clouds.add(service);
    const names = namesOf(fact, host);
    const key = [fact.system, names[0], fact.existing ? "existing" : "new", radioOf(fact)].join("|");
    const hit = groups.get(key);
    if (hit) hit.facts.push(fact);
    else groups.set(key, { key, facts: [fact], names });
  }
  const all = [...groups.values()].sort((a, b) => {
    const [fa, fb] = [a.facts[0]!, b.facts[0]!];
    return SYSTEM_ORDER.indexOf(fa.system) - SYSTEM_ORDER.indexOf(fb.system) || Number(fb.isHead) - Number(fa.isHead) || a.names[0].localeCompare(b.names[0]);
  });
  const links = new Map(all.map((group) => [group, groupLink(group)] as const));
  const childrenOf = new Map<Group, { group: Group; link: LinkKind }[]>();
  const roots: Group[] = [];
  const hang = (parent: Group, group: Group, link: LinkKind): void => void childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), { group, link }]);
  const sameSystem = (group: Group): Group[] => all.filter((one) => one !== group && one.facts[0]!.system === group.facts[0]!.system);
  // A system's main head end: where its other cables land (the amplifier over the paging adapter, the alarm panel over its expanders).
  const headRank = (group: Group): number => {
    const first = group.facts[0]!;
    return (links.get(group)!.onBar ? 0 : 10) + (first.head === "pa" || first.head === "be" ? 2 : first.isHead ? 0 : 5) + (first.existing ? 1 : 0);
  };
  for (const group of all) {
    const link = links.get(group)!;
    if (link.onBar) {
      roots.push(group);
      continue;
    }
    const peers = sameSystem(group);
    const first = group.facts[0]!;
    if (link.wireless) {
      const gateways = peers.filter((one) => one.facts[0]!.gateway);
      const radio = radioOf(first);
      const named = radio ? gateways.find((one) => one.facts.some((fact) => fact.block?.name.replace(/[^A-Za-z0-9]/g, "") === radio)) : undefined;
      const gateway = named ?? gateways[0];
      if (gateway) {
        hang(gateway, group, "wireless");
        continue;
      }
    }
    const heads = peers.filter((one) => one.facts[0]!.isHead && !isAbove(one)).sort((a, b) => headRank(a) - headRank(b));
    const parent = heads[0];
    if (parent) hang(parent, group, link.wireless ? "wireless" : "cable");
    else roots.push(group);
  }
  const node = (group: Group, link: LinkKind, seen: ReadonlySet<Group>): DiagramNode => {
    const first = group.facts[0]!;
    const count = group.facts.length;
    const name = `${count === 1 ? group.names[0] : group.names[1]}${first.existing ? " (Existing)" : ""}`;
    const key = deviceSymbol(host, first.device, first.block!);
    // The lock at the far end of a radio link draws as a lock, whatever its reader's symbol.
    const figure: SymbolKey = first.id === "wirelessLock" ? "wirelessLock" : key;
    return {
      key: group.key,
      name,
      lines: linesOf(group, host),
      figure,
      style: symbolStyleOf(host, first.block?.id),
      deviceIds: group.facts.map((fact) => fact.device.id),
      link,
      children: (childrenOf.get(group) ?? []).filter((child) => !seen.has(child.group)).map((child) => node(child.group, child.link, new Set([...seen, group]))),
    };
  };
  const top = roots.map((group) => ({ group, on: links.get(group)!.onBar }));
  const made = (pick: (item: { group: Group; on: boolean }) => boolean): DiagramNode[] => top.filter(pick).map((item) => node(item.group, "network", new Set()));
  // The owner's switches carry the network unless the job brings its own.
  const switches = (host.equipment ?? []).filter((item) => item.kind === "switch");
  const ownSwitch = all.some((group) => group.facts[0]!.id === "switch" && !group.facts[0]!.existing) || switches.some((item) => !item.byOthers && !item.deviceId && !item.typed);
  const saidByOthers = switches.some((item) => item.byOthers) || closetPlanOf(host).closets.some((closet) => closet.contents.some((item) => /^\s*SW\b.*by others/i.test(item)));
  const byOthers = !ownSwitch && saidByOthers;
  return {
    title: titleOf(systems),
    lanLabel: `Local Area Network (LAN)${byOthers ? " (By Others)" : ""}`,
    byOthers,
    cloud: [...clouds],
    above: made((item) => item.on && isAbove(item.group)),
    below: made((item) => item.on && !isAbove(item.group)),
    apart: made((item) => !item.on),
  };
}

/** True when the job has anything to draw: at least one Device that belongs to a system. */
export function wantsDiagram(host: DiagramHost): boolean {
  const model = buildDiagramModel(host);
  return model.above.length + model.below.length + model.apart.length > 0;
}
