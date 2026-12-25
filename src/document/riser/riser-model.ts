import { mediaChainLegs, type MediaChainLeg } from "../typical-gen/media-chain.ts";
import { isLens3 } from "../systems/lens-roles.ts";
import { isFiberType } from "../set-schedules/fiber-backbone.ts";
import { isVoiceLink } from "../voice-link.ts";
import { isMainCloset, sitesSeparate, type SiteHost } from "../site-split.ts";
import { isSitePlanSheet } from "../plan-furniture.ts";
import { isPlainFloor } from "../floor-label.ts";
import { isExisting, isOffJob, isWork, statusOf, type DeviceStatus } from "../device-status.ts";
import { handRiserGear } from "../hand-gear-feed.ts";
import { readerDoorOf } from "../door-parts.ts";
import { expanderInCloset, intrusionPlan, intrusionRole, isFireInputModule, isRelayOutputModule, type IntrusionRole } from "../systems/intrusion-points.ts";
import { gearKeyParts } from "../wall-fields/gear-overrides.ts";
import { closetGear } from "../wall-fields/gear.ts";
import { isLoneCallSwitch } from "../call-switch-pair.ts";
import { homeBound, homeRunItems } from "../door-ends.ts";
import { deviceTypical } from "../links/resolve.ts";
import type { CableType } from "../cable-types.ts";
import { deviceBuilding, deviceHome, deviceSystem, isHeadEnd, isWallAlarmPanel, systemHead, type DeviceHomeInfo, type HomeHost, type SystemHead } from "../closet-homes.ts";
import { ampZones, isAmplifier, isStationSpeaker, pagingZones, zoneFeeds, zoneLine, type Zone } from "../systems/paging-zones.ts";
import { fmt } from "../systems/host.ts";
import { closetPlanOf, DEFAULT_CLOSET_CONTENTS, riserStatusesOf, sameBuilding, type Backbone, type Closet, type ClosetPlan, type RiserSystem } from "../closets.ts";
import { cellularKind } from "../systems/cellular.ts";
import { closetSettingOf } from "../closet-network.ts";
import { alarmAreaWords } from "../alarm-areas.ts";
import { boosterRun, cellularBranches, donorBranches } from "./riser-cellular.ts";
import { CELL_GATEWAY, reachIsCell } from "../system-page/diagram-model.ts";
import { findCableType } from "../cable-types.ts";
import { cableSpecText, type CableItem } from "../device-links.ts";
import { deviceField, findBlock, findCategory, findSeries, type Device } from "../device.ts";

/** A mic or line input plate: "Wall plate: 2 XLR mic jacks", "MIC-1-01". */
const MIC_INPUT = /^MIC-|\bmic(?:rophone)?s?\b|\bXLR\b/i;
import { deviceCoverage } from "../range-resolve.ts";
import { findTypical, typicalCode, type Typical } from "../typicals.ts";
import { isDcSignalTypical } from "../dc-signal.ts";
import { isTamperTypical } from "../typicals-builtin-plain.ts";
import { gatewayProductOf, hasGateway, isGatewaySpec, isWirelessDoor, jobGateways, pairLocks } from "../panel-layout/wireless.ts";
import { isIntercomDoor, jobDoors } from "../panel-layout/doors.ts";
import { panelJob, type PanelHost } from "../panel-layout/index.ts";
import { isLockCable } from "../typical-gen/lock-home.ts";
import { bubbleCable, panelFor, type SetScheduleHost } from "../set-schedules/table.ts";
import { isDataCode } from "../links/slots.ts";
import { panelClosetOf } from "../set-schedules/where.ts";
import { ownSupplyCodes } from "../set-schedules/cable.ts";
import { rs485Links, rs485OnRiser, subpanelController } from "./riser-rs485.ts";
import { addCables, cableCountText, groupWord, missingCableText, planFloorNames, singularWord, specItems, tagRange, type FloorNames } from "./riser-words.ts";
import { closetsOf } from "../links/types.ts";
import { acrossLink, linkWords, wirelessLinks, type LinkHome } from "./riser-wireless.ts";
import { closetsOf as wallClosetsOf, homeRunsOf, type WallFieldHost } from "../wall-fields/closets.ts";
import { closetAccess } from "../gear-model/closet-access.ts";
import { relayBoxes } from "../gear-model/relay-boxes.ts";
import { panelSideBoxes } from "../gear-model/alarm-heads.ts";
import { panelOffCloset, panelOutsideCloset } from "../panel-at-door.ts";
import { closetChoicesOf } from "../wall-fields/closet-choices.ts";
import { linkWordsOf, wirelessLinkOf, type WirelessLink } from "../door-wireless-link.ts";

/**
 * The riser as data (riser decisions 2, 6, 7): one group per kind of Device,
 * per floor, per home Closet, per cable. Every line keeps the ids it came
 * from, so each count traces back to real Devices and real backbone cables.
 */

/** A Device that is not this contract's work says what it is on its riser line: "To Existing Cameras". */
const NOT_WORK_WORD: Partial<Record<DeviceStatus, string>> = { existing: "Existing", remove: "Removed", future: "Future" };

export type RiserHost = HomeHost & { readonly cableTypes: readonly CableType[] };
export type RiserSide = "left" | "right";

export type RiserGroup = {
  readonly key: string;
  readonly building: string;
  readonly floor: number;
  readonly system: RiserSystem;
  readonly side: RiserSide;
  readonly closetId: string;
  readonly deviceIds: readonly string[];
  /** "To Cameras (Typ. of 4): C-4-01 thru C-4-04". */
  readonly label: string;
  /** The label's first line, "To Cameras (Typ. of 4):", and its tag list. */
  readonly head: string;
  readonly tags: string;
  /** His own words for the label (the `riser/group/<key>/words` override), drawn in place of head and tags. */
  readonly words?: string;
  /** What the branch's tick says, Schneider's way: "A1 (Typ.)", "L,D1 (Typ.)", or "Cable not set". */
  readonly codeText: string;
  /** True when the Devices have no cable code at all, so the riser flags it. */
  readonly missing: boolean;
  /** Every run on the branch, summed: (4) A1. */
  readonly cables: readonly CableItem[];
  /** "(4) A1", or "Cable TBD" when the Devices have no code. */
  readonly cableText: string;
  /** Devices sent here by hand, not by the floor rule. */
  readonly overrides: number;
  /** Across a point-to-point radio link: the branch draws dashed, and none of its cable reaches the closet. */
  readonly wireless?: true;
  /**
   * A panel hung in a room that is no closet: its doors, drawn as branches off its own branch, since their cables run
   * to it there, not to the closet (blind test 01 round 5, bug 1: the Lopatcong gym reader on ACP-1-01 in C125).
   */
  readonly doorBranches?: readonly DoorBranch[];
};

/** One kind of door Device on a field panel's branch: "LX (Typ., existing)", "To Card Reader (Typ. of 1):", "CR-1-06". */
export type DoorBranch = { readonly head: string; readonly tags: string; readonly codeText: string; readonly cables: readonly CableItem[]; readonly deviceIds: readonly string[] };

/** What a branch across a radio link says at its tick, in place of a cable code. */
export const LINK_WORDS = "Wireless Link";

export type RiserClosetInfo = {
  readonly closet: Closet;
  readonly main: boolean;
  /** Where he dragged it among the closets on its floor (the `riser/closet/<id>/order` override): a sort key, left to right. */
  readonly order?: number;
  /** Head-end Devices homed here (ACP-1-01), drawn inside the box with their cable codes. */
  readonly headEnd: readonly HeadEnd[];
  /** All field runs into the Closet, per side: (47) A1. */
  readonly bundles: { readonly [S in RiserSide]: readonly CableItem[] };
  /**
   * Left-side runs that are not data and so never land in the patch panel
   * (ruling 2026-10-02): strobe home runs (S) to the LENS cabinet, speaker
   * lines (U) to the paging amplifier, clock runs (Y) to the clock gear. What
   * each lands on, in words, and whether that gear is in this Closet.
   */
  readonly direct?: readonly DirectRun[];
  /** His hand layouts tied to this closet (hand-gear-feed.ts): each rack with its gear, and each other box, as lines of words. */
  readonly hand?: readonly (readonly string[])[];
  /**
   * Field cables that come into this closet and go on over the backbone to the closet they land in:
   * a door homed to IDF 1 whose panel hangs in the MDF (UI audit 16, Left 2).
   */
  readonly onward?: readonly Onward[];
  /**
   * Data cables of door-side Devices that land on this closet's switch, so through its patch panel:
   * an intercom's network cable (bughunt 26). The patch panel's count adds them to the left side's.
   */
  readonly patchedRight?: readonly CableItem[];
  /** The left feed's count, part by part ("(24) A1X"): the box leaves room for the widest between its edge and the patch panel. */
  readonly feedCodes?: readonly string[];
  /** The door-side feed's count, part by part: the top band leaves room over it when the parts stack (countDrop). */
  readonly rightCodes?: readonly string[];
};

export type Onward = { readonly closet: Closet; readonly cables: readonly CableItem[]; readonly deviceIds: readonly string[] };

/** `heads`: the head-end Devices named in the box (LENS-1-01, AMP-1-01). */
export type DirectRun = {
  readonly code: string;
  readonly lines: readonly string[];
  readonly here: boolean;
  readonly heads?: readonly string[];
  /** Codes that land on this gear from the right trunk's doors too: the readers' lock legs on the lock supply, "(2) L4". */
  readonly fromRight?: string;
};

/** Field codes the patch panel takes: the A family (CAT6, CAT6A, outdoor CAT6). */
export function patched(code: string): boolean {
  return /^A\d/.test(code);
}

/** `system`: school-system gear (the LENS cabinet, an AMP), drawn where its runs land. */
export type HeadEnd = { readonly id: string; readonly name: string; readonly codes: string; /** With no cable typed, the one data cable its Cable Schedule row runs (A1): the code on its run from the patch panel. */ readonly patchCode?: string; readonly system?: SystemHead; /** A lock supply: power only, no network run to the patch panel. */ readonly power?: true; /** A subpanel on another closet's controller, over RS-485 only: no network run to the patch panel. */ readonly rs485?: true; /** Gear tied to another box in its closet, not to the patch panel: a modem to its panel, the phone board to the modem, storage to its recorder (riser-box.ts draws the link). */ readonly link?: { readonly to: string; readonly code?: string; readonly words?: string }; /** Gear that takes no cable on the riser: a telephone backboard with no modem to feed. */ readonly alone?: true };

export type RiserBuilding = { readonly name: string; readonly floors: readonly number[] };
/** One kind of cell-linked Device on a building's riser: "To Cameras (Typ. of 3):" "C-1-01, C-1-02, C-1-07". */
export type RiserCellular = {
  readonly key: string;
  readonly building: string;
  readonly head: string;
  readonly tags: string;
  readonly deviceIds: readonly string[];
  /** What rides on these cell gateways' PoE ports (Haledon, job 88: two LPR cameras per GC31-E): "With Cameras:", tags. */
  readonly riders?: readonly { readonly head: string; readonly tags: string; readonly deviceIds: readonly string[] }[];
};

export type RiserModel = {
  readonly buildings: readonly RiserBuilding[];
  readonly closets: readonly RiserClosetInfo[];
  readonly groups: readonly RiserGroup[];
  readonly backbones: readonly Backbone[];
  readonly mediaChains?: readonly { readonly deviceId: string; readonly tag: string; readonly legs: readonly MediaChainLeg[] }[];
  /** Devices that reach the cloud by cell and land in no closet (West Milford park's pole cameras on GC31-E gateways). */
  readonly cellular?: readonly RiserCellular[];
  readonly hidden: readonly RiserSystem[];
  /** Floors the job's plan Sheets name another way than Plot would (riser-words.ts planFloorNames). */
  readonly floorNames?: FloorNames;
  /** Mic or line inputs and no paging station: the paging system is a sound system ("Sound System Riser"). */
  readonly sound?: boolean;
  /** Each Building is its own site (site-split.ts): the campus page draws only the Buildings his backbones join. */
  readonly separateSites?: true;
};

function groupHead(host: RiserHost, devices: readonly Device[]): string {
  const first = devices[0]!;
  const series = findSeries(host.stencil, first.seriesId);
  const prefix = series?.pieces.find((piece) => piece.kind === "text")?.value ?? series?.name ?? "";
  const block = findBlock(host.stencil, first.blockId);
  const category = block?.categoryId ? findCategory(host.stencil, block.categoryId) : undefined;
  // A gateway is not the locks it serves: name the gateway (decisions audit 3), "To Schlage PIM400-485 Gateways".
  const gear = deviceCoverage(host, first);
  // A C2 door draws its PIM with the lock but is still a door: it lists with the card readers, "with PIM" (CLI-E2E-2).
  const link = first.typical;
  const typical = link?.kind === "ref" ? findTypical(host.typicals, link.typicalId) : undefined;
  const wiring = typical?.wiring;
  // A tamper switch on a cabinet door is a monitor point, not a door (KAL-612 fixes 128): "To Tamper Switches".
  // An alarm point names what it is, as the motions' "To Motion Sensors" does: glass breaks and monitor points read "To
  // Intrusion", the Category, on a GB or MP Block (KAL-612 fixes 155; blind test set 9 job 03 C01).
  const plain = isTamperTypical(typical) ? "Tamper Switches" : alarmGroupWord(host, first) ?? groupWord(prefix, category?.name ?? block?.name ?? "");
  // Only a door whose Typical holds a lock gateway is "with PIM": a Verkada alarm's wireless hub is a hub, no more
  // (Clifton access: WH-1-01 read "Wireless Hub with PIM").
  const word = gear?.role !== "gateway" ? plain : wiring && !isGatewaySpec(wiring) ? (hasGateway(wiring) ? `${plain} with PIM` : plain) : `${gear.product || "Wireless"} Gateways`;
  return `To ${devices.length === 1 ? singularWord(word) : word} (Typ. of ${devices.length}):`;
}

/** Devices split by tag series, each series in tag order, the series sorted by their first tag. */
function bySeries(devices: readonly Device[]): Device[][] {
  return [...new Set(devices.map((d) => d.seriesId))].map((id) => devices.filter((d) => d.seriesId === id)).sort((a, b) => a[0]!.name.localeCompare(b[0]!.name, undefined, { numeric: true }));
}

/** One BSLC group of several kinds: "To Door Contacts and Monitor Points (Typ. of 41):". */
function bslcHead(host: RiserHost, series: readonly Device[][]): string {
  const words = series.map((list) => /^To (.*) \(Typ\. of \d+\):$/.exec(groupHead(host, list))?.[1] ?? "").filter(Boolean);
  const joined = words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : (words[0] ?? "");
  return `To ${joined} (Typ. of ${series.reduce((sum, list) => sum + list.length, 0)}):`;
}

const ALARM_GROUP: Readonly<Partial<Record<IntrusionRole, string>>> = { gb: "Glass Breaks", mp: "Monitor Points", ks: "Key Switches", pb: "Panic Buttons" };

/**
 * What an alarm Device's group is called by its role (a glass break, a monitor point, a fire alarm input module), else
 * null. A single-point module keeps its Block's word: it stands at a door contact, "To Door Contacts" (kal612-fixes-147).
 */
function alarmGroupWord(host: RiserHost, device: Device): string | null {
  const role = intrusionRole(host as never, device);
  if (!role) return null;
  if (role === "be" && isFireInputModule(host as never, device)) return "Fire Alarm Input Modules";
  // A relay module to the building controls stands at the DDC panel (KAL-612 fixes 161; set 10 job 04 E401 riser:
  // "Output to DDC System").
  if (role === "om" && isRelayOutputModule(host as never, device)) return "DDC Relay Outputs";
  return ALARM_GROUP[role] ?? null;
}

/**
 * A field panel's doors, one branch per kind, cable and status, as the closet's own branches group them: "To Card
 * Reader (Typ. of 1):" "CR-1-06" with the tick "LX (Typ., existing)".
 */
function doorBranchesOf(host: RiserHost, doors: readonly Device[]): DoorBranch[] {
  const kinds = new Map<string, Device[]>();
  for (const door of doors) {
    const key = [door.seriesId, cableSpecText(door.cable, host.cableTypes), isWork(door) ? "" : statusOf(door)].join("|");
    kinds.set(key, [...(kinds.get(key) ?? []), door]);
  }
  return [...kinds.values()].map((devices): DoorBranch => {
    const first = devices[0]!;
    const named = groupHead(host, devices);
    const head = isWork(first) ? named : named.replace(/^To /, `To ${NOT_WORK_WORD[statusOf(first)] ?? "Existing"} `);
    const one = homeRunItems(host, first, specItems(first.cable));
    const existing = one.length > 0 && one.every((item) => findCableType(host.cableTypes, item.cableTypeId)?.existing === true);
    const codeText = one.length > 0 ? `${codesText(one, host.cableTypes)} (Typ.${existing ? ", existing" : ""})` : isWork(first) ? missingCableText(first.cable?.kind) : "Existing";
    const cables = devices.reduce<CableItem[]>((sum, device) => addCables(sum, homeRunItems(host, device, specItems(device.cable))), []);
    return { head, tags: tagRange(devices), codeText, cables, deviceIds: devices.map((device) => device.id) };
  }).sort((a, b) => a.head.localeCompare(b.head, undefined, { numeric: true }));
}

/** The one data cable a head end with no cable typed runs to the switch, as its Cable Schedule row reads; else "". */
function ownDataCode(host: RiserHost, device: Device): string {
  const item = ownDataItems(host, device)[0];
  return item ? findCableType(host.cableTypes, item.cableTypeId)?.code ?? "" : "";
}

/** The run `ownDataCode` names, as a cable item; none when the Device has another cable or a list of them. */
function ownDataItems(host: RiserHost, device: Device): readonly CableItem[] {
  const spec = bubbleCable(host as unknown as SetScheduleHost, device);
  if (spec.kind !== "list" || spec.items.length !== 1) return [];
  return isDataCode(findCableType(host.cableTypes, spec.items[0]!.cableTypeId)?.code ?? "") ? spec.items : [];
}

/** "A1", "L,D1", "(2) A1": one Device's codes, as the tick on its branch says them. */
export function codesText(items: readonly CableItem[], types: RiserHost["cableTypes"]): string {
  return items.map((item) => `${item.count > 1 ? `(${item.count}) ` : ""}${findCableType(types, item.cableTypeId)?.code ?? "?"}`).join(",");
}

const SWITCH_ENTRY = /^\s*SW\b/i;
/** Plot's own patch panel entry in a closet's words, "PP (C6)". */
const PATCH_PANEL_ENTRY = /^\s*PP\b/i;

/**
 * The closet's one Switch Device is the switch its "SW (by others)" names, the rack switch G02 draws:
 * the riser draws it once, in the closet's stack as "SW-1-01 (by others)", not again beside the
 * ACP (Schneider fidelity round 4). Two switch Devices, or no SW in the closet's words, keep both.
 */
function rackSwitch(host: RiserHost, closet: Closet, heads: readonly HeadEnd[]): { head: HeadEnd; closet: Closet } | null {
  const at = closet.contents.findIndex((item) => SWITCH_ENTRY.test(item));
  if (at < 0) return null;
  const devices: readonly Device[] = host.devices;
  const switches = heads.filter((head) => {
    const device = devices.find((item) => item.id === head.id);
    return !!device && findBlock(host.stencil, device.blockId)?.figure === "switch";
  });
  if (switches.length !== 1) return null;
  const head = switches[0]!;
  return { head, closet: { ...closet, contents: closet.contents.map((item, index) => (index === at ? item.replace(SWITCH_ENTRY, head.name) : item)) } };
}

/**
 * The systems this job puts on the riser, whether shown or hidden now: a
 * Device's system counts when the riser would draw it (a head-end, or a cabled
 * run of its own). A system with none (an intercom that rides a reader door,
 * no paging on the job) has nothing a riser box could show or hide (control
 * sweep 2), so the riser's choices list only these.
 */
export function riserSystemsOnJob(host: RiserHost): RiserSystem[] {
  const found = new Set<RiserSystem>();
  for (const device of host.devices) {
    const system: RiserSystem | null = cellularKind(host, device) ? "cellular" : deviceSystem(host, device);
    if (!system || found.has(system) || !(deviceHome(host, device) || acrossLink(host, device))) continue;
    if (!isHeadEnd(host, device) && (device.cable?.kind === "none" || readerDoorOf(host, device))) continue;
    found.add(system);
  }
  return [...found];
}

/**
 * A job is never changed in place, so one job gives one model: a paint of the riser page asks for it once per
 * picked group and more (riser-trace.ts groupOf), and each ask built it again, 67 ms of a nudge on Watchung.
 */
const built = new WeakMap<object, RiserModel>();

export function buildRiserModel(host: RiserHost): RiserModel {
  const known = built.get(host);
  if (known) return known;
  const model = buildRiserModelNow(host);
  built.set(host, model);
  return model;
}

function buildRiserModelNow(host: RiserHost): RiserModel {
  const plan = closetPlanOf(host);
  const hidden = new Set(plan.hiddenSystems);
  const shownStatus = new Set<DeviceStatus>(riserStatusesOf(host as { riser?: import("../closets.ts").RiserData }));
  // Separate sites (S33-3): each building's first closet is that site's main one.
  const isMainOf = (closet: { readonly id: string; readonly building: string }): boolean => isMainCloset(host as SiteHost, plan, closet);
  const buckets = new Map<string, { building: string; floor: number; system: RiserSystem; closetId: string; devices: Device[]; overrides: number; link?: LinkHome; doorLink?: WirelessLink }>();
  const headEnd = new Map<string, HeadEnd[]>();
  const onward = new Map<string, Map<string, { cables: CableItem[]; deviceIds: string[] }>>();
  const floorsOf = new Map<string, Set<number>>();
  const addFloor = (building: string, floor: number): void => {
    const key = [...floorsOf.keys()].find((name) => sameBuilding(name, building)) ?? building;
    floorsOf.set(key, (floorsOf.get(key) ?? new Set()).add(floor));
  };
  for (const closet of plan.closets) addFloor(closet.building, closet.buildingFloor);
  const stationHome = stationBridgeHome(host, new Map(), plan.closets);
  // The Verkada alarm's wiring (Mountainside gap 13): an expander out in the building is a field Device on
  // the riser, not closet gear, and only the first on each RS-485 chain runs back to the closet; a zone on
  // an expander out there ends at that expander, so it draws no run to the closet at all.
  const alarmPlan = (host.devices as readonly Device[]).some((device) => systemHead(host, device) === "bp" || systemHead(host, device) === "be" || isWallAlarmPanel(device)) ? intrusionPlan(host as never) : { points: [], added: [] };
  const alarm = new Map(alarmPlan.points.map((p) => [p.device.id, p] as const));
  const popitLinks = "popitLinks" in alarmPlan ? alarmPlan.popitLinks : undefined;
  const chained = new Set<string>();
  const bslcGroups = new Set<string>();
  const loops = zoneLoops(host);
  // Wireless locks run no cable, so the riser draws none; the gateway they talk to says how many it serves.
  // An existing hub that this job's new locks pair to stays on the riser for them (Manchester Phase 3: the riser
  // left out 18 locks and the three existing hubs seven of them talk to).
  const served = new Map<string, number>();
  const doorsAt = new Map<string, Device[]>();
  const boosters = new Map<string, Device[]>();
  const radioLocks = jobDoors(host as never).filter((door) => isWork(door.lead) && isWirelessDoor(door));
  // A Door Block with no cable or Typical of its own is drawn by its reader's branch, and an existing one with no reader
  // is a door with no work: neither is a branch (blind test 01, round 3 bug 3: "Cable not set / To Door: D-1-01", the
  // door its two readers join, and "To Existing Door" for the bare fire doors).
  const doorList = jobDoors(host as never);
  const exitIds = new Set(doorList.filter((door) => door.exitOf).map((door) => door.id));
  const bareDoor = (device: Device): boolean => findBlock(host.stencil, device.blockId)?.figure === "door" && specItems(device.cable).length === 0 && device.cable?.kind !== "tbd" && !deviceTypical(host as never, device);
  const offRiserDoors = new Set(doorList.flatMap((door) => door.members.filter((member) => bareDoor(member) && (door.members.length > 1 || !isWork(member))).map((member) => member.id)));
  // A door its Verkada intercom runs takes no port on an AC12 at another door, so that AC12's branch does not count it
  // (Ringwood C01 and C02 said "serving (3) doors" for two AC12s: blind test 2 round 4, job 07 bug 2).
  const intercomDoorIds = new Set(doorList.filter(isIntercomDoor).flatMap((door) => door.members.map((member) => member.id)));
  if (radioLocks.length > 0) for (const gateway of pairLocks(radioLocks, jobGateways(host as never), host.sections.flatMap((section) => section.sheets) as never).values()) served.set(gateway.id, (served.get(gateway.id) ?? 0) + 1);
  for (const device of host.devices) {
    // A cellular booster and its antennas are their own system (job 169 gap 6): the amplifier is closet gear.
    const cell = cellularKind(host, device);
    const system: RiserSystem | null = cell ? "cellular" : deviceSystem(host, device);
    if (!system || hidden.has(system)) continue;
    // A Device across a point-to-point link (the far radio, a camera landed on a radio) hangs on the closet the link
    // lands in, on a dashed branch with no cable into that closet (Perth Amboy, hub job 151).
    const own = deviceHome(host, device);
    const link = own ? null : acrossLink(host, device);
    const home: DeviceHomeInfo | null = own ?? (link ? { closet: link.closet, reason: "nearest" } : null);
    if (!home) continue;
    // His checklist says which statuses the riser shows (riserStatusesOf; Existing by default, drawn "To Existing").
    // A head end, and an existing hub new locks pair to, stays whatever he ticks: the new work lands on it. A
    // demolished or later-phase head end never draws as closet gear: its panel and closet gear go (device-status.ts).
    if (isOffJob(device) && isHeadEnd(host, device)) continue;
    if (!shownStatus.has(statusOf(device)) && !(isWork(device) && isHeadEnd(host, device)) && !(isExisting(device) && (isHeadEnd(host, device) || served.has(device.id)))) continue;
    const fieldExpander = systemHead(host, device) === "be" && !expanderInCloset(device, home.closet);
    // An AC12 hangs over its door (panel-at-door.ts): it takes its CAT6 home like a camera, so it is a branch out
    // to the doors, not a box in the closet (Adelphi C05 drew 13 gate AC12s inside the Panel Room, job 40 gap 7).
    const atDoor = isHeadEnd(host, device) && panelOffCloset(host, device);
    if ((isHeadEnd(host, device) || cell === "booster") && !fieldExpander && !atDoor) {
      if (cell === "booster") boosters.set(home.closet.id, [...(boosters.get(home.closet.id) ?? []), device]);
      const system = systemHead(host, device);
      const codes = codesText(specItems(device.cable), host.cableTypes);
      // An MR52 subpanel on a controller in another closet talks to it on RS-485 alone: the riser ran a patch panel
      // line with patch cords to it (OWNCS IDF 312, blind test 2 round 5 job 09 bug B1).
      const subOnly = !system && !codes && (() => { const head = subpanelController(host, device); return !!head && rs485OnRiser(host, device, head); })();
      // A panel with no cable typed still runs its own network cable, as its Cable Schedule row says (A1): the run
      // from the patch panel took the closet's most common field code, A7 from four outdoor cameras (blind test set 8,
      // job 04 bug 4).
      const own = codes || subOnly ? "" : ownDataCode(host, device);
      headEnd.set(home.closet.id, [...(headEnd.get(home.closet.id) ?? []), { id: device.id, name: device.name, codes, ...(own ? { patchCode: own } : {}), ...(system ? { system } : {}), ...(subOnly ? { rs485: true as const } : {}) }]);
      // An alarm board whose RS-485 bus comes from a board in another closet: that cable goes on to that closet
      // (Davion: BE-1-01 in the IDF to the panel in IDF 2; the wall layouts and the Cable Schedule had it, the riser none).
      const bus = alarm.get(device.id)?.from;
      const busHome = bus && bus.device.id !== device.id ? deviceHome(host, bus.device)?.closet : undefined;
      if (bus && busHome && busHome.id !== home.closet.id && (bus.panel || expanderInCloset(bus.device, busHome))) {
        const cables = specItems(device.cable).filter((item) => !patched(host.cableTypes.find((type) => type.id === item.cableTypeId)?.code ?? ""));
        if (cables.length > 0) {
          const from = onward.get(home.closet.id) ?? new Map<string, { cables: CableItem[]; deviceIds: string[] }>();
          const entry = from.get(busHome.id) ?? { cables: [], deviceIds: [] };
          from.set(busHome.id, { cables: addCables(entry.cables, cables), deviceIds: [...entry.deviceIds, device.id] });
          onward.set(home.closet.id, from);
        }
      }
      continue;
    }
    // A camera homed to a pole or outdoor enclosure draws beside it, on the enclosure's building and floor:
    // a pole in the lot is its own riser page, not the main building's (UI audit 17).
    const kind = closetsOf(host as never).find((closet) => closet.id === home.closet.id)?.kind;
    const enclosure = kind === "pole" || kind === "outdoor";
    // A site plan that names no building, on a job whose closets all sit in named buildings, makes no
    // "Main Building" of its own: its Devices hang in their closet's building (bughunt 15).
    const sheetBuilding = deviceBuilding(host, device);
    // A site plan shows the grounds, so a Device on it homed to another building's closet (the guard shack's)
    // hangs under that building, not the site plan's (bughunt 21, Left 3).
    const away = !sameBuilding(home.closet.building, sheetBuilding) && onSitePlan(host, device);
    // A Device on the schedules only has no plan, so no building: it hangs in its closet's (Cape May's Welcome
    // Center cameras drew on the Police HQ riser, S27).
    const unplaced = device.placement.kind !== "placed";
    const building = enclosure || away || unplaced || !plan.closets.some((closet) => sameBuilding(closet.building, sheetBuilding)) ? home.closet.building : sheetBuilding;
    const floor = enclosure ? home.closet.buildingFloor : device.buildingFloor;
    addFloor(building, floor);
    // A wireless Device (a wireless clock, a radio lock) runs no cable to the closet: the riser leaves it off, as Schneider's does.
    if (device.cable?.kind === "none") continue;
    // A call switch drawn alone (V39, V40) is cabled to its room speaker, in the room: no run to the closet
    // (blind test set 9 job 02 round 5 bug 1; call-switch-pair.ts).
    if (isLoneCallSwitch(deviceTypical(host as never, device))) continue;
    const from = alarm.get(device.id)?.from;
    if (from && !from.panel && !expanderInCloset(from.device, home.closet)) {
      if (!fieldExpander) continue;
      chained.add(device.id);
    }
    // A POPIT spliced onto the data loop from the one before it runs no cable into the closet: only each loop's first
    // does, as the Cable Schedule lists them (KAL-612 fixes 162 item 1: C01 drew "(42) G1" for 4 loops).
    if (popitLinks?.get(device.id)?.prev) chained.add(device.id);
    // A contact or REX on a reader door rides the door's composite cable: the reader's group counts it (door-parts.ts).
    if (readerDoorOf(host, device) || offRiserDoors.has(device.id)) continue;
    // A door on a controller at the door runs its cables a few feet to it, none to the closet: the controller's
    // branch counts it ("serving (2) doors"), as the Cable Schedule's "to the controller at the door" rows say.
    // Such a door whose new cables all end at its intercom (A40: the door contact's L3 to IN 1) runs nothing to the closet.
    if (intercomDoorIds.has(device.id) && homeRunItems(host, device, specItems(device.cable), false).length === 0) continue;
    const doorPanel = system === "access" && !atDoor ? panelFor(host as unknown as SetScheduleHost, device) : undefined;
    if (doorPanel && doorPanel.id !== device.id && panelOffCloset(host, doorPanel) && !intercomDoorIds.has(device.id)) {
      doorsAt.set(doorPanel.id, [...(doorsAt.get(doorPanel.id) ?? []), device]);
      continue;
    }
    // A floor's antennas, taps and ends of run alike, are one branch off its booster's trunks (riser-cellular.ts).
    const cableKey = system === "cellular" ? "trunk" : cableSpecText(device.cable, host.cableTypes);
    // PIMs and GWEs share a GW tag series but are not the same gateway: each gets its own group and
    // heading (Avon, Nov 9 audit: "To Schlage GWE Gateways" listed two PIM400s).
    const gear = deviceCoverage(host, device);
    const gatewayKey = gear?.role === "gateway" ? gear.product ?? "" : "";
    // A 70 V speaker groups by its zone's loop, not its kind: the zone is one line (paging-design.md 5a).
    const loop = loops.get(device.id);
    // A door on a Sure-Fi link reaches its closet by radio: its own branch, no cable into the closet (KAL-699 gap 6).
    const doorLink = system === "access" && !link ? wirelessLinkOf(device) : "";
    // A NAPCO single-point module rides one BSLC loop with every other module on its cable, whatever it watches: one
    // group, as the engineer's riser draws the "1PT"s on one line "TO ADDITIONAL DEVICES" (Ptarmigan E401 A1). Round 3
    // split one run's G1 between "To Door Contacts" and "To Monitor Points" (blind test set 10 job 04, gap 4).
    const onBslc = popitLinks?.get(device.id)?.bus === "BSLC";
    if (onBslc) bslcGroups.add(device.id);
    const key = [building.toLowerCase(), floor, system, home.closet.id, loop ? `zone:${loop.zone.key}` : system === "cellular" ? "antennas" : onBslc ? "bslc" : device.seriesId, cableKey, gatewayKey + (atDoor ? "at-door" : ""), isWork(device) ? "" : statusOf(device), isVoiceLink(device) ? "voice" : "", exitIds.has(device.id) ? "exit" : "", link ? `link:${link.radio.id}` : doorLink ? `door-link:${doorLink}` : ""].join("|");
    const bucket = buckets.get(key) ?? { building, floor, system, closetId: home.closet.id, devices: [], overrides: 0, ...(link ? { link } : {}), ...(doorLink ? { doorLink } : {}) };
    bucket.devices.push(device);
    if (home.reason === "override") bucket.overrides += 1;
    // A door's cables land on its panel: when the panel hangs in another closet, they go on over the backbone.
    // A classroom station's U5 goes on to its NQ-E7030 bridge with the paging head end (bughunt 18).
    const station = system === "paging" && stationHome && isStationSpeaker(host as never, device as Device) ? stationHome : null;
    // A PIM400-1501 is its own controller on the network: its cable ends in its closet and goes on to no panel.
    const ownController = device.typical?.kind === "ref" && gatewayProductOf(findTypical(host.typicals, device.typical.typicalId)?.wiring)?.ownController === true;
    const landing = system === "access" ? (ownController || atDoor ? null : landingCloset(host, device)) : station;
    if (landing && !link && !doorLink && landing.id !== home.closet.id) {
      const from = onward.get(home.closet.id) ?? new Map<string, { cables: CableItem[]; deviceIds: string[] }>();
      const entry = from.get(landing.id) ?? { cables: [], deviceIds: [] };
      const bound = station ? specItems(device.cable) : panelBound(host, device);
      from.set(landing.id, { cables: addCables(entry.cables, bound), deviceIds: [...entry.deviceIds, device.id] });
      onward.set(home.closet.id, from);
    }
    buckets.set(key, bucket);
  }
  // A closet whose doors take lock power from a supply with no ACP on the plan (an intercom that is its own
  // controller, its strike on the closet's LPS-1) draws that supply, so L4, E1 and E2 land on it, as the Cable
  // Schedule and the wall layout say (Harrington Park, job 54 gap 4: three cables ran into the IDF to nothing).
  for (const [closetId, supplies] of lockSupplies(host, new Set(headEnd.keys()))) headEnd.set(closetId, [...(headEnd.get(closetId) ?? []), ...supplies]);
  // Expanders Plot adds as a DSC or Bosch panel's zones fill hang in the closet their first zone's cable runs to, as the
  // wall layout and the Cable Schedule have them: the riser drew neither BE-1-01 nor BE-2-01 and sent IDF-2's zones "To
  // BP-1-01 (IDF-1)", though the schedules land them on BE-2-01 in IDF-2 (blind test set 8 job 03 bug 2; SE-705A, the
  // real set, puts zone expanders in the closets). One in another closet than its panel runs its bus (D3) on to it.
  // Only the first module in a closet runs its bus on to the panel's closet; the next ones chain from it inside the
  // closet, as the Cable Schedule lists them (alarm-module-runs.ts). C01 printed "(5) D3 on to MDF" where the schedule
  // pulls one run (blind test set 9 job 03 round 3, KAL-612 fixes 151 item 3).
  const busFrom = new Set<string>();
  if (!hidden.has("intrusion")) for (const one of alarmPlan.added) {
    if (!one.closet || !plan.closets.some((closet) => closet.id === one.closet)) continue;
    headEnd.set(one.closet, [...(headEnd.get(one.closet) ?? []), { id: one.device.id, name: one.device.name, codes: "", system: "be" }]);
    const head = (host.devices as readonly Device[]).find((device) => device.name === one.panel);
    const panelHome = head ? deviceHome(host, head)?.closet : undefined;
    const bus = addedBusType(host, one.device);
    if (!panelHome || panelHome.id === one.closet || !bus || busFrom.has(`${one.panel}\u0000${one.closet}`)) continue;
    busFrom.add(`${one.panel}\u0000${one.closet}`);
    const from = onward.get(one.closet) ?? new Map<string, { cables: CableItem[]; deviceIds: string[] }>();
    const entry = from.get(panelHome.id) ?? { cables: [], deviceIds: [] };
    from.set(panelHome.id, { cables: addCables(entry.cables, [{ cableTypeId: bus.id, count: 1 }]), deviceIds: entry.deviceIds });
    onward.set(one.closet, from);
  }
  // The B299s a Bosch panel's POPITs land on beside it, and the supplies the power check buys for it, hang in the panel's
  // closet with it, as the wall layout has them: C01 drew the panel and its B208s only (blind test set 10 job 04 gap 9;
  // KAL-612 fixes 162 item 7). They sit in the column under the panel; their bus and power stay inside the closet.
  if (!hidden.has("intrusion")) for (const box of panelSideBoxes(host as unknown as WallFieldHost)) {
    const closetId = [...headEnd].find(([, heads]) => heads.some((head) => head.id === box.panelId))?.[0];
    if (closetId) headEnd.set(closetId, [...headEnd.get(closetId)!, { id: box.key, name: box.tag, codes: "", system: "be" }]);
  }
  // A door's security relay in the closet (A39's ACC-IOX-RELAY) takes its G1 and L4, as the wall layout hangs it: C01
  // showed them leaving the IDF with nothing to land on (blind test 2 round 2, gap 1).
  for (const [closetId, relays] of securityRelays(host)) headEnd.set(closetId, [...(headEnd.get(closetId) ?? []), ...relays]);
  // A far radio that cameras ride is drawn once, on their branch: "To Camera C-1-15; over Wireless Link PTP-1-03 to
  // PTP-1-01" already names it, and its own "To Point-to-point radio PTP-1-03; Wireless Link" branch drew the one link
  // twice (blind test set 9 job 04 round 3). The radio stays in the riding branch's Devices.
  const ridersOf = new Map<string, string[]>();
  for (const [key, bucket] of buckets) {
    const link = bucket.link;
    if (!link || !bucket.devices.every((device) => device.id === link.radio.id)) continue;
    const riding = [...buckets.entries()].find(([other, one]) => other !== key && one.closetId === bucket.closetId && one.link?.radio.id === link.radio.id && one.devices.some((device) => device.id !== link.radio.id));
    if (!riding) continue;
    ridersOf.set(riding[0], [...(ridersOf.get(riding[0]) ?? []), ...bucket.devices.map((device) => device.id)]);
    buckets.delete(key);
  }
  const groups: RiserGroup[] = [...buckets.entries()].map(([key, bucket]) => {
    const loop = loops.get(bucket.devices[0]!.id);
    // On a 70 V loop one Device runs to the closet and every other one is fed from the one before it. A zone that
    // spans floors or closets brings one line into each: the first of its Devices there, in the loop's order.
    const lead = loop ? bucket.devices.reduce((best, device) => (loops.get(device.id)!.at < loops.get(best.id)!.at ? device : best)) : undefined;
    const homeRun = (device: Device) => !lead || device.id === lead.id;
    // A9's contact and REX end on the intercom at the door, not in the closet (bughunt 17).
    // A hub past the first takes its 12 VDC from its own supply where it hangs (M18's E2): no run of it to the closet.
    // A controller at its door with no cable typed still runs its network drop to the switch, as its Cable Schedule
    // row says: C01 printed "Cable not set" for five A1 runs G02 listed (KAL-973).
    const typedItems = (device: Device): readonly CableItem[] =>
      !device.cable && isHeadEnd(host, device) && isWork(device) && panelOffCloset(host, device) ? ownDataItems(host, device) : specItems(device.cable);
    const homeItems = (device: Device): CableItem[] => {
      const local = ownSupplyCodes(host as never, device);
      const items = homeRunItems(host, device, typedItems(device), exitIds.has(device.id));
      return local.size ? items.filter((item) => !local.has((findCableType(host.cableTypes, item.cableTypeId)?.code ?? "").toUpperCase())) : items;
    };
    const cables = bucket.devices.reduce<CableItem[]>((sum, device) => (chained.has(device.id) || !homeRun(device) ? sum : addCables(sum, homeItems(device))), []);
    const kind = bucket.devices[0]!.cable?.kind;
    const notWork = !isWork(bucket.devices[0]!);
    // Analog phone links ride their own branch to the 66 block, named as such (Mt Vernon gap 7).
    const voice = isVoiceLink(bucket.devices[0]!);
    const n = bucket.devices.length;
    const named = voice ? `To ${n === 1 ? "Phone Link" : "Phone Links"} (Typ. of ${n}):` : panelOffCloset(host, bucket.devices[0]!) && isHeadEnd(host, bucket.devices[0]!) ? `To ${n === 1 ? "Door Controller" : "Door Controllers"} (Typ. of ${n}):` : groupHead(host, bucket.devices);
    const mixed = bslcGroups.has(bucket.devices[0]!.id) ? bySeries(bucket.devices) : [];
    const head = mixed.length > 1 ? bslcHead(host, mixed) : loop ? zoneHead(loop.zone, bucket.devices) : isWork(bucket.devices[0]!) ? named : named.replace(/^To /, `To ${NOT_WORK_WORD[statusOf(bucket.devices[0]!)] ?? "Existing"} `);
    // A zone mixes kinds (horns, speakers, volume controls): each kind's tags run on their own, "HRN-1-01 thru HRN-1-13, SPK-1-01".
    const locks = bucket.devices.reduce((sum, device) => sum + (served.get(device.id) ?? 0), 0);
    const serving = locks > 0 ? `; serving (${locks}) wireless lock${locks === 1 ? "" : "s"}` : "";
    const listed = loop || mixed.length > 1 ? bySeries(bucket.devices).map(tagRange).join(", ") : tagRange(bucket.devices);
    const doors = bucket.devices.flatMap((device) => doorsAt.get(device.id) ?? []);
    const atDoors = doors.length > 0 ? `; serving (${doors.length}) door${doors.length === 1 ? "" : "s"}` : "";
    // A panel in a room (C125) stands apart from its doors, so the riser draws them off it; an AC12 over its door is its door.
    const branches = doors.length > 0 && bucket.devices.every((device) => panelOutsideCloset(host, device)) ? doorBranchesOf(host, doors) : [];
    // The far radio says which link it is; a camera on a radio says which link it rides.
    const over = bucket.link ? `; ${bucket.link.radio.id === bucket.devices[0]!.id ? "" : "over "}${linkWords(bucket.link)}` : bucket.doorLink ? `; over ${linkWordsOf(bucket.doorLink)}` : "";
    // Alarm points name the burglary areas they arm with, as the engineer's riser lists AREA 1A to 2D (KAL-612 fixes 155;
    // blind test set 9 job 03, answer E401 p12). Only when a point has one typed.
    const areas = bucket.system === "intrusion" ? alarmAreaWords(bucket.devices) : "";
    const tags = `${listed}${serving}${atDoors}${over}${areas ? `; ${areas}` : ""}`;
    // An exit reader's tick names its reader cable alone: the door's lock, contact and REX cables are its door's. The tick
    // names the cables on the branch, as the home run's count does: a leg that starts in the door's junction box (B5's D1
    // and E1, to the push button and maglock) runs at the door, not on the branch (blind test 01 round 4, bug 4).
    const first = bucket.devices[0]!;
    const one = bucket.link || bucket.doorLink ? [] : homeRunItems(host, first, typedItems(first), exitIds.has(first.id));
    if (bucket.link || bucket.doorLink) {
      return { key, building: bucket.building, floor: bucket.floor, system: bucket.system, side: bucket.system === "access" ? "right" : "left", closetId: bucket.closetId, deviceIds: [...bucket.devices.map((device) => device.id), ...(ridersOf.get(key) ?? [])], label: `${head} ${tags}`, head, tags, codeText: LINK_WORDS, missing: false, cables: [], cableText: LINK_WORDS, overrides: bucket.overrides, wireless: true } satisfies RiserGroup;
    }
    // An intercom that is its own door controller runs only its CAT 6 home, to the closet's switch: the riser draws it off
    // the network side, not off the ACP (blind test set 4 job 01, gap 8: C01 drew the TD53's A1 as a branch of ACP-1-01;
    // EDC's design p.1: "IDF / PA Headend Rack -> Cable to Network Switch").
    // Its lock supply's runs (E1, E2, L4) land on the supply, so in a closet with an ACP it still draws off the network
    // side, those runs forking to the supply as a 24 VDC horn's do (blind test set 4 job 02, bug 4: C01 drew a TD53's
    // A1, E1, E2 and L4 leaving ACP-1-01). A closet whose supply is its only head end draws it as a box, as before.
    const supplyBox = (headEnd.get(bucket.closetId) ?? []).some((head) => head.id.startsWith("lock-supply:"));
    const codeOf = (item: CableItem) => findCableType(host.cableTypes, item.cableTypeId)?.code ?? "";
    const offSwitchOk = (device: Device) => {
      const toSupply = new Set(supplyBound(host, device).map((item) => item.cableTypeId));
      return homeItems(device).every((item) => patched(codeOf(item)) || toSupply.has(item.cableTypeId));
    };
    const onSwitch = bucket.system === "access" && cables.length > 0 && bucket.devices.every((device) => intercomDoorIds.has(device.id))
      && (cables.every((item) => patched(codeOf(item))) || (!supplyBox && cables.some((item) => patched(codeOf(item))) && bucket.devices.every(offSwitchOk)));
    return {
      key,
      building: bucket.building,
      floor: bucket.floor,
      system: bucket.system,
      side: (bucket.system === "access" && !onSwitch) || (bucket.system === "intrusion" && bucket.devices.every((device) => onAccessPanel(host, device))) ? "right" : "left",
      closetId: bucket.closetId,
      deviceIds: bucket.devices.map((device) => device.id),
      label: `${head} ${tags}`,
      head,
      tags,
      // An existing Device with no cable typed is the owner's run, already there: it says so, not "Cable not set" (job 151 gap 3).
      codeText: one.length > 0 ? `${codesText(one, host.cableTypes)} (${loop ? "Loop" : "Typ."}${one.every((item) => findCableType(host.cableTypes, item.cableTypeId)?.existing === true) ? ", existing" : ""})` : notWork ? "Existing" : missingCableText(kind),
      missing: one.length === 0 && kind !== "none" && kind !== "tbd" && !notWork,
      cables,
      // Cable every Device here reuses says so, so the riser draws it as existing, not new (KAL-693, Lopatcong MS gym door).
      cableText: cables.length > 0 ? `${cableCountText(cables, host.cableTypes)}${cables.every((item) => findCableType(host.cableTypes, item.cableTypeId)?.existing === true) ? ", existing" : ""}` : notWork ? "Existing" : missingCableText(kind),
      overrides: bucket.overrides,
      ...(branches.length > 0 ? { doorBranches: branches } : {}),
    };
  });
  // A booster's antennas: each floor's branch carries the legs its trunks take, not a cable per antenna (job 169 gap 6).
  if (boosters.size > 0 || groups.some((group) => group.system === "cellular")) groups.splice(0, groups.length, ...cellularBranches(host, groups, boosters, plan.closets));
  // Its donor antennas, once placed on the roof plan, hang on the Roof level of the head end's closet (KAL-709).
  if (!hidden.has("cellular")) for (const group of donorBranches(host, boosters, plan.closets)) {
    addFloor(group.building, group.floor);
    groups.push(group);
  }
  // A zone an amplifier lists by name with no new speaker runs on the school's existing 70 V wiring: a branch for
  // it from the amp's closet, so the riser shows every zone (New Hanover and Linwood, hub jobs 107 gap 2, 112 gap 3).
  const zoneOrder = new Map<string, string>();
  if (!hidden.has("paging")) {
    const fed = pagingZones(host as never);
    for (const amp of host.devices as readonly Device[]) {
      if (!isWork(amp) || !isAmplifier(host as never, amp)) continue;
      const home = deviceHome(host, amp);
      if (!home) continue;
      ampZones(amp).forEach((name, at) => {
        const channel = at + 1;
        if (/^\d+$/.test(name.trim()) || fed.some((z) => z.amp?.device.id === amp.id && z.amp.channel === channel)) return;
        addFloor(home.closet.building, home.closet.buildingFloor);
        const head = `To Zone ${name}, ${amp.name} Ch ${channel}:`;
        // Listed by amp and channel, not zone name A to Z (Rumson, hub job 145 gap 2).
        zoneOrder.set(`existing-zone:${amp.id}:${channel}`, `To Zone ${amp.name} Ch ${String(channel).padStart(3, "0")}`);
        groups.push({ key: `existing-zone:${amp.id}:${channel}`, building: home.closet.building, floor: home.closet.buildingFloor, system: "paging", side: "left", closetId: home.closet.id, deviceIds: [], label: `${head} existing wiring`, head, tags: "existing wiring", codeText: "Existing 70 V", missing: false, cables: [], cableText: "Existing 70 V", overrides: 0 });
      });
    }
  }
  const order = (group: RiserGroup) => zoneOrder.get(group.key) ?? group.label;
  groups.sort((a, b) => a.floor - b.floor || a.side.localeCompare(b.side) || order(a).localeCompare(order(b), undefined, { numeric: true }));
  const feeds = zoneFeeds(host);
  const feeders = new Set([...feeds.values()].map((device) => device.id));
  const headHome = new Map([...headEnd].flatMap(([closetId, list]) => list.map((head) => [head.id, closetId] as const)));
  const boosterIds = new Set([...boosters.values()].flat().map((device) => device.id));
  const closets = plan.closets.map((closet): RiserClosetInfo => {
    const mine = groups.filter((group) => group.closetId === closet.id);
    const sum = (side: RiserSide): CableItem[] => mine.filter((group) => group.side === side).reduce<CableItem[]>((all, group) => addCables(all, group.cables), []);
    // 24 VDC horns on a relay (Covenant House's gate horns, hub job 70) ride U1 to the lock power supply's output, not to an AMP.
    const dcDevice = (id: string) => { const d = (host.devices as readonly Device[]).find((x) => x.id === id); return !!d && d.typical?.kind === "ref" && isDcSignalTypical(findTypical(host.typicals, d.typical.typicalId)); };
    const dcGroups = mine.filter((group) => group.deviceIds.length > 0 && group.deviceIds.every(dcDevice));
    const dcCables = dcGroups.reduce<CableItem[]>((all, group) => addCables(all, group.cables), []);
    // An intercom that is its own controller drawn off the network side: its lock supply's runs fork to the supply.
    const supplyIds = (group: RiserGroup) => group.system !== "access" || group.side !== "left" || group.deviceIds.length === 0 || !group.deviceIds.every((id) => intercomDoorIds.has(id)) ? new Set<string>()
      : new Set(group.deviceIds.flatMap((id) => { const d = (host.devices as readonly Device[]).find((x) => x.id === id); return d ? supplyBound(host, d).map((item) => item.cableTypeId) : []; }));
    const supplyCables = mine.reduce<CableItem[]>((all, group) => { const ids = supplyIds(group); return addCables(all, group.cables.filter((item) => ids.has(item.cableTypeId))); }, []);
    const left = mine.filter((group) => group.side === "left" && !dcGroups.includes(group)).reduce<CableItem[]>((all, group) => { const ids = supplyIds(group); return addCables(all, group.cables.filter((item) => !ids.has(item.cableTypeId))); }, []);
    const heads = headEnd.get(closet.id) ?? [];
    // The AMP on the plan that feeds this closet's speakers, when it sits in another closet (bughunt 2, finding 13).
    const fedBy = mine.filter((group) => group.system === "paging").flatMap((group) => group.deviceIds).map((id) => feeds.get(id)).find((amp) => !!amp && headHome.get(amp.id) !== closet.id);
    const ampAway = fedBy ? { name: fedBy.name, closet: plan.closets.find((c) => c.id === headHome.get(fedBy.id)) } : undefined;
    const codes = left.map((item) => ({ code: findCableType(host.cableTypes, item.cableTypeId)?.code ?? "", count: item.count })).filter((x) => x.code);
    // Classroom stations (U5) ride to their NQ-E7030 bridges with the paging head end (bughunt 18).
    const bridgeHome = stationBridgeHome(host, headHome, plan.closets);
    // A head end that feeds zones itself (V17 with a Zone field) is the speakers' amplifier box, as an AMP is (bughunt 19).
    const ampHeads = heads.map((head) => (head.system === "pa" && feeders.has(head.id) ? { ...head, system: "amp" as const } : head));
    const dcCodes = dcCables.map((item) => ({ code: findCableType(host.cableTypes, item.cableTypeId)?.code ?? "", count: item.count })).filter((x) => x.code && !patched(x.code));
    const dcRun: DirectRun[] = dcCodes.length ? [{ code: dcCodes.map((x) => `(${x.count}) ${x.code}`).join(", "), lines: ["Lock Power", "Supply (24 VDC)"], here: true }] : [];
    const supplyCodes = supplyCables.map((item) => ({ code: findCableType(host.cableTypes, item.cableTypeId)?.code ?? "", count: item.count })).filter((x) => x.code);
    // The panel's own doors whose locks run on that supply land there too: their lock legs leave the right trunk for it, as
    // the Cable Schedule's LU rows end on its outputs (blind test set 4 job 02 round 3, bug 4: C01 drew only the intercom's L).
    const fromRight = supplyCodes.length ? readerSupplyCodes(host, mine.filter((group) => group.side === "right" && group.system === "access")) : "";
    if (supplyCodes.length) dcRun.push({ code: supplyCodes.map((x) => `(${x.count}) ${x.code}`).join(", "), lines: ["Lock Power", "Supply"], here: true, ...(fromRight ? { fromRight } : {}) });
    // The booster's legs land on the amplifier, not the patch panel (job 169 gap 6).
    const cellRun = boosterRun(host, heads, boosterIds, left);
    const lens = lensHead(host, closet.building);
    const direct = withExistingZones([...directRuns(codes, closet, lens, plan.closets, ampHeads, ampAway, bridgeHome), ...dcRun, ...intrusionRuns(mine, heads, headEnd, plan.closets, host.cableTypes), ...(cellRun ? [cellRun] : [])], mine, heads);
    const drawn = new Set(direct.flatMap((run) => run.heads ?? []));
    const rack = rackSwitch(host, closet, heads);
    if (rack) drawn.add(rack.head.id);
    // His layouts tied to this closet: their panels join the head-end column, their racks and boxes the stack.
    const hand = handRiserGear(host as Parameters<typeof handRiserGear>[0], closet.id);
    const shown = heads.filter((head) => !drawn.has(head.id));
    const handGear: { id: string; name: string; role?: GearRole; of?: string; system?: "be" }[] = [...hand.panels, ...typedGearHeads(host, closet.id)];
    const handHeads = handGear.filter((panel) => !shown.some((head) => head.name.toLowerCase() === panel.name.toLowerCase())).map((panel): HeadEnd & { role?: GearRole; of?: string } => ({ id: panel.id, name: panel.name, codes: "", ...(panel.role ? { role: panel.role } : {}), ...(panel.of ? { of: panel.of } : {}), ...(panel.system ? { system: panel.system, alone: true as const } : {}) }));
    const patchedRight = mine.filter((group) => group.side === "right").reduce<CableItem[]>((all, group) => addCables(all, group.deviceIds.flatMap((id) => switchBound(host, id))), []);
    const codeAt = (id: string) => findCableType(host.cableTypes, id)?.code ?? "";
    const fed = addCables(direct.length ? left.filter((item) => patched(codeAt(item.cableTypeId))) : [...left], patchedRight);
    const feedCodes = fed.map((item) => `(${item.count}) ${codeAt(item.cableTypeId) || "?"}`);
    const rightCodes = sum("right").map((item) => `(${item.count}) ${codeAt(item.cableTypeId) || "?"}`);
    // A closet that holds a booster and nothing on the network draws no patch panel or switch: Plot's own
    // "PP (C6)" and "SW (By Others)" go, words he typed stay (job 169 gap 6).
    // A new closet is written with Plot's words, so they read as Plot's: any other words are his.
    const plotWords = closet.contents.join("|").toLowerCase() === DEFAULT_CLOSET_CONTENTS.join("|").toLowerCase();
    const boosterOnly = !!cellRun && plotWords && fed.length === 0 && shown.length === 0 && handHeads.length === 0 && !hand.stack.length && !onward.has(closet.id);
    if (boosterOnly) return { closet: { ...closet, contents: [] }, main: isMainOf(closet), headEnd: [], bundles: { left, right: sum("right") }, direct, ...(rightCodes.length > 1 ? { rightCodes } : {}) };
    // A room that holds only panels buys no rack, so no patch panel (wall-fields/rack-fill.ts): each panel's own drop
    // joins the building network. The riser drew "PP (C6)" and patch cords in every Trove closet (KAL-699 gap 17).
    const panelOnly = plotWords && !rack && fed.length === 0 && !hand.stack.length && !newBackboneAt(closet.id) && rackPick(closet.id) === "auto";
    // Plot's own "PP (C6)" names the panel's cable: a panel every copper drop of which is CAT 6A says "PP (C6A)"
    // (Trenton McKnight, job 172 gap 9: C01 printed C6 beside each CAT6A panel). Words he typed stay.
    const copper = fed.map((item) => findCableType(host.cableTypes, item.cableTypeId)?.application ?? "").filter((app) => /\bCAT\s?\d/i.test(app));
    const cat6a = plotWords && copper.length > 0 && copper.every((app) => /\bCAT\s?6A\b/i.test(app));
    const panelWords = cat6a ? { ...closet, contents: closet.contents.map((item) => (/^\s*PP\s*\(C6\)\s*$/i.test(item) ? "PP (C6A)" : item)) } : closet;
    // A closet that only ends a new fiber backbone (no drops of its own, no head end) holds the fiber enclosure Plot
    // buys, not a CAT 6 patch panel: Plot's "PP (C6)" reads "FE (N1)", and no "Patch Cords" (Linde Keasbey, blind test
    // set 5 job 03: C01 drew PP, C6 and Patch Cords in two fiber-only closets).
    const fiberCodes = plotWords && fed.length === 0 && shown.length === 0 && handHeads.length === 0 && !hand.stack.length ? newFiberCodesAt(closet.id) : [];
    const fiberWords = fiberCodes.length ? { ...closet, contents: closet.contents.map((item) => (PATCH_PANEL_ENTRY.test(item) ? `FE (${fiberCodes.join(", ")})` : item)) } : null;
    // A closet that holds only alarm boards and points (B208s, B299s, zone expanders) puts nothing on the network: Plot's
    // own "SW (By Others)" and "PP (C6)" go, words he typed or a closet card choice stay (KAL-612 fixes 155; blind test set
    // 9 job 03: C01 drew "SW (by others)" in IDF 1 and IDF 2, where every cable lands on an alarm module).
    const alarmOnly = plotWords && !left.some((item) => patched(codeAt(item.cableTypeId))) && patchedRight.length === 0 && mine.length > 0 && mine.every((group) => group.system === "intrusion") && !hand.stack.length && handHeads.every((head) => head.system === "be")
      && heads.every((head) => !patched(head.patchCode ?? "") && !head.codes.split(/[,\s]+/).some((code) => patched(code.replace(/^\(\d+\)/, ""))))
      && !newBackboneAt(closet.id) && !closetSettingOf(host as never, closet.id)?.network;
    const kept = alarmOnly ? { ...closet, contents: closet.contents.filter((item) => !PATCH_PANEL_ENTRY.test(item) && !SWITCH_ENTRY.test(item)) }
      : fiberWords ?? (panelOnly ? { ...closet, contents: closet.contents.filter((item) => !PATCH_PANEL_ENTRY.test(item)) } : panelWords);
    return { closet: rack?.closet ?? kept, main: isMainOf(closet), headEnd: linkGear([...shown, ...handHeads], host.cableTypes), bundles: { left, right: sum("right") }, ...(direct.length ? { direct } : {}), ...(hand.stack.length ? { hand: hand.stack } : {}), ...onwardOf(closet.id), ...(patchedRight.length ? { patchedRight } : {}), ...(feedCodes.length ? { feedCodes } : {}), ...(rightCodes.length > 1 ? { rightCodes } : {}) };
  });
  function newBackboneAt(closetId: string): boolean {
    return plan.backbones.some((one) => (one.fromClosetId === closetId || one.toClosetId === closetId) && one.cables.length > 0 && !one.existing && !one.wireless);
  }
  /** The fiber codes of the new backbones that end in this closet, when it ends no copper one. */
  function newFiberCodesAt(closetId: string): string[] {
    const codes = plan.backbones
      .filter((one) => (one.fromClosetId === closetId || one.toClosetId === closetId) && !one.existing && !one.wireless)
      .flatMap((one) => one.cables.filter((item) => item.count > 0).map((item) => findCableType(host.cableTypes, item.cableTypeId)));
    if (codes.length === 0 || codes.some((type) => !isFiberType(type))) return [];
    return [...new Set(codes.map((type) => type!.code))];
  }
  function rackPick(closetId: string): string {
    const pick = closetChoicesOf(host as never).find((one) => one.key === closetId)?.rack ?? "auto";
    return pick === "none" ? "auto" : pick;
  }
  function onwardOf(closetId: string): { onward?: Onward[] } {
    const list = [...(onward.get(closetId) ?? new Map()).entries()].flatMap(([id, entry]): Onward[] => {
      const closet = plan.closets.find((item) => item.id === id);
      return closet ? [{ closet, cables: entry.cables, deviceIds: entry.deviceIds }] : [];
    });
    return list.length ? { onward: list } : {};
  }
  const planSheets = ((host as { sections?: readonly { readonly sheets: readonly { readonly id: string; readonly kind: string; readonly building?: string }[] }[] }).sections ?? [])
    .flatMap((section) => section.sheets)
    .filter((sheet) => /^B\d+$/.test(sheet.id));
  const buildings = [...floorsOf.entries()]
    .map(([name, floors]): RiserBuilding => {
      // A mezzanine and the roof draw only where they have something (bughunt 23); the plain floors fill between.
      const plain = [...floors].filter(isPlainFloor);
      const named = [...floors].filter((floor) => !isPlainFloor(floor));
      const low = plain.length ? Math.min(...plain) : 1;
      const high = plain.length ? Math.max(...plain) : 1;
      // Empty floors between are still drawn (Columbia's 5th floor).
      // There is no floor 0: P1 sits right under the 1st floor (bughunt 18).
      const filled = plain.length ? Array.from({ length: high - low + 1 }, (_, index) => high - index).filter((floor) => floor !== 0) : [];
      return { name, floors: [...filled, ...named].sort((a, b) => b - a) };
    })
    // In the floor plans' order, as a Schneider set runs C01.. alongside B01.. (Englewood: C02..C07 ran by
    // closet list, not B01..B06; shared gap S25-13). A building with no plan of its own follows, main first.
    .sort((a, b) => planOrder(a.name) - planOrder(b.name) || Number(hasMain(b.name)) - Number(hasMain(a.name)) || a.name.localeCompare(b.name));
  function planOrder(name: string): number {
    // A plan that names no building is the main one ("Main Building"), as deviceBuilding reads it.
    const at = planSheets.findIndex((sheet) => sameBuilding(sheet.building ?? "", name));
    return at < 0 ? Number.MAX_SAFE_INTEGER : at;
  }
  function hasMain(name: string): boolean {
    return plan.closets.some((closet) => closet.id === plan.mainId && sameBuilding(closet.building, name));
  }
  const named = planFloorNames(planSheets as unknown as { name: string; building?: string; buildingFloor: number }[]);
  // Mic and line inputs with no paging station make a sound system, not a paging one (Elizabeth gym, gap 4).
  const working = (host.devices as readonly Device[]).filter((device) => !isOffJob(device));
  const sound = working.some((device) => MIC_INPUT.test(`${device.name} ${device.description ?? ""} ${deviceField(device, "model")}`)) && !working.some((device) => isStationSpeaker(host, device));
  const cellular = cellularGroups(host, plan, hidden, buildings);
  const mediaChains = (host.devices as readonly Device[]).flatMap((device) => {
    const system = deviceSystem(host, device);
    if (!shownStatus.has(statusOf(device)) || (system && hidden.has(system))) return [];
    const legs = mediaChainLegs(deviceTypical(host, device)?.wiring);
    return legs.length ? [{ deviceId: device.id, tag: device.name, legs }] : [];
  });
  return { buildings, closets, groups, ...(mediaChains.length ? { mediaChains } : {}), backbones: [...plan.backbones, ...wirelessLinks(host, plan), ...(hidden.has("access") ? [] : rs485Links(host, plan))], ...(cellular.length ? { cellular } : {}), hidden: [...hidden], ...(Object.keys(named).length ? { floorNames: named } : {}), ...(sound ? { sound: true } : {}), ...(sitesSeparate(host as SiteHost) ? { separateSites: true as const } : {}) };
}

/**
 * Each looped 70 V Device (a speaker, horn or strobe on a zone an amplifier channel feeds) and its zone, with
 * its place on the line (zoneLine). IP speakers and classroom
 * stations run their own cables, so they keep the per-kind groups (Saddle River, Specialty Steel, Kent; Nov 9
 * audit: C01 drew "(97) U1" home runs while the Cable Schedule looped each zone).
 */
function zoneLoops(host: RiserHost): Map<string, { zone: Zone; at: number }> {
  const out = new Map<string, { zone: Zone; at: number }>();
  if (!(host.devices as readonly Device[]).some((device) => deviceSystem(host, device) === "paging")) return out;
  for (const zone of pagingZones(host as never)) {
    if (!zone.amp) continue;
    zoneLine(zone).forEach((device, index) => out.set(device.id, { zone, at: index }));
  }
  return out;
}

/** "To Zone 1 Halls, AMP-1-01 Ch 1 (13 Speakers, 391 W):": one zone's line, with its channel and load. */
function zoneHead(zone: Zone, devices: readonly Device[]): string {
  const here = zone.speakers.filter((s) => devices.some((d) => d.id === s.device.id));
  const speakers = here.filter((s) => !s.onLine).length;
  const watts = here.reduce((sum, s) => sum + s.watts, 0);
  const count = [`${speakers} Speaker${speakers === 1 ? "" : "s"}`, ...(watts > 0 ? [`${fmt(watts)} W`] : [])].join(", ");
  const name = [zone.number, zone.name].filter(Boolean).join(" ");
  return `To Zone ${name}, ${zone.amp!.device.name} Ch ${zone.amp!.channel} (${count}):`;
}

/**
 * The door cables that go on to the panel: an intercom door's network cable lands on its own closet's
 * switch, and its contact and REX land on the intercom at the door, so only its lock and relay cables
 * ride the backbone (bughunt 16). A code the Typical's wiring does not name (a composite "L") goes on.
 */
export function panelBound(host: RiserHost, device: Device): readonly CableItem[] {
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  const cables = typical?.wiring?.cables ?? [];
  return specItems(device.cable).filter((item) => {
    const code = findCableType(host.cableTypes, item.cableTypeId)?.code.toUpperCase() ?? "";
    const named = cables.filter((cable) => cable.code.toUpperCase() === code);
    return named.length === 0 || named.some((cable) => /panel|board|controller|lock power|power supply/i.test(cable.home ?? ""));
  });
}

/**
 * The lock legs of a panel's doors that land on a lock supply output (Landing.lockOutput), counted by code: "(2) L4". A
 * door on the panel takes its reader, contact and REX legs to the board and its lock leg to the supply.
 */
function readerSupplyCodes(host: RiserHost, groups: readonly RiserGroup[]): string {
  const ids = new Set(groups.flatMap((group) => group.deviceIds));
  if (ids.size === 0) return "";
  const counts = new Map<string, number>();
  for (const landing of panelJob(host as unknown as PanelHost).builds.flatMap((build) => build.landings)) {
    const spec = landing.door.wiring;
    if (!landing.lockOutput || !spec || !landing.door.members.some((member) => ids.has(member.id))) continue;
    const code = spec.cables.find((cable) => isLockCable(spec, cable))?.code;
    if (code) counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  return [...counts].map(([code, count]) => `(${count}) ${code}`).join(", ");
}

/** A door's cables whose Typical homes them on a lock power supply (an intercom door's E1, E2 and L4). */
export function supplyBound(host: RiserHost, device: Device): readonly CableItem[] {
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  const cables = typical?.wiring?.cables ?? [];
  const toSupply = (code: string) => { const named = cables.filter((cable) => cable.code.toUpperCase() === code); return named.length > 0 && named.every((cable) => /lock power|power supply/i.test(cable.home ?? "")); };
  const atDoor = (code: string) => { const named = cables.filter((cable) => cable.code.toUpperCase() === code); return named.length > 0 && named.every((cable) => /^\s*(to\s+)?(video\s+)?intercom\b/i.test(cable.home ?? "")); };
  return specItems(device.cable).filter((item) => {
    const type = findCableType(host.cableTypes, item.cableTypeId);
    const code = type?.code.toUpperCase() ?? "";
    if (toSupply(code)) return true;
    // A composite (A45's L) whose legs land on the supply or on the intercom at the door: one home run to the supply.
    const legs = (type?.description ?? "").split(/\s*,\s*/).filter(Boolean).map((leg) => leg.toUpperCase());
    return legs.length > 1 && legs.every((leg) => /^[A-Z]{1,2}\d{1,2}$/.test(leg)) && legs.every((leg) => toSupply(leg) || atDoor(leg)) && legs.some(toSupply);
  });
}

/** A door-side Device's data cables that are not its panel's: they land on its own closet's switch (an intercom's A1). */
function switchBound(host: RiserHost, deviceId: string): CableItem[] {
  const device = (host.devices as readonly Device[]).find((item) => item.id === deviceId);
  if (!device) return [];
  // A controller at its door takes its own CAT6 home to the switch: none of its cables land on a panel.
  const panel = new Set(isHeadEnd(host, device) && panelOffCloset(host, device) ? [] : panelBound(host, device).map((item) => item.cableTypeId));
  return homeBound(host, device, specItems(device.cable)).filter((item) => !panel.has(item.cableTypeId) && patched(findCableType(host.cableTypes, item.cableTypeId)?.code ?? ""));
}

/**
 * Door cables that come in over the backbone to land on a panel in this closet, by the closet they
 * come from: the riser's "on to MDF" seen from the MDF's side. G02's Incoming Cables lists them
 * (bughunt 17), whether or not the riser shows access control.
 */
export function arrivingOver(host: RiserHost, closetId: string): { from: Closet; cables: readonly CableItem[] }[] {
  const plan = closetPlanOf(host);
  const out = new Map<string, CableItem[]>();
  for (const device of host.devices) {
    if (deviceSystem(host, device) !== "access" || isHeadEnd(host, device) || !isWork(device) || device.cable?.kind === "none" || readerDoorOf(host, device)) continue;
    const home = deviceHome(host, device);
    if (!home || home.closet.id === closetId) continue;
    const landing = landingCloset(host, device);
    if (landing?.id !== closetId) continue;
    out.set(home.closet.id, addCables(out.get(home.closet.id) ?? [], panelBound(host, device)));
  }
  return [...out].flatMap(([id, cables]) => {
    const from = plan.closets.find((closet) => closet.id === id);
    return from && cables.length > 0 ? [{ from, cables }] : [];
  });
}

/** The closet a door Device's cables land in: its panel's, when the panel's equipment record names one. */
export function landingCloset(host: RiserHost, device: Device): Closet | null {
  const schedules = host as unknown as SetScheduleHost;
  const panel = panelFor(schedules, device);
  const found = panel ? panelClosetOf(schedules, panel) : null;
  return found ? closetPlanOf(host).closets.find((closet) => closet.id === found.id) ?? null : null;
}

/**
 * The LENS head end a closet's strobes land on, and the Closet it is homed to, if any: the one homed in that closet's
 * Building first. Two schools each with their own head end read the first school's: Orange's riser printed "To LENS-2"
 * beside its own LENS-3 (Amity, blind test round 3 gap 4).
 */
function lensHead(host: RiserHost, building?: string): { name: string; closetId: string | null } {
  const isLensHead = (d: Device): boolean => d.blockId === "block-lens-ip" || d.blockId === "block-lens-2" || d.blockId === "block-lens-3" || /^LENS-\d/.test(d.name);
  const all = (host.devices as readonly Device[]).filter(isLensHead);
  const same = (a: string | undefined, b: string | undefined): boolean => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
  const head = (building !== undefined ? all.find((d) => same(deviceHome(host, d)?.closet.building, building)) : undefined) ?? all[0];
  const two = !!head && (head.blockId === "block-lens-2" || /lens-?2/i.test(head.fields?.model ?? ""));
  return { name: head && isLens3(head) ? "LENS-3" : two ? "LENS-2" : "LENS IP", closetId: head ? deviceHome(host, head)?.closet.id ?? null : null };
}

/**
 * What each non-data family lands on: the LENS cabinet (here, or in its own
 * Closet), the amplifier, the clock gear. The LENS head end and an AMP on the
 * plan print their tags in that box (bughunt 2, finding 12), so they are not
 * drawn again as gear of their own.
 */
function directRuns(
  runs: readonly { code: string; count: number }[],
  closet: Closet,
  lens: { name: string; closetId: string | null },
  all: readonly Closet[],
  heads: readonly HeadEnd[],
  ampAway?: { name: string; closet: Closet | undefined },
  bridgeHome?: Closet,
): DirectRun[] {
  const out: DirectRun[] = [];
  const families = [...new Set(runs.filter((run) => !patched(run.code)).map((run) => run.code[0]!))];
  const own = (system: HeadEnd["system"]) => heads.filter((head) => head.system === system);
  for (const family of families) {
    // "(3) S1", or "(3) S1, (1) S2" when a family brings two codes, as the feed tick says them.
    const code = runs.filter((run) => run.code[0] === family && !patched(run.code)).map((run) => `(${run.count}) ${run.code}`).join(", ");
    if (family === "S") {
      const away = lens.closetId && lens.closetId !== closet.id ? all.find((c) => c.id === lens.closetId) : undefined;
      const here = own("lens");
      out.push(away ? { code, lines: [`To ${lens.name}`, `(${away.name})`], here: false } : { code, lines: [lens.name, ...here.map((h) => h.name)], here: true, heads: here.map((h) => h.id) });
    } else if (family === "U" && bridgeHome && runs.filter((run) => run.code[0] === "U").every((run) => run.code === "U5")) {
      out.push(bridgeHome.id === closet.id ? { code, lines: ["NQ-E7030"], here: true } : { code, lines: ["To NQ-E7030", `(${bridgeHome.name})`], here: false });
    } else if (family === "U") {
      const here = own("amp");
      if (here.length > 0) out.push({ code, lines: here.map((h) => h.name), here: true, heads: here.map((h) => h.id) });
      else if (ampAway?.closet) out.push({ code, lines: [`To ${ampAway.name}`, `(${ampAway.closet.name})`], here: false });
      else out.push({ code, lines: ["AMP"], here: true });
    } else if (family === "Y") out.push({ code, lines: ["Clock", "Converter"], here: true });
  }
  return out;
}

/**
 * A zone on the school's existing 70 V wiring lands on its amp's channel, not the patch panel (Rumson, hub job
 * 145 gap 2: 13 zone lines joined one trunk into the PP). They ride the speaker run to the amps, or one of their own.
 */
function withExistingZones(direct: DirectRun[], mine: readonly { readonly key: string }[], heads: readonly HeadEnd[]): DirectRun[] {
  const zones = mine.filter((group) => group.key.startsWith("existing-zone:"));
  if (zones.length === 0) return direct;
  const ampIds = new Set(zones.map((group) => group.key.split(":")[1]!));
  const amps = heads.filter((head) => ampIds.has(head.id));
  const words = `(${zones.length}) Existing 70 V`;
  const at = direct.findIndex((run) => run.here && /^\(\d+\) U/.test(run.code));
  if (at < 0) return [...direct, amps.length ? { code: words, lines: amps.map((head) => head.name), here: true, heads: amps.map((head) => head.id) } : { code: words, lines: ["AMP"], here: true }];
  const run = direct[at]!;
  const more = amps.filter((head) => !(run.heads ?? []).includes(head.id));
  const merged: DirectRun = { ...run, code: `${run.code}, ${words}`, lines: [...run.lines, ...more.map((head) => head.name)], heads: [...(run.heads ?? []), ...more.map((head) => head.id)] };
  return direct.map((one, index) => (index === at ? merged : one));
}

/**
 * The recorders, modems and phone boards he put in a closet himself (`gear add`, or a model typed with `gear set`): the
 * riser's head-end column names them, as the DEP waterfowl set's SC1-101 draws its NVR, modem and telephone backboard
 * in the security closet (blind test set 8 job 04 rank 9: C01 showed none of them). Plot's own picks he left alone stay
 * off, as before.
 */
function typedGearHeads(host: RiserHost, closetId: string): { id: string; name: string; role?: GearRole; of?: string; system?: "be" }[] {
  const overrides = (host as { readonly overrides?: Readonly<Record<string, unknown>> }).overrides ?? {};
  const touched = Object.keys(overrides).map(gearKeyParts).some((parts) => parts?.closetKey === closetId && (parts.prop === "box" || parts.prop === "model"));
  if (!touched) return [];
  const wallHost = host as unknown as WallFieldHost;
  const closets = wallClosetsOf(wallHost);
  const closet = closets.find((one) => one.key === closetId);
  if (!closet) return [];
  const gear = closetGear(wallHost, closet, closets.length, closets);
  const items = [...gear.wall, ...(gear.rack?.items ?? [])];
  // An alarm output or relay module he added as gear (a B308 for the building controls) is a box in the column too (blind
  // test set 10 job 04 gap 9: `gear add ... --model B308` bought it, and C01 left it out; KAL-612 fixes 162 item 7).
  const outputBox = (item: (typeof items)[number]) => item.kind === "alarmPanel" && /\b(output|relay)\b|\bB308\b|\bRM3008\b|\bHSM2204\b/i.test(`${item.description} ${item.partNumber} ${item.typed?.partNumber ?? ""} ${item.typed?.description ?? ""}`);
  return items.filter((item) => (item.kind === "nvr" || item.kind === "gateway" || outputBox(item)) && item.tag && (item.added || item.hand?.includes("model"))).map((item) => {
    const words = `${item.description} ${item.partNumber} ${item.typed?.partNumber ?? ""} ${item.typed?.description ?? ""}`;
    const role: GearRole | undefined = /\btelephone\s+backboard\b/i.test(words) ? "phoneBoard" : item.kind === "gateway" && /\bmodem\b/i.test(words) ? "modem" : item.kind === "nvr" && /\b(storage|raid\d*|jbod|expansion)\b/i.test(words) ? "storage" : undefined;
    const of = role === "storage" ? /\b(NVR-[\w-]+)/i.exec(item.typed?.description ?? item.description)?.[1] : undefined;
    // An alarm output module rides the panel's bus, not the network: no patch cord to the switch.
    if (outputBox(item)) return { id: `gear:${closetId}:${item.key}`, name: item.tag, system: "be" as const };
    return { id: `gear:${closetId}:${item.key}`, name: item.tag, ...(role ? { role } : {}), ...(of ? { of } : {}) };
  });
}

/** What a box he added is to the riser, beyond a box on the patch panel. */
type GearRole = "phoneBoard" | "modem" | "storage";

/**
 * Ties a closet's phone board, modem and storage to the box each serves, as the DEP waterfowl set's SC1-101 draws
 * them: the modem's CAT 6 to the Lenel main control board, the phone lines in to the modem, and the recorder with its
 * storage. C01 hung all three off the patch panel on the cameras' A7 (blind test set 8 job 04 bug 1). Each linked box
 * moves to just under the box it ties to, so the link is a short line between the two. A phone board with no modem
 * here takes no cable at all; a modem with no panel here, or storage with no recorder, keeps its patch panel run.
 */
function linkGear(heads: readonly (HeadEnd & { role?: GearRole; of?: string })[], cableTypes: RiserHost["cableTypes"]): HeadEnd[] {
  const strip = ({ role: _role, of: _of, ...head }: HeadEnd & { role?: GearRole; of?: string }): HeadEnd => head;
  if (!heads.some((head) => head.role)) return heads.map(strip);
  const panel = heads.find((head) => !head.role && !head.system && !head.power && /^ACP\b/i.test(head.name)) ?? heads.find((head) => head.system === "bp");
  const modem = heads.find((head) => head.role === "modem");
  const recorders = heads.filter((head) => head.id.startsWith("gear:") && !head.role && /^NVR\b/i.test(head.name));
  // The job's plain CAT 6 code, as SC1-101 runs CAT 6 from the modem to the main control board.
  const data = cableTypes.find((type) => type.code === "A1")?.code;
  const linked = heads.map((head): HeadEnd => {
    if (head.role === "modem" && panel) return { ...strip(head), link: { to: panel.id, ...(data ? { code: data } : {}) } };
    if (head.role === "phoneBoard") return modem ? { ...strip(head), link: { to: modem.id, words: "Phone Lines" } } : { ...strip(head), alone: true };
    // Storage that names its recorder ties to that one only; with none named, to the closet's first recorder.
    const nvr = head.role !== "storage" ? undefined : head.of ? recorders.find((one) => one.name.toLowerCase() === head.of!.toLowerCase()) : recorders[0];
    if (nvr) return { ...strip(head), link: { to: nvr.id } };
    return strip(head);
  });
  // Each linked box goes just under the box it ties to, in the order they came.
  const out = linked.filter((head) => !head.link);
  const waiting = linked.filter((head) => head.link);
  for (let guard = 0; waiting.length > 0 && guard < 8; guard += 1) {
    for (const head of [...waiting]) {
      const at = out.findIndex((one) => one.id === head.link!.to);
      if (at < 0) continue;
      let end = at + 1;
      while (end < out.length && out[end]!.link?.to === head.link!.to) end += 1;
      out.splice(end, 0, head);
      waiting.splice(waiting.indexOf(head), 1);
    }
  }
  return [...out, ...waiting];
}

/** The bus cable an added expander runs to its panel: its Typical's, else the job's D3 (Corbus and SDI2 alike, Types I19 and I27). */
function addedBusType(host: RiserHost, device: Device): CableType | undefined {
  const code = deviceTypical(host as never, device)?.wiring?.cables.find((cable) => cable.code)?.code ?? "D3";
  return host.cableTypes.find((type) => type.code === code);
}

/**
 * An alarm keypad on the access panel's RS-485 (I25, a Lenel LNL-CK: "Terminate the RS-485 cable from the Lenel command
 * keypad to the main control board", Waterfowl SC1-100 note 19): its run lands on the ACP with the readers, never the
 * patch panel (blind test set 8 job 04 bug 2: C01 drew its L1 into PP with the cameras' A7). Its Typical's cable goes
 * "To Access Control Panel", or its Panel field names an ACP.
 */
function onAccessPanel(host: RiserHost, device: Device): boolean {
  const typical = deviceTypical(host as never, device);
  if (typical?.wiring?.cables.some((cable) => /access control panel/i.test(cable.home ?? ""))) return true;
  const panel = deviceField(device, "panel").trim().toLowerCase();
  return !!panel && (host.devices as readonly Device[]).some((one) => one.name.toLowerCase() === panel && findBlock(host.stencil, one.blockId)?.id === "block-acp");
}

/**
 * The intrusion alarm's zone and RS-485 runs (Types I3 to I6, codes D3, D4,
 * L3) land on the alarm panel and expanders, never the patch panel (Davion,
 * 2026-11-02). Like the LENS cabinet, the boards print in that one box, so
 * they are not drawn again off the patch panel. A closet with no board of its
 * own sends its runs on to the panel's closet.
 */
function intrusionRuns(
  mine: readonly { readonly system: string; readonly cables: readonly CableItem[] }[],
  heads: readonly HeadEnd[],
  headEnd: ReadonlyMap<string, readonly HeadEnd[]>,
  all: readonly Closet[],
  cableTypes: RiserHost["cableTypes"],
): DirectRun[] {
  const boards = heads.filter((head) => head.system === "bp" || head.system === "be");
  const cables = mine.filter((group) => group.system === "intrusion").reduce<CableItem[]>((sum, group) => addCables(sum, group.cables), []);
  const runs = cables.map((item) => ({ code: findCableType(cableTypes, item.cableTypeId)?.code ?? "", count: item.count })).filter((x) => x.code && !patched(x.code));
  if (runs.length === 0) return [];
  const code = runs.map((run) => `(${run.count}) ${run.code}`).join(", ");
  if (boards.length > 0) return [{ code, lines: boards.map((head) => head.name), here: true, heads: boards.map((head) => head.id) }];
  const panelHome = [...headEnd].find(([, list]) => list.some((head) => head.system === "bp"));
  const panel = panelHome?.[1].find((head) => head.system === "bp");
  const away = all.find((c) => c.id === panelHome?.[0]);
  return panel && away ? [{ code, lines: [`To ${panel.name}`, `(${away.name})`], here: false }] : [];
}

/** The closet of the paging head end (V17), where the NQ-E7030 station bridges sit; undefined with no head end. */
function stationBridgeHome(host: RiserHost, headHome: ReadonlyMap<string, string>, closets: readonly Closet[]): Closet | undefined {
  const typicals = (host as { typicals?: readonly Typical[] }).typicals ?? [];
  const head = (host.devices as readonly Device[]).find((device) => device.typical?.kind === "ref" && (() => { const t = findTypical(typicals, (device.typical as { typicalId: string }).typicalId); return !!t && typicalCode(t) === "V17"; })());
  const id = head ? headHome.get(head.id) ?? deviceHome(host, head)?.closet.id : undefined;
  return closets.find((closet) => closet.id === id);
}

/**
 * Riser decision 1: a job with more than one Closet gets a riser, and so does a
 * one-Closet job with Devices on its plans. A Schneider set draws the system
 * riser even for one AC42 and one intercom, and a one-closet building of three
 * floors still shows its floors (shared gaps S13, S16-13, S27; Somerset, Cape May).
 */
export function wantsRiser(host: Pick<RiserHost, "closets" | "devices">): boolean {
  const closets = closetPlanOf(host).closets.length;
  if (closets > 1) return true;
  return closets === 1 && (host.devices as readonly Device[]).some((device) => device.placement.kind === "placed");
}

/** True when the Device sits on a site plan (plan-furniture.ts isSitePlanSheet). */
function onSitePlan(host: RiserHost, device: Device): boolean {
  if (device.placement.kind !== "placed") return false;
  const sheetId = device.placement.sheetId;
  const sheet = host.sections.flatMap((section) => section.sheets).find((item) => item.id === sheetId);
  return sheet ? isSitePlanSheet(sheet) : false;
}

/**
 * Devices that reach the cloud over the cell network and land in no closet: each its own LTE gateway, no cable
 * (West Milford park, job 57: three pole cameras on GC31-E gateways drew on no riser). They hang on the riser of
 * their plan's building, else the main closet's, beside a cell cloud.
 */
function cellularGroups(host: RiserHost, plan: ClosetPlan, hidden: ReadonlySet<RiserSystem>, buildings: readonly RiserBuilding[]): RiserCellular[] {
  if (buildings.length === 0) return [];
  const main = plan.closets.find((closet) => closet.id === plan.mainId) ?? plan.closets[0];
  const fallback = main?.building ?? buildings[0]!.name;
  const buckets = new Map<string, { building: string; devices: Device[] }>();
  for (const device of host.devices as readonly Device[]) {
    const system = deviceSystem(host, device);
    if (!system || hidden.has(system) || isOffJob(device) || !isWork(device) || deviceHome(host, device)) continue;
    const words = `${findBlock(host.stencil, device.blockId)?.name ?? ""} ${deviceField(device, "model")}`;
    if (!reachIsCell(device, words)) continue;
    const own = deviceBuilding(host, device);
    const building = buildings.find((item) => sameBuilding(item.name, own))?.name ?? buildings.find((item) => sameBuilding(item.name, fallback))?.name ?? buildings[0]!.name;
    const key = `cellular|${building.toLowerCase()}|${device.seriesId}`;
    const bucket = buckets.get(key) ?? { building, devices: [] };
    bucket.devices.push(device);
    buckets.set(key, bucket);
  }
  const sorted = (devices: readonly Device[]): Device[] => [...devices].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  // Its Block name or Model, never its Typical: a camera's Typical (Q10) names the gateway it rides on.
  const isGateway = (device: Device): boolean => CELL_GATEWAY.test(`${findBlock(host.stencil, device.blockId)?.name ?? ""} ${deviceField(device, "model")}`);
  const entries = [...buckets.entries()];
  // Cameras on a cell gateway's PoE ports ride on it: they list under the gateways, one cell run, not their own.
  const gateways = entries.filter(([, bucket]) => bucket.devices.every(isGateway));
  const riders = new Map<string, { head: string; tags: string; deviceIds: string[] }[]>();
  const folded = new Set<string>();
  for (const [key, bucket] of entries) {
    if (gateways.some(([one]) => one === key)) continue;
    const gateway = gateways.find(([, one]) => one.building === bucket.building);
    if (!gateway) continue;
    const devices = sorted(bucket.devices);
    riders.set(gateway[0], [...(riders.get(gateway[0]) ?? []), { head: `With ${groupHead(host, devices).replace(/^To\s+/i, "")}`, tags: tagRange(devices), deviceIds: devices.map((device) => device.id) }]);
    folded.add(key);
  }
  return entries
    .filter(([key]) => !folded.has(key))
    .map(([key, bucket]) => {
      const devices = sorted(bucket.devices);
      const rides = riders.get(key);
      return { key, building: bucket.building, head: groupHead(host, devices), tags: tagRange(devices), deviceIds: devices.map((device) => device.id), ...(rides ? { riders: rides } : {}) };
    })
    .sort((a, b) => a.head.localeCompare(b.head));
}

/** A door's own runs that land on a lock supply or panel: L, L1 to L9, LW. */
const DOOR_RUN = /^L(W|\d)?$/;

/**
 * Lock supplies the wall layout hangs in a closet for doors with no ACP on the plan (closet-access.ts stand-ins),
 * as head-end boxes "LPS-1". A closet that already holds a head end of its own keeps its panel's drawing.
 */
function lockSupplies(host: RiserHost, hasHeads: ReadonlySet<string>): Map<string, HeadEnd[]> {
  const out = new Map<string, HeadEnd[]>();
  const wallHost = host as unknown as WallFieldHost;
  for (const closet of wallClosetsOf(wallHost)) {
    if (hasHeads.has(closet.key)) continue;
    const doors = closet.field.filter((device) => !isOffJob(device) && homeRunsOf(wallHost, device).some((run) => DOOR_RUN.test(run.code)));
    if (doors.length === 0) continue;
    const standIns = closetAccess(wallHost, closet, doors, []).filter((box) => box.panelTag === null);
    // Doors with no ACP on the plan at all stand in a whole panel the riser does not draw; only an intercom's lone
    // supply (no board, no enclosure beside it) is drawn.
    if (standIns.some((box) => box.equipment.kind !== "lockPower")) continue;
    const boxes = standIns;
    if (boxes.length === 0) continue;
    // The runs that land on it: the doors' home runs that are not data (L4, E1, E2; the A1 goes on to the patch panel).
    const codes = [...new Set(doors.flatMap((device) => homeBound(host, device, specItems(device.cable)).map((item) => findCableType(host.cableTypes, item.cableTypeId)?.code ?? "")).filter((code) => code && !patched(code)))].join(",");
    out.set(closet.key, boxes.map((box) => ({ id: `lock-supply:${closet.key}:${box.tag}`, name: box.tag || "LPS", codes, power: true as const })));
  }
  return out;
}

/** The security relays the wall layout hangs in each closet (gear-model/relay-boxes.ts), as power-only head-end boxes. */
function securityRelays(host: RiserHost): Map<string, HeadEnd[]> {
  const out = new Map<string, HeadEnd[]>();
  const wallHost = host as unknown as WallFieldHost;
  for (const closet of wallClosetsOf(wallHost)) {
    const doors = closet.field.filter((device) => !isOffJob(device) && homeRunsOf(wallHost, device).some((run) => DOOR_RUN.test(run.code)));
    const relays = relayBoxes(wallHost, doors).filter((box) => box.equipment.kind === "relay");
    if (relays.length === 0) continue;
    // One box for the closet's relays: two power-only boxes stacked, the second sat on the feed line.
    const name = relays.length <= 2 ? relays.map((box) => box.tag).join(", ") : `${relays[0]!.tag} to ${relays[relays.length - 1]!.tag}`;
    const codes = [...new Set(relays.flatMap((box) => box.lands.map((land) => land.code)))].join(",");
    out.set(closet.key, [{ id: `relay:${closet.key}`, name, codes, power: true as const }]);
  }
  return out;
}
