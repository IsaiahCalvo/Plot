import { fireAlarmSetting, tiesFireAlarm } from "../fire-alarm-tie.ts";
import { intrusionRole, isFireInputModule } from "../systems/intrusion-points.ts";
import { alarmAreaWords } from "../alarm-areas.ts";
import { isBellController } from "../systems/bell-controller.ts";
import { readerSwapOnly } from "../door-takeover.ts";
import { findCableType, type CableType } from "../cable-types.ts";
import { deviceHome, deviceSystem, farEndRadio, isHeadEnd, systemHead, type HomeHost, type SystemHead } from "../closet-homes.ts";
import { closetContentsOf, closetSettingOf, closetSwitchByOthers } from "../closet-network.ts";
import { closetPlanOf, hasTwin, RISER_SYSTEM_LABELS, type Closet, type RiserSystem } from "../closets.ts";
import { deviceField, reachValue, findBlock, findCategory, type Block, type Device } from "../device.ts";
import { isExisting, isOffJob } from "../device-status.ts";
import type { Equipment } from "../links/types.ts";
import { deviceSymbol, parseSymbolKey, symbolStyleOf, SYMBOL_WORDS, type BlockSymbolStyles, type PlanSymbolId, type SymbolKey, type SymbolStyle } from "../plan-symbols.ts";
import { deviceCoverage, isWirelessLock } from "../range-resolve.ts";
import { specItems } from "../riser/riser-words.ts";
import { acrossLink } from "../riser/riser-wireless.ts";
import { RADIO_WORDS } from "../radio-words.ts";
import type { Typical } from "../typicals.ts";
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
export type LinkKind = "network" | "cable" | "wireless" | "cell";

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
  /** False for another trade's gear drawn only for a tie (the phone system, the fire alarm panel): it has no run to the bar. */
  readonly bar?: false;
  /** The letters in that gear's box, as Plot's own labelled boxes carry theirs: "TEL", "FACP". */
  readonly letters?: string;
  /** A top node that reaches the cloud by cell: it hangs from the cell cloud, never from the LAN bar. */
  readonly cell?: true;
};

/**
 * One system wired to another, as SEC-D01 draws its Elevator Destination
 * Dispatch Integration: a line between the two with an arrow the way the
 * signal goes, a bold title and a sentence. Read from what the job's Typicals
 * say a cable lands on ("From LENS Relay", "To Video Intercom"), never guessed.
 */
export type DiagramTie = {
  readonly key: string;
  /** Node keys: the signal runs from `from` to `to`. */
  readonly from: string;
  readonly to: string;
  readonly title: string;
  readonly words: string;
};

export type DiagramModel = {
  readonly title: string;
  /** "Local Area Network (LAN)", with "(By Others)" when the owner's switches carry it. */
  readonly lanLabel: string;
  readonly byOthers: boolean;
  /** The cloud services the job's products report to, named under the WAN cloud; empty: no WAN is drawn. */
  readonly cloud: readonly string[];
  /** Every group reaches the cloud over the cell network (a solar LTE camera): no LAN bar and no firewall stand between. */
  readonly cellular?: true;
  /** Workstations and servers, over the bar. */
  readonly above: readonly DiagramNode[];
  /** Field gear on the network, under the bar, each with what hangs off it. */
  readonly below: readonly DiagramNode[];
  /** Systems that never touch the network, drawn past the bar's end as SEC-D01 draws its Area of Refuge system. */
  readonly apart: readonly DiagramNode[];
  /** Ties between two of the nodes above; the nodes of a tie sit side by side in one row. */
  readonly ties: readonly DiagramTie[];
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
  // An IR illuminator is no camera: the System Diagram labeled one "Cameras (Typ of 5)" (blind test 11 job 04 gap 4).
  illuminator: ["IR Illuminator", "IR Illuminators"],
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
const ON_NETWORK = new Set<PlanSymbolId>(["camera", "cameraBullet", "cameraPtz", "cameraDual", "camera180", "camera270", "camera360", "intercom", "wap", "switch", "clockIp", "dataOutlet", "viewingStation", "deskStation", "airSensor", "illuminator"]);
/** Workstations sit over the bar with the servers, as SEC-D01's do. */
const DESK = new Set<PlanSymbolId>(["viewingStation", "deskStation"]);
/** A wireless bridge that carries the network to a pole or an outbuilding: the riser's test (radio-words.ts). */
const RADIO = RADIO_WORDS;
/** What stands at a door: it lands on the door's panel, even when its Typical also holds a network part. */
const AT_DOOR = new Set<PlanSymbolId>(["cardReader", "door", "contact", "rex", "keypad", "lock"]);
/**
 * Gear that reaches the cloud by cell when the Device's own "Reaches the network by" is blank. From the makers' data sheets:
 * Verkada's CR63-E Remote Camera has a built-in LTE modem and no Ethernet data port (video-security-cr63-e-datasheet.pdf),
 * and the GC31 and GC31-E are Verkada's Cellular Gateway (LTE router with PoE out). Else "LTE" or "Cellular" in its Model
 * or its Block's name says so.
 */
export const CELL = /\blte\b|\bcellular\b|\bcell (modem|link|gateway|router)\b|\bgc31\b|\bcr63\b/i;
/** Verkada's Cellular Gateway, an LTE router whose PoE ports feed the cameras beside it. */
export const CELL_GATEWAY = /\bgc31\b|\bcell(ular)? (gateway|router)\b/i;
/** A cell link that only stands by for the wired one. */
const CELL_BACKUP = /backup|back-up|failover|fail-over|secondary/i;
const SERVER = /\b(svr|server|nvr|recorder|workstation)\b/i;

/** The cloud service a maker's products report to. Only the ones we can name for sure. */
const CLOUDS: readonly (readonly [RegExp, string])[] = [
  // Verkada's door controllers are named by model alone on most jobs.
  [/\bverkada\b|\bAC(12|41|42|62)\b/i, "Verkada Command"],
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

/** Cable or Cell for one Device: what he set, else what its model and words say. A cell link that only backs up the wired one is Cable. */
export function reachIsCell(device: Pick<Device, "fields">, words: string): boolean {
  const set = reachValue(deviceField(device, "reach"));
  return set ? set === "Cell" : CELL.test(words) && !CELL_BACKUP.test(words);
}

/** The words Plot reads a Device's cell link from: its Block's name and its Model. A Typical's title is no proof (a wired alarm panel lists "Cellular" for its backup module). */
function reachWords(host: DiagramHost, device: Device): string {
  return `${findBlock(host.stencil, device.blockId)?.name ?? ""} ${deviceField(device, "model")}`;
}

/** What a Device's model says with the field left blank: the right panel's "Same as the model" line. */
export function modelReach(host: DiagramHost, device: Device): "Cable" | "Cell" {
  return reachIsCell({}, reachWords(host, device)) ? "Cell" : "Cable";
}

type Fact = {
  readonly device: Device;
  readonly block: Block | undefined;
  readonly system: RiserSystem;
  readonly id: PlanSymbolId;
  readonly head: SystemHead | null;
  readonly isHead: boolean;
  /** It reaches the cloud over the cell network, not the owner's LAN. */
  readonly cell: boolean;
  /** It reaches the LAN by its own Wi-Fi gateway (reach Wi-Fi): a dashed radio link to the bar, no cable (Denville). */
  readonly wifi: boolean;
  readonly codes: readonly string[];
  readonly wireless: boolean;
  readonly gateway: boolean;
  readonly existing: boolean;
  readonly words: string;
  /** Its Typical's own words. */
  readonly said: string;
  readonly typical: Typical | undefined;
  /**
   * It reaches its closet across a point-to-point radio link, as the riser draws it (Perth Amboy, hub job 151): "far" is
   * the far radio itself, "on" a Device landed on a radio (`--switch PTP-1-02`). `via` is the radio it hangs from: the
   * far radio's mate, or the radio the Device lands on.
   */
  readonly across?: { readonly kind: "far" | "on"; readonly via: Device };
};

function systemOf(host: DiagramHost, device: Device, id: PlanSymbolId): RiserSystem | null {
  // A desk's intercom station and viewing station carry no Category words the riser reads; here they are part of their system.
  return deviceSystem(host, device) ?? (id === "deskStation" ? "intercom" : id === "viewingStation" ? "video" : null);
}

function factOf(host: DiagramHost, device: Device): Fact | null {
  if (isOffJob(device)) return null;
  const block = findBlock(host.stencil, device.blockId);
  if (!block) return null;
  // An existing analog Device (an old Aiphone that stays and unlatches the door) is not on the network: it has no
  // cable of its own and its words say analog. Alpine's C02 hung one off the LAN and counted it (look pass 20).
  if (isExisting(device) && specItems(device.cable).length === 0 && /\banalog(ue)?\b/i.test(`${device.description ?? ""} ${deviceField(device, "model")} ${block.name}`)) return null;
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
  const link = acrossLink(host, device);
  const across = !link ? undefined : link.radio.id === device.id ? (link.mate ? { kind: "far" as const, via: link.mate } : undefined) : { kind: "on" as const, via: link.radio };
  return {
    device,
    block,
    system,
    id,
    head: systemHead(host, device),
    isHead: isHeadEnd(host, device),
    cell: reachIsCell(device, reachWords(host, device)),
    wifi: reachValue(deviceField(device, "reach")) === "Wi-Fi",
    codes,
    wireless,
    gateway,
    existing: isExisting(device),
    said: `${typical?.title ?? ""} ${typical?.subtitle ?? ""}`,
    typical: typical ?? undefined,
    words: `${block.name} ${category?.name ?? ""} ${deviceField(device, "model")} ${typical?.title ?? ""} ${typical?.subtitle ?? ""}`,
    ...(across ? { across } : {}),
  };
}

/** Which group a Device across a radio link joins: the far radios on their own, and what lands on a far or a near radio apart from both. */
function acrossKey(host: DiagramHost, fact: Fact): string {
  const across = fact.across;
  if (!across) return "";
  if (across.kind === "far") return "far";
  return `on ${farEndRadio(host, across.via) ? "far" : "near"}${isExisting(across.via) ? " existing" : ""}`;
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
  // "(..., 18 AWG)" and "(CAT6)" name a cable, not a product.
  return (/\d/.test(first) || /\b[A-Z]{2,}\b/.test(first)) && !/\b(others|typ|poe|vdc|vac|awg|cat\s?\d\w*|conductors?|cable)\b/i.test(first) ? first : "";
}

/**
 * Alarm Devices the System Diagram names by their role, as the riser does ("To Monitor Points", "To Fire Alarm Input
 * Modules"): a building alarm monitor point is no door contact, and the input module beside the fire alarm panel is no
 * alarm panel (blind test set 9 job 03 round 5 bug 2: "Alarm Door Contacts: Bosch D9127U (27) and 8 more").
 */
function alarmRoleNames(fact: Fact, host: DiagramHost): Names | null {
  if (fact.system !== "intrusion") return null;
  const role = intrusionRole(host as never, fact.device);
  if (role === "be" && isFireInputModule(host as never, fact.device)) return ["Fire Alarm Input Module", "Fire Alarm Input Modules"];
  if (role === "mp") return ["Alarm Monitor Point", "Alarm Monitor Points"];
  if (role === "ks") return ["Arming Key Switch", "Arming Key Switches"];
  return null;
}

function namesOf(fact: Fact, host: DiagramHost): Names {
  const role = alarmRoleNames(fact, host);
  if (role) return role;
  // EDC's bell controller sits where a master clock would (bell-controller.ts).
  if (fact.head === "mc" && isBellController(fact.device) && !deviceTypical(host, fact.device)) return ["Bell Controller", "Bell Controllers"];
  if (fact.head) return HEAD_NAMES[fact.head];
  if (fact.id === "equipment") {
    if (/\bnvr\b|recorder/i.test(fact.words) && !/\bsvr\b|server/i.test(fact.block?.name ?? "")) return ["Network Video Recorder", "Network Video Recorders"];
    if (SERVER.test(fact.words)) return [`${title(RISER_SYSTEM_LABELS[fact.system])} Server`, `${title(RISER_SYSTEM_LABELS[fact.system])} Servers`];
  }
  // EDC's PTP Block draws the gateway figure: a radio still reads as one, never as a lock gateway (job 151).
  if ((fact.id === "equipment" || (fact.id === "gateway" && !fact.gateway)) && RADIO.test(fact.words)) return ["Point-to-Point Radio", "Point-to-Point Radios"];
  // A solar kit filed under its system's Category (Camden's "SOL" Block) still reads as what it is.
  if (fact.id === "equipment" && /^sol\b/i.test(fact.block?.name ?? "")) return ["Solar Power", "Solar Power"];
  if (fact.id === "hub" && fact.system === "access") return ["Wireless Lock Hub", "Wireless Lock Hubs"];
  if (fact.id === "keypad" && fact.system === "intrusion") return ["Alarm Keypad", "Alarm Keypads"];
  // The alarm's panic button draws the lockdown figure; on the intrusion system it is a panic button (job 46 gap 1).
  if (fact.id === "lockdown" && fact.system === "intrusion") return ["Panic Button", "Panic Buttons"];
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
  // A Device on its own Wi-Fi gateway hangs off the bar by radio, cable or none (Denville's 30 pole cameras).
  if (group.facts.every((fact) => fact.wifi)) return { onBar: true, wireless: false };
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
  // A cabling job with no security system (Rahway): the page shows the network and nothing else.
  if (real.length === 0 && systems.has("network")) return "Network Diagram";
  // No security system on the page (paging with clocks or LENS): name the systems it shows. Blind test set 11 job 03 gap 9,
  // a fire station's paging and clocks titled "Security Systems Diagram"; its engineer titles T-020 by its systems,
  // "Synchronized Clock and Overhead Paging Legend" (fixes 181).
  if (!real.some((system) => SECURITY.has(system))) {
    const names = [...SYSTEM_ORDER.filter((system) => (real as readonly RiserSystem[]).includes(system)), ...real.filter((system) => !(SYSTEM_ORDER as readonly RiserSystem[]).includes(system))].map((system) => DIAGRAM_NAMES[system] ?? title(RISER_SYSTEM_LABELS[system]));
    return `${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]} Systems Diagram`;
  }
  return "Security Systems Diagram";
}

/** The systems a "Security Systems Diagram" is for. */
const SECURITY: ReadonlySet<RiserSystem> = new Set(["access", "video", "intercom", "intrusion"]);
/** A system's short name in a diagram title: "Paging, LENS and Clock Systems Diagram". */
const DIAGRAM_NAMES: Partial<Record<RiserSystem, string>> = { paging: "Paging", lens: "LENS", clock: "Clock", cellular: "Cellular Booster" };

/** What a tie lands on at its far end. */
type TieEnd = "intercom" | "paging" | "lens" | "phone" | "line" | "fire";
type TieRule = {
  /** Read against a Typical cable's home words. */
  readonly test: RegExp;
  readonly end: TieEnd;
  /** "in": the far end signals this Device's system; "out": this system signals the far end. */
  readonly flow: "in" | "out";
  readonly title: string;
  readonly words: string;
};

/**
 * The home words Plot's Typicals use for a cable that lands on another system
 * (typical-gen/presets: door-verkada-intercom, av-nyquist-head, av-legacy,
 * lens-head, lens-2), and what each wire does, from those Typicals' own
 * operation text.
 */
const TIE_RULES: readonly TieRule[] = [
  { test: /\bto video intercom\b/i, end: "intercom", flow: "in", title: "Door Release", words: "The intercom's relay releases the door lock" },
  { test: /\bfrom lens relay\b/i, end: "lens", flow: "in", title: "Lockdown Page", words: "On a lockdown the LENS relay starts the lockdown page" },
  { test: /\bto paging head end\b/i, end: "paging", flow: "out", title: "Lockdown Page", words: "On a lockdown the LENS relay starts the lockdown page" },
  { test: /\bfrom (tele)?phone system\b/i, end: "phone", flow: "in", title: "Telephone Paging", words: "The phone system pages through the head end" },
  { test: /\bfrom pots line\b/i, end: "line", flow: "out", title: "Backup Police Call", words: "On a lockdown the dialer calls police on its own phone line" },
];
/** A door Typical whose fire alarm words say the alarm acts on the lock: the access control takes a fire alarm relay. */
const FIRE_RELEASE = /\bfire alarm (cuts|drops|releases|removes)\b/i;
const FIRE_TIE = { end: "fire", flow: "in", title: "Fire Alarm Release", words: "The fire alarm relay cuts lock power for free exit" } as const;

const OUTSIDE_NAMES: Record<TieEnd, string> = {
  intercom: "Video Intercom",
  paging: "Paging Head End",
  lens: "LENS Lockdown System",
  phone: "Telephone System",
  line: "Telephone Line",
  fire: "Fire Alarm Panel",
};
const OUTSIDE_LETTERS: Record<TieEnd, string> = { intercom: "IC", paging: "PA", lens: "LENS", phone: "TEL", line: "TEL", fire: "FACP" };
/** Always another trade's: the job never draws these as its own Devices. */
const ALWAYS_OTHERS = new Set<TieEnd>(["phone", "line", "fire"]);

/** A row's nodes with each tie's two ends side by side: a tied run reads as a path, where the first of them stood. */
function sideBySide(nodes: readonly DiagramNode[], ties: readonly DiagramTie[], outsideLast = false): DiagramNode[] {
  const byKey = new Map(nodes.map((node) => [node.key, node] as const));
  const next = new Map<string, string[]>();
  for (const tie of ties) {
    if (!byKey.has(tie.from) || !byKey.has(tie.to) || tie.from === tie.to) continue;
    next.set(tie.from, [...(next.get(tie.from) ?? []), tie.to]);
    next.set(tie.to, [...(next.get(tie.to) ?? []), tie.from]);
  }
  const placed = new Set<string>();
  const out: DiagramNode[] = [];
  const walk = (key: string): void => {
    if (placed.has(key)) return;
    placed.add(key);
    out.push(byKey.get(key)!);
    for (const other of next.get(key) ?? []) walk(other);
  };
  const runOf = (key: string, seen = new Set<string>()): Set<string> => {
    if (seen.has(key)) return seen;
    seen.add(key);
    for (const other of next.get(key) ?? []) runOf(other, seen);
    return seen;
  };
  // Runs that end on another trade's gear go last, that gear outermost, so the bar can stop short of it.
  const outside = (key: string): boolean => byKey.get(key)!.bar === false;
  const order = [...nodes].sort((a, b) => Number([...runOf(a.key)].some(outside)) - Number([...runOf(b.key)].some(outside)));
  for (const node of order) {
    if (placed.has(node.key)) continue;
    const run = [...runOf(node.key)];
    // Start a run at one of its ends (a node with one tie), our own gear before another trade's.
    const ends = run.filter((key) => (next.get(key)?.length ?? 0) === 1).sort((a, b) => Number(outside(a)) - Number(outside(b)));
    const from = out.length;
    walk(ends[0] ?? node.key);
    // Under the bar every outside end of a run stands after our own gear, so the bar can end before them all.
    if (outsideLast) out.splice(from, out.length - from, ...out.slice(from).sort((a, b) => Number(a.bar === false) - Number(b.bar === false)));
  }
  return out;
}

/** Whose a switch is: its closet's Network choice when one is made, else the switch's own record. */
export function switchByOthers(host: Parameters<typeof closetSwitchByOthers>[0], item: Pick<Equipment, "closetId" | "byOthers">): boolean {
  return item.closetId && closetSettingOf(host, item.closetId)?.network ? closetSwitchByOthers(host, item.closetId) : Boolean(item.byOthers);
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
    const key = [fact.system, names[0], fact.existing ? "existing" : "new", radioOf(fact), ...(fact.cell ? ["cell"] : []), ...(fact.across ? [acrossKey(host, fact)] : [])].join("|");
    const hit = groups.get(key);
    if (hit) hit.facts.push(fact);
    else groups.set(key, { key, facts: [fact], names });
  }
  const all = [...groups.values()].sort((a, b) => {
    const [fa, fb] = [a.facts[0]!, b.facts[0]!];
    return SYSTEM_ORDER.indexOf(fa.system) - SYSTEM_ORDER.indexOf(fb.system) || Number(fb.isHead) - Number(fa.isHead) || a.names[0].localeCompare(b.names[0]);
  });
  const links = new Map(all.map((group) => [group, groupLink(group)] as const));
  // Doors hang from their panel, never from the bar (look pass 2, Hillsdale): a door Typical with a PoE part still lands on the panel.
  const hasPanel = all.some((group) => group.facts[0]!.system === "access" && group.facts[0]!.isHead && links.get(group)!.onBar);
  if (hasPanel) for (const group of all) if (group.facts[0]!.system === "access" && AT_DOOR.has(group.facts[0]!.id) && !links.get(group)!.wireless) links.set(group, { onBar: false, wireless: false });
  // Across a radio link (job 151), as the riser draws it: the far radio hangs from its mate by a radio link, and what
  // lands on a radio hangs from that radio on its own cable. Neither runs to the bar, so neither counts in a closet.
  const acrossParent = new Map<Group, { parent: Group; link: LinkKind }>();
  for (const group of all) {
    const across = group.facts[0]!.across;
    const parent = across ? all.find((one) => one !== group && one.facts.some((fact) => fact.device.id === across.via.id)) : undefined;
    if (!across || !parent) continue;
    acrossParent.set(group, { parent, link: across.kind === "far" ? "wireless" : "cable" });
    links.set(group, { onBar: false, wireless: across.kind === "far" });
  }
  const childrenOf = new Map<Group, { group: Group; link: LinkKind }[]>();
  const roots: Group[] = [];
  const hang = (parent: Group, group: Group, link: LinkKind): void => void childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), { group, link }]);
  const sameSystem = (group: Group): Group[] => all.filter((one) => one !== group && one.facts[0]!.system === group.facts[0]!.system);
  // A system's main head end: where its other cables land (the amplifier over the paging adapter, the alarm panel over its expanders).
  const headRank = (group: Group): number => {
    const first = group.facts[0]!;
    return (links.get(group)!.onBar ? 0 : 10) + (first.head === "pa" || first.head === "be" ? 2 : first.isHead ? 0 : 5) + (first.existing ? 1 : 0);
  };
  // Cameras on a cell gateway's PoE ports (Haledon ALPR, job 88: two LPR cameras on each GC31-E) hang from the gateways,
  // not beside them under the cell cloud.
  // Its Block name or Model, never its Typical: a camera's Typical (Q10) names the gateway it rides on.
  const cellGateways = all.filter((group) => group.facts.every((fact) => fact.cell && CELL_GATEWAY.test(`${fact.block?.name ?? ""} ${deviceField(fact.device, "model")}`)));
  for (const group of all) {
    const link = links.get(group)!;
    const over = acrossParent.get(group);
    if (over) {
      hang(over.parent, group, over.link);
      continue;
    }
    const gateway = cellGateways.length > 0 && !cellGateways.includes(group) && group.facts.every((fact) => fact.cell) ? cellGateways[0] : undefined;
    if (gateway) {
      hang(gateway, group, "cable");
      continue;
    }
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
    // A head end over the bar takes what hangs off it only when the system has no other (a paging head end with no amplifier Device).
    const heads = peers.filter((one) => one.facts[0]!.isHead).sort((a, b) => Number(isAbove(a)) - Number(isAbove(b)) || headRank(a) - headRank(b));
    // No head end of its own (a solar power kit beside its cameras): it hangs off the system's main gear on the network, never loose on the page.
    const main = peers.filter((one) => links.get(one)!.onBar && !isAbove(one)).sort((a, b) => b.facts.length - a.facts.length)[0];
    // Solar power feeds the radio at its pole (Englewood Parks), whatever system the radio is filed under.
    // At the far end of a link the solar kit feeds the far radio beside it.
    const radios = all.filter((one) => one !== group && RADIO.test(one.facts[0]!.words) && (links.get(one)!.onBar || one.facts[0]!.across?.kind === "far"));
    const radio = /\bsolar\b/i.test(first.words) ? radios.find((one) => one.facts[0]!.across?.kind === "far") ?? radios[0] : undefined;
    // A cell kit (a solar LTE power kit) hangs under the cell gear it serves, not under the wired cameras.
    const cellMain = first.cell ? peers.filter((one) => one !== group && one.facts[0]!.cell && links.get(one)!.onBar).sort((a, b) => b.facts.length - a.facts.length)[0] : undefined;
    const parent = radio ?? cellMain ?? heads[0] ?? main;
    if (parent) hang(parent, group, link.wireless ? "wireless" : "cable");
    else roots.push(group);
  }
  // An alarm group names the burglary areas its points arm with; the panel names every area on the job, as the
  // engineer's riser lists AREA 1A to 2D beside the panel (KAL-612 fixes 155; blind test set 9 job 03, E401 p12).
  const areaLines = (group: Group): string[] => {
    const first = group.facts[0]!;
    if (first.system !== "intrusion") return [];
    const devices = first.head === "bp" ? facts.filter((fact) => fact.system === "intrusion").map((fact) => fact.device) : group.facts.map((fact) => fact.device);
    const words = alarmAreaWords(devices);
    return words ? [words] : [];
  };
  const node = (group: Group, link: LinkKind, seen: ReadonlySet<Group>): DiagramNode => {
    const first = group.facts[0]!;
    const count = group.facts.length;
    const name = `${count === 1 ? group.names[0] : group.names[1]}${first.existing ? " (Existing)" : ""}${group.facts.every((fact) => fact.wifi) ? ` on ${count === 1 ? "its own" : "their own"} Wi-Fi Gateway${count === 1 ? "" : "s"}` : ""}`;
    const key = deviceSymbol(host, first.device, first.block!);
    // The lock at the far end of a radio link draws as a lock, whatever its reader's symbol.
    const keys = new Set(group.facts.map((fact) => deviceSymbol(host, fact.device, fact.block!)));
    const parts = parseSymbolKey(key);
    // One camera symbol for a group of several camera shapes, and the plain "PA" box for a head end whose Block tag is too long for it.
    const plain: SymbolKey | null = keys.size > 1 && /^camera/.test(parts.id) ? ("camera" as SymbolKey) : parts.id === "equipment" && first.system === "paging" && first.isHead && parts.model.length > 3 ? ("equipment@PA" as SymbolKey) : null;
    // A keypad needs no corner "K" to say it has keys.
    const bare: SymbolKey | null = parts.id === "keypad" && parts.marks ? ("keypad" as SymbolKey) : null;
    const figure: SymbolKey = first.id === "wirelessLock" ? "wirelessLock" : plain ?? bare ?? key;
    return {
      key: group.key,
      name,
      lines: [...linesOf(group, host), ...areaLines(group)],
      figure,
      style: symbolStyleOf(host, first.block?.id),
      deviceIds: group.facts.map((fact) => fact.device.id),
      link,
      children: (childrenOf.get(group) ?? []).filter((child) => !seen.has(child.group)).map((child) => node(child.group, child.link, new Set([...seen, group]))),
    };
  };
  // Ties: what a Typical's cable lands on in another system.
  const parentOf = new Map<Group, Group>();
  for (const [parent, children] of childrenOf) for (const child of children) parentOf.set(child.group, parent);
  const rootOf = (group: Group): Group => {
    let at = group;
    for (let hop = 0; hop < 8 && parentOf.has(at); hop += 1) at = parentOf.get(at)!;
    return at;
  };
  const groupOf = new Map<Fact, Group>(all.flatMap((group) => group.facts.map((fact) => [fact, group] as const)));
  const rootsOf = (pick: (first: Fact) => boolean, rank: (first: Fact) => number): Group | undefined =>
    roots.filter((group) => pick(group.facts[0]!)).sort((a, b) => rank(a.facts[0]!) - rank(b.facts[0]!) || Number(a.facts[0]!.existing) - Number(b.facts[0]!.existing))[0];
  const ownEnd = (end: TieEnd): Group | undefined => {
    if (end === "intercom") return rootsOf((first) => first.id === "intercom", () => 0);
    if (end === "paging") return rootsOf((first) => first.system === "paging" && first.isHead, (first) => (first.head === "pa" ? 0 : 1));
    if (end === "lens") return rootsOf((first) => first.system === "lens" && first.isHead, () => 0);
    return undefined;
  };
  const outsiders = new Map<string, DiagramNode>();
  const outsideEnd = (end: TieEnd, byOthers: boolean): DiagramNode => {
    const name = `${OUTSIDE_NAMES[end]}${byOthers || ALWAYS_OTHERS.has(end) ? " (By Others)" : ""}`;
    const key = `outside|${end}`;
    const hit = outsiders.get(key);
    if (hit) return hit;
    const made: DiagramNode = { key, name, lines: [], figure: "equipment", style: symbolStyleOf(host), deviceIds: [], link: "cable", children: [], bar: false, letters: OUTSIDE_LETTERS[end] };
    outsiders.set(key, made);
    return made;
  };
  const ties = new Map<string, DiagramTie>();
  const tie = (fact: Fact, rule: Pick<TieRule, "end" | "flow" | "title" | "words">, said: string): void => {
    const here = rootOf(groupOf.get(fact)!);
    const own = ownEnd(rule.end);
    // A cable that lands on its own system's head end is that system's wiring, not a tie.
    if (own === here) return;
    if (!own && rule.end === "intercom") return;
    // A head end's LENS input runs only when the job has LENS (paging-zones.ts lensLine): a paging-only job drew a
    // "LENS Lockdown System" it does not have (blind test 3, Simon & Schuster bug 1).
    if (!own && rule.end === "lens" && !facts.some((one) => one.system === "lens")) return;
    const there = own?.key ?? outsideEnd(rule.end, /by others/i.test(said)).key;
    const [from, to] = rule.flow === "in" ? [there, here.key] : [here.key, there];
    const pair = [from, to].sort().join(">");
    if ([...ties.values()].some((one) => [one.from, one.to].sort().join(">") === pair && one.title === rule.title)) return;
    ties.set(`tie|${pair}|${rule.title}`, { key: `tie|${pair}|${rule.title}`, from, to, title: rule.title, words: rule.words });
  };
  // The job's fire alarm tie-in: a takeover keeps the release it has, so its doors tie in nothing new (KAL-699 gap 17).
  const fireDoors = facts.filter((fact) => fact.system === "access" && FIRE_RELEASE.test(fact.typical?.operation.fireAlarm ?? ""));
  const fireTie = fireDoors.length > 0 && tiesFireAlarm(host, fireDoors.map((fact) => fact.device));
  for (const fact of facts) {
    for (const cable of fact.typical?.wiring?.cables ?? []) {
      const rule = cable.home ? TIE_RULES.find((one) => one.test.test(cable.home!)) : undefined;
      if (rule) tie(fact, rule, cable.home!);
    }
    if (fireTie && fireDoors.includes(fact) && (fireAlarmSetting(host) === "yes" || !readerSwapOnly(fact.device))) tie(fact, FIRE_TIE, "");
  }
  const tied = [...ties.values()];

  // Rows. The two ends of a tie share a row: under the bar when either has gear hanging off it or stands apart, else over it.
  type Row = "above" | "below" | "apart";
  const rowOf = new Map<string, Row>(roots.map((group) => [group.key, !links.get(group)!.onBar ? "apart" : isAbove(group) && !childrenOf.get(group)?.length ? "above" : "below"] as const));
  const fixed = (key: string): boolean => {
    const group = roots.find((one) => one.key === key);
    return !!group && (rowOf.get(key) === "apart" || (childrenOf.get(group)?.length ?? 0) > 0);
  };
  const runs: string[][] = [];
  for (const one of tied) {
    const hits = runs.filter((run) => run.includes(one.from) || run.includes(one.to));
    const joined = [...new Set([...hits.flat(), one.from, one.to])];
    for (const hit of hits) runs.splice(runs.indexOf(hit), 1);
    runs.push(joined);
  }
  for (const run of runs) {
    const own = run.filter((key) => rowOf.has(key));
    const down = own.some(fixed);
    const row: Row = down ? "below" : own.some((key) => rowOf.get(key) === "above") || own.length === 0 ? "above" : "below";
    for (const key of own) if (rowOf.get(key) !== "apart") rowOf.set(key, row);
    const allApart = own.length > 0 && own.every((key) => rowOf.get(key) === "apart");
    for (const key of run) if (!rowOf.has(key)) rowOf.set(key, allApart ? "apart" : row);
  }
  const made = (row: Row): DiagramNode[] =>
    sideBySide([...roots.filter((group) => rowOf.get(group.key) === row).map((group) => node(group, group.facts.every((fact) => fact.wifi) ? "wireless" : "network", new Set())), ...[...outsiders.values()].filter((one) => rowOf.get(one.key) === row)], tied, row !== "above");
  // The owner's switches carry the network unless the job brings its own.
  const switches = (host.equipment ?? []).filter((item) => item.kind === "switch");
  // Whose a closet's switch is follows the closet's own Network choice, as the wall page, the riser and the BOM read it:
  // the switch kept its first "by others" after the closet was set to EDC, and the diagram went on saying
  // "Network Switch (By Others)" (content check, Cape May Community Center and Welcome Center, 2026-11-10).
  const networkHost = host as unknown as Parameters<typeof closetSwitchByOthers>[0];
  const others = (item: Equipment): boolean => switchByOthers(networkHost, item);
  const ownSwitch = all.some((group) => group.facts[0]!.id === "switch" && !group.facts[0]!.existing) || switches.some((item) => !others(item) && !item.deviceId && !item.typed);
  const saidByOthers = switches.some(others) || closetPlanOf(host).closets.some((closet) => closetContentsOf(networkHost, closet as never, closet.contents).some((item) => /^\s*SW\b.*by others/i.test(item)));
  const byOthers = !ownSwitch && saidByOthers;
  const cellKeys = new Set(all.filter((group) => group.facts.some((fact) => fact.cell)).map((group) => group.key));
  const onCell = (one: DiagramNode): boolean => cellKeys.has(one.key) || one.children.some(onCell);
  const flag = (one: DiagramNode): DiagramNode => ({ ...one, cell: true });
  const [above, under, aside] = [made("above"), made("below"), made("apart")];
  const cellRoots = [...under, ...aside].filter(onCell).map(flag);
  const wired = (nodes: readonly DiagramNode[]): DiagramNode[] => nodes.filter((one) => !onCell(one));
  // A job all on cell has no LAN bar to draw. In a job with both, the cell gear stands past the bar under its own cloud.
  const cellular = cellRoots.length > 0 && above.length === 0 && wired(under).length + wired(aside).length === 0;
  const below = cellular ? cellRoots : wired(under);
  // The head end of a small job (look pass 4): what carries the wired gear, drawn over the bar as SEC-D01 draws its servers.
  // The job's own switch Devices already stand there. Else the closet each run lands in is named, with a count; the
  // owner's switches read "(By Others)", Schneider's words, and a job that names no switch at all says the same of the network.
  const hasSwitchDevice = all.some((group) => group.facts[0]!.id === "switch");
  const landed = new Map<string, { closet: Closet; count: number }>();
  for (const group of all) {
    if (!links.get(group)!.onBar || group.facts[0]!.id === "switch") continue;
    for (const fact of group.facts) {
      if (fact.cell) continue;
      const closet = deviceHome(host, fact.device)?.closet;
      if (closet) landed.set(closet.id, { closet, count: (landed.get(closet.id)?.count ?? 0) + 1 });
    }
  }
  // Three schools with an IDF 1 each printed one "IDF 1 (34 ports)" (KAL-973): where Buildings share closet names, the
  // list counts each Building's closets together.
  const homes = [...landed.values()];
  const perBuilding = homes.some(({ closet }) => hasTwin(closet, closetPlanOf(host).closets));
  const counts = new Map<string, number>();
  for (const { closet, count } of homes) {
    const name = perBuilding ? closet.building?.trim() || closet.name : closet.name;
    counts.set(name, (counts.get(name) ?? 0) + count);
  }
  const lanHead: DiagramNode[] = [];
  if (!cellular && !hasSwitchDevice && wired(under).length + above.length > 0) {
    const closets = [...counts].sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
    // Each lands on one switch port; "Block" is the app's word and never prints (KAL-709, Mt Holly C04 "Trove Location 1 (3 Blocks)").
    const lines = closets.slice(0, MAX_LINES).map(([closet, count]) => `${closet} (${count} ${count === 1 ? "port" : "ports"})`);
    if (closets.length > MAX_LINES) lines.push(`and ${closets.length - MAX_LINES} more`);
    const many = Math.max(closets.length, switches.filter((item) => /^SW\b/i.test(item.name)).length) > 1;
    const name = ownSwitch ? (many ? "Network Switches" : "Network Switch") : saidByOthers ? `${many ? "Network Switches" : "Network Switch"} (By Others)` : "Existing Network (By Others)";
    lanHead.push({ key: "lan|head", name, lines, figure: "switch" as SymbolKey, style: symbolStyleOf(host), deviceIds: [], link: "network", children: [] });
  }
  const apart = cellular ? [] : [...wired(aside), ...cellRoots];
  // Schneider names what carries the network: the count of closet switches the job knows (a head end or a solar kit filed as a switch is not one).
  const named = switches.filter((item) => /^SW\b/i.test(item.name)).length;
  return {
    title: titleOf(systems),
    lanLabel: `Local Area Network (LAN)${named > 1 ? `, ${named} Switches` : ""}${byOthers ? " (By Others)" : ""}`,
    byOthers,
    cloud: [...clouds],
    ...(cellular ? { cellular: true as const } : {}),
    above: [...lanHead, ...above],
    below,
    apart,
    ties: tied,
  };
}

/** True when the job has anything to draw: at least one Device that belongs to a system. */
export function wantsDiagram(host: DiagramHost): boolean {
  const model = buildDiagramModel(host);
  return model.above.length + model.below.length + model.apart.length > 0;
}
