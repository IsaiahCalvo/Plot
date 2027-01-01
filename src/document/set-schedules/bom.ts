import { wasteOf, withWasteFt } from "../cable-allowances.ts";
import { purvisPartQty } from "../systems/paging-purvis.ts";
import { alternateOf, alternatesIn, alternateWords } from "../device-alternate.ts";
import { cableWords } from "../cable-words.ts";
import { TURNSTILE_LANE_ROW, turnstileBankRows } from "./bom-turnstile.ts";
import { CONTROL_CODE, POWER_CODE, turnstileBank, turnstileCableType } from "./turnstile-runs.ts";
import { elevatorDataRuns } from "./elevator-runs.ts";
import { alarmModuleRuns } from "./alarm-module-runs.ts";
import { elevatorBoxesOf } from "../panel-layout/elevator-boxes.ts";
import { withMonitorBoardWords } from "../monitor-board-words.ts";
import { chainNoun } from "./device-chain.ts";
import { buysSecurityRelay } from "../security-relay-printed.ts";
import { BELL_CONTROLLER_WORDS, isBellController } from "../systems/bell-controller.ts";
import { deviceSite } from "../closet-homes.ts";
import { rs485Links } from "../riser/riser-rs485.ts";
import { typicalIsOutdoor } from "../plan-symbols.ts";
import { coaxOnEcHeadEnd } from "../land-all.ts";
import { floorText } from "../floor-label.ts";
import { endOfSale } from "../end-of-sale.ts";
import { cameraBlockModel, deviceField, hasExtender, hasWireGuardField, lockPowerValue, type Device } from "../device.ts";
import { AXIS_STROBE_VISOR, outdoorAxisStrobe, speakerGuardOf, type GuardPart } from "../wire-guard.ts";
import { SURE_FI_KIT, wirelessLinkOf } from "../door-wireless-link.ts";
import { deviceLeaves, rowLeaves } from "../door-leaves.ts";
import { isExisting, isFuture, isOwnerFurnished, isWork, statusOf } from "../device-status.ts";
import { contractorBox, jobOwnerFurnishes, ownerHoldsPart } from "../owner-furnish.ts";
import { isIlluminatorDevice } from "../illuminator.ts";
import { MOUNTS } from "../typical-gen/camera-catalog.ts";
import { OWNERS_NEW_SWITCH } from "../wall-fields/rack-fill.ts";
import { isCoaxReuseType } from "../links/slots.ts";
import { needsPoePlusPlus, poePlusIproCameras } from "../wall-fields/poe-injectors.ts";
import { AMP_CLOSET_UPS, POE_PLUS_PLUS_SWITCH, ROUTER_BOX, type GearItem } from "../wall-fields/gear.ts";
import { compareTypicals, partQty, typicalCode, type Typical, type TypicalPart } from "../typicals.ts";
import { libraryCodeOf } from "../typical-numbers.ts";
import { cableRunsOf, compositeParts, MEDIA_CHAIN_PATHWAY, ownZoneLine, preampCableRuns, type CableRun } from "./cable.ts";
import { edcSoldAs, productNamedIn, systemProduct, type SystemProduct } from "../systems/products.ts";
import { allIpPaging, headEndAmpUnused, isAmpProduct, jobZoneCount, pagingZones } from "../systems/paging-zones.ts";
import { backboneCableFeet } from "./route-estimate.ts";
import { fiberBuyFeet, isFiberType, newFiberBackbones } from "./fiber-backbone.ts";
import { fiberEndParts } from "./fiber-parts.ts";
import { cablePartText, isExistingCable, isUnboughtCable } from "../cable-types.ts";
import { closetNameIn, closetPlanOf, type ClosetSource } from "../closets.ts";
import { accessDoors } from "./access.ts";
import { exitReaderBuys } from "../exit-readers.ts";
import { panelJob, type PanelHost } from "../panel-layout/index.ts";
import { batteryBoxes, type PanelBuild } from "../panel-layout/build.ts";
import { BATTERY_12AH, BATTERY_7AH, IPRO_BT1212, LSP_M8, type Product } from "../panel-layout/catalog.ts";
import { supplyBoardsInUse } from "../panel-layout/names.ts";
import { rfInventory } from "../links/rf.ts";
import { closetsOf, equipmentOf, runsOf } from "../links/types.ts";
import { homeClosetOf, type HomeClosetDoc } from "../links/closets.ts";
import { closetSwitchByOthers, type NetworkHost } from "../closet-network.ts";
import { wallFieldPlan } from "../wall-fields/columns.ts";
import type { WallFieldHost } from "../wall-fields/closets.ts";
import { PAGING_PRODUCTS } from "../systems/paging-products.ts";
import { LENS3_BLOCK_PARTS } from "../systems/lens-products.ts";
import { stationPorts, stationScheduleDevices } from "./paging.ts";
import { inExistingRack, PAGING_CABINET, sharedAmpCabinets } from "./bom-cabinets.ts";
import { integratorOnlyIds } from "../systems/lens-sign-typicals.ts";
import { amplifierClosets, campusPreampClosets, inOwnersRack, nyquistOnOwnersNetwork, ownerGearSkips } from "../systems/paging-owner-gear.ts";
import { newNyquistAmps, nyquistAddOn } from "../systems/paging-addon.ts";
import { keyNumbers } from "../typical-gen/parts.ts";
import { typicalWiring } from "../typical-gen-input.ts";
import { isGatewaySpec } from "../panel-layout/wireless.ts";
import { GATEWAY_SUPPLY_BATTERY, HUB_CLOSET_BATTERY, hubClosetSupplies } from "../panel-layout/gateway-supply.ts";
import { makerOfModel, surfaceInGarage, TILE_MOUNTS } from "./camera.ts";
import { poleBoxKeys, poleCount, poleLines } from "./bom-poles.ts";
import { bySystem, deviceSystem, systemsText, typicalSystem, type BomSystem } from "./bom-systems.ts";
import { licenseLines } from "./bom-licenses.ts";
import { lockModelWords } from "../lock-models.ts";
import { jobTypeWords } from "../typical-job-words.ts";
import { doorHasNoLock, readerSwapOnly } from "../door-takeover.ts";
import { alarmPower } from "../systems/intrusion-power.ts";
import { AUX_SUPPLY } from "../typical-gen/presets/alarm-f141-parts.ts";
import { isCallSwitchRow, replacedCallSwitchSpeakers } from "../call-switch-pair.ts";
import { doorPartRole, keepsReader, keepsRow, keptParts, type KeptPart } from "../door-kept.ts";
import { defaultDeskStations } from "../desk-station-default.ts";
import { isVerkadaDesk } from "../desk-station.ts";
import { LENS_2_HEAD, LENS_3_HEAD, LENS_EXP, LENS_IP_HEAD } from "../gear-model/lens-head.ts";
import { lensPlan } from "../systems/lens-power.ts";
import { keptSlcPoints, intrusionPlan, intrusionRole } from "../systems/intrusion-points.ts";
import { isLens3, lensDevices } from "../systems/lens-roles.ts";
import { GEAR, PAGING_BACKUP_IDS, type Equipment } from "../wall-fields/catalog.ts";
import { isPagingCloset, isShelfUps, shelfUpsPart } from "../wall-fields/shelf-ups.ts";
import type { BomItem } from "../bom-items.ts";
import { siteWork } from "../site-work.ts";
import { supportRoutes, type SupportRoutes } from "../support-routes.ts";
import { apOutletParts } from "./ap-outlets.ts";
import { pagingOutletParts } from "./paging-outlets.ts";
import { DEFAULT_CONDUIT_SIZE, MATERIAL_WORDS } from "../pathways.ts";
import { blockOf, cableTypeOf, categoryNameOf, typicalOf, type SetColumn, type SetGroup, type SetRow, type SetScheduleHost, type SetTable } from "./table.ts";

/**
 * Device count and bill of materials. Three groups, read straight off the
 * model: how many of each Device (by Block and Typical, with the floors they
 * sit on), every keyed part those Typicals call for times the Devices that
 * use them, and every cable run by code. Furniture is not a Device the
 * installer buys from us, so it is left out.
 */

// Every column takes typing on an Other Items row only (bom-items.ts); every other row is Plot's count.
const COLUMNS = [
  { key: "item", header: "Item", weight: 1.1, edit: { kind: "bomItem", field: "item" } },
  // Which system each line is for, as EDC's calculators split their BOMs (Davion check, Nov 3).
  { key: "system", header: "System", weight: 1.2, edit: { kind: "bomItem", field: "system" } },
  { key: "description", header: "Description", weight: 3, edit: { kind: "bomItem", field: "description" } },
  { key: "maker", header: "Manufacturer", weight: 1.3, edit: { kind: "bomItem", field: "maker" } },
  { key: "part", header: "Part Number", weight: 1.5, edit: { kind: "bomItem", field: "partNumber" } },
  { key: "qty", header: "Qty", weight: 0.6, align: "center", edit: { kind: "bomItem", field: "qty" } },
  { key: "where", header: "Where", weight: 2.2, edit: { kind: "bomItem", field: "note" } },
] as const satisfies readonly SetColumn[];

/** A counted row takes no typing: Plot reads it off the plan. */
const COUNTED: readonly string[] = COLUMNS.map((column) => column.key);

/** The grid's key for a loose item's row; "new" is the blank row at the foot of Other Items. */
export const BOM_ITEM_ROW = "bom-item:";

/**
 * His loose items (bom-items.ts), as typed: what no Device or Typical stands
 * for. The heading is EDC's word for a line the calculator adds by hand.
 */
function otherGroup(host: SetScheduleHost, options = false, alternate: number | null = null): SetGroup {
  // A loose item priced in an add alternate prints after that alternate's Devices, not in the base bid's Other Items.
  const items = looseItems(host).filter((item) => Boolean(item.option) === options && (options || (item.alternate ?? null) === alternate));
  const rows = items.map((item): SetRow => ({
    deviceIds: [],
    target: `${BOM_ITEM_ROW}${item.id}`,
    cells: [item.item, item.system, options ? optionWords(item.description) : item.description, item.maker, item.partNumber, item.qty > 0 ? String(item.qty) : "", item.note],
  }));
  return { heading: options ? OPTIONS : OTHER_ITEMS, rows };
}

const looseItems = (host: SetScheduleHost): readonly BomItem[] => (host as { readonly bomItems?: readonly BomItem[] }).bomItems ?? [];

/** An option line's description ends "(Option)", once (Manasquan DPW, job 77 gap 2). */
function optionWords(description: string): string {
  return /\(option\)\s*$/i.test(description) ? description : `${description} (Option)`.trim();
}

export const OTHER_ITEMS = "Other Items";
/** Option lines sit after every base line, in their own group, so the base count stays clear. */
export const OPTIONS = "Options";

/** "TBD" for a maker or part number still to choose; a part by others needs neither. */
function tbd(value: string, byOthers: boolean): string {
  return value.trim() || (byOthers ? "" : "TBD");
}

function counted(host: SetScheduleHost): Device[] {
  // Existing and demolished Devices are not EDC's to buy or pull cable to (device-status.ts). Nor is the GC's hand-hole
  // (site-work.ts): EDC's Hillsdale calculator buys none, the GC puts it in (blind test set 2 job 06).
  return host.devices.filter((device) => blockOf(host, device)?.categoryId !== "furniture" && isWork(device) && !isGcHandhole(host, device));
}

function isCameraPole(host: SetScheduleHost, device: Device): boolean {
  return blockOf(host, device)?.figure === "cameraPole";
}

/** Camera poles and their bases (bom-poles.ts poleLines). */
function poleGroup(devices: readonly Device[]): SetGroup {
  const rows = poleLines(devices, isOwnerFurnished).map((line): SetRow => ({
    deviceIds: line.devices.map((device) => device.id),
    cells: [line.item, "Video", line.description, line.maker || (line.others ? "" : "TBD"), line.part || (line.others ? "" : "TBD"), String(line.qty), line.devices.map((device) => device.name).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join(", ")],
  }));
  return { heading: "Camera Poles", rows };
}

function isGcHandhole(host: SetScheduleHost, device: Device): boolean {
  return blockOf(host, device)?.figure === "handhole";
}

/**
 * A contact or REX on the plan that rides a door whose Typical already lists
 * that hardware is bought as the Typical's part, not again as a Device: the
 * Parts group counts it once (round 1 audit: five contacts for three doors).
 */
function doorHardwareIds(host: SetScheduleHost): Set<string> {
  const out = new Set<string>();
  for (const door of accessDoors(host)) {
    const lead = typicalOf(host, door.lead);
    if (lead && lead.parts.length > 0) {
      for (const member of door.members) if (member.id !== door.lead.id && !member.typical) out.add(member.id);
      continue;
    }
    // A Door Block whose reader carries the door's Typical is that reader's door: its Typical buys the hardware, and the
    // Door Block is no Device short a Typical (blind test round 2 bug 1: "Doors, no Typical yet" beside B5's row).
    if (lead || door.lead.typical) continue;
    if (door.members.some((member) => member.id !== door.lead.id && typicalOf(host, member)?.kind === "door")) out.add(door.lead.id);
  }
  return out;
}

/** The exit readers: each a door's second reader, buying its reader only (exit-readers.ts). */
function exitReaderIdsOf(host: SetScheduleHost): ReadonlySet<string> {
  return new Set(panelJob(host as unknown as PanelHost).doors.filter((door) => door.exitOf).map((door) => door.id));
}

/** The job's sites when it has more than one (each school on its own-site Sheet), else none. */
const JOB_SITES = new WeakMap<SetScheduleHost, boolean>();
function manySites(host: SetScheduleHost): boolean {
  let many = JOB_SITES.get(host);
  if (many === undefined) {
    many = new Set(host.devices.map((device) => deviceSite(host, device).toLowerCase()).filter(Boolean)).size > 1;
    JOB_SITES.set(host, many);
  }
  return many;
}

function floorsText(devices: readonly Device[], host?: SetScheduleHost): string {
  // A job of several sites says which site, not "Floor 1: 90" for six schools (Beaufort, hub job 111 gap 6).
  if (host && manySites(host)) return sitesText(devices, host);
  const floors = new Map<number, number>();
  for (const device of devices) floors.set(device.buildingFloor, (floors.get(device.buildingFloor) ?? 0) + 1);
  const parts = [...floors.entries()].sort((a, b) => a[0] - b[0]).map(([floor, count]) => `${floorText(floor)}: ${count}`);
  const unplaced = devices.filter((device) => device.placement.kind === "unplaced").length;
  // The unplaced are counted in their floor already: say so in brackets, not as more Devices (job 45 gap 3:
  // "Floor 1: 1, 1 not on a plan" read as two).
  const where = parts.join(", ");
  return unplaced === 0 ? where : `${where} (${unplaced === devices.length ? "" : `${unplaced} `}not on a plan)`;
}

/**
 * "10 Blocks", and on a job of several sites each site's share: "10 Blocks (Martin J. Ryerson MS: 3, Peter Cooper ES: 2)".
 * EDC's Ringwood design (Rev A, 3-2-2026, pp.1 to 4) gives each school's page its own hardware and license box; the
 * blind test's door contacts, backplates and licenses read "10 Blocks" (blind test 2 round 4, job 07 gap 3).
 */
function blocksText(host: SetScheduleHost, ids: ReadonlySet<string>): string {
  const total = `${ids.size} Block${ids.size === 1 ? "" : "s"}`;
  if (!manySites(host)) return total;
  const counts = new Map<string, number>();
  for (const device of host.devices) {
    if (!ids.has(device.id)) continue;
    const site = deviceSite(host, device) || (device.placement.kind === "placed" ? "Site not named" : "Not on a plan");
    counts.set(site, (counts.get(site) ?? 0) + 1);
  }
  if (counts.size === 0) return total;
  const last = (key: string): number => (/^(Not on a plan|Site not named)$/.test(key) ? 1 : 0);
  return `${total} (${[...counts.entries()].sort((a, b) => last(a[0]) - last(b[0]) || a[0].localeCompare(b[0], undefined, { numeric: true })).map(([site, count]) => `${site}: ${count}`).join(", ")})`;
}

/** "1 Block, BE-2-01 (added)": the Blocks row's count, then the tags of expanders Plot adds with no Device (KAL-612 fixes 128). */
function addedText(host: SetScheduleHost, entry: PartEntry): string {
  if (!entry.added?.length) return blocksText(host, entry.ids);
  const tags = `${entry.added.join(", ")} (added)`;
  return entry.ids.size ? `${blocksText(host, entry.ids)}, ${tags}` : tags;
}

/** "Bath: 6, Chocowinity: 22", and a site's floor beside it when that site has more than one ("Bath, Floor 2: 3"). */
function sitesText(devices: readonly Device[], host: SetScheduleHost): string {
  const floorsAt = new Map<string, Set<number>>();
  // A Device on no plan has no site yet: it says so, not "No site" (Beaufort, hub job 111: the field-house sensors).
  const siteOf = (device: Device): string => deviceSite(host, device) || (device.placement.kind === "placed" ? "Site not named" : "Not on a plan");
  for (const device of host.devices) {
    const site = siteOf(device);
    floorsAt.set(site, (floorsAt.get(site) ?? new Set()).add(device.buildingFloor));
  }
  const counts = new Map<string, number>();
  for (const device of devices) {
    const site = siteOf(device);
    const key = (floorsAt.get(site)?.size ?? 0) > 1 ? `${site}, ${floorText(device.buildingFloor)}` : site;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const last = (key: string): number => (/^(Not on a plan|Site not named)/.test(key) ? 1 : 0);
  return [...counts.entries()].sort((a, b) => last(a[0]) - last(b[0]) || a[0].localeCompare(b[0], undefined, { numeric: true })).map(([key, count]) => `${key}: ${count}`).join(", ");
}

/** A Switch Device that is its closet's switch follows the closet's one "by others" setting, as G02 and the riser do. */
function switchDeviceByOthers(host: SetScheduleHost, device: Device): boolean {
  const tied = equipmentOf(host).find((item) => item.deviceId === device.id && item.kind === "switch" && item.closetId);
  if (tied?.closetId) return closetSwitchByOthers(host as NetworkHost, tied.closetId);
  // A second Switch Device in the closet is furnished the same way (bughunt 6).
  if (blockOf(host, device)?.figure !== "switch") return false;
  const home = homeClosetOf(host as unknown as HomeClosetDoc, device)?.closet;
  return !!home && closetSwitchByOthers(host as NetworkHost, home.id);
}

/**
 * The part that names a Typical's Device: the lead part its wiring names
 * (V17's controller, not its cabinet); on a door, its card reader, else an
 * intercom with its reader built in (A9's TD53, the door's controller: a
 * home part with no key number, so found by its product), else a wireless
 * lock that is its own reader (bughunt 27: every door read its door contact,
 * "TBD TBD"); else key 1.
 */
/**
 * Parts sold only in packs: Verkada's wired contacts come five to a box (BR12-HW, BR13-HW: "5 Pack" on every
 * distributor's listing; Herno, hub job 61 gap 4: Plot bought 5 BR13-HW where the calculator buys one pack).
 */
const PACKS: readonly { readonly maker: RegExp; readonly part: RegExp; readonly size: number }[] = [{ maker: /^verkada$/i, part: /^BR1[23](-HW)?$/i, size: 5 }];

/** How many to buy of a part sold in packs, and the words that say so; the count as it is for anything else. */
export function packed(maker: string, part: string, count: number): { readonly qty: number; readonly words: string } {
  const pack = PACKS.find((one) => one.maker.test(maker.trim()) && one.part.test(part.trim()));
  return pack ? { qty: Math.ceil(count / pack.size), words: ` (${pack.size}-pack, ${count} used)` } : { qty: count, words: "" };
}

export function leadPart(typical: Typical): Typical["parts"][number] | undefined {
  const wiring = typical.wiring!;
  const keys = keyNumbers(wiring);
  const byKey = (key: number) => typical.parts.find((part) => part.key === key);
  if (typical.kind === "door" && !wiring.leadPart && !wiring.parts.some((part) => part.kind === "cardReader" && keys.has(part.id))) {
    const intercom = wiring.parts.find((part) => part.kind === "intercom" && part.productId);
    // The intercom's own row by its product, else by its key: a row retyped to another model (Waldo's A9 TD53 row
    // typed TD63) is still the intercom, and the count read TBD TBD off the existing lock row (ClickUp job 59 gap 4).
    const hit = intercom && (typical.parts.find((part) => `${part.maker} ${part.partNumber}`.trim() === intercom.productId) ?? (keys.has(intercom.id) ? byKey(keys.get(intercom.id)!) : undefined));
    if (hit) return hit;
  }
  const door = typical.kind === "door" ? wiring.parts.find((part) => part.kind === "cardReader" && keys.has(part.id)) ?? wiring.parts.find((part) => part.kind === "lock" && !part.byOthers && keys.has(part.id)) : undefined;
  const id = wiring.leadPart ?? door?.id;
  if (!id && typical.kind !== "door") {
    // The Device, not the faceplate, jack or box around it: a job's K1 copied before the tenant station became key 1
    // led its BOM rows with "Leviton 41080-1WP x58" (OneKey Highland, hub job 133).
    const around = (part: (typeof wiring.parts)[number]) => AROUND_KINDS.has(part.kind) || /\b(face ?plate|wall ?plate|jack|mud ring|back ?box|box)\b/i.test(`${part.label ?? ""} ${part.keyText ?? ""}`);
    const first = byKey(1);
    const firstPart = wiring.parts.find((part) => keys.get(part.id) === 1);
    if (first && firstPart && around(firstPart)) {
      const device = wiring.parts.filter((part) => keys.has(part.id) && !around(part) && !part.byOthers).sort((a, b) => keys.get(a.id)! - keys.get(b.id)!)[0];
      if (device) return byKey(keys.get(device.id)!);
    }
  }
  return byKey((id ? keys.get(id) : undefined) ?? 1);
}

/** The parts around a Device, never what its BOM row is named for. */
const AROUND_KINDS: ReadonlySet<string> = new Set(["telecomOutlet", "junctionBox", "mountKit"]);

const LOCK_KINDS: ReadonlySet<string> = new Set(["lock", "strike", "maglock", "exitDevice"]);

/** The parts row of a door Typical's lock: the keyed wiring part that is a lock, strike, maglock or exit device. */
export function lockPart(typical: Typical): Typical["parts"][number] | undefined {
  if (typical.kind !== "door" || !typical.wiring) return undefined;
  const keys = keyNumbers(typical.wiring);
  const lock = typical.wiring.parts.find((part) => LOCK_KINDS.has(part.kind) && keys.has(part.id));
  return lock ? typical.parts.find((part) => part.key === keys.get(lock.id)) : undefined;
}

/**
 * The doors by the lock each buys: its Typical's row, or the Lock Model typed
 * on the door ("HES 9400-630": maker, then part number). One door type then covers doors whose strikes differ
 * (St Leos, gap S30-15). A typed lock is bought (job 136 gap 2).
 */
function byLockModel(devices: readonly Device[], part: Typical["parts"][number]): [Typical["parts"][number] | null, Device[]][] {
  const groups = new Map<string, Device[]>();
  for (const device of devices) {
    const typed = deviceField(device, "lockModel").trim();
    const same = !typed || typed.toLowerCase() === `${part.maker} ${part.partNumber}`.trim().toLowerCase() || typed.toLowerCase() === part.partNumber.trim().toLowerCase();
    // The Typical's own lock typed on the door, where its row is by others, is still bought (Guardian, hub job 137 gap 2:
    // "Securitron M62" on library B5 printed "(by others)").
    const key = !typed ? "" : same ? (part.byOthers ? `\u0000${typed}` : "") : typed;
    groups.set(key, [...(groups.get(key) ?? []), device]);
  }
  return [...groups.entries()].map(([typed, users]) => {
    if (!typed) return [null, users];
    if (typed.startsWith("\u0000")) return [{ ...part, description: part.description.replace(/\s*\(by others\)\s*$/i, ""), byOthers: false }, users];
    // "Existing strike, reused" or "By others" typed as the Lock Model names no lock to buy (Somers Point, hub job 148 gap 3).
    if (/\b(existing|reused?|re-used|reusing)\b/i.test(typed)) return [{ ...part, description: typed, existing: true }, users];
    if (/\b(by others|owner|locksmith)\b/i.test(typed)) return [{ ...part, description: typed, byOthers: true }, users];
    const [maker, partNumber] = typedLockParts(typed, part.maker);
    // Its words are the typed lock's, not the Typical's lock (hub job 98 gap 2). A lock typed on the door is the one
    // EDC buys, even where the Typical's row is by others (Berje Carteret, hub job 136 gap 2: HES 5000-501-630 printed
    // "(by others)" though the calculator buys it). An owner-furnished door still lists it unbought.
    return [{ ...part, maker, partNumber, description: lockModelWords(typed, part.description), byOthers: false }, users];
  });
}

/** "Von Duprin 6400-32D": the words before the first one with a digit are the maker; none, the drawn lock's maker. */
function typedLockParts(typed: string, drawnMaker: string): [string, string] {
  const words = typed.split(/\s+/);
  const at = words.findIndex((word) => /\d/.test(word));
  return at > 0 ? [words.slice(0, at).join(" "), words.slice(at).join(" ")] : [drawnMaker, typed];
}

/** The Model typed on the Device, if any: it wins over its Typical's part number, as on the Camera Schedule. */
function typedModel(device: Device): string {
  return deviceField(device, "model").trim();
}

/**
 * Makers a typed Model may lead with though no Typical row in the job names them. Plot's A1 and the library's A5 draw
 * their reader as a bare "Card Reader" row with no maker, so 56 doors typed "HID Signo 40" printed Manufacturer TBD
 * (blind test set 6 job 02, rounds 2 and 3). HID makes the Signo readers: HID Signo Reader Install Guide PLT-03704
 * Rev. A.4 (docs/reference/typicals/component-primer.md), the reader Plot's own A2 wiring is drawn from.
 */
const CATALOG_MAKERS: readonly string[] = ["HID"];

/** Every maker the job's Typicals name, longest first, to read a typed "Ubiquiti NS-5AC" as maker and part. */
function jobMakers(host: SetScheduleHost, devices: readonly Device[]): string[] {
  const makers = new Set<string>(CATALOG_MAKERS);
  for (const device of devices) for (const part of typicalOf(host, device)?.parts ?? []) if (part.maker.trim()) makers.add(part.maker.trim());
  return [...makers].sort((a, b) => b.length - a.length);
}

/** A part with no maker whose number leads with a known one (a typed "Ubiquiti NS-5AC") splits into the two (ClickUp rebuild Englewood 19). */
function splitMaker(maker: string, part: string, makers: readonly string[]): [string, string] {
  if (maker.trim()) return [maker, part];
  const lead = makers.find((name) => part.toLowerCase().startsWith(`${name.toLowerCase()} `));
  return lead ? [lead, part.slice(lead.length).trim()] : [maker, part];
}

/**
 * The intercom desk station is an iPad on its stand with Verkada's Desk Station app: no drawing, no cable
 * (Wi-Fi). Hillsdale's calculator buys each one an ACCX-TBL-3 iPad, an ACCX-TBL-STD-1 stand and a LIC-TX
 * license (ClickUp rebuild S26-7; the license in bom-licenses.ts).
 */
// Both are Verkada order numbers: EDC's estimates list them under Verkada ("Stouchi Tablet Stand, Verkada,
// ACCX-TBL-STD-1"; "Apple 11-inch iPad, 128GB, Verkada, ACCX-TBL-3"), and Apple makes no ACCX stand (hub, job 35).
const DESK_IPAD = { maker: "Verkada", part: "ACCX-TBL-3", description: "Apple 11-inch iPad, 128GB (intercom desk station)" };
/**
 * The iPads Verkada sells for the desk station, by the Model typed on the DS Device. St Leo's calculator buys the
 * ACCX-TBL-2 ("Apple 10.9" 64GB"), and the BOM printed the ACCX-TBL-3 over it (Nov 9 audit).
 */
const DESK_IPADS: Readonly<Record<string, string>> = {
  "ACCX-TBL-2": "Apple 10.9-inch iPad, 64GB (intercom desk station)",
  "ACCX-TBL-3": DESK_IPAD.description,
};
/** The desk station a typed Model buys: a known iPad with its words, any other model as typed. */
function deskIpad(model: string): { maker: string; part: string; description: string } {
  const typed = model.trim();
  if (!typed) return DESK_IPAD;
  const known = DESK_IPADS[typed.toUpperCase()];
  if (known) return { maker: DESK_IPAD.maker, part: typed.toUpperCase(), description: known };
  // Words, not a part ("iPad desk station", "tablet"): the iPad EDC buys, not a part named "iPad desk station" (job 45 gap 2).
  if (/\s/.test(typed) && /ipad|tablet|desk station/i.test(typed)) return DESK_IPAD;
  return { maker: /^ACCX-TBL/i.test(typed) || /ipad/i.test(typed) ? DESK_IPAD.maker : "", part: typed, description: "Intercom desk station" };
}
const DESK_STAND = { maker: "Verkada", part: "ACCX-TBL-STD-1", description: "Stouchi Tablet Stand" };
// A desk station whose Model names another maker's product (a Nyquist NQ-T1000 phone) is not Verkada's iPad station:
// it buys no stand and no license, and its row is that product's (desk-station.ts; blind test 04, round 2 gap 8).
const isDeskStation = (host: SetScheduleHost, device: Device): boolean => !typicalOf(host, device) && blockOf(host, device)?.figure === "deskStation" && isVerkadaDesk(device);

/**
 * The row a typed Model stands for: the part that names the Device, with the drawn part's kind (Somerset: a door
 * whose lead fell to key 1, its door contact, bought the TD53 typed on it). Undefined: a typed Model buys nothing.
 */
function modelLead(typical: Typical): { row: Typical["parts"][number]; kind: string } | undefined {
  if (!typical.wiring) {
    // A drawn-only Typical: key 1 names the Device, unless it is a door's (a door contact or lock is no model).
    const row = typical.kind === "door" ? undefined : typical.parts.find((part) => part.key === 1);
    return row ? { row, kind: typical.kind } : undefined;
  }
  const lead = leadPart(typical);
  if (!lead) return undefined;
  const keys = keyNumbers(typical.wiring);
  const named = `${lead.maker} ${lead.partNumber}`.trim();
  const part = typical.wiring.parts.find((p) => keys.get(p.id) === lead.key) ?? typical.wiring.parts.find((p) => !!named && p.productId === named);
  const kind = part?.kind ?? "";
  if (NO_MODEL_KINDS.has(kind) || (!part && typical.kind === "door")) return undefined;
  return { row: lead, kind };
}

/**
 * Parts a typed Model never names: door hardware and the boxes around a Device (Somerset: a door whose lead fell
 * to its door contact bought the TD53 typed on it). The camera, intercom, speaker, horn, attenuator, amplifier,
 * radio or reader the Device is takes it (Kent Place's CSD2X2VRU, AT10A and NQ-GA40P3; Cape May's AD64).
 */
const NO_MODEL_KINDS = new Set<string>(["doorContact", "rex", "lock", "strike", "maglock", "exitDevice", "pushButton", "mountKit", "junctionBox", "powerTransfer", "telecomOutlet", "powerSupply", "surgeProtector", "mediaConverter", "glassBreak", "doorOperator", "actuator"]);

export { makerOfModel };

/** Reader models: Verkada AD31-AD64, HID R10/RP40/RK40/RPK40 and Signo, i-PRO MTB15, or words that say reader or keypad. */
const READER_MODEL = /\b(?:AD\d{2}|RP?K?\d{2}|Signo|MTB\d+|reader|keypad)\b/i;

/**
 * The model a Device buys in place of its row's part number: its typed Model, unless that is the row's own, or
 * the row's part number is the fuller SKU of it (Camden: CD63-E typed on CD63-512E-HW keeps the storage size).
 */
function boughtModel(device: Device, row: Typical["parts"][number] | undefined, kind?: string): string {
  // No Model typed: a maker's camera Block buys its own camera, not the one its Typical draws (Battery Garage, blind test
  // set 6 job 01 bug 3: WV-S8544L Blocks on R10 bought R10's WV-S8543).
  const typed = typedModel(device) || (kind === "camera" ? blockCamera(device, row) : "");
  const own = (row?.partNumber ?? "").trim();
  if (!typed || !row || typed.toLowerCase() === own.toLowerCase()) return "";
  // The row's own model typed with its maker in front ("Avigilon 15.0C-H5A-3MH" on R4's 15.0C-H5A-3MH) is the row's own:
  // the same Typical split into two BOM rows, 3 typed and 5 not (blind test set 7, job 03 round 3 gap 6).
  const maker = (row.maker ?? "").trim();
  if (maker && typed.toLowerCase() === `${maker} ${own}`.toLowerCase()) return "";
  // The row's maker and words its own description holds, with no part number ("Primex Bluetooth" on Z11's Sync Bluetooth
  // Analog Clock): it names the row's part, so the row's part number prints, not "Bluetooth" (Baxter ES, blind test set 9
  // job 02 bug 3).
  if (maker && typed.toLowerCase().startsWith(`${maker.toLowerCase()} `) && !/\d/.test(typed)) {
    const described = `${row.description ?? ""}`.toLowerCase();
    if (typed.slice(maker.length).trim().toLowerCase().split(/[\s,]+/).filter(Boolean).every((word) => described.includes(word))) return "";
  }
  // A door's typed Model takes its reader only when it names a reader (Cape May's AD64), not the intercom at that door (Somerset's TD53).
  if (kind === "cardReader" && !READER_MODEL.test(typed)) return "";
  // A row number that only runs on past the typed model in the same word (CSD2X2VRU over a typed CSD2X2VR) is another
  // model, not its fuller SKU: Bogen sells both, and EDC buys the CSD2X2VR at Eastern Regional HS (blind test set 2,
  // job 05 bug B1: System Surveyor parts list "BOG-CSD2X2VR") and the CSD2X2VRU at Schroth (hub job 99). Only a suffix
  // after a dash (CD63 typed on CD63-512E-HW) keeps the row's fuller SKU.
  if (own.toUpperCase().startsWith(typed.toUpperCase()) && /[A-Z0-9]/i.test(own.charAt(typed.length))) return typed;
  // Its model stem: "CD63" of CD63-E; a maker prefix with no digit takes the next part too ("NQ-GA40P3", not "NQ").
  const pieces = typed.toUpperCase().split("-");
  const base = /\d/.test(pieces[0]!) || pieces.length < 2 ? pieces[0]! : `${pieces[0]}-${pieces[1]}`;
  return own.length > typed.length && own.toUpperCase().startsWith(base) ? "" : typed;
}

/**
 * The camera a maker's camera Block buys on a Typical drawn for another camera. A Block of a model its maker stopped selling
 * keeps the Typical's camera when that is the model the maker names in its place (`device add --block "Verkada CB62-TE"
 * --typical Q18` buys Q18's CB63-TE, end-of-sale.ts).
 */
function blockCamera(device: Device, row: Typical["parts"][number] | undefined): string {
  const model = cameraBlockModel(device.blockId);
  const next = model ? endOfSale(model)?.next : undefined;
  if (next && (row?.partNumber ?? "").trim().toUpperCase().startsWith(next.toUpperCase())) return "";
  return model;
}

/** The LENS cabinet a Block with the LENS panel figure stands for: an expansion, a LENS-2, else the LENS IP head end. */
function lensCabinet(block: string): Equipment {
  return /^EXP\b/i.test(block) ? LENS_EXP : /LENS-?3/i.test(block) ? LENS_3_HEAD : /LENS-?2/i.test(block) ? LENS_2_HEAD : LENS_IP_HEAD;
}

/**
 * The room a wireless lock hub hangs in, for whether two hubs can share one supply: its Location, else its spot on the
 * plan, else one shared "nowhere" for hubs with neither (a schedule-only job, as Norwood's).
 */
/** The closet supply for ENGAGE hubs past the first (Altronix AL600ULACMCB: 12 VDC, 6 A). */
export const HUB_CLOSET_SUPPLY = { part: "AL600ULACMCB", amps: 6, description: "Power Supply, 12 VDC 6 A, in the closet, for the Wireless Lock Hubs past the first on each panel's RS-485 bus" } as const;

/** The supplies Verkada's hubs past the first on a panel's bus take, as the BOM buys them and labor prices them. */
export type HubSupplyPlan = {
  /** Each closet's hub supply (AL600ULACMCB): the hubs it feeds and how many supplies, one per 6 A. */
  readonly closets: readonly { readonly key: string; readonly hubs: readonly Device[]; readonly qty: number }[];
  /** AL175ULX supplies where the hubs hang (hubs in one room share one, one per 1.75 A), and the hubs they serve. */
  readonly local: { readonly qty: number; readonly rooms: readonly { readonly hubs: readonly Device[]; readonly qty: number }[]; readonly users: readonly Device[] };
};

/**
 * Verkada's wireless lock hubs chain on one RS-485 bus a panel, but a door port powers one device only (Verkada
 * "Third-Party Wireless Locks": never daisy-chain power from a door port), so the hubs past the first need 12 VDC of
 * their own. Two or more past the first on a panel in a closet share the closet's hub supply, each on its own output
 * (panel-layout/gateway-supply.ts withHubClosetSupply has the evidence; Landing.closetHubSupply marks them): one
 * Altronix AL600ULACMCB a closet, one more per 6 A. The rest each take an Altronix AL175ULX where they hang, one per
 * 1.75 A, hubs in one room sharing one (Norwood, hub job 113 gap 2), as power never runs hub to hub (New Hanover, blind
 * test set 4 job 01, design p.2 "WIRING RULES"). Grouped by the hub's Panel field, else its home closet. An
 * owner-furnished hub keeps the supply it has (South River, hub job 115 gap 4).
 */
export function hubSupplyPlan(host: SetScheduleHost, devices: readonly Device[]): HubSupplyPlan {
  const none: HubSupplyPlan = { closets: [], local: { qty: 0, rooms: [], users: [] } };
  const isHub = (device: Device): boolean => (typicalOf(host, device)?.parts ?? []).some((row) => /^ACCX-HUB-/i.test(row.partNumber));
  const hubs = devices.filter((device) => isWork(device) && !isOwnerFurnished(device) && isHub(device));
  if (hubs.length < 2) return none;
  const groups = new Map<string, Device[]>();
  for (const device of hubs) {
    const key = deviceField(device, "panel").trim().toUpperCase() || `closet:${homeClosetOf(host as never, device)?.closet?.id ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), device]);
  }
  const drawOf = (device: Device): number => ((typicalOf(host, device) ? typicalWiring(typicalOf(host, device)!) : null)?.parts ?? []).reduce((sum, part) => sum + (part.drawMa ?? 0), 0) || 330;
  // The hub the panel powers is the first on its bus (the wall layout's order).
  const builds = panelJob(host as unknown as PanelHost).builds;
  const landed = new Map(builds.flatMap((build) => build.landings.flatMap((landing) => (landing.pimBus === undefined ? [] : landing.door.members.map((member) => [member.id, { landing, build }] as const)))));
  const closetOf = (build: PanelBuild): string => homeClosetOf(host as never, build.panel.device)?.closet?.id ?? `room:${build.panel.room.trim().toLowerCase()}`;
  const closets = new Map<string, Device[]>();
  const local: { hubs: Device[]; qty: number }[] = [];
  const users: Device[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const rest = [...group].sort((a, b) => (landed.get(a.id)?.landing.pimBus ?? 99) - (landed.get(b.id)?.landing.pimBus ?? 99)).slice(1);
    const rooms = new Map<string, Device[]>();
    for (const device of rest) {
      const at = landed.get(device.id);
      if (at?.landing.closetHubSupply) closets.set(closetOf(at.build), [...(closets.get(closetOf(at.build)) ?? []), device]);
      else rooms.set(hubRoom(device), [...(rooms.get(hubRoom(device)) ?? []), device]);
    }
    for (const room of rooms.values()) local.push({ hubs: room, qty: Math.ceil(room.reduce((sum, device) => sum + drawOf(device), 0) / 1000 / 1.75) });
    // Only the hubs an AL175ULX feeds: the first hub runs on its panel, so it was a Block too many on the row ("Where:
    // 2 Blocks" for the one supply H01 gives "1 hub", blind test set 5 job 02 round 6 gap 7).
    const fedHere = new Set([...rooms.values()].flat());
    users.push(...group.filter((device) => fedHere.has(device)));
  }
  return {
    // One per 6 A or per 8 hubs, as Altronix rates the AL600ULACMCB (panel-layout/gateway-supply.ts hubClosetSupplies).
    closets: [...closets].map(([key, list]) => ({ key, hubs: list, qty: hubClosetSupplies(list.reduce((total, device) => total + drawOf(device), 0), list.length) })),
    local: { qty: local.reduce((sum, room) => sum + room.qty, 0), rooms: local, users },
  };
}

/**
 * An Axis speaker's wire guard cage and an outdoor strobe speaker's weathershield (wire-guard.ts; KAL-612 fixes 182,
 * blind test set 11 job 02 round 3, bug B1 and gaps G3, G7). A cage goes over each D4200-VE or C1710 marked
 * --wireGuard yes: American Time's G2002 or G2018, as Worcester's bid buys them (parts list bid pages 60 and 61). Each
 * D4200-VE hung outside takes Axis's TD4802-E. On a Device the owner furnishes, the owner hands both over: Worcester
 * lists the cages and visors under "devices provided by WPS" (bid page 60). A typed line of the same part stands instead.
 */
function axisSpeakerExtras(host: SetScheduleHost, devices: readonly Device[], typedItems: ReadonlySet<string>, parts: Map<string, PartEntry>): void {
  const codesOf = (list: readonly Device[]) => new Set(list.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; }));
  const add = (product: GuardPart, list: readonly Device[]) => {
    if (typedItems.has(product.part.toUpperCase())) return;
    for (const [mine, owner] of [[list.filter((device) => !isOwnerFurnished(device)), false], [list.filter(isOwnerFurnished), true]] as const) {
      if (!mine.length) continue;
      const key = `${owner ? "owner\u0000" : ""}${product.maker.toLowerCase()}\u0000${product.part.toLowerCase()}`;
      parts.set(key, { maker: product.maker, part: product.part, description: product.description, qty: mine.length, codes: codesOf(mine), ids: new Set(mine.map((device) => device.id)), systems: new Set<BomSystem>(mine.map((device) => deviceSystem(host, device))), byOthers: owner, ...(owner ? { owner: true } : {}), pole: false });
    }
  };
  const live = devices.filter((device) => isWork(device) && statusOf(device) !== "relocate");
  const caged = new Map<string, { product: GuardPart; list: Device[] }>();
  for (const device of live.filter(hasWireGuardField)) {
    const product = speakerGuardOf(host as never, device);
    if (!product) continue;
    const entry = caged.get(product.part) ?? { product, list: [] };
    entry.list.push(device);
    caged.set(product.part, entry);
  }
  for (const { product, list } of caged.values()) add(product, list);
  // A Typical that already lists the weathershield buys it on its own parts rows.
  const ownRow = (device: Device) => (typicalOf(host, device)?.parts ?? []).some((row) => /\bTD4802\b/i.test(row.partNumber));
  add(AXIS_STROBE_VISOR, live.filter((device) => outdoorAxisStrobe(host as never, device) && !ownRow(device)));
}

/**
 * What EDC buys with new Schlage wireless locks besides their batteries: the keys and their install jigs. South River
 * ES's calculator (blind test set 5 job 02) buys 300 Schlage 8643T fobs, a Pro-Lock LEBMB jig, an AD400993R jig and 2
 * clamps; Somers Point's (hub job 148, two schools) 200 fobs, 2 jigs and 4 clamps. So: fobs 100 a site (the count is
 * the owner's), one jig for each mortise lock or exit trim line a site, 2 clamps a site with a jig. East Rockaway
 * (blind test set 3 job 02) bought none: an owner's call in docs/research/rule-evidence-audit.md. A typed line of the
 * same part stands instead.
 */
function schlageLockExtras(host: SetScheduleHost, devices: readonly Device[], lockOf: (device: Device) => string, typedItems: ReadonlySet<string>, parts: Map<string, PartEntry>): void {
  const users = devices.filter((device) => /^(Schlage\s+)?(AD-?[34]\d\d|LE|NDE)/i.test(lockOf(device)));
  if (!users.length) return;
  const siteOf = (device: Device) => deviceSite(host, device).trim().toLowerCase();
  const sites = Math.max(1, new Set(users.map(siteOf)).size);
  const entry = (list: readonly Device[], maker: string, part: string, description: string, qty: number): PartEntry => ({ maker, part, description, qty, codes: new Set(list.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; })), ids: new Set(list.map((device) => device.id)), systems: new Set<BomSystem>(list.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
  const typed = (re: RegExp) => [...typedItems].some((item) => re.test(item));
  if (!typed(/^8643/)) parts.set("schlage\u00008643t", entry(users, "Schlage", "8643T", "Encrypted Fob for the Schlage Wireless Locks (100 a site; the owner sets the count)", 100 * sites));
  const jigs = [
    { re: /^(Schlage\s+)?LEB?M/i, part: "LEBMB JIG", words: "Install Jig for the Schlage LE Mortise Locks" },
    { re: /^(Schlage\s+)?AD-?[34]\d\d-?99/i, part: "AD400993R JIG", words: "Install Jig for the Schlage AD-400 Exit Trims" },
  ];
  const jigSites = new Set<string>();
  for (const jig of jigs) {
    const list = users.filter((device) => jig.re.test(lockOf(device)));
    if (!list.length || typed(new RegExp(`^${jig.part.split(" ")[0]}`))) continue;
    const at = new Set(list.map(siteOf));
    at.forEach((site) => jigSites.add(site));
    parts.set(`pro-lock\u0000${jig.part.toLowerCase()}`, entry(list, "Pro-Lock", jig.part, jig.words, Math.max(1, at.size)));
  }
  if (jigSites.size && !typed(/CLAMP/)) parts.set("pro-lock\u0000clamps", entry(users, "Pro-Lock", "Clamps", "Door Clamps for the Install Jigs (2 a site)", 2 * jigSites.size));
}

function hubRoom(device: Device): string {
  const location = deviceField(device, "location").trim().toLowerCase();
  if (location) return `at ${location}`;
  const spot = device.placement;
  return spot.kind === "placed" ? `${spot.sheetId} ${Math.round(spot.xIn)},${Math.round(spot.yIn)}` : "";
}

/**
 * " (one panel, 2 boards)" for ACPs that hold more than one board each: the Blocks row names the panel and its first
 * board's model, and Head End buys each board, so "AC43, 1" beside "AC43, 2" read as three controllers (Avon ES, blind
 * test set 5 job 04; EDC's calculator lists one line, AC42-HW Qty 2). Blank when each panel holds one board.
 */
function panelBoardsWords(host: SetScheduleHost, panels: readonly Device[]): string {
  const ids = new Set(panels.map((device) => device.id));
  const builds = panelJob(host as unknown as PanelHost).builds.filter((build) => ids.has(build.panel.device.id));
  const boards = builds.reduce((sum, build) => sum + build.boards.length, 0);
  // Subpanel enclosures have no controller: the row names their first board, so say what they are, or "ACP (3 panels,
  // 15 boards) LNL-1320-S3, 3" read as three panels that are LNL-1320s (blind test 6 job 02 bug 4).
  const heads = [...new Set(builds.flatMap((build) => (build.controller ? [build.controller.tag] : [])))];
  if (heads.length > 0 && builds.length === panels.length && builds.every((build) => build.controller)) {
    const count = panels.length === 1 ? "one enclosure" : `${panels.length} enclosures`;
    return ` subpanel${panels.length === 1 ? "" : "s"} (${count}, ${boards} board${boards === 1 ? "" : "s"}, on ${listOf(heads)}'s controller${heads.length === 1 ? "" : "s"})`;
  }
  if (boards <= panels.length) return "";
  return ` (${panels.length === 1 ? "one panel" : `${panels.length} panels`}, ${boards} boards)`;
}

/** Every one of these ACPs is a spare iSTAR ACP with no doors, so it has no kit (panel-layout/build.ts spareKit). */
function spareAcps(host: SetScheduleHost, panels: readonly Device[]): boolean {
  const ids = new Set(panels.map((device) => device.id));
  const builds = panelJob(host as unknown as PanelHost).builds.filter((build) => ids.has(build.panel.device.id));
  return builds.length === panels.length && builds.every((build) => build.spare);
}

/** "A", "A and B", "A, B and C". */
const listOf = (words: readonly string[]): string => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

/** A typed Model that is words, not a maker's part ("Owner-furnished motion sensor"): it names no maker. */
function ownerWordsModel(model: string): boolean {
  return /\s/.test(model.trim()) && !productNamedIn(model) && !makerOfModel(model);
}

/**
 * A Typical's heading without its maker and model ("(Verkada BR11)", "(Verkada BP52, Battery, ...)"), for an owner's
 * Device typed in words: the owner's unit is not that maker's, so "Verkada Owner-furnished siren" read as a Verkada part
 * (blind test set 7, job 02 round 2, bug 3).
 */
function withoutMakerModel(heading: string, row: Typical["parts"][number]): string {
  const maker = row.maker.trim();
  const stem = row.partNumber.trim().split("-")[0] ?? "";
  if (!maker || !stem) return heading;
  const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return heading
    .replace(new RegExp(`\\s*\\b${escape(maker)}\\s+${escape(stem)}[\\w-]*`, "gi"), "")
    .replace(/\(\s*,\s*/g, "(")
    .replace(/\s*,\s*\)/g, ")")
    .replace(/\s*\(\s*\)/g, "")
    .trim();
}

/** A door Typical with a reader or intercom of its own (its row then names that unit). */
function doorHasReader(typical: Typical): boolean {
  if (typical.wiring) return typical.wiring.parts.some((part) => part.kind === "cardReader" || part.kind === "intercom");
  return typical.parts.some((part) => /\b(reader|intercom|door station)\b/i.test(part.description));
}

/**
 * What a door keeps, as its Blocks row words it: "reader" for a door that keeps its own reader; for a door with no reader,
 * whose row names its contact (E1, a strike door's A51), the kept parts its Typical has ("contact", "lock and contact"),
 * and only when the row's own part is kept. Blank when the row is bought.
 * St. Joseph HS (blind test set 7, job 04 round 2 bug 1): ten E1 doors kept their contacts (`--keep contact`) and the
 * E1 row still bought 45 DPS-M, 35 new plus the 10 kept. St. Joseph elementary (job 03 bug 2): kept A2 strike doors and
 * E1 contact doors read "(existing reader, kept)", though neither has a reader.
 */
function doorKept(typical: Typical | null, named: Typical["parts"][number] | undefined, device: Device): string {
  // An intrusion sensor kept on the new panel (device status ... new --keep device): listed, not bought (KAL-612 fixes 141).
  // A Typical that already draws the old sensor as kept (I38: a new D9127U at an existing contact) keeps buying its own
  // new part: the kept device is that old sensor, listed by others already (blind test set 9 job 03 bug 2: --keep device
  // on I38 dropped the D9127U to Qty 0).
  if (typical?.kind === "alarm") return keptParts(device).has("device") && !drawsKeptSensor(typical) ? "device" : "";
  const role = typical?.kind === "door" && named && !doorHasReader(typical) ? doorPartRole(named) : null;
  if (!role || role === "box") return keepsReader(device) ? "reader" : "";
  if (!keepsRow(device, named!)) return "";
  const has = new Set(typical!.parts.map(doorPartRole));
  const kept = (["lock", "contact", "rex"] as const satisfies readonly KeptPart[]).filter((part) => has.has(part) && keptParts(device).has(part));
  const words = kept.map((part) => (part === "rex" ? "REX" : part));
  return words.length <= 1 ? (words[0] ?? role) : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/** An alarm Typical whose own drawing holds the old sensor, kept and by others (I38's "Existing Sensor"). */
function drawsKeptSensor(typical: Typical): boolean {
  return (typical.wiring?.parts ?? []).some((part) => part.byOthers === true && /^existing\b/i.test(part.label));
}

function deviceGroup(host: SetScheduleHost, devices: readonly Device[]): SetGroup {
  // A switch in a pole or outdoor enclosure is bought as that enclosure's switch, under Head End (bughunt 14).
  const inEnclosure = new Set(enclosureGearOf(host).flatMap((g) => g.wall.flatMap((item) => (item.deviceId ? [item.deviceId] : []))));
  const buckets = new Map<string, { block: string; category: string; typical: Typical | null; model: string; owner: boolean; others?: boolean; kept?: boolean; keptWords?: string; lock?: boolean; boardMaker?: string; devices: Device[] }>();
  for (const device of devices) {
    const typical = typicalOf(host, device);
    const block = blockOf(host, device)?.name ?? "";
    // A Model typed the same as the Typical's own part number is no different Device.
    // A Device with no Typical yet still buys the Model typed on it (South Amboy's NVR, CPC's Algo 8180).
    const lead = typical ? modelLead(typical) : undefined;
    // The owner's own unit (owner furnished, or its Typical's key row by others) is listed, not bought (Paramus gaps 3, 4).
    // The naming row by others counts even when it is a box no typed Model names (job 127 gap 8: V15's wall cabinet,
    // marked by others for the owner's paging, was still bought).
    const named = typical ? (typical.wiring ? leadPart(typical) : typical.parts.find((part) => part.key === 1)) : undefined;
    // A wireless lock is the door's Device: the Lock Model typed on it is the lock EDC buys, not the owner's "LE Series"
    // (Somers Point, hub job 148 gap 2: LEBMB-GRW-BD-06-626-A-RH... typed on C1 locks was ignored).
    const typedLock = typical && named && lockPart(typical) === named ? deviceField(device, "lockModel").trim() : "";
    const lockModel = typedLock && !/\b(existing|reused?|re-used|by others|owner|locksmith)\b/i.test(typedLock) ? typedLock : "";
    // An ACP reads its first board as the panel layout builds it: a sub-panel run from another's controller is its MR52,
    // though its Model still says LP1502 (OCVTS Jackson, hub job 168 gap 4).
    // It buys by the board's order code and maker, as Head End lists it: the Blocks row said MC-MR52 with no maker where
    // Head End said i-PRO MC-MR52-S3B (OWNCS, blind test 2 round 5 job 09 bug B3).
    const acpBuild = !typical && blockOf(host, device)?.figure === "acp" ? panelJob(host as unknown as PanelHost).builds.find((build) => build.panel.device.id === device.id) : undefined;
    // A board that ships in its kit is not bought alone: the row names the kit, as Head End buys it (Software House
    // iSTAR Ultra SE: USTAR016-SE holds the GCM and two ACMs; KAL-612 fixes 111).
    const kitBoard = acpBuild?.boards[0]?.product.inKit ? acpBuild.enclosure : undefined;
    const firstBoard = kitBoard ?? acpBuild?.boards[0]?.product;
    const panelBoard = kitBoard ? kitBoard.partNumber ?? kitBoard.model : firstBoard ? firstBoard.orderAs ?? firstBoard.model : undefined;
    // A LENS-3 head end on a Typical drawn on the LENS-2 cabinet (X12's PA tie-in) buys EDC's LENSBASE3A, the LENS-2 board
    // with the wireless base station, not a LENS-2 (Amity Orange, blind test round 2 bug 6; Amity LENS-3 quote 2025-05-27).
    const lens3Head = !!named && named.partNumber.trim().toUpperCase() === LENS_2_HEAD.partNumber && isLens3(device);
    // An owner-furnished Device names itself by the Model typed on it, even where its Typical's own unit takes no typed
    // Model (an alarm Typical draws its motion sensor as a REX-like input): 64 owner motion sensors typed "Owner-furnished
    // motion sensor" printed Verkada BR11, a model nobody buys, beside I2, I3 and I5 that printed their Model (blind test
    // set 7, job 02 round 2, gap 8 and bug 3).
    const ownerTyped = typical && !lead && typical.kind !== "door" && isOwnerFurnished(device) ? typedModel(device) : "";
    const model = lens3Head ? LENS_3_HEAD.partNumber : lockModel || (typical ? boughtModel(device, lead?.row, lead?.kind) || ownerTyped : panelBoard ?? typedModel(device));
    const owner = isOwnerFurnished(device) || (!lockModel && Boolean(lead?.row.byOthers ?? named?.byOthers));
    // A unit whose key row another trade or the owner already has (a fire alarm or building alarm relay, I36) is by others,
    // not "owner furnished, contractor installs": the owner furnishes nothing new and the row reads as the part itself
    // says (blind test set 10 job 04 gap 10: six existing building alarm relays read "owner furnished, EDC installs").
    const others = owner && !isOwnerFurnished(device);
    // A door that keeps its own reader on a controller swap: listed, not bought (KAL-693; Norwood, hub job 113 gap 4).
    // A door with no reader keeps what its row names: its contact, or its strike and contact (doorKept below).
    const keptWords = owner ? "" : doorKept(typical, named, device);
    const kept = Boolean(keptWords);
    const key = `${block}\u0000${typical?.id ?? ""}\u0000${model.toLowerCase()}\u0000${owner}\u0000${others}\u0000${keptWords}`;
    const bucket = buckets.get(key) ?? { block, category: categoryNameOf(host, device), typical, model, owner, others, kept, keptWords, lock: !!lockModel, devices: [], ...(panelBoard && firstBoard?.maker ? { boardMaker: firstBoard.maker } : {}) };
    bucket.devices.push(device);
    buckets.set(key, bucket);
  }
  const makers = jobMakers(host, devices);
  const sorted = [...buckets.values()]
    .sort((a, b) => a.category.localeCompare(b.category) || a.block.localeCompare(b.block) || (a.typical && b.typical ? compareTypicals(a.typical, b.typical) : a.typical ? -1 : b.typical ? 1 : 0));
  const rows = sorted
    .map((bucket): SetRow => {
      const typical = bucket.typical;
      // The part that names the Device: key 1, or the lead part its wiring names (V17's controller, not its cabinet).
      const first = typical?.wiring ? leadPart(typical) : typical?.parts.find((part) => part.key === 1);
      const byOthers = !typical && bucket.devices.every((device) => switchDeviceByOthers(host, device));
      // An ACP is drawn on its H Sheet and counted board by board under Head End, not missing a Typical (CLI-E2E-2).
      const panel = !typical && bucket.devices.every((device) => blockOf(host, device)?.figure === "acp" || inEnclosure.has(device.id));
      // Its words name other Typicals as this job numbers them: C1's "(Schlage LE ENGAGE, Type M10)" named a library
      // gateway the job does not hold (Somers Point, hub job 148 gap 2).
      // A library E1 names the input boards its contacts really land on: AMAG's AC8/4 on an AMAG job (monitor-board-words.ts).
      const shown = typical ? withMonitorBoardWords(host, typical) : null;
      let named = typical && shown ? `${typicalCode(typical)} ${typical.library ? jobTypeWords(host as never, shown.subtitle || shown.title, "job codes") : shown.subtitle || shown.title}`.trim() : "";
      // A typed model names the Device in its words too: S1's "WV-S66700-Z3 4K PTZ" bought as WV-X66700-Z3S (Randolph, hub
      // job 159 gap 2). The row's part number, with or without i-PRO's "WV-", gives way to the typed one.
      const own = (first?.partNumber ?? "").trim();
      if (bucket.owner && bucket.model && first && ownerWordsModel(bucket.model)) named = withoutMakerModel(named, first);
      else if (bucket.model && own && !bucket.lock) {
        const bare = own.replace(/^WV-/i, "");
        // A typed model that opens with the row's maker ("2N IP Verso ...") over words that already name the maker ("2N IP
        // Verso Video Intercom") names it once: the BOM read "2N 2N IP Verso" (blind test set 9, job 01, KAL-612 fixes 146).
        const maker = (first?.maker ?? "").trim();
        const lead = maker && bucket.model.toLowerCase().startsWith(`${maker.toLowerCase()} `) ? bucket.model.slice(maker.length + 1) : "";
        const swap = (text: string): string => text.replace(new RegExp(`\\b(WV-)?${bare.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), (hit, wv, at: number) => (wv ? bucket.model : lead && text.slice(0, at).toLowerCase().endsWith(`${maker.toLowerCase()} `) ? lead : bucket.model.replace(/^WV-/i, "")));
        named = swap(named);
      }
      // A spare ACP beside an iSTAR kit with no doors on it buys nothing (panel-layout/build.ts spareKit).
      const spare = panel && spareAcps(host, bucket.devices);
      let what = typical ? (bucket.owner ? `${named} ${bucket.others ? "(by others)" : "(owner furnished, contractor installs)"}` : bucket.kept ? `${named} (existing${bucket.keptWords === "device" ? "" : ` ${bucket.keptWords}`}, kept)` : named) : byOthers ? `${bucket.category} (by others)` : spare ? `${bucket.category}, spare: no doors land on it, so no kit is bought` : panel ? `${bucket.category}${panelBoardsWords(host, bucket.devices)}, see Head End${bucket.devices.every((device) => inEnclosure.has(device.id)) ? "" : " and the Panel Layouts"}` : `${bucket.category}, no Typical yet`;
      // A LENS cabinet is bought whole and drawn on its wall layout: it names itself, it is not short a Typical
      // (look passes 6 and 9: CPC and Calvary printed "LENS, no Typical yet" for their expansions).
      const cabinet = !typical && bucket.devices.every((device) => blockOf(host, device)?.figure === "lensPanel") ? lensCabinet(bucket.block) : null;
      if (cabinet) {
        const [cabinetMaker, cabinetPart] = splitMaker(cabinet.maker, bucket.model || cabinet.partNumber, makers);
        return { deviceIds: bucket.devices.map((device) => device.id), cells: [bucket.block, systemsText(bucket.devices.map((device) => deviceSystem(host, device))), cabinet.description, cabinetMaker, cabinetPart, String(bucket.devices.length), floorsText(bucket.devices, host)] };
      }
      // A LENS-3 wireless part has no Typical (no maker publishes its terminals): its Block names EDC's part, or the
      // parts to pick from when the quote sells more than one (Amity Orange, blind test 04: they printed "Equipment").
      const lens3 = !typical ? LENS3_BLOCK_PARTS[bucket.devices[0]?.blockId ?? ""] : undefined;
      const picked = lens3 && bucket.model ? lens3.find((id) => systemProduct(id).model.toUpperCase() === bucket.model.trim().toUpperCase()) : undefined;
      if (lens3 && (!bucket.model || picked)) {
        const own = picked ? systemProduct(picked) : lens3.length === 1 ? systemProduct(lens3[0]!) : null;
        const words = own ? own.description : `${systemProduct(lens3[0]!).description.replace(/^LENS-3 (Indoor |Small )?/, "LENS-3 ")}, model to pick: ${lens3.map((id) => systemProduct(id).model).join(", ")}`;
        return { deviceIds: bucket.devices.map((device) => device.id), cells: [bucket.block, systemsText(bucket.devices.map((device) => deviceSystem(host, device))), words, own?.maker ?? "", own?.model ?? "", String(bucket.devices.length), floorsText(bucket.devices, host)] };
      }
      if (!typical && bucket.devices.every((device) => isDeskStation(host, device))) {
        return { deviceIds: bucket.devices.map((device) => device.id), cells: [bucket.block, systemsText(bucket.devices.map((device) => deviceSystem(host, device))), `${bucket.category}: ${deskIpad(bucket.model).description}`, deskIpad(bucket.model).maker, deskIpad(bucket.model).part, String(bucket.devices.length), floorsText(bucket.devices, host)] };
      }
      // A phone placed as a desk station names its own product ("Nyquist VoIP Staff Phone"), not "no Typical yet".
      const phone = !typical && bucket.model && bucket.devices.every((device) => blockOf(host, device)?.figure === "deskStation") ? productNamedIn(bucket.model) : null;
      if (phone) what = `${bucket.category}: ${phone.description}`;
      // EDC's bell controller has no Typical by design (bell-controller.ts): it names itself, it is not short one.
      if (!typical && bucket.devices.every(isBellController)) what = BELL_CONTROLLER_WORDS;
      // A typed model Plot knows takes that product's maker, as its parts row does (Specialty Steel's LENSSPKR8 read Bogen).
      const typedMaker = bucket.model ? bucket.boardMaker ?? productNamedIn(bucket.model)?.maker ?? makerOfModel(bucket.model) : undefined;
      // Words typed for the model ("Existing long-range vehicle tag reader") name another product, not the row's maker's:
      // no maker unless the words lead with one (Berje Carteret, hub job 136 gap 7 printed Verkada). A bare part number
      // (AD64) is still the row maker's.
      const wordsModel = !typedMaker && /\s/.test(bucket.model.trim());
      // EDC's own number for a maker's part (LENSSPKR2) buys the maker's part, and the row still names EDC's number.
      const sold = bucket.model && !bucket.lock ? edcSoldAs(bucket.model) ?? stockAsDrawn(bucket.model, first) : null;
      const [maker, part] = bucket.lock ? typedLockParts(bucket.model, first?.maker ?? "") : splitMaker(sold?.maker ?? typedMaker ?? (wordsModel ? "" : first?.maker ?? ""), sold?.model ?? (bucket.model || (first?.partNumber ?? "")), makers);
      if (sold) what = `${what}, EDC ${sold.edcPart}`;
      // A kept reader is listed, not bought: its row buys none (blind test set 4 job 01, gap 4: 15 kept AD-400 wireless
      // locks printed "Qty 15" beside "(existing reader, kept)", and a buyer read that as a purchase).
      // An alarm contact on a pair of doors buys one a leaf (KAL-612 fixes 162 item 3): its row is marked one per leaf.
      const leaves = typical?.kind === "alarm" && first?.perLeaf ? bucket.devices.reduce((sum, device) => sum + deviceLeaves(device, typical), 0) : bucket.devices.length;
      const qty = bucket.kept ? "0" : String(packed(maker, part, leaves * Math.max(1, first?.qty ?? 1)).qty);
      return {
        deviceIds: bucket.devices.map((device) => device.id),
        cells: [typical ? typicalCode(typical) : bucket.block, systemsText(bucket.devices.map((device) => deviceSystem(host, device))), `${what}${bucket.kept ? "" : packed(maker, part, leaves * Math.max(1, first?.qty ?? 1)).words}`, typical ? tbd(maker, !!bucket.owner && !maker) : bucket.model ? maker : "", typical ? tbd(part, !!bucket.owner && !part) : bucket.model ? part : "", qty, floorsText(bucket.devices, host)],
      };
    })
    // An owner-furnished Device with no Typical (a master station placed as a desk station) is listed, not bought: its row
    // read "Aiphone IX-MV7-W" like a purchase (blind test set 7, job 02, gap 6).
    .map((row, at) => (!sorted[at]!.typical && sorted[at]!.owner && !/\bowner furnished\b/i.test(row.cells[2] ?? "") ? { ...row, cells: row.cells.map((cell, i) => (i === 2 ? `${cell} ${OWNER_WORDS}` : cell)) } : row));
  return { heading: "Blocks", rows: bySystem(rows, 1) };
}

/**
 * A Typical's junction box with no maker or part ("Junction Box (See Note 2)": the box at the nearest accessible spot)
 * is a stock box from the supply house, not an unknown: it buys as a 4" square box, weatherproof outside, field supplied.
 * It read "Junction Box, TBD, TBD" (Greenwich PD gap 3).
 */
function genericBox(typical: Typical, part: Typical["parts"][number]): Typical["parts"][number] {
  if (part.maker.trim() || part.partNumber.trim() || part.byOthers || !/^junction box\b/i.test(part.description.trim())) return part;
  const views = (typicalWiring(typical)?.context as { views?: { exterior?: boolean }[] } | undefined)?.views ?? [];
  const outside = views.some((view) => view.exterior) || /exterior|outdoor/i.test(`${typical.title} ${typical.subtitle}`);
  return { ...part, description: `Junction Box, 4" Square${outside ? ", Weatherproof" : ""}`, maker: "Generic", partNumber: "Field supplied" };
}

/**
 * A relocated camera is the owner's, moved, but its new spot takes new mounts: EDC buys the Typical's mount, bracket
 * and box rows for it, never the camera, its license or its surge (Sea Girt Library, hub job 120 gap 1: CJBOX 3, LBRAC
 * 10, SJBOX 11 against the calculator's 8, 16 and 14).
 */
const MOUNT_ROW = /\b(mount|bracket|j-?box|junction box|back ?box|arm|adapter|pendant|plate|cap|pole)\b|ACC-MNT-/i;
/** Door hardware a locksmith or the door vendor electrifies: the lock and what carries power to it. */
const DOOR_HARDWARE_ROW = /\b(lock|strike|exit device|panic|latch|power transfer|EPT-\d+|transfer hinge|electrified hinge|door loop)\b/i;

/**
 * i-PRO's "S" PTZ (WV-X66700-Z3S) hangs on the S version of its mounts: System Surveyor's BOM buys WV-QWL506S-W and
 * WV-QSR506S-W for it where the Typical draws the plain WV-QWL506-W (Randolph, hub job 159 note 6).
 */
function sVariantMounts(part: TypicalPart, users: readonly Device[]): (readonly [TypicalPart, readonly Device[]])[] {
  const number = part.partNumber.trim();
  if (!/^WV-Q[A-Z]{2}\d{3}-W$/i.test(number)) return [[part, users]];
  const sModel = (device: Device): boolean => /^WV-X\w+-Z\d+S$/i.test(deviceField(device, "model").trim());
  const plain = users.filter((device) => !sModel(device));
  const s = users.filter(sModel);
  return [...(plain.length ? [[part, plain] as const] : []), ...(s.length ? [[{ ...part, partNumber: number.replace(/-W$/i, "S-W") }, s] as const] : [])];
}

/**
 * An i-PRO camera on a building corner hangs its wall mount on i-PRO's corner mount: System Surveyor buys a WV-QCN500-W
 * per corner multi-sensor and a WV-QCN500S-W for the S PTZ (Randolph, hub job 159 gap 3). Type "corner" in the Device's
 * Surface or Location and the row is bought for it, when its Typical hangs on an i-PRO wall mount (WV-QWLnnn).
 * A corner Typical that buys its own corner mount (N62, R11) is bought it once, not again from its words: set 10 job 01
 * (round 2 bug 2) bought 8 WV-QCN500-W for 4 N62 cameras whose Location said "corner"; O01 draws one a camera.
 */
function cornerMounts(typical: Typical, users: readonly Device[]): (readonly [TypicalPart, readonly Device[]])[] {
  if (!typical.parts.some((row) => /^WV-QWL\d{3}S?-W$/i.test(row.partNumber.trim()))) return [];
  if (typical.parts.some((row) => /^WV-QCN\d{3}S?-W$/i.test(row.partNumber.trim()))) return [];
  const corner = users.filter((device) => /\bcorner\b/i.test(`${deviceField(device, "surface")} ${deviceField(device, "location")}`));
  const sModel = (device: Device): boolean => /^WV-X\w+-Z\d+S$/i.test(deviceField(device, "model").trim());
  const row = (partNumber: string): TypicalPart => ({ key: 0, description: "Corner Mount Adapter", maker: "i-PRO", partNumber, byOthers: false });
  const plain = corner.filter((device) => !sModel(device));
  const s = corner.filter(sModel);
  return [...(plain.length ? [[row("WV-QCN500-W"), plain] as const] : []), ...(s.length ? [[row("WV-QCN500S-W"), s] as const] : [])];
}

function boughtFor(host: SetScheduleHost, part: TypicalPart, device: Device): boolean {
  // The door's Hardware field says its lock hardware is by others ("By others", "Locksmith"): the lock and the transfer
  // that carries its power come with it, not from EDC (Union Catholic, hub job 147 gap 2 bought 13 EPT-10).
  // A takeover door keeps its lock, contact, REX, box and wiring and takes only a new reader: Hardware "Existing, reader
  // swap only" buys none of its Typical's rows (Pinelands, hub job 161 gap 1). The reader is the lead row, never listed here.
  if (readerSwapOnly(device) && !/license/i.test(part.description)) return false;
  // A door's lock, contact or REX said existing and kept (device status ... --keep) is not bought (KAL-693, Lopatcong MS).
  if (keepsRow(device, part, typicalOf(host, device))) return false;
  // A vandal-resistant call switch drawn alone in the room (V40) stands in for the speaker's own decora switch (V38's
  // NQ-E7020): the room buys one switch (blind test set 9 job 02 round 5 bug 1; call-switch-pair.ts).
  if (replacedCallSwitchSpeakers(host as never).has(device.id) && isCallSwitchRow(typicalOf(host, device), part)) return false;
  // A door with no lock buys no lock, transfer or release relay (Paterson, hub job 164 gap 2).
  if (doorHasNoLock(device) && (DOOR_HARDWARE_ROW.test(`${part.description} ${part.partNumber}`) || /\brelay\b|ACC-IOX-RELAY/i.test(`${part.description} ${part.partNumber}`))) return false;
  if (/\bby others\b|\blocksmith\b|\bowner\b/i.test(deviceField(device, "hardware")) && DOOR_HARDWARE_ROW.test(`${part.description} ${part.partNumber}`)) return false;
  // A replaced camera goes up on the old one's back box: no junction box or box mount (Greenwich Twp, hub job 150 gap 4:
  // 130 JBOX mounts and 7 field boxes on a forklift the calculators buy only arms and brackets for).
  if (statusOf(device) === "replace" && blockOf(host, device)?.categoryId === "cameras" && /\bJBOX\b|junction box|back ?box/i.test(`${part.description} ${part.partNumber}`)) return false;
  // An Aruba AP's Typical draws both of its mounts, the T-rail clip (AP-MNT-B) and the flat box mount (AP-MNT-E): the
  // ceiling buys one (Escher SRO, hub job 154 gap 1: 29 of each). Hard ceilings take the flat mount; a lay-in grid, or a
  // ceiling no one has named yet, the T-rail.
  const apMount = /\bAP-MNT-([BE])\b/i.exec(part.partNumber)?.[1]?.toUpperCase();
  // An intercom's rain hood is for weather: an indoor entry off a corridor takes none (Center Square, hub job 157 gap 1).
  if (/^ACC-INT-HOOD/i.test(part.partNumber.trim()) && /\b(interior|indoor|inside|corridor|hallway|suite|lobby)\b/i.test(`${deviceField(device, "location")} ${deviceField(device, "surface")} ${deviceField(device, "wallType")}`) && !/\b(exterior|outdoor|outside)\b/i.test(deviceField(device, "location"))) return false;
  // An AP swapped to another maker's (a UniFi U7-Pro) takes neither Aruba mount (Rocket Sports, hub job 146 gap 6).
  if (apMount && typicalOf(host, device)?.parts.some((row) => /access point/i.test(row.description) && row.maker.trim() && !/aruba/i.test(row.maker))) return false;
  if (apMount) {
    const hard = /gypsum|drywall|sheetrock|hard|slab|concrete|deck|surface|open|exposed|wall/i.test(`${deviceField(device, "ceilingType")} ${deviceField(device, "surface")}`);
    if ((apMount === "B") === hard) return false;
  }
  // A camera model typed from another maker (an Eagle Eye dome on the generic Axis C Block) takes none of the drawn
  // maker's mounts: its own mount is the installer's to pick (hub job 160 gap 2).
  const typedMaker = makerOfModel(deviceField(device, "model"));
  if (typedMaker && part.maker.trim() && MOUNT_ROW.test(`${part.description} ${part.partNumber}`) && blockOf(host, device)?.categoryId === "cameras" && !part.maker.toLowerCase().startsWith(typedMaker.toLowerCase().split(" ")[0]!)) return false;
  if (statusOf(device) !== "relocate") return true;
  // A relocated door moves its reader: the new door's lock, contact and box are new (South River trailer, hub job 116 gap 5).
  // The reader itself is the lead row, which partGroup never lists.
  if (typicalOf(host, device)?.kind === "door") return true;
  return blockOf(host, device)?.categoryId === "cameras" && MOUNT_ROW.test(`${part.description} ${part.partNumber}`) && !/surge|license/i.test(part.description);
}

/**
 * An owner-furnished Device's accessories from its own maker come in the owner's order with it: a BP52 the owner buys
 * from Verkada brings its ACC-CEL-LTE-2 and ACC-VBX-200WH (Clifton, hub job 124 gap 3). Another maker's part (a lock,
 * a box, cable) is still EDC's.
 */
function ownersAccessory(device: Device, part: TypicalPart, lead: TypicalPart | undefined): boolean {
  if (!isOwnerFurnished(device) || !lead) return false;
  const maker = lead.maker.trim().toLowerCase();
  return !!maker && part.maker.trim().toLowerCase() === maker;
}

/**
 * An owner-furnished camera's mount from the camera's own maker (an Axis T94N01D pendant kit under an Axis P3737-PLE):
 * the owner hands it over with the camera, so the BOM lists it "owner furnished, install only" instead of leaving it
 * off. DLMS bid 8589-M6 p.1: "Cameras, mounts, and illuminators will be provided by the WPS"; the BOM listed only the
 * camera and the surge protector (blind test 11 job 04 gap 5, KAL-612 fixes 173 item 3). An IR illuminator's bracket
 * counts the same.
 */
function ownersCameraMount(host: SetScheduleHost, device: Device, part: TypicalPart, lead: TypicalPart | undefined): boolean {
  // A mount the catalog knows counts by its part number: R56 keys the T91A64 as "Corner Kit".
  const mount = MOUNT_ROW.test(`${part.description} ${part.partNumber}`) || part.partNumber.trim().toUpperCase() in MOUNTS;
  if (!ownersAccessory(device, part, lead) || !mount || /surge|license/i.test(part.description)) return false;
  return blockOf(host, device)?.categoryId === "cameras" || isIlluminatorDevice(blockOf(host, device), typicalOf(host, device));
}

/** A Nyquist phone on the plan (NQ-T1000, sold as LENSNQPHONB, or NQ-T1100), by its Model or its Typical's lead part. */
function isNyquistPhone(host: SetScheduleHost, device: Device): boolean {
  // The NQ-ZPMS-G2 gooseneck mic is the office's paging station too: EDC's OWNCS design draws it with no admin phone (job 08, p.7).
  const phone = (product: SystemProduct): boolean => product.id === "nq-t1000" || product.id === "nq-t1100" || product.id === "nq-zpms-g2";
  if (productNamedIn(deviceField(device, "model"), phone)) return true;
  const typical = typicalOf(host, device);
  const lead = typical ? (typical.wiring ? leadPart(typical) : typical.parts.find((part) => part.key === 1)) : undefined;
  return !!lead && !!productNamedIn(lead.partNumber, phone);
}

/** owner: the owner hands it over with an owner-furnished Device on a job the owner furnishes (listed, not bought). */
type PartEntry = { maker: string; part: string; description: string; qty: number; codes: Set<string>; ids: Set<string>; systems: Set<BomSystem>; byOthers: boolean; owner?: boolean; pole: boolean; /** Tags of Blocks Plot adds with no Device (an added zone expander), listed after the count. */ added?: string[] };

/** The words an owner-furnished row Plot adds carries: listed, never bought. */
const OWNER_WORDS = "(owner furnished, install only)";

/**
 * The C4000 software bundle each Nyquist system controller is bought with, sized to the zones it pages: B1 up to 3
 * zones, B2 up to 9, B3 up to 24 (paging-design.md 4a; Bogen 750-00031E). The licence runs on one controller, so two
 * schools with a controller each buy one bundle each, each sized to its own school's zones: Amity sells one
 * NQ-C4000-B1 (3 zones) per school (blind test 04, PAGING Bethany p3: "Zones, Quantity 3 - LENSNQ4SB1"; KAL-694),
 * Linwood's calculator two B1 for two schools (hub job 112), New Hanover's a B2 per school (hub job 107). One
 * 9-zone B2 for both of Amity's schools was wrong.
 */
function c4000Bundles(host: SetScheduleHost, controller: PartEntry, devices: readonly Device[]): [string, PartEntry][] {
  const users = devices.filter((device) => controller.ids.has(device.id));
  const one = (zones: number) => systemProduct(zones <= 3 ? "nq-c4000-b1" : zones <= 9 ? "nq-c4000-b2" : "nq-c4000-b3");
  const plural = (zones: number) => `${zones} zone${zones === 1 ? "" : "s"}`;
  if (users.length <= 1) {
    // Existing-wiring zones an amplifier lists count too (Linwood, hub job 112 gap 1).
    const zones = jobZoneCount(host as never);
    const bundle = one(zones);
    return [["bogen\u0000c4000", { ...controller, part: bundle.model, description: `${bundle.description} (${plural(zones)} on the job)`, codes: new Set(controller.codes), ids: new Set(controller.ids), systems: new Set(controller.systems), pole: false }]];
  }
  // Each controller pages the zones its own closet's amplifiers list, as Issue's bundle check counts them; with no
  // closet, the zones of its own site.
  const closetOf = (device: Device): string => homeClosetOf(host as never, device)?.closet?.id ?? "";
  const mine = (user: Device) => (amp: Device): boolean => (closetOf(user) && closetOf(amp) ? closetOf(amp) === closetOf(user) : deviceSite(host, amp) === deviceSite(host, user));
  const byModel = new Map<string, { bundle: SystemProduct; users: Device[]; words: string[] }>();
  for (const user of users) {
    const zones = jobZoneCount(host as never, mine(user));
    const bundle = one(zones);
    const group = byModel.get(bundle.model) ?? { bundle, users: [], words: [] };
    group.users.push(user);
    group.words.push(`${deviceSite(host, user) || user.name}: ${plural(zones)}`);
    byModel.set(bundle.model, group);
  }
  return [...byModel.values()].map(({ bundle, users: mineUsers, words }) => [`bogen\u0000c4000\u0000${bundle.model.toLowerCase()}`, {
    ...controller, part: bundle.model, qty: mineUsers.length,
    description: `${bundle.description}, one for each system controller (${words.join("; ")})`,
    codes: new Set(controller.codes), ids: new Set(mineUsers.map((device) => device.id)), systems: new Set(controller.systems), pole: false,
  }]);
}

function partGroup(host: SetScheduleHost, devices: readonly Device[]): SetGroup {
  const uses = new Map<string, { typical: Typical; devices: Device[] }>();
  for (const device of devices) {
    const typical = typicalOf(host, device);
    if (!typical) continue;
    const use = uses.get(typical.id) ?? { typical, devices: [] };
    use.devices.push(device);
    uses.set(typical.id, use);
  }
  const parts = new Map<string, PartEntry>();
  // A camera landed on a pole enclosure's own surge protector buys no second one from its Typical (ClickUp rebuild Englewood 16).
  // Only the same part: a radio's own Ubiquiti protector at the dish is a second, different one.
  const boxSurge = enclosureGearOf(host).flatMap((g) => g.wall.filter((item) => item.kind === "surge"));
  const boxSurgeParts = new Set(boxSurge.map((item) => item.partNumber.trim().toUpperCase()));
  const boxSurged = new Set(boxSurge.flatMap((item) => item.lands.map((land) => land.deviceId)));
  const leadControllers: { code: string; users: Device[] }[] = [];
  const exitReaders = exitReaderIdsOf(host);
  const integratorOnly = integratorOnlyIds(host as never);
  for (const { typical, devices: allUsers } of uses.values()) {
    const poleBoxes = poleBoxKeys(typical);
    // The part the Devices row prints (deviceGroup's lead), even one a typed Model never names (a BR33 panic button).
    const lead = typical.wiring ? leadPart(typical) : typical.parts.find((part) => part.key === 1);
    const lock = lockPart(typical);
    // A Nyquist controller that names the head end is bought on its Devices row, yet it still takes its C4000 bundle below.
    if (lead && lead.partNumber.trim().toUpperCase() === "NQ-SYSCTRL" && !lead.byOthers && !lead.existing) {
      const users = allUsers.filter((device) => !isOwnerFurnished(device));
      if (users.length) leadControllers.push({ code: typicalCode(typical), users });
    }
    // The part that names the Device is bought on its Devices row (maker, part, count): listed again here it counted
    // each camera twice (Greenwich PD gap 2, East Brunswick gap 2).
    // A count left in an older library copy's number ("61110-RW6 (Qty 2)") is the row's Qty, not its part number.
    const rows = typical.parts.map((part) => (/\s\(Qty \d+\)$/i.test(part.partNumber) ? { ...part, partNumber: part.partNumber.replace(/\s*\(Qty \d+\)$/i, "") } : part)).flatMap((part, at) =>
      typical.parts[at] === lead
        ? []
        : typical.parts[at] === lock
          ? byLockModel(allUsers, part).map(([swap, users]) => [swap ?? part, users] as const)
          : sVariantMounts(part, allUsers),
    ).concat(cornerMounts(typical, allUsers));
    for (const [typed, given] of rows) {
      // A Verkada junction box mount is the camera's box: the stock box beside it is not bought too (Haven at Davidson,
      // hub job 119 gap 5).
      if (typed !== genericBox(typical, typed) && typical.parts.some((row) => /^ACC-MNT-\w*JBOX/i.test(row.partNumber.trim()))) continue;
      // On a job the owner furnishes, the contractor buys the boxes the library prints by others (owner-furnish.ts).
      const part = genericBox(typical, contractorBox(host as never, typical, typed, given));
      // A head end whose amplifier the AMP Devices replace buys none (hub job 99 gap 1).
      // An all-IP job's head end needs no matrix mixer preamp either: no 70 V zone to feed (Newmark, hub job 142 gap 1).
      const idlePreamp = /^NQ-P0100\b/i.test(part.partNumber.trim()) && allIpPaging(host as never);
      const partUsers = idlePreamp ? [] : productNamedIn(part.partNumber, isAmpProduct) ? given.filter((device) => !headEndAmpUnused(host as never, device)) : given;
      // A garage camera goes on the surface: it needs no tile mount (camera.ts surfaceInGarage).
      const mounted = TILE_MOUNTS.has(part.partNumber.trim().toUpperCase()) ? partUsers.filter((device) => !surfaceInGarage(host, device, typical)) : partUsers;
      // The paging cabinet of an amplifier its Typical puts in the existing rack is not bought (Rumson, hub job 145 gap 1).
      // A Nyquist head end or amplifier on the owner's rack or network buys no cabinet, paging switch or ATA there
      // (blind test set 2, job 05; paging-owner-gear.ts).
      const racked = (part.partNumber.trim().toUpperCase() === PAGING_CABINET && inExistingRack(typical) ? [] : mounted).filter((device) => !ownerGearSkips(host as never, typical, part, device));
      // An exit reader buys its reader, never a second lock, contact, REX or box for its door (blind test round 2 bug 1).
      // The EverAlert integrator drawn beside LENS buys no display: each sign mark buys its one (lens-sign-typicals.ts).
      const signed = SIGN_DISPLAY.test(part.partNumber.trim()) ? racked.filter((device) => !integratorOnly.has(device.id)) : racked;
      const users = (boxSurgeParts.has(part.partNumber.trim().toUpperCase()) && !part.byOthers ? signed.filter((device) => !boxSurged.has(device.id)) : signed).filter((device) => boughtFor(host, typed, device) && (!ownersAccessory(device, typed, lead) || ownersCameraMount(host, device, typed, lead)) && (!exitReaders.has(device.id) || exitReaderBuys(typical, typed)));
      // An existing part stays on site: nothing to buy (River Edge 4).
      if (users.length === 0 || part.existing || EXISTING_ROW.test(part.description) || partQty(part) === 0) continue;
      // A part that comes in another's box ("Wall Mount Bracket (included with PWM485W)", "Pendant Cap (included with
      // Camera)") is drawn and keyed, but the other row buys it (Wildwood, hub job 71: it printed a TBD row).
      // So is an option ordered in another part's number: the AD-400's DPS "(ordered in the trim part number)", or a lock's
      // built-in DPS (Woodland Park, hub job 118 gap 1; Norwood, job 113 gap 6).
      // A row built into the lock is keyed "(part of the lock)" and bought in the lock's own number (Manchester Phase 3,
      // ClickUp job 32 gap 18: 18 C1 and C3 door position sensors on the BOM). Older C1 and C2 copies say "lock option DPS".
      if (part.partOfLock || /\block option\b/i.test(part.description)) continue;
      if (/\(included with\b|\bordered in the\b|\bno separate part\b|\b(built.?in|included|integral)\b.*\b(dps|door position)|\b(dps|door position)\b.*\b(built.?in(to)?|integral|in the (lock|trim))\b/i.test(part.description) || /\boption$/i.test(part.partNumber.trim())) continue;
      // "Junction Box (See Note 2)" points at a note on the detail Sheet; on this Sheet there is no Note 2 (look pass 11).
      const words = part.description.replace(/\s*\(see note \d+[a-z]?\)/gi, "");
      // A part number that names no part ("TBD", "Model to confirm") is no one part: a receiver, a tablet, desk mics and
      // a handheld all typed TBD made one row of 7 under the receiver's words (Riverdale, hub job 108 gap 4).
      const named = part.partNumber && !NO_MODEL.test(part.partNumber.trim());
      const key = named ? `${part.maker}\u0000${part.partNumber}`.toLowerCase() : `${part.maker}\u0000${part.partNumber}\u0000${words}`.toLowerCase();
      // A key row that says "(by others)" is by others, though the part was not marked so (bughunt 27: the pole box read TBD).
      const byOthers = part.byOthers || /\(by others\)\s*$/i.test(part.description);
      // A row that counts more than one per Device (two panel pairs on a pole) buys that many each (Camden gap 4).
      // "(1 in the kit)": that many come in the lead part's kit, so the row buys the rest (Woodbury, hub job 103 gap 4: the
      // WilsonPro 460149 kit holds one donor, one dome and one surge, and the calculator buys only the extra ones).
      const inKit = Number(/\b(\d+) (?:in|come in|ships? in) the kit\b/i.exec(part.description)?.[1] ?? 0);
      const each = Math.max(0, partQty(part) - inKit);
      if (each === 0) continue;
      // On a job the owner furnishes, the owner hands over an owner-furnished Device's own parts (contacts, REX, a door
      // station): listed on their own row, not bought (owner-furnish.ts; blind test set 7, job 02, gap 6).
      const held = byOthers ? [] : users.filter((device) => ownerHoldsPart(host as never, typical, typed, device) || ownersCameraMount(host, device, typed, lead));
      const bought = held.length ? users.filter((device) => !held.includes(device)) : users;
      for (const [list, owner] of [[bought, false], [held, true]] as const) {
        if (list.length === 0) continue;
        const at = owner ? `owner\u0000${key}` : key;
        const entry = parts.get(at) ?? { maker: part.maker, part: part.partNumber, description: words.replace(/\s*\(by others\)\s*$/i, ""), qty: 0, codes: new Set<string>(), ids: new Set<string>(), systems: new Set<BomSystem>(), byOthers: byOthers || owner, ...(owner ? { owner: true } : {}), pole: poleBoxes.has(part.key) };
        // A row on each leaf buys twice on a pair of doors (Whippany Actuation, job 95 gap 2; Mountainside, job 17 gap 15).
        // A pair typed on a single-door Typical buys its door contact on each leaf (door-leaves.ts rowLeaves; fixes 163).
        // A Purvis head end's ARXM, DRG and amplifier rows buy what lands on it: an ARXM for each 8 zones, a DRG for each 8
        // dorm remotes, an amplifier for each 200 W (paging-purvis.ts; blind test set 11 job 03 gap 6).
        entry.qty += list.reduce((sum, device) => sum + (purvisPartQty(host as never, device, `${part.partNumber} ${part.description}`) ?? each) * rowLeaves(part, device, typical), 0);
        entry.codes.add(typicalCode(typical));
        for (const device of list) entry.systems.add(deviceSystem(host, device));
        list.forEach((device) => entry.ids.add(device.id));
        parts.set(at, entry);
      }
    }
  }
  // Cameras on one pole share its box (bughunt 27): one box a pole.
  const byId = new Map(devices.map((device) => [device.id, device]));
  for (const entry of parts.values()) if (entry.pole) entry.qty = poleCount(host, [...entry.ids].map((id) => byId.get(id)!));
  // An amplifier that rides in the head end's cabinet, or shares another amplifier's, buys no cabinet of its own.
  const cabinet = [...parts.values()].find((entry) => entry.part === PAGING_CABINET);
  if (cabinet) cabinet.qty -= Math.min(cabinet.qty - 1, sharedAmpCabinets(host, devices, (device) => typicalOf(host, device), (device) => headEndAmpUnused(host as never, device), (device) => inOwnersRack(host as never, device)));
  // A bank of turnstile lanes: its pedestals, power supplies, desk controller and the cables to each master, as
  // Schneider's turnstile diagram counts them, in place of T1's one-pedestal-a-lane row (bom-turnstile.ts).
  for (const [key, lane] of [...parts]) {
    if (!lane.byOthers || !TURNSTILE_LANE_ROW.test(lane.description)) continue;
    parts.delete(key);
    const banks = new Map<string, number>();
    for (const id of lane.ids) {
      const at = byId.get(id)?.placement;
      const sheet = at?.kind === "placed" ? at.sheetId : "";
      banks.set(sheet, (banks.get(sheet) ?? 0) + 1);
    }
    // The control and power cables are bought by the foot under Cables, once they have a code (turnstile-runs.ts).
    const coded = new Set([turnstileCableType(host, CONTROL_CODE) ? "control" : "", turnstileCableType(host, POWER_CODE) ? "power" : ""]);
    for (const row of turnstileBankRows([...banks.values()])) {
      if ((coded.has("control") && /^Turnstile Control Cable\b/.test(row.description)) || (coded.has("power") && /^Turnstile Power Cable\b/.test(row.description))) continue;
      parts.set(`\u0000turnstile\u0000${row.description.toLowerCase()}`, { maker: "", part: "", description: row.description, qty: row.qty, codes: new Set(lane.codes), ids: new Set(lane.ids), systems: new Set(lane.systems), byOthers: row.byOthers, pole: false });
    }
  }
  const desks = devices.filter((device) => isDeskStation(host, device));
  if (desks.length) {
    const block = blockOf(host, desks[0]!)?.name ?? "DS";
    parts.set("\u0000desk-stand", { maker: DESK_STAND.maker, part: DESK_STAND.part, description: DESK_STAND.description, qty: desks.length, codes: new Set([block]), ids: new Set(desks.map((device) => device.id)), systems: new Set(desks.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
  }
  // A site with Verkada intercoms and no desk station drawn takes one: the iPad and its stand (desk-station-default.ts).
  const deskSites = defaultDeskStations(host, devices);
  if (deskSites.length) {
    const users = deskSites.flatMap((site) => site.intercoms);
    const entry = (part: { maker: string; part: string; description: string }) => ({ maker: part.maker, part: part.part, description: part.description, qty: deskSites.length, codes: new Set(users.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; })), ids: new Set(users.map((device) => device.id)), systems: new Set(users.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
    parts.set("\u0000desk-default-ipad", entry({ ...DESK_IPAD, description: `${DESK_IPAD.description.replace(/\)$/, "")}, one a site with intercoms)` }));
    const stand = parts.get("\u0000desk-stand");
    if (stand) { stand.qty += deskSites.length; users.forEach((device) => stand.ids.add(device.id)); }
    else parts.set("\u0000desk-stand", entry(DESK_STAND));
  }
  // A camera on reused coax reaches its closet's coax switch through an NVT EC-Link at the camera: one each, the Plus
  // (PoE+) for a PoE++ camera or one on an EC10 head end, unless its Typical keys one (Collier NYC and Hardyston, hub jobs 135, 129 and 125: all
  // were bom adds). The coax switch itself is the closet's typed switch box.
  const onCoax = devices.filter((device) => {
    if (device.cable?.kind !== "list" || !isWork(device)) return false;
    if (!device.cable.items.some((item) => isCoaxReuseType(host.cableTypes?.find((type) => type.id === item.cableTypeId)))) return false;
    return !(typicalOf(host, device)?.parts ?? []).some((row) => /\bNV-?EC|EC-?Link/i.test(`${row.partNumber} ${row.description}`) && !/junction box|houses/i.test(row.description));
  });
  const linkClosets = closetsOf(host as never);
  const ecOnly = new Map<string, boolean>();
  const onEc = (device: Device): boolean => {
    const closet = homeClosetOf(host as never, device)?.closet;
    if (!closet) return false;
    if (!ecOnly.has(closet.id)) ecOnly.set(closet.id, coaxOnEcHeadEnd(host as never, linkClosets.find((one) => one.id === closet.id) ?? closet));
    return ecOnly.get(closet.id)!;
  };
  for (const plus of [false, true]) {
    const users = onCoax.filter((device) => (needsPoePlusPlus(host as never, device) || onEc(device)) === plus);
    if (users.length === 0) continue;
    const part = plus ? "NV-ECLK-PLS" : "NV-ECLK";
    const words = plus ? "EC-Link Plus Ethernet over Coax Adapter (PoE+), at the camera" : "EC-Link Ethernet over Coax Adapter, at the camera";
    const entry = parts.get(`nvt\u0000${part.toLowerCase()}`) ?? { maker: "NVT", part, description: words, qty: 0, codes: new Set<string>(), ids: new Set<string>(), systems: new Set<BomSystem>(), byOthers: false, pole: false };
    entry.qty += users.length;
    for (const device of users) {
      entry.ids.add(device.id);
      entry.systems.add(deviceSystem(host, device));
      const typical = typicalOf(host, device);
      if (typical) entry.codes.add(typicalCode(typical));
    }
    parts.set(`nvt\u0000${part.toLowerCase()}`, entry);
  }
  // A Verkada intercom's accessories EDC buys with it (Berje Carteret, hub job 136 gap 5; Hardyston 129: all bom adds):
  // the IOX security relay on each intercom that drives its door's lock or gate, the TD33's angle mount, and the rain hood on a TD53 or TD63
  // out in the weather (a gate, an entrance, an outdoor detail or Location). A row the Typical keys, or a line typed
  // under Other Items, stands instead.
  const typedItems = new Set(((host as { readonly bomItems?: readonly { readonly partNumber?: string }[] }).bomItems ?? []).map((item) => (item.partNumber ?? "").trim().toUpperCase()));
  const intercomOf = (device: Device): string | null => {
    const typical = typicalOf(host, device);
    const row = typical?.parts.find((part) => /^verkada$/i.test(part.maker.trim()) && /^T[DKS]\d{2}\b/i.test(part.partNumber.trim()) && partQty(part) > 0 && !part.byOthers && !part.existing);
    return row ? row.partNumber.trim().toUpperCase() : null;
  };
  const keys = (device: Device, part: RegExp): boolean => (typicalOf(host, device)?.parts ?? []).some((row) => part.test(row.partNumber));
  const weather = (device: Device): boolean => {
    const typical = typicalOf(host, device);
    return typicalIsOutdoor(typical) || /\b(gate|entrance|entry|exterior|outdoors?|outside|parking|vestibule door)\b/i.test(`${typical?.subtitle ?? ""} ${deviceField(device, "location")}`);
  };
  const talk = devices.filter((device) => isWork(device) && intercomOf(device));
  const onAngle = (device: Device): boolean => {
    const typical = typicalOf(host, device);
    const words = `${deviceField(device, "surface")} ${deviceField(device, "wallType")} ${deviceField(device, "location")}`;
    const rows = (typical?.parts ?? []).map((row) => row.description).join(" ");
    if (keys(device, /^ACC-INT-(ANGLE|COND)/i) || /\b(pedestal|gooseneck)\b/i.test(`${rows} ${typical?.subtitle ?? ""}`)) return false;
    return !/\bconduit\b/i.test(words) && !/(^|[^-\w])flush\b/i.test(words);
  };
  const extras = [
    // The detail draws the same relay in the door's box (security-relay-printed.ts), so it and this row agree.
    { part: "ACC-IOX-RELAY", words: "Security Relay, for the Intercom's Door Release", users: talk.filter((device) => buysSecurityRelay(host as never, device)) },
    { part: "ACC-INT-HOOD-1", words: "TD53/TD63 Rain Hood", users: talk.filter((device) => /^TD[56]3\b/.test(intercomOf(device)!) && weather(device) && !keys(device, /^ACC-INT-HOOD/i)) },
    // The TD33's angle mount, one each, on the mullion beside the door (Pinelands, hub job 161 gap 3; Paterson 164 gap 4:
    // EDC's calcs buy one per TD33). Verkada sells it as ACC-INT-ANGLE-4, "TD33 Angle Mount".
    { part: "ACC-INT-ANGLE-4", words: "TD33 Angle Mount", users: talk.filter((device) => /^TD33\b/.test(intercomOf(device)!) && !keys(device, /^ACC-INT-ANGLE/i)) },
    // A TD53 fed by surface conduit sits on Verkada's surface conduit mount (Paterson, hub job 164 gap 4; Livingston 45,
    // OLSS 138, Union Catholic 147: all bom adds). Plot buys it when the Device's Surface, Wall Type or Location says conduit.
    { part: "ACC-INT-COND-2", words: "TD53 Surface Conduit Mount", users: talk.filter((device) => /^TD53\b/.test(intercomOf(device)!) && /\bconduit\b/i.test(`${deviceField(device, "surface")} ${deviceField(device, "wallType")} ${deviceField(device, "location")}`) && !keys(device, /^ACC-INT-COND/i)) },
    // The TD53's angle mount, ACC-INT-ANGLE-2 (the TD63's ACC-INT-ANGLE-3), one per intercom on a wall: EDC's calcs buy one
    // with each (Beaufort WHS and CMS, blind test 2 job 01: "ACC-INT-ANGLE-2 facing walkway"; Good Counsel 94, South River
    // 116, Somerset 07; Precision Textiles 91 the TD63's). Not on a pedestal, on the surface conduit mount, or where the
    // Device's Surface, Wall Type or Location says flush.
    { part: "ACC-INT-ANGLE-2", words: "TD53 Angle Mount", users: talk.filter((device) => /^TD53\b/.test(intercomOf(device)!) && onAngle(device)) },
    { part: "ACC-INT-ANGLE-3", words: "TD63 Angle Mount", users: talk.filter((device) => /^TD63\b/.test(intercomOf(device)!) && onAngle(device)) },
  ];
  // The security relay's 12 VDC supply, one a relay (it draws up to 20 W; Verkada's ACC-WA-30W/12V gives 30 W: relay
  // install guide p.6). EDC's Beaufort issue leaves it to the wiring sub ("Provide 12V power feed as required for the
  // relays", SOW 4A), so it is a by-others line; Rev B has EDC buy a 12 V 2 A supply a door (owner's call in
  // rule-evidence-audit.md). A supply the Typical keys, or a typed line, stands instead.
  const relays = extras[0]!.users.filter((device) => !keys(device, /^ACC-WA-30W/i));
  const supplies = [...typedItems].some((item) => /^ACC-WA-30W/.test(item)) ? [] : relays;
  const allExtras: { part: string; words: string; users: Device[]; maker?: string; byOthers?: true }[] = [
    ...extras,
    { part: "", maker: "", words: "12 VDC Supply for the Security Relay, 30 W, such as Verkada's ACC-WA-30W/12V", users: supplies, byOthers: true },
  ];
  for (const extra of allExtras) {
    if (extra.users.length === 0 || (extra.part && typedItems.has(extra.part))) continue;
    const key = extra.byOthers ? `others\u0000${extra.words.toLowerCase()}` : `verkada\u0000${extra.part.toLowerCase()}`;
    const entry = parts.get(key) ?? { maker: extra.maker ?? "Verkada", part: extra.part, description: extra.words, qty: 0, codes: new Set<string>(), ids: new Set<string>(), systems: new Set<BomSystem>(), byOthers: extra.byOthers ?? false, pole: false };
    entry.qty += extra.users.length;
    for (const device of extra.users) {
      entry.ids.add(device.id);
      entry.systems.add(deviceSystem(host, device));
      const typical = typicalOf(host, device);
      if (typical) entry.codes.add(typicalCode(typical));
    }
    parts.set(key, entry);
  }
  // One box of Verkada EV3 cards with a job's new Verkada card readers: EDC's calcs buy one ACC-EV3-1, "Verkada EV3
  // Encrypted Cards (Qty 100)" (OneKey Hackensack, blind test 2 job 02: 9 doors; Union Catholic 147, Hoboken 171, Pinelands
  // 161, Davion 01, Somerset 07, Berje 136: all bom adds). A job of intercoms alone buys none (Beaufort, Good Counsel 94,
  // Precision Textiles 91). A typed EV3 line stands instead.
  const readerJob = devices.some((device) => isWork(device) && !isOwnerFurnished(device) && !keepsReader(device) && (typicalOf(host, device)?.parts ?? []).some((row) => /^verkada$/i.test(row.maker.trim()) && /^AD\d{2}\b/i.test(row.partNumber.trim()) && partQty(row) > 0 && !row.byOthers && !row.existing));
  if (readerJob && ![...typedItems].some((item) => /EV3/.test(item))) {
    const users = devices.filter((device) => isWork(device) && (typicalOf(host, device)?.parts ?? []).some((row) => /^AD\d{2}\b/i.test(row.partNumber.trim())));
    // One box for the job, not a Typical's part: its Item names no Typical, as the IXGW-TGW's does not.
    parts.set("verkada\u0000acc-ev3-1", { maker: "Verkada", part: "ACC-EV3-1", description: "Verkada EV3 Encrypted Cards (Qty 100)", qty: 1, codes: new Set<string>(), ids: new Set(users.map((device) => device.id)), systems: new Set<BomSystem>(["Access Control"]), byOthers: false, pole: false });
  }
  // A lock powered at the door (Lock Power: at door) takes its own small supply there: EDC buys an Altronix AL175ULX for
  // one or two intercom strikes (Precision Textiles and job 94, hub jobs 91 and 94), with no batteries. Without it the
  // set bought no supply at all once the closet's was dropped (Beaufort, blind test 2 job 01 bug B1). A door whose old
  // lock power cable is reused keeps its old supply; a typed AL175 or lock supply line stands instead.
  const atDoor = devices.filter((device) => isWork(device) && !isOwnerFurnished(device) && lockPowerValue(deviceField(device, "lockPower")) === "At door" && needsDoorSupply(host, device));
  const typedSupply = ((host as { readonly bomItems?: readonly { readonly partNumber?: string; readonly description?: string }[] }).bomItems ?? []).some((item) => /^AL175/i.test((item.partNumber ?? "").trim()) || /\block power supply\b/i.test(item.description ?? ""));
  if (atDoor.length && !typedSupply) {
    parts.set("altronix\u0000al175ulx-door", { maker: "Altronix", part: "AL175ULX", description: "Lock Power Supply, 12/24 VDC 1.75 A, 2 PTC Outputs, at the door on the secure side", qty: atDoor.length, codes: new Set(atDoor.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; })), ids: new Set(atDoor.map((device) => device.id)), systems: new Set<BomSystem>(atDoor.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
  }
  // A wireless lock gateway set to Lock Power "at door" runs on its own 12 VDC supply beside it, as Allegion powers the
  // PIM400-485s the panel cannot (AD-400/401 RS-485 network architecture diagram 113237: "powered from an external
  // 12/24VDC power supply") and as EDC buys a supply for hub power (Norwood, hub job 113 gap 2: an AL175UL; East Rockaway
  // scope: local gateway supplies). The gateway drop check (systems/gateway-drop-check.ts) names the gateways that need it.
  const ownPower = devices.filter((device) => isWork(device) && !isOwnerFurnished(device) && lockPowerValue(deviceField(device, "lockPower")) === "At door" && isGatewaySpec(typicalOf(host, device) ? typicalWiring(typicalOf(host, device)!) ?? undefined : undefined));
  if (ownPower.length && !typedSupply) {
    parts.set("altronix\u0000al175ulx-gateway", { maker: "Altronix", part: "AL175ULX", description: "Power Supply, 12 VDC 1.75 A, beside the Wireless Lock Gateway it powers", qty: ownPower.length, codes: new Set(ownPower.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; })), ids: new Set(ownPower.map((device) => device.id)), systems: new Set<BomSystem>(ownPower.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
    // Its standby battery: one 12 V battery at 12 VDC ("Connect one (1) 12VDC battery", Altronix AL175ULX installation
    // guide; the BC300 box holds up to two 12 V 7 Ah), EDC's 12 V 6 Ah (East Rockaway HS-MS calculator, "Standard
    // Battery, 12V 6AH battery", two for each AL600 gateway supply). Without it a power cut darks the gateways the panel
    // battery does not carry, and a lockdown cannot reach their locks (blind test 3 job 02 round 3, bug 2).
    parts.set("\u0000battery-12v6ah-gateway", { maker: "", part: "", description: `${GATEWAY_SUPPLY_BATTERY.description}, for the Wireless Lock Gateway's power supply`, qty: ownPower.length, codes: new Set(ownPower.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; })), ids: new Set(ownPower.map((device) => device.id)), systems: new Set<BomSystem>(ownPower.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
  }
  // The AD34's back plate, ACC-AD-BP ("AD34 Single Gang Anodized Aluminum Backplate", $99): sold apart, as the reader's
  // box holds only its plastic single gang and mullion mount plates (Verkada AD34 datasheet, "Included accessories" and
  // "Ordering information", read 2026-11-17). EDC's calcs buy one with each new AD34 (Mt Holly 46 of 46, KAL-699 gap 10;
  // Hardyston 39, Kent Place 27, Union Catholic 14: all bom adds), not on a mullion (Morehead City's calc; Lavallette
  // buys 5 for 7). A row the Typical keys, or a line typed under Other Items, stands instead. The Wall type field counts
  // too: --wallType Mullion takes none, --wallType Brick keeps it (Avon ES, blind test set 5 job 04: Door 1's reader brick
  // mounted, the others on the mullion).
  const plates = new Map<Device, number>();
  for (const device of devices) {
    const typical = typicalOf(host, device);
    if (!typical || !isWork(device) || statusOf(device) === "relocate" || isOwnerFurnished(device) || keys(device, /^ACC-AD-BP/i)) continue;
    const readers = typical.parts.filter((row) => /^verkada$/i.test(row.maker.trim()) && /^AD34\b/i.test(row.partNumber.trim()) && !row.byOthers && !row.existing && !EXISTING_ROW.test(row.description));
    const mullion = /\bmullion\b/i.test(`${readers.map((row) => row.description).join(" ")} ${typical.subtitle ?? ""} ${deviceField(device, "model")} ${deviceField(device, "location")} ${deviceField(device, "surface")} ${deviceField(device, "wallType")} ${device.description ?? ""}`);
    const count = mullion ? 0 : readers.reduce((sum, row) => sum + partQty(row), 0);
    if (count > 0) plates.set(device, count);
  }
  if (plates.size && !typedItems.has("ACC-AD-BP")) {
    const users = [...plates.keys()];
    parts.set("verkada\u0000acc-ad-bp", { maker: "Verkada", part: "ACC-AD-BP", description: "AD34 Single Gang Anodized Aluminum Backplate", qty: [...plates.values()].reduce((sum, n) => sum + n, 0), codes: new Set(users.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; })), ids: new Set(users.map((device) => device.id)), systems: new Set<BomSystem>(users.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
  }
  // An Aiphone IXG multi-tenant system takes one IXGW-TGW, so door calls reach the tenants' phones (OneKey Highland, hub
  // job 133: bought by bom add). One per job with IXG tenant stations, unless a Typical keys it or a line is typed.
  const ixg = devices.filter((device) => isWork(device) && keys(device, /^IXG-(2C7|DM7)/i));
  if (ixg.some((device) => keys(device, /^IXG-2C7/i)) && !typedItems.has("IXGW-TGW") && !devices.some((device) => keys(device, /^IXGW-TGW/i))) {
    const entry = { maker: "Aiphone", part: "IXGW-TGW", description: "IXG Series Mobile App and Cellular Gateway, one per system, DIN rail in the head end", qty: 1, codes: new Set<string>(), ids: new Set(ixg.map((device) => device.id)), systems: new Set<BomSystem>(ixg.map((device) => deviceSystem(host, device))), byOthers: false, pole: false };
    parts.set("aiphone\u0000ixgw-tgw", entry);
  }
  // The hubs' supplies past the first on each bus (hubSupplyPlan): a closet's AL600ULACMCB and its 12 V 6 Ah battery
  // (EDC: one battery a closet supply, South River ES; two at East Rockaway, an owner's call), else an AL175ULX where
  // the hub hangs. A typed AL175 line or a keyed supply stands instead.
  if (![...typedItems].some((item) => /^AL175/.test(item))) {
    const plan = hubSupplyPlan(host, devices);
    if (plan.closets.length) {
      const fed = plan.closets.flatMap((closet) => closet.hubs);
      const supplies = plan.closets.reduce((sum, closet) => sum + closet.qty, 0);
      const codes = new Set(fed.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; }));
      const systems = new Set<BomSystem>(fed.map((device) => deviceSystem(host, device)));
      parts.set("altronix\u0000al600ulacmcb-hubs", { maker: "Altronix", part: HUB_CLOSET_SUPPLY.part, description: HUB_CLOSET_SUPPLY.description, qty: supplies, codes, ids: new Set(fed.map((device) => device.id)), systems, byOthers: false, pole: false });
      parts.set("altronix\u0000bt126-hubs", { maker: HUB_CLOSET_BATTERY.maker, part: HUB_CLOSET_BATTERY.model, description: `${HUB_CLOSET_BATTERY.description}, for the Wireless Lock Hub power supply`, qty: supplies, codes, ids: new Set(fed.map((device) => device.id)), systems, byOthers: false, pole: false });
    }
    if (plan.local.qty > 0) {
      const users = plan.local.users;
      const entry = { maker: "Altronix", part: "AL175ULX", description: "Power Supply, 12 VDC 1.75 A, beside each Wireless Lock Hub past the first on a panel's RS-485 bus (hubs in one room share one)", qty: plan.local.qty, codes: new Set(users.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; })), ids: new Set(users.map((device) => device.id)), systems: new Set<BomSystem>(users.map((device) => deviceSystem(host, device))), byOthers: false, pole: false };
      parts.set("altronix\u0000al175ulx-hubs", entry);
    }
  }
  // A PoE extender midway on each long run marked for one (Beaufort vape sensors, hub job 111 gap 2: EDC's TRENDnet
  // TPE-P521ES, bought by bom add). A typed TPE- or TI-BE line stands instead.
  const extended = devices.filter((device) => isWork(device) && hasExtender(device));
  if (extended.length && ![...typedItems].some((item) => /^(TPE-|TI-BE)/.test(item))) {
    // An 802.3bt camera on its PoE++ injector takes TRENDnet's PoE++ extender: the TPE-P521ES gives PoE+ only, which
    // cannot carry a CH52-E (Red Bank Marine Park, hub job 166 gap 1). TI-BE200: 802.3bt in, a 60 W PoE++ port out,
    // IP67 (TRENDnet listing, read 2026-11-15).
    const bt = extended.filter((device) => needsPoePlusPlus(host as unknown as WallFieldHost, device));
    const plus = extended.filter((device) => !bt.includes(device));
    const codesOf = (list: readonly Device[]) => new Set(list.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; }));
    const add = (key: string, part: string, description: string, list: readonly Device[]) => {
      if (list.length) parts.set(key, { maker: "TRENDnet", part, description, qty: list.length, codes: codesOf(list), ids: new Set(list.map((device) => device.id)), systems: new Set<BomSystem>(list.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
    };
    add("trendnet\u0000tpe-p521es", "TPE-P521ES", "PoE+ Extender, Gigabit, 1 in 2 out, midway on a run past 295 ft", plus);
    add("trendnet\u0000ti-be200", "TI-BE200", "PoE++ Extender, Gigabit, 802.3bt, IP67, midway on a run past 295 ft", bt);
  }
  // A wire guard over each alarm motion sensor or glass break marked for one (KAL-612 fixes 155; blind test set 9 job 03,
  // answer E001 legend "MS WG" and "GB WG", E203 and E204 in the gym, kitchen and stage). STI's wall mount Damage Stopper
  // STI-9621 (7 x 5.75 x 4.5 in) holds the ISC-PDL1-W18G (5.25 x 2.75 x 2.25 in); its mini flush mount Steel Web Stopper
  // STI-9604 (6-13/16 in inside, 2-7/8 in deep) holds the DS1101i (3.4 in round, 0.83 in high). STI product pages, read
  // 2026-12-02. A typed STI-96 line stands instead.
  const guarded = devices.filter((device) => isWork(device) && hasWireGuardField(device));
  if (guarded.length && ![...typedItems].some((item) => /^STI-96/.test(item))) {
    const roleOf = (device: Device) => intrusionRole(host as never, device);
    const codesOf = (list: readonly Device[]) => new Set(list.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; }));
    const add = (key: string, part: string, description: string, list: readonly Device[]) => {
      if (list.length) parts.set(key, { maker: "STI", part, description, qty: list.length, codes: codesOf(list), ids: new Set(list.map((device) => device.id)), systems: new Set<BomSystem>(list.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
    };
    add("sti\u0000sti-9621", "STI-9621", "Motion Detector Damage Stopper, Wire Guard, Wall Mount, over a motion sensor", guarded.filter((device) => roleOf(device) === "ms"));
    add("sti\u0000sti-9604", "STI-9604", "Steel Web Stopper, Wire Guard, Mini Flush Mount, over a glass break detector", guarded.filter((device) => roleOf(device) === "gb"));
  }
  axisSpeakerExtras(host, devices, typedItems, parts);
  // A door on a wireless reader link buys its kit: Remote Interface at the door, Controller Interface at the panel
  // (Mt Holly, KAL-699 gap 6: three Sure-Fi kits went in by bom add). A typed Sure-Fi line stands instead.
  const linked = devices.filter((device) => isWork(device) && wirelessLinkOf(device) === "Sure-Fi");
  if (linked.length && ![...typedItems].some((item) => /^SFK-/.test(item))) {
    parts.set(`sure-fi\u0000${SURE_FI_KIT.part.toLowerCase()}`, { maker: SURE_FI_KIT.maker, part: SURE_FI_KIT.part, description: SURE_FI_KIT.description, qty: linked.length, codes: new Set(linked.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; })), ids: new Set(linked.map((device) => device.id)), systems: new Set<BomSystem>(linked.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
  }
  // A battery wireless lock EDC buys takes its batteries (Hoboken Jackson St, KAL-710 gap 5: both calcs buy them,
  // Plot bought none). Verkada AL54: "8xAA L91 lithium batteries" (AL54-MS data sheet; AL54-CY install guide the same),
  // not in the box; one Energizer L91 8 pack a lock, as EDC's calc buys. Schlage LE: "Uses 4 AA batteries" (LE Series
  // data sheet 111389), and the AD-400 the same (user guide 104387 p.12); Duracell Procell boxes of 24, EDC's PC1500BKD,
  // for both: South River ES's calculator buys 13 for its 65 LE and 5 AD-400 locks (blind test set 5 job 02; 4 AA a lock
  // makes 12), East Rockaway's 8 for 46 LE (blind test set 3 job 02). A kept lock buys none (New Hanover reused its
  // AD-400s, blind test set 4 job 01). A typed battery line stands instead.
  const lockOf = (device: Device): string => {
    const typical = typicalOf(host, device);
    const row = typical ? lockPart(typical) : undefined;
    if (!row || !isWork(device) || isOwnerFurnished(device) || !boughtFor(host, row, device)) return "";
    const typed = deviceField(device, "lockModel").trim();
    return typed || (row.byOthers ? "" : row.partNumber);
  };
  const cells = [
    { pattern: /^(Verkada\s+)?AL54\b/i, maker: "Energizer", part: "L91SBP-8", per: 8, pack: 8, typed: /^(L91|AA\s*L91)/, words: "Ultimate Lithium AA Batteries, 8 Pack, for the AL54 Wireless Locks (8 AA L91 a lock)" },
    { pattern: /^(Schlage\s+)?(LE(B|M|\s|$)|AD-?4\d\d)/i, maker: "Duracell", part: "PC1500BKD", per: 4, pack: 24, typed: /^PC1500/, words: "Procell AA Batteries, 24 Pack, for the Schlage Wireless Locks (4 AA a lock)" },
  ];
  for (const cell of cells) {
    const users = devices.filter((device) => cell.pattern.test(lockOf(device)));
    if (!users.length || [...typedItems].some((item) => cell.typed.test(item))) continue;
    parts.set(`${cell.maker.toLowerCase()}\u0000${cell.part.toLowerCase()}`, { maker: cell.maker, part: cell.part, description: cell.words, qty: Math.ceil((users.length * cell.per) / cell.pack), codes: new Set(users.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; })), ids: new Set(users.map((device) => device.id)), systems: new Set<BomSystem>(users.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
  }
  schlageLockExtras(host, devices, lockOf, typedItems, parts);
  // A Nyquist head end (V17) stands its controller, preamp, I/O controller and ATA on two 1U shelves in its cabinet, as
  // its elevation draws them. EDC sells them as LENSSHELF1, "Standard EDC Rack Mount Shelf. Supports 4 devices max": two
  // a school on Amity's paging quote (2025-05-27), and EDC's answer lists "Shelf, Quantity 2 - LENSSHELF1" (blind test
  // 04, PAGING Bethany p3; paging-design.md 4a). A typed LENSSHELF line stands instead.
  const shelved = devices.filter((device) => isWork(device) && (() => { const typical = typicalOf(host, device); return !!typical && libraryCodeOf(typical) === "V17"; })());
  // A head end in the owner's existing rack stands on one shelf, and each amplifier closet takes one too: Eastern
  // Regional HS's calculator buys five LENSSHELF1 for five closets (blind test set 2, job 05; paging-owner-gear.ts).
  const ampRooms = shelved.length ? amplifierClosets(host as never) : [];
  if (shelved.length && ![...typedItems].some((item) => /^LENSSHELF/.test(item)) && ![...parts.values()].some((entry) => /^LENSSHELF/i.test(entry.part.trim()))) {
    const racked = shelved.filter((device) => inOwnersRack(host as never, device)).length;
    const words = racked || ampRooms.length ? "Rack Shelf, 1U, holds up to 4 devices (two in each Nyquist head end cabinet, one in the owner's rack and in each amplifier closet)" : "Rack Shelf, 1U, holds up to 4 devices (two in each Nyquist head end cabinet)";
    const ampIds = ampRooms.flatMap((room) => room.amps.map((device) => device.id));
    parts.set("edc\u0000lensshelf1", { maker: "EDC", part: "LENSSHELF1", description: words, qty: 2 * shelved.length - racked + ampRooms.length, codes: new Set(shelved.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; })), ids: new Set([...shelved.map((device) => device.id), ...ampIds]), systems: new Set<BomSystem>(shelved.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
  }
  // An add-on to the owner's Nyquist system has no head end cabinet: each amplifier closet takes a 2U shelf for the gear
  // that is no rack unit (EDC's Hawthorne proposal p.3 sells 2 x LENSNQ2USHELF, "Midatlantic Shelf 2U", for its two
  // amplifier closets; blind test set 3 job 04). A typed shelf line stands.
  if (!shelved.length && nyquistAddOn(host as never) && ![...typedItems].some((item) => /SHELF/.test(item))) {
    const rooms = amplifierClosets(host as never);
    if (rooms.length) parts.set("edc\u0000lensnq2ushelf", { maker: "EDC", part: "LENSNQ2USHELF", description: "Rack Mount Shelf, 2U (Middle Atlantic), one in each amplifier closet", qty: rooms.length, codes: new Set(rooms.flatMap((room) => room.amps.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; }))), ids: new Set(rooms.flatMap((room) => room.amps.map((device) => device.id))), systems: new Set<BomSystem>(["Paging"]), byOthers: false, pole: false });
  }
  // Each new LENS head end (LENS IP or LENS-2) takes what EDC's LENS calculator lists with it (Lavallette 131 gap 2, New
  // Hanover 127 gap 7: all by bom add): its 1500a UPS and wall shelf, the non-Mitel phone tie (a lockdown extension),
  // the paging tie when the job pages, and the access control tie when it has doors. A typed line of the same part stands.
  const heads = devices.filter((device) => isWork(device) && blockOf(host, device)?.figure === "lensPanel" && lensCabinet(blockOf(host, device)?.name ?? "") !== LENS_EXP);
  if (heads.length) {
    const typed = (re: RegExp) => [...typedItems].some((item) => re.test(item)) || [...parts.values()].some((entry) => entry.systems.has("LENS") && re.test(entry.part.toUpperCase()));
    const pages = devices.some((device) => isWork(device) && deviceSystem(host, device) === "Paging");
    const doors = devices.some((device) => isWork(device) && blockOf(host, device)?.categoryId === "doors");
    // A LENS-3 head end's phone tie is LENSINTTEL3 (Amity's LENS-3 quote, 2025-05-27; its LENS-2 quote sells LENSINTTEL2).
    const tel = heads.every((device) => isLens3(device)) ? "LENSINTTEL3" : "LENSINTTEL2";
    const lensRows: readonly (readonly [RegExp, string, string, boolean])[] = [
      [/\bLENSUPS1500/, "LENSUPS1500a", "Uninterruptible Power Supply (1500a), for the LENS head end", true],
      [/\bLENSUPSSHELF\b/, "LENSUPSshelf", "Wall Mount Shelf for the 1500a UPS", true],
      [/\bLENSINTTEL/, tel, "LENS Non-Mitel Telephone Integration (lockdown extension)", true],
      [/\bLENSINTPAG/, "LENSINTPAG1", "LENS Paging System Integration", pages],
      [/\bLENSACI\b/, "LENSACI", "LENS Access Control Integration", doors],
    ];
    for (const [re, part, description, wanted] of lensRows) {
      if (!wanted || typed(re)) continue;
      parts.set(`edc\u0000${part.toLowerCase()}`, { maker: "Eastern DataComm", part, description, qty: heads.length, codes: new Set<string>(), ids: new Set(heads.map((device) => device.id)), systems: new Set<BomSystem>(heads.map((device) => deviceSystem(host, device))), byOthers: false, pole: false });
    }
  }
  // An expansion the LENS power math adds (no Device on the plan) is bought too: the wall layout and LENS Device
  // Schedule list it, so the parts list must (Frankford, hub job 140 gap 3). A typed LENSEXP line stands instead.
  const lensList = lensDevices(host as never);
  const lensPower = lensList.length ? lensPlan(lensList) : undefined;
  const addedExp = lensPower?.added.length ?? 0;
  const addedIds = new Set(lensPower?.added.map((d) => d.id));
  const served = (lensPower?.loads ?? []).filter((load) => addedIds.has(load.supply.device.id)).flatMap((load) => load.strobes.map((d) => d.id));
  if (addedExp && ![...typedItems].some((item) => /\bLENSEXP/.test(item))) {
    const key = `eastern datacomm\u0000${LENS_EXP.partNumber.toLowerCase()}`;
    const have = parts.get(key);
    if (have) {
      have.qty += addedExp;
      for (const id of served) have.ids.add(id);
    } else parts.set(key, { maker: "Eastern DataComm", part: LENS_EXP.partNumber, description: LENS_EXP.description, qty: addedExp, codes: new Set<string>(), ids: new Set(served), systems: new Set<BomSystem>(["LENS"]), byOthers: false, pole: false });
  }
  // A zone expander Plot adds as a DSC or Bosch panel's zones fill (no Device on the plan) is bought too: the Intrusion
  // Zone Schedule and the wall layout list it (KAL-612 fixes 128). A typed line for the same part stands instead.
  const alarmAdded = host.devices.some((device) => device.blockId === "block-bp" || device.blockId === "block-be") || host.typicals.some((typical) => typical.kind === "alarm") ? intrusionPlan(host as never).added : [];
  for (const family of ["dsc", "bosch", "napco"] as const) {
    // An added B299 (for POPITs) is bought on its own row below, never as a B208.
    const mine = alarmAdded.filter((one) => one.family === family && !one.popex);
    const row = family === "dsc" ? { maker: "DSC", part: "HSM2108", description: "8-Zone Expander Module in PC5003C Cabinet" } : family === "napco" ? { maker: "NAPCO", part: "GEMC-EZM8", description: "Gemini C-Series 8-Zone Expansion Module" } : { maker: "Bosch", part: "B208", description: "Octo-Input Module on SDI2" };
    if (!mine.length || typedItems.has(row.part)) continue;
    const key = `${row.maker.toLowerCase()}\u0000${row.part.toLowerCase()}`;
    const have = parts.get(key);
    const tags = mine.map((one) => one.device.name);
    const own = host.typicals.find((typical) => typical.library?.id === (family === "dsc" ? "lib-alarm-i19" : family === "napco" ? "lib-alarm-i44" : "lib-alarm-i27"));
    if (have) { have.qty += mine.length; have.added = [...(have.added ?? []), ...tags]; if (own) have.codes.add(typicalCode(own)); }
    else parts.set(key, { ...row, qty: mine.length, codes: new Set<string>(own ? [typicalCode(own)] : []), ids: new Set<string>(), systems: new Set<BomSystem>(["Intrusion"]), byOthers: false, pole: false, added: tags });
  }
  // A DSC or Bosch panel whose own supply is too small for its keypads, modules and detectors buys power supply modules,
  // each with its transformer and battery; single-point modules buy their B299 POPEX modules (KAL-612 fixes 141). A typed
  // line for the same part stands instead, and supplies he already hung as typed boxes (gear add ... --model B520) count
  // toward the need, so a job never buys them twice.
  const powers = alarmAdded.length || host.typicals.some((typical) => typical.kind === "alarm") ? alarmPower(host as never) : [];
  const hung = new Map<string, number>();
  if (powers.some((one) => one.supplies > 0)) {
    for (const g of wallFieldPlan(host as unknown as WallFieldHost).gear) {
      for (const box of g.wall) {
        const part = box.partNumber.trim().toUpperCase();
        if (box.added) hung.set(part, (hung.get(part) ?? 0) + 1);
      }
    }
  }
  for (const one of powers) {
    const supply = AUX_SUPPLY[one.family];
    const panelTypical = typicalOf(host, one.panel);
    const panelCode = panelTypical ? typicalCode(panelTypical) : "";
    const placed = Math.min(one.supplies, hung.get(supply.part) ?? 0);
    hung.set(supply.part, (hung.get(supply.part) ?? 0) - placed);
    const buy = one.supplies - placed;
    const rows = [
      ...(buy ? [{ maker: supply.maker, part: supply.part, description: supply.description, qty: buy }, ...[supply.transformer, supply.battery].flatMap((one) => (one ? [{ maker: supply.maker, part: one.part, description: one.description, qty: buy }] : []))] : []),
      ...(one.popex ? [{ maker: "Bosch", part: "B299", description: "POPEX Module on SDI2, for the D9127U Single-Point Modules", qty: one.popex }] : []),
      // A NAPCO panel with more than 126 points on its BSLC takes a second GEMC-BSLC module (WI1648; KAL-612 fixes 161).
      ...(one.bslc ? [{ maker: "NAPCO", part: "GEMC-BSLC", description: "Gemini C-Series Burglary SLC Module, Second Loop, in the Panel", qty: one.bslc }] : []),
      // A NAPCO panel whose standby load passes what two batteries carry for 24 hours takes a second pair; its Typical
      // buys the first (KAL-612 fixes 167 item 3; NAPCO_BATTERY_SETS).
      ...((one.batteries ?? 0) > 2 && panelOwnsBatteries(host, one.panel) ? [{ maker: "Altronix", part: "BT126", description: "Battery, 12 VDC 7 Ah, Sealed Lead-Acid, 2 in Series for 24 VDC", qty: one.batteries! - 2 }] : []),
    ];
    for (const row of rows) {
      if (typedItems.has(row.part)) continue;
      const key = `${row.maker.toLowerCase()}\u0000${row.part.toLowerCase()}`;
      const have = parts.get(key);
      if (have) { have.qty += row.qty; have.ids.add(one.panel.id); }
      // Its Item is the panel's Typical, as the panel's own battery row reads (KAL-612 fixes 155: the B520 row printed none).
      else parts.set(key, { maker: row.maker, part: row.part, description: row.description, qty: row.qty, codes: new Set<string>(panelCode ? [panelCode] : []), ids: new Set([one.panel.id]), systems: new Set<BomSystem>(["Intrusion"]), byOthers: false, pole: false });
    }
  }
  // A NAPCO point left existing on the new panel's BSLC loop still needs its GEMC-BSLC-1PT (KAL-612 fixes 167 item 2;
  // intrusion-points.ts keptSlcPoints). A typed line for the part stands instead.
  const keptSlc = powers.some((one) => one.family === "napco") ? keptSlcPoints(host as never) : [];
  if (keptSlc.length && !typedItems.has("GEMC-BSLC-1PT")) {
    const key = "napco\u0000gemc-bslc-1pt";
    const have = parts.get(key);
    const codes = new Set(keptSlc.map((device) => typicalOf(host, device)).flatMap((typical) => (typical ? [typicalCode(typical)] : [])));
    if (have) { have.qty += keptSlc.length; for (const device of keptSlc) have.ids.add(device.id); for (const code of codes) have.codes.add(code); }
    else parts.set(key, { maker: "NAPCO", part: "GEMC-BSLC-1PT", description: "Gemini C-Series Addressable SLC Single-Point Input Module", qty: keptSlc.length, codes, ids: new Set(keptSlc.map((device) => device.id)), systems: new Set<BomSystem>(["Intrusion"]), byOthers: false, pole: false });
  }
  // A Nyquist system controller is bought with the C4000 software bundle its zone count needs: B1 up to 3 zones, B2 up
  // to 9, B3 up to 24 (paging-design.md 4a; V17 note 1). Watchung's 13 zones bought none (gap 10).
  // The controller may be a part row or the head end's own lead (Lavallette V4, hub job 131 gap 3). A bundle typed under
  // Other Items stands instead.
  const leadUsers = leadControllers.flatMap((use) => use.users);
  const controller = [...parts.values()].find((entry) => entry.part.toUpperCase() === "NQ-SYSCTRL" && !entry.byOthers) ??
    (leadUsers.length ? { maker: "Bogen", part: "NQ-SYSCTRL", description: "", qty: 1, codes: new Set(leadControllers.map((use) => use.code)), ids: new Set(leadUsers.map((device) => device.id)), systems: new Set<BomSystem>(leadUsers.map((device) => deviceSystem(host, device))), byOthers: false, pole: false } : undefined);
  const typedBundle = ((host as { readonly bomItems?: readonly { readonly partNumber?: string }[] }).bomItems ?? []).some((item) => /^NQ-C4000-B\d/i.test((item.partNumber ?? "").trim()));
  if (controller && !typedBundle && ![...parts.values()].some((entry) => /^NQ-C4000-B\d/i.test(entry.part))) {
    // Each bundle comes with the calculator's PBX integration service and its 3-year software updates, one a controller
    // (blind test set 2, job 05: Eastern Regional HS's calculator buys NQ-C4000PBXI and NQ-C4SWUP3YRB3). A typed line stands.
    const typedAlready = (stem: RegExp): boolean => [...typedItems].some((item) => stem.test(item)) || [...parts.values()].some((other) => stem.test(other.part.trim()));
    const withService = !typedAlready(/^NQ-C4000PBXI\b/i);
    const withUpdates = !typedAlready(/^NQ-C4SWUP3YR/i);
    for (const [key, entry] of c4000Bundles(host, controller, devices)) {
      parts.set(key, entry);
      const extras = [...(withService ? [systemProduct("nq-c4000pbxi")] : []), ...(withUpdates ? [systemProduct(`nq-c4swup3yr${entry.part.slice(-2).toLowerCase()}`)] : [])];
      for (const product of extras) {
        const at = `bogen\u0000${product.model.toLowerCase()}`;
        const have = parts.get(at);
        if (have) {
          have.qty += entry.qty;
          for (const id of entry.ids) have.ids.add(id);
        } else parts.set(at, { ...entry, maker: product.maker, part: product.model, description: product.description, codes: new Set(entry.codes), ids: new Set(entry.ids), systems: new Set(entry.systems) });
      }
    }
  }
  // An add-on to the owner's Nyquist system buys no controller or bundle, and one call license pack instead: EDC's Hawthorne
  // proposal sells NQ-C4000CCLX, "Add 10 CCLs" (blind test set 3 job 04, p.3; Bogen 750-00031E). A typed line stands.
  if (!controller && nyquistAddOn(host as never) && ![...typedItems].some((item) => /^(NQ-C4000CCLX|LENSNQ4CCLX)\b/.test(item)) && ![...parts.values()].some((entry) => /^NQ-C4000CCLX$/i.test(entry.part.trim()))) {
    const pack = systemProduct("nq-c4000cclx");
    const amps = newNyquistAmps(host as never);
    parts.set("bogen\u0000nq-c4000cclx", { maker: pack.maker, part: pack.model, description: `${pack.description}, for the owner's existing Nyquist system`, qty: 1, codes: new Set(amps.flatMap((device) => { const typical = typicalOf(host, device); return typical ? [typicalCode(typical)] : []; })), ids: new Set(amps.map((device) => device.id)), systems: new Set<BomSystem>(["Paging"]), byOthers: false, pole: false });
  }
  // The jack and surface box at each access point's end of its cable, when its Typical buys neither (ap-outlets.ts).
  // The same at each network paging device, and its boxes on an install-only job (paging-outlets.ts).
  for (const product of [...apOutletParts(host, devices), ...pagingOutletParts(host, devices)]) {
    const at = `${product.maker}\u0000${product.part}${product.part ? "" : `\u0000${product.description}`}`.toLowerCase();
    const list = devices.filter((device) => product.ids.includes(device.id));
    const have = parts.get(at) ?? { maker: product.maker, part: product.part, description: product.description, qty: 0, codes: new Set<string>(), ids: new Set<string>(), systems: new Set<BomSystem>(), byOthers: false, pole: false };
    have.qty += product.qty;
    for (const device of list) {
      have.ids.add(device.id);
      have.systems.add(deviceSystem(host, device));
      const typical = typicalOf(host, device);
      if (typical) have.codes.add(typicalCode(typical));
    }
    parts.set(at, have);
  }
  const rows = [...parts.values()]
    .sort((a, b) => Number(a.byOthers) - Number(b.byOthers) || a.maker.localeCompare(b.maker) || a.part.localeCompare(b.part) || a.description.localeCompare(b.description))
    .map((entry): SetRow => ({
      deviceIds: [...entry.ids],
      // A part we buy with no maker or part number says TBD, not a blank (Isaiah, 2026-10-02).
      cells: [[...entry.codes].sort().join(", "), systemsText(entry.systems), entry.owner ? `${entry.description} ${OWNER_WORDS}` : entry.byOthers ? `${entry.description} (by others)` : `${entry.description}${packed(entry.maker, entry.part, entry.qty).words}`, tbd(entry.maker, entry.byOthers), tbd(entry.part, entry.byOthers), String(entry.byOthers ? entry.qty : packed(entry.maker, entry.part, entry.qty).qty), `${addedText(host, entry)}${entry.pole && entry.qty < entry.ids.size ? ` on ${entry.qty} pole${entry.qty === 1 ? "" : "s"}` : ""}`],
    }));
  return { heading: "Parts", rows: bySystem(rows, 1) };
}

/** One Cable Type's count: `legs` are looped speakers riding a zone's line, `legsOpen` those with no length yet. */
type CableCount = { runs: number; ids: Set<string>; feet: number; measured: number; systems: Set<BomSystem>; legs?: number; legsOpen?: number; pieces?: number[] };

/** Adds `count` pulls of `feet` each: the total, and each piece, since no run is spliced from two boxes (#665). */
function addPieces(entry: CableCount, feet: number, count = 1): void {
  entry.feet += feet * count;
  entry.pieces = [...(entry.pieces ?? []), ...Array.from({ length: count }, () => feet)];
}

/**
 * `alternate`: an add alternate's own runs only (blind test set 9 job 04 round 2: Add Alternate 1 Cable listed the whole
 * fiber backbone again). The backbones, pre-amp drops and elevator drops serve the job and stay in the base bid.
 */
function cableGroup(host: SetScheduleHost, devices: readonly Device[], alternate = false): SetGroup {
  const ids = new Set(devices.map((device) => device.id));
  const codes = new Map<string, CableCount>();
  const byId = new Map(devices.map((device) => [device.id, device]));
  // A composite (L, the banana cable) is pulled as one cable: the Cable Schedule opens it into its parts
  // (L1 to L4) for their tags, but the job buys the composite, one pull a door (ClickUp rebuild S16-16).
  const pulls = new Map<string, { code: string; deviceId: string; parts: Map<string, { count: number; feet: number; measured: number }> }>();
  // A composite with no maker and no part of its own is bought as its parts, each by its own maker's part: the
  // St. Joseph bid names a Belden cable for each door function (T401, p29: 5302UE REX, 5304FE reader, 5300UE lock).
  const asParts = (code: string): boolean => {
    const type = cableTypeOf(host, code);
    return !!type && !type.maker.trim() && !type.partNumber.trim();
  };
  for (const run of cableRunsOf(host)) {
    // A cable the customer furnishes and pulls is not EDC's to buy (River Edge gap 5).
    if (!ids.has(run.deviceId) || !run.composite || asParts(run.composite) || run.byOthers || ownZoneLine(host, run) || readerSwapOnly(byId.get(run.deviceId)!)) continue;
    // Existing cable the job reuses, or cable another trade furnishes, is not bought (Englewood gap 3, Hillsdale gap 12).
    if (isUnboughtCable(cableTypeOf(host, run.code)) || isUnboughtCable(cableTypeOf(host, run.composite))) continue;
    const key = `${run.deviceId}\u0000${run.composite}`;
    const pull = pulls.get(key) ?? { code: run.composite, deviceId: run.deviceId, parts: new Map() };
    const part = pull.parts.get(run.code) ?? { count: 0, feet: 0, measured: 0 };
    part.count += 1;
    if (run.feet !== null) {
      part.feet += run.feet;
      part.measured += 1;
    }
    pull.parts.set(run.code, part);
    pulls.set(key, pull);
  }
  for (const pull of pulls.values()) {
    const parts = [...pull.parts.values()];
    // Its parts ride one jacket: as many pulls as its most-used part, as long as its longest part.
    const count = Math.max(...parts.map((part) => part.count));
    const all = parts.every((part) => part.measured === part.count);
    const entry = codes.get(pull.code) ?? { runs: 0, ids: new Set<string>(), feet: 0, measured: 0, systems: new Set<BomSystem>() };
    entry.runs += count;
    entry.systems.add(deviceSystem(host, byId.get(pull.deviceId)!));
    if (all) {
      addPieces(entry, Math.max(...parts.map((part) => part.feet)));
      entry.measured += count;
    }
    entry.ids.add(pull.deviceId);
    codes.set(pull.code, entry);
  }
  for (const run of cableRunsOf(host)) {
    if (run.pathway === MEDIA_CHAIN_PATHWAY || !ids.has(run.deviceId) || !run.code || (run.composite && !asParts(run.composite)) || run.byOthers || ownZoneLine(host, run)) continue;
    // Existing cable the job reuses, or cable another trade furnishes, is not bought (Englewood gap 3, Hillsdale gap 12).
    if (isUnboughtCable(cableTypeOf(host, run.code)) || (run.composite && isUnboughtCable(cableTypeOf(host, run.composite)))) continue;
    // A takeover door reuses its wiring to the old panel's closet (Pinelands, hub job 161 gap 1).
    if (readerSwapOnly(byId.get(run.deviceId)!)) continue;
    // A door with no lock pulls no lock power run.
    if (doorHasNoLock(byId.get(run.deviceId)!) && /^Lock power supply at\b/.test(run.closet)) continue;
    const entry: CableCount = codes.get(run.code) ?? { runs: 0, ids: new Set<string>(), feet: 0, measured: 0, systems: new Set<BomSystem>() };
    entry.systems.add(deviceSystem(host, byId.get(run.deviceId)!));
    entry.ids.add(run.deviceId);
    codes.set(run.code, entry);
    // A speaker after the first on its zone's 70 V loop (cable.ts looped): its leg is more of the zone's one line,
    // as the paging riser counts it, not a run of its own. Its feet are still bought (Kent Place: "106 runs").
    if (run.feed) {
      entry.legs = (entry.legs ?? 0) + 1;
      if (run.feet !== null) addPieces(entry, run.feet);
      else entry.legsOpen = (entry.legsOpen ?? 0) + 1;
      continue;
    }
    entry.runs += 1;
    if (run.feet !== null) {
      addPieces(entry, run.feet);
      entry.measured += 1;
    }
  }
  // The backbones' cables are pulled too: the riser prints "(2) N1", so the Bill of Materials buys them (bughunt 20).
  const backbone = new Map<string, number>();
  const plan = closetPlanOf(host as unknown as ClosetSource);
  // A controller's RS-485 to its subpanels in another closet is bought with the access control (Mountain Lakes HS gap 2).
  for (const line of alternate ? [] : [...plan.backbones, ...rs485Links(host as never, plan)]) {
    // The owner's backbone already in place: nothing to buy (S21-6).
    if (line.existing) continue;
    for (const item of line.cables) {
      const type = host.cableTypes.find((one) => one.id === item.cableTypeId);
      const code = type?.code;
      // Its Cable Type marked existing or by others is not bought either, as for a Device's run (Nov 9 audit D: St Leos' N1).
      if (!code || item.count <= 0 || isUnboughtCable(type)) continue;
      const entry = codes.get(code) ?? { runs: 0, ids: new Set<string>(), feet: 0, measured: 0, systems: new Set<BomSystem>() };
      entry.runs += item.count;
      // A backbone ties closets together: the network's.
      entry.systems.add(line.rs485 ? "Access Control" : "Network");
      // No length typed: the leg Plot measures for the door cables on it, with slack (bughunt 36).
      const feet = backboneCableFeet(host, line, isFiberType(type));
      if (feet !== null) {
        addPieces(entry, feet, item.count);
        entry.measured += item.count;
      }
      codes.set(code, entry);
      backbone.set(code, (backbone.get(code) ?? 0) + item.count);
    }
  }
  // The CAT 6 to each NQ-P0100 pre-amp `paging music` buys (cable.ts preampCableRuns), as the Cable Schedule lists it.
  for (const { run, like } of alternate ? [] : preampCableRuns(host)) {
    if (isUnboughtCable(cableTypeOf(host, run.code))) continue;
    const entry = codes.get(run.code) ?? { runs: 0, ids: new Set<string>(), feet: 0, measured: 0, systems: new Set<BomSystem>() };
    entry.runs += 1;
    entry.systems.add("Paging");
    if (like?.feet !== null && like?.feet !== undefined) {
      addPieces(entry, like.feet);
      entry.measured += 1;
    }
    codes.set(run.code, entry);
  }
  // The bus run to each alarm module Plot adds in a closet, as the Cable Schedule lists it (alarm-module-runs.ts).
  for (const run of alarmModuleRuns(host)) {
    if (isUnboughtCable(cableTypeOf(host, run.code))) continue;
    const entry = codes.get(run.code) ?? { runs: 0, ids: new Set<string>(), feet: 0, measured: 0, systems: new Set<BomSystem>() };
    entry.runs += 1;
    entry.systems.add("Intrusion");
    if (run.feet !== null) {
      addPieces(entry, run.feet);
      entry.measured += 1;
    }
    codes.set(run.code, entry);
  }
  // Each AMAG elevator controller's network cable, as the Cable Schedule lists it (elevator-runs.ts).
  for (const run of alternate ? [] : elevatorDataRuns(host)) {
    // A drop whose Cable Type is by others or existing stays on the Cable Schedule, unbought (tester report #648).
    if (isUnboughtCable(cableTypeOf(host, run.code))) continue;
    const entry = codes.get(run.code) ?? { runs: 0, ids: new Set<string>(), feet: 0, measured: 0, systems: new Set<BomSystem>() };
    entry.runs += 1;
    entry.systems.add("Access Control");
    if (run.feet !== null) {
      addPieces(entry, run.feet);
      entry.measured += 1;
    }
    codes.set(run.code, entry);
  }
  // A bank of turnstile lanes: each master's control and power cable, as the Cable Schedule lists them (turnstile-runs.ts).
  const laneRuns = new Map<string, CableRun[]>();
  for (const run of cableRunsOf(host)) laneRuns.set(run.deviceId, [...(laneRuns.get(run.deviceId) ?? []), run]);
  for (const buy of turnstileBank(host, (device) => laneRuns.get(device.id) ?? []).buys) {
    if (isUnboughtCable(turnstileCableType(host, buy.code)) || (alternate && !ids.has(buy.laneId))) continue;
    const entry = codes.get(buy.code) ?? { runs: 0, ids: new Set<string>(), feet: 0, measured: 0, systems: new Set<BomSystem>() };
    entry.runs += 1;
    entry.ids.add(buy.laneId);
    entry.systems.add("Access Control");
    if (buy.feet !== null) {
      addPieces(entry, buy.feet);
      entry.measured += 1;
    }
    codes.set(buy.code, entry);
  }
  const rows = [...codes.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
    .map(([code, entry]): SetRow => {
      const type = host.cableTypes.find((item) => item.code.toUpperCase() === code.toUpperCase()) ?? ([CONTROL_CODE, POWER_CODE].includes(code) ? turnstileCableType(host, code) ?? undefined : undefined);
      const what = type ? cableWords(type) : code === "TBD" ? "Cable not chosen yet" : "Not in this job's Cable Types";
      // Cable is bought by the foot: the Qty is feet once every run is measured.
      const qty = String(entry.runs);
      // No part number: print its gauge and conductors ("22/2 twisted pair, shielded") and leave the maker blank (Isaiah, 2026-10-02).
      const part = type ? cablePartText(type) : "";
      const maker = type ? (type.maker.trim() || (type.partNumber.trim() ? "TBD" : "")) : "";
      const riding = backbone.get(code) ?? 0;
      // The job's waste allowance (KAL-856) goes on what is ordered, not on the feet the runs measure.
      const order = { ...entry, feet: withWasteFt(host, entry.feet), pieces: (entry.pieces ?? []).map((feet) => feet * (1 + wasteOf(host) / 100)) };
      const bought = isFiberType(type) ? fiberOrderText(order) : boxesText(order, type ? cableWords(type, " ") : "", Boolean(type && compositeParts(host, type.code)));
      const boxes = bought && wasteOf(host) > 0 ? `${bought}, with ${wasteOf(host)}% extra` : bought;
      return { deviceIds: [...entry.ids], cells: [code, systemsText(entry.systems), what, maker, type ? tbd(part, false) : "", qty, `${runsText(entry, code)}${boxes}${riding ? ` (${riding} on backbones)` : ""}`] };
    });
  return { heading: "Cables", rows: bySystem(rows, 1) };
}

/**
 * Copper is bought in whole 1000 ft boxes, as EDC's calculators buy it (Davion's
 * alarm calc: 3,120 ft of 18/4 is 4 boxes). A composite (Prysmian CAROL 4ERS1S)
 * comes on 1000 ft and 500 ft reels, and a short leftover takes a 500 ft one
 * (Somerset's quote bought one 500 ft banana roll; ClickUp rebuild S16-16).
 * Fiber is cut to length, so it buys none.
 *
 * A short total buys no whole box (Nov 9 audit: Somerset's L2 and L3 bought 1000 ft each for a 10 ft run,
 * Camden's A7 for 30 ft, Avon's A1 for 75 ft, Manchester's L6 for 220 ft). Up to 400 ft is a cut length,
 * rounded up to the next 100 ft, as Manchester's calculator buys it ("ShPL 18/4 300" for 220 ft). Past
 * that and up to 500 ft is one 500 ft box, the size Somerset's quote bought.
 */
const CUT_STEP_FT = 100;
const CUT_MAX_FT = 400;
const BOX_FT = 1000;
const HALF_FT = 500;
const FIBER = /fiber|fibre|optic|\bOM\d|\bOS\d|single.?mode|multimode/i;
/**
 * A cable sold only on its maker's spool says so in its Cable Type: "1/2 in Plenum, 500 ft spool". It is bought in
 * whole spools, never cut (Demarest ERCES, hub job 174: EDC's Nov 10 BOM buys Wilson's 952003 and 952006 coax as
 * "[500 ft spool]", one 952006 spool for a 130 ft donor run).
 */
const SPOOL = /\b(\d{3,5})\s*(?:ft|')\s*(?:spool|reel)s?\b/i;

/**
 * The boxes of `size` ft that pull each piece whole, the longest first into the first box it fits (first fit
 * decreasing). A piece longer than a box takes boxes of its own.
 */
function packedBoxes(pieces: readonly number[], size: number): number {
  const left: number[] = [];
  let whole = 0;
  for (const piece of [...pieces].sort((a, b) => b - a)) {
    if (piece > size) {
      whole += Math.ceil(piece / size);
      continue;
    }
    const at = left.findIndex((room) => room >= piece - 1e-9);
    if (at >= 0) left[at]! -= piece;
    else left.push(size - piece);
  }
  return whole + left.length;
}

/**
 * The 1000 ft and 500 ft composite reels that pull each piece whole: the pieces packed into 1000 ft reels as
 * `packedBoxes` packs them, and the emptiest reel a 500 ft one when what it pulls fits (#683).
 */
function packedReels(pieces: readonly number[]): { full: number; half: number } {
  const used: number[] = [];
  let full = 0;
  for (const piece of [...pieces].sort((a, b) => b - a)) {
    if (piece > BOX_FT) {
      full += Math.ceil(piece / BOX_FT);
      continue;
    }
    const at = used.findIndex((feet) => BOX_FT - feet >= piece - 1e-9);
    if (at >= 0) used[at]! += piece;
    else used.push(piece);
  }
  if (used.length === 0) return { full, half: 0 };
  const half = Math.min(...used) <= HALF_FT + 1e-9 ? 1 : 0;
  return { full: full + used.length - half, half };
}

/** "; order 9 boxes of 1000 ft", "; order 300 ft, cut length" (a composite: "; order 1 reel of 1000 ft and 1 of 500 ft") once every run is measured (ClickUp rebuild gap 32). */
export function boxesText(entry: { runs: number; feet: number; measured: number; legsOpen?: number; pieces?: readonly number[] }, words: string, reel = false): string {
  if (entry.measured !== entry.runs || (entry.legsOpen ?? 0) > 0 || entry.feet <= 0 || FIBER.test(words)) return "";
  // Enough boxes for the total, and for every run in one piece: seven 280 ft runs fill 3 boxes, not 2, as a box
  // gives three 280 ft runs and 160 ft left over (#665).
  const fill = (size: number): number => Math.max(Math.ceil(entry.feet / size), packedBoxes(entry.pieces ?? [], size));
  const spool = reel ? null : SPOOL.exec(words);
  if (spool && Number(spool[1]) > 0) {
    const size = Number(spool[1]);
    const n = fill(size);
    return `; order ${n} spool${n === 1 ? "" : "s"} of ${size} ft`;
  }
  if (!reel) {
    const cut = Math.ceil(entry.feet / CUT_STEP_FT) * CUT_STEP_FT;
    if (cut <= CUT_MAX_FT) return `; order ${cut} ft, cut length`;
    if (entry.feet <= HALF_FT) return `; order 1 box of ${HALF_FT} ft`;
    const boxes = fill(BOX_FT);
    return `; order ${boxes} box${boxes === 1 ? "" : "es"} of ${BOX_FT} ft`;
  }
  // One short composite run is a 100 ft cut, as EDC's calculator buys it ("Composite AC Cable 100'", South River
  // trailer, hub job 116 gap 3: 75 ft ordered a 500 ft reel).
  if (entry.feet <= CUT_STEP_FT) return `; order ${CUT_STEP_FT} ft, cut length`;
  let full = Math.floor(entry.feet / BOX_FT);
  const left = entry.feet - full * BOX_FT;
  let half = left > 0 && left <= HALF_FT ? 1 : 0;
  if (left > HALF_FT) full += 1;
  // Enough reels for the total, and for every pull in one piece: seven 280 ft pulls need 2 reels of 1000 ft
  // and 1 of 500 ft, not 2 reels, as a 1000 ft reel gives three 280 ft pulls and 160 ft left over (#683).
  const packed = packedReels(entry.pieces ?? []);
  if (packed.full * BOX_FT + packed.half * HALF_FT > full * BOX_FT + half * HALF_FT) ({ full, half } = packed);
  const reels = (n: number): string => `${n} reel${n === 1 ? "" : "s"}`;
  if (full === 0) return `; order ${reels(half)} of ${HALF_FT} ft`;
  return `; order ${reels(full)} of ${BOX_FT} ft${half ? ` and 1 of ${HALF_FT} ft` : ""}`;
}

/**
 * Fiber is cut to length, with EDC's calculator's waste: the run is 85% of the cable bought, in 50 ft steps
 * (fiber-backbone.ts). "; order 350 ft, cut length" for a 260 ft run, once every run is measured.
 */
export function fiberOrderText(entry: { runs: number; feet: number; measured: number; legsOpen?: number }): string {
  if (entry.measured !== entry.runs || (entry.legsOpen ?? 0) > 0 || entry.feet <= 0) return "";
  return `; order ${fiberBuyFeet(entry.feet).toLocaleString("en-US")} ft, cut length`;
}

/** "12 runs, 840 ft": Qty stays in runs; the feet off the drawn routes, and how many they measure when not all. */
function runsText(entry: { runs: number; feet: number; measured: number; legs?: number; legsOpen?: number; ids?: ReadonlySet<string> }, code = ""): string {
  const legs = entry.legs ?? 0;
  // "8 runs looped through 106 speakers": the zone lines, and every speaker on them (antennas on a coax trunk, devices on a bus).
  // Blocks are counted as Blocks, not rows: a booster's donor runs are rows of one Block, and "82 Blocks" on a job of
  // 45 counted the Cable Schedule's rows (Black Horse Pike, hub job 169 gap 16).
  const noun = chainNoun(code);
  const through = noun === "Blocks" && entry.ids?.size ? entry.ids.size : entry.runs + legs;
  const runs = `${entry.runs} run${entry.runs === 1 ? "" : "s"}${legs ? ` looped through ${through} ${noun}` : ""}`;
  if (entry.measured === 0) return runs;
  const feet = `${entry.feet.toLocaleString("en-US")} ft`;
  const open = entry.runs - entry.measured + (entry.legsOpen ?? 0);
  return open === 0 ? `${runs}, ${feet}` : `${runs}, ${entry.runs + legs - open} measured: ${feet}`;
}

/**
 * What the head end needs, read off Section H and the closets: each panel's
 * enclosure, boards, supplies and batteries, and every switch or panel the
 * closets hold that no plan Device stands for. Counted across the job.
 */
const NOT_OURS = /by others|owner furnished|\(existing\)/i;
/**
 * A key row whose words say the part stays ("Door Contact, existing, reused after test", "Existing REX",
 * "Lock (existing)"), though it was not marked existing: nothing to buy. Morehead City PD (hub job 87 gap 2) listed
 * 26 TBD contacts, REXes and locks. "Replaces the existing reader" is a new reader and stays.
 */
const EXISTING_ROW = /(?:^|,\s*|\(\s*)existing\b/i;
/** The wall layout's boxes the BOM buys from it; the rest are panels, heads and Devices counted elsewhere. */
/** The closet's NVR once it names a model (gear set ... --model): Plot's own stand-in has none, so buys nothing (job 70 gap 8). */
const recorderNamed = (box: { readonly kind: string; readonly partNumber: string }): boolean => box.kind === "nvr" && box.partNumber.trim() !== "";
const OWNERS_NETWORK_GEAR = new Set<string>(["patchPanel", "cableManager", "pdu", "ups"]);
const WALL_BOUGHT = new Set<string>(["rack", "patchPanel", "networkSwitch", "cableManager", "fiberEnclosure", "pdu", "ups", "gateway", "lockPower", "avRackGear", "bdaRackGear"]);
/** An alarm enclosure or cabinet by its words or part (Bosch B8103, D8103, D8108A, D8109; DSC PC5003C). */
const ALARM_ENCLOSURE = /\benclosure\b|\bcabinet\b|\b(B8103|D8103|D8108A?|D8109|PC5003C?)\b/i;
const WALL_WORDS: Readonly<Record<string, string>> = { avRackGear: "AV Rack Gear", bdaRackGear: "RF Rack Gear", rack: "Rack", patchPanel: "Patch Panel", networkSwitch: "Network Switch", cableManager: "Cable Manager", fiberEnclosure: "Fiber Enclosure", pdu: "PDU", ups: "UPS", gateway: "Gateway", lockPower: "Power Supply", nvr: "NVR", kvm: "KVM Switch", console: "LCD Console", workstation: "Workstation" };
const WALL_SYSTEM: Readonly<Record<string, BomSystem>> = { avRackGear: "AV", bdaRackGear: "Cellular", alarmPanel: "Intrusion", rack: "Network", patchPanel: "Network", networkSwitch: "Network", cableManager: "Network", fiberEnclosure: "Network", pdu: "Network", ups: "Network", gateway: "Network", lockPower: "Access Control", nvr: "Video", kvm: "Video", console: "Video", workstation: "Video", closetHardware: "Network" };

/**
 * A closet in a new building: you picked and buy its new rack, its wall is new, and the job keeps nothing old (every
 * Device new or the owner's, no old cable). Its owner's switch is new too, never "existing": Worcester South Division,
 * a new fire station with a 42U rack you buy, printed "the owner's existing PoE switch" (blind test set 11 job 03, bug 4).
 * A rack Plot picks on its own says nothing about the building, so it keeps the old words.
 */
function newBuildingCloset(host: SetScheduleHost, g: { readonly closet: { readonly setting: { readonly wall?: string; readonly rack?: string } }; readonly rack: { readonly frame: GearItem } | null }): boolean {
  const { wall, rack } = g.closet.setting;
  if (wall === "existing" || !rack || rack === "auto" || rack === "existing" || rack === "none" || !g.rack || g.rack.frame.byOthers) return false;
  if (host.devices.some((device) => statusOf(device) !== "new" && statusOf(device) !== "owner")) return false;
  const used = new Set(host.devices.flatMap((device) => (device.cable?.kind === "list" ? device.cable.items.map((item) => item.cableTypeId) : [])));
  return !host.cableTypes.some((type) => used.has(type.id) && isExistingCable(type));
}

/** Closet boxes an intercom line takes (catalog.ts). */
const INTERCOM_BOX_IDS: ReadonlySet<string> = new Set(["IXWMA"]);

/**
 * EDC's LENSUPS1500 is the paging head end's UPS (catalog.ts UPSE): EDC's Amity answer lists "UPS (Battery Backups),
 * Quantity 2 - LENSUPS1500" with the Nyquist gear (blind test 04, PAGING Bethany p3), so the one more that `gear add
 * UPSE` buys is Paging, not Network (Amity round 5 gap 2 printed it under "Head End, System: Network").
 */
function wallBoxSystem(box: { readonly kind: string; readonly partNumber: string; readonly id?: string }, pagingCloset = true): BomSystem | "" {
  if (isShelfUps(box)) return pagingCloset ? "Paging" : "Network";
  // The analog paging backup set (`closet backup`) is Paging, as the DDU250 and UPS beside it print (blind test 2 job 08 bug 3).
  if (box.id && PAGING_BACKUP_IDS.has(box.id)) return "Paging";
  // The IXW-MA relay adapter is the IX intercom's, as the Harrison bid's spec p.27 lists "Relay Module - IXW-MA" under the
  // intercom: its row printed no System, where every other row names one (blind test set 8 job 03 bug 3).
  if (box.id && INTERCOM_BOX_IDS.has(box.id)) return "Intercom";
  return WALL_SYSTEM[box.kind] ?? "";
}

/**
 * EDC's own stock number typed on a Device whose Typical draws the maker's part EDC is seen selling under it: Eastern
 * Regional HS sells 31 LENSSPKR8 on its LENS Paging Calculator and lists the same 31 as Bogen BOG-MB8TSLVR on its System
 * Surveyor BOM (blind test set 2, job 05, round 2 gap 11). With no such Typical, LENSSPKR8 stays EDC's own stock (products.ts).
 */
const STOCK_SEEN_AS: Readonly<Record<string, { readonly maker: string; readonly model: string }>> = { LENSSPKR8: { maker: "Bogen", model: "MB8TSLVR" } };

function stockAsDrawn(model: string, part: { readonly maker?: string; readonly partNumber?: string } | undefined): SystemProduct | null {
  const typed = model.trim().toUpperCase();
  const seen = STOCK_SEEN_AS[typed];
  if (!seen || !part || (part.partNumber ?? "").trim().toUpperCase() !== seen.model || !(part.maker ?? "").trim()) return null;
  return { id: `stock:${typed}`, system: "paging", maker: part.maker!.trim(), model: seen.model, edcPart: typed, description: "" } as SystemProduct;
}

/** The pole and outdoor enclosures' gear (enclosure-gear.ts). */
function enclosureGearOf(host: SetScheduleHost) {
  return wallFieldPlan(host as unknown as WallFieldHost).gear.filter((g) => !!g.closet.enclosure);
}

/** A lock supply that charges its own standby batteries: Altronix's AL400/AL600 family, a Trove's eFlow, LifeSafety's FPO. */
function chargesBatteries(partNumber: string): boolean {
  // The small AL175ULX is bought alone (hub jobs 91 and 94), as panel-layout/build.ts reads it.
  return /^(AL(?!175)\d{3}|EFLOW|FPO)/i.test(partNumber.trim());
}

/** A typed model that names no model: TBD, "Model to confirm", "By District", unknown, a dash. */
const NO_MODEL = /^(tbd\b.*|t\.b\.d\.?|by .+|unknown|n\/a|-+|(model )?to (be )?confirm(ed)?\b.*|tbc)$/i;

/**
 * Whether one tag stands in two or more sites of the job: tags restart in each building (KAL-632), so Mt Holly has an
 * ACP-1-01 in each of its three schools. A Head End row's Where then says each tag's site (KAL-700, ClickUp job 170
 * gap 16): "ACP-1-01, ACP-1-02" read as one school's two panels on a row of three AC62s.
 */
function tagsRepeatAcrossSites(host: SetScheduleHost): boolean {
  const sites = new Map<string, string>();
  for (const device of host.devices) {
    const site = deviceSite(host, device).trim().toLowerCase();
    const tag = device.name.trim().toUpperCase();
    if (!site || !tag) continue;
    const seen = sites.get(tag);
    if (seen !== undefined && seen !== site) return true;
    sites.set(tag, site);
  }
  return false;
}

/** American Time's EverAlert display, the sign itself (X8 and X15). */
const SIGN_DISPLAY = /^LENSEADV\d*$/i;

function headEndGroup(host: SetScheduleHost): SetGroup {
  const items = new Map<string, { item: string; description: string; maker: string; part: string; qty: number; where: Set<string>; ids: Set<string>; systems: Set<BomSystem> }>();
  const byId = new Map(host.devices.map((device) => [device.id, device]));
  const sited = tagsRepeatAcrossSites(host);
  // A tag alone ("ACP-1-01", not "SW-1 in MDF, Gym") takes its Device's site when tags repeat across sites (KAL-700).
  const placed = (where: string, device: Device | undefined): string => {
    const site = sited && device && !where.includes(" in ") ? deviceSite(host, device).trim() : "";
    return site ? `${where} in ${site}` : where;
  };
  const add = (item: string, product: Pick<Product, "maker" | "model" | "description" | "orderAs">, where: string, deviceId?: string, system: BomSystem = "", plain?: string): void => {
    // A model word that names no model ("TBD", "By District") is not one part: a switch and a patch panel both typed
    // TBD made one row of 4 with the switch's Item and the patch panel's Description (hub, Manchester Phase 3, 2026-11-12).
    const model = !product.model.trim() || NO_MODEL.test(product.model.trim()) ? `${plain ?? ""}\u0000${product.description}` : product.model;
    const key = `${product.maker}\u0000${model}\u0000${product.description.match(NOT_OURS)?.[0] ?? ""}`.toLowerCase();
    const entry = items.get(key) ?? { item, description: product.description, maker: product.maker, part: product.orderAs ?? product.model, qty: 0, where: new Set<string>(), ids: new Set<string>(), systems: new Set<BomSystem>() };
    entry.qty += 1;
    const device = deviceId ? byId.get(deviceId) : undefined;
    entry.systems.add(system || (device ? deviceSystem(host, device) : ""));
    // Two boxes of one model under two tags (SW-MDF and SW-IDF 1) read by what they are, not by the first tag (bughunt 16).
    if (entry.item !== item || (plain && entry.qty > 1)) entry.item = plain ?? product.description.replace(/\s*\([^)]*\)\s*$/, "").replace(/,.*$/, "");
    entry.where.add(placed(where, device));
    if (deviceId) entry.ids.add(deviceId);
    items.set(key, entry);
  };
  // A panel he marked by others on its wall layout (an existing panel on a renovation) is not EDC's to buy (bughunt 14).
  const othersPanels = new Set(wallFieldPlan(host as unknown as WallFieldHost).gear.flatMap((g) => g.wall.filter((item) => item.panelTag && item.byOthers).map((item) => item.panelTag!)));
  const wallGear = wallFieldPlan(host as unknown as WallFieldHost).gear;
  /** The closet an AC12's panel hangs in: whether its switches give 802.3bt, and whether the network is the owner's. */
  const ac12Closet = (deviceId: string, room: string): { poePlusPlus: boolean; owners: boolean } | null => {
    const g = wallGear.find((one) => !one.closet.enclosure && one.closet.field.some((d) => d.id === deviceId)) ?? wallGear.find((one) => !one.closet.enclosure && one.closet.name === room);
    if (!g) return null;
    const switches = [...g.wall, ...(g.rack?.items ?? [])].filter((box) => box.kind === "networkSwitch" && !ROUTER_BOX.test(`${box.partNumber} ${box.description}`));
    return { poePlusPlus: switches.length > 0 && switches.every((box) => POE_PLUS_PLUS_SWITCH.test(`${box.partNumber} ${box.description}`)), owners: g.closet.setting.network === "others" };
  };
  const ownerJob = jobOwnerFurnishes(host as never);
  for (const build of panelJob(host as unknown as PanelHost).builds) {
    const tag = build.panel.tag;
    const id = build.panel.device.id;
    // A panel marked Existing on the plan is already on the wall: listed, never bought (device-status.ts).
    // A relocated panel is the same panel moved: its boards are not bought again (bughunt 16).
    const status = statusOf(build.panel.device);
    const existing = status === "existing" || status === "relocate";
    // An owner-furnished panel is on hand: EDC hangs it, nobody buys it.
    const byOthers = othersPanels.has(tag) || status === "owner";
    const mark = <P extends Pick<Product, "maker" | "model" | "description" | "orderAs">>(product: P): P => (byOthers ? { ...product, description: `${product.description} (by others)` } : existing ? { ...product, description: `${product.description} (existing)` } : product);
    if (build.enclosure) add("Enclosure", mark(build.enclosure), tag, id);
    // An AC12 that carries wireless locks on its gateway hubs is no 1-door controller: it serves up to 16 of them
    // (Somers Point, hub job 148 gap 5; Verkada's calculator: "ACU up to 16 Wireless Doors").
    const wirelessWords = (product: Product): Product => ((build.wireless.length || build.landings.some((landing) => landing.pimBus !== undefined)) && /^AC12$/i.test(product.model.trim()) ? { ...product, description: `${product.description}, up to 16 Wireless Doors on its Gateway Hubs` } : product);
    // An iSTAR kit's GCM and ACMs come in the kit, bought once as the enclosure; a board he added by hand is bought.
    for (const board of build.boards) if (!board.product.inKit || board.added) add("Board", mark(wirelessWords(board.product)), tag, id);
    // An AC12 takes Verkada's 60 W high-surge PoE++ injector, as EDC's access calculators buy one per AC12 (Varisco, hub
    // job 4 gap 12; Bridgewater, job 81 gap 4), unless its closet's switches give 802.3bt themselves (KAL-623). On the
    // owner's network the owner's switch powers it: Verkada runs the AC12 on 802.3at PoE+ (30 W), PoE++ only for PoE
    // passthrough (help center, "Power I/O on the AC12", "PoE Passthrough on the AC12"), and EDC's Ringwood (Rev A,
    // 3-2-2026, pp.1 to 4, SOW 2) says "POE+ will be required" and leaves switches and PoE injectors out. Its 30 W
    // counts on that switch's PoE budget instead (systems/poe-check.ts).
    if (!byOthers && !existing) {
      const ac12s = build.boards.filter((board) => /^AC12\b/i.test(board.product.model.trim())).length;
      const closet = ac12Closet(build.panel.device.id, build.panel.room);
      if (ac12s > 0 && !closet?.poePlusPlus && !closet?.owners) {
        const injector = GEAR.POE60HS!;
        for (let k = 0; k < ac12s; k += 1) add("Injector", { maker: injector.maker, model: injector.partNumber, description: `${injector.description}, for the AC12` }, tag, id);
      }
    }
    // The Trove1 kit's own supply comes in the kit, bought once as the enclosure.
    // A supply in its own box beside the panel, and the batteries it charges, are in that box: LPS-1-01, not ACP-1-01 (look pass 11).
    // An owner-furnished panel's board supply comes with it, but a lock supply Plot adds for the doors is new and EDC's
    // to buy, with its batteries (South River trailer, hub job 116 gap 2: a new AL175ULX printed "by others").
    // On a job the owner furnishes, the owner furnishes the power supplies too (Yonkers spec 1.01 b; owner-furnish.ts).
    const newBox = new Set(status === "owner" && !othersPanels.has(tag) && !ownerJob ? build.supplies.filter((supply) => supply.role === "lock" && supply.enclosureTag).map((supply) => supply.enclosureTag!) : []);
    const markIn = <P extends Pick<Product, "maker" | "model" | "description" | "orderAs">>(product: P, box: string | undefined): P => (box && newBox.has(box) ? product : mark(product));
    // A kit's own supply comes with the kit; Brivo's supply board is ordered beside the chassis (hub job 128).
    for (const supply of build.supplies) if (!supply.inKit || supply.product.maker === "Brivo") add("Supply", markIn(supply.product, supply.enclosureTag), supply.enclosureTag ?? tag, id);
    // An FPO250-M8 is the supply and one M8 (LifeSafety's model number decoder): the second M8 its locks 9 to 16 land on
    // (PDB2) is bought as its own part (catalog.ts LSP_M8).
    for (const supply of build.supplies) {
      if (supply.product.distribution?.model !== LSP_M8.model) continue;
      for (let k = 1; k < supplyBoardsInUse(build, supply); k += 1) add("Board", markIn(LSP_M8, supply.enclosureTag), supply.enclosureTag ?? tag, id);
    }
    const boxes = batteryBoxes(build);
    // A MonitorCast Trove2 kit's 12 Ah pair is ordered as i-PRO's MC-BT1212, as EDC's OWNCS calculator buys it.
    const ordered = (battery: (typeof build.batteries)[number]) => (build.family === "ipro" && battery === BATTERY_12AH ? IPRO_BT1212 : battery);
    build.batteries.forEach((battery, at) => add("Battery", markIn(ordered(battery), boxes[at]), boxes[at] ?? tag, id));
    for (const other of build.others) add("Part", mark(other), tag, id);
    // Each in its own enclosure, beside the panel or in the room he named (elevator-boxes.ts): Where names it there.
    for (const box of elevatorBoxesOf(build)) add("Elevator Controller", mark(box.product), `${box.tag} in ${box.room}`, id);
  }
  // New boards on an existing panel's bus are this job's to buy; the panel itself is not listed (panel-layout/index.ts).
  for (const kept of panelJob(host as unknown as PanelHost).existing) {
    for (const board of kept.added) add("Board", board, `${kept.panel.tag} (existing panel)`, kept.panel.device.id);
  }
  // A pole or outdoor enclosure's own gear: the NetWay or the NEMA box, its switch and supply, a surge protector per camera.
  const enclosureClosets = new Set<string>();
  for (const g of enclosureGearOf(host)) {
    enclosureClosets.add(g.closet.key);
    // One that hangs at its camera's pole names the camera: its SP tag prints on no drawing (enclosure-gear.ts atPole).
    const whereOf = (box: GearItem): string => (box.atPole && box.lands[0] ? `${box.lands[0].tag} in each camera's pole box` : `${box.tag} in ${g.closet.name}`);
    for (const box of g.wall) add(box.kind === "surge" ? "Surge" : box.kind === "outdoorEnclosure" ? "Enclosure" : box.kind === "dcSupply" ? "Supply" : box.kind === "ups" ? "UPS" : "Switch", { maker: box.maker, model: box.partNumber, description: box.description }, whereOf(box), box.deviceId, box.deviceId ? "" : "Network");
  }
  // An 802.3bt camera's PoE++ injector on its closet wall (wall-fields/poe-injectors.ts): bought with the camera it feeds.
  for (const g of wallFieldPlan(host as unknown as WallFieldHost).gear) {
    if (g.closet.enclosure) continue;
    // On the owner's switch it is a field check: EDC's forklift calculators buy none where the switch gives 802.3bt
    // (Greenwich Twp, hub job 150 gap 2), so the row says when it is needed.
    const owners = g.closet.setting.network === "others";
    for (const box of g.wall) if (box.kind === "poeInjector" && !box.byOthers && !box.inTypical) add("Injector", { maker: box.maker, model: box.partNumber, description: owners ? `${box.description}, only where the owner's switch gives no 802.3bt PoE++ (field verify)` : box.description }, `${box.tag} in ${g.closet.name}`, box.lands[0]?.deviceId);
  }
  // Classroom stations need their NQ-E7030 bridges: one per bridge the Station Schedule numbers, 24 stations each (bughunt 18).
  const stations = stationScheduleDevices(host).filter(isWork);
  if (stations.length > 0) {
    const ports = stationPorts(host);
    const bridges = new Set(stations.map((d) => ports.get(d.id)?.bridge ?? "1"));
    const count = Math.max(bridges.size, Math.ceil(stations.length / 24));
    const bridge = PAGING_PRODUCTS.find((p) => p.id === "nq-e7030")!;
    const head = host.devices.find((d) => {
      const typical = typicalOf(host, d);
      return !!typical && typicalCode(typical) === "V17";
    });
    for (let n = 1; n <= count; n += 1) add("Station Bridge", { maker: bridge.maker, model: bridge.model, description: bridge.description }, head ? `Bridge ${n} with ${head.name}` : `Bridge ${n}`, undefined, "Paging");
  }
  // A V17 head end answers its call-in stations on a Nyquist admin phone, and its note's DDU250 desk mic pages from the
  // office: EDC's Nyquist calculators buy both (Berkeley Heights, hub job 139 gap 7; Linwood job 112 typed them in).
  // One typed anywhere (a Device's model, a Typical row in use, Other Items) stands instead.
  // Each school's head end buys its own: Linwood's calculator buys two of each for two schools (hub job 112).
  const nyquistHeads = host.devices.filter((d) => isWork(d) && (() => { const typical = typicalOf(host, d); return !!typical && libraryCodeOf(typical) === "V17"; })());
  if (nyquistHeads.length) {
    const typedWords = [
      ...((host as { readonly bomItems?: readonly { readonly partNumber?: string; readonly description?: string }[] }).bomItems ?? []).map((item) => `${item.partNumber ?? ""} ${item.description ?? ""}`),
      ...host.devices.map((d) => deviceField(d, "model")),
      ...[...new Set(host.devices.map((d) => typicalOf(host, d)).filter((t): t is NonNullable<typeof t> => !!t))].flatMap((t) => t.parts.filter((row) => partQty(row) > 0).map((row) => `${row.partNumber} ${row.description}`)),
    ].join(" | ");
    const desk = PAGING_PRODUCTS.find((p) => p.id === "ddu250")!;
    const phone = PAGING_PRODUCTS.find((p) => p.id === "nq-t1100")!;
    // A Nyquist phone drawn on the plan (Amity's NQ-T1000, sold as LENSNQPHONB) is that school's office station: it pages
    // and answers calls, so no admin phone or desk mic is added beside it. Amity sells the phone and neither (blind test
    // 04, PAGING Bethany p3; KAL-694), as Lavallette's 2024 drawing lists the T1000 and no desk mic (hub job 131 note 9).
    const sites = nyquistHeads.length > 1;
    const phoneAt = new Set(host.devices.filter((d) => isWork(d) && isNyquistPhone(host, d)).map((d) => deviceSite(host, d)));
    // An analog backup path (`closet backup`, a TPU250 on the wall) keeps the DDU250 as its own mic beside a placed phone:
    // EDC's OWNCS design draws the NQ-T1000's place with a DDU250 on its own 10 ft lead to the backup relays (blind test
    // set 2, job 08, Nyquist PA p.6 and p.7), as the RFP asks for "an analog microphone or equivalent independent failover path".
    const backupClosets = new Set(wallFieldPlan(host as unknown as WallFieldHost).gear.filter((g) => [...g.wall, ...(g.rack?.items ?? [])].some((box) => box.id === "TPU250")).map((g) => g.closet.key));
    for (const head of nyquistHeads) {
      const phoneHere = phoneAt.has(deviceSite(host, head));
      const headCloset = homeClosetOf(host as never, head)?.closet.id;
      const backup = headCloset !== undefined && backupClosets.has(headCloset) || (!sites && backupClosets.size > 0);
      if (phoneHere && !backup) continue;
      const office = sites && deviceSite(host, head) ? `Office at ${deviceSite(host, head)}` : "Office";
      // The desk mic plugs into the NQ-P0100, which an all-IP job does not buy (Newmark, hub job 142 gap 1).
      // A head end on the owner's network with the job's IP speakers pages from its admin phones: Eastern Regional HS's
      // calculator buys no DDU250 (blind test set 2, job 05; paging-owner-gear.ts).
      if (!/\bDDU ?250\b/i.test(typedWords) && (backup || (!allIpPaging(host as never) && !nyquistOnOwnersNetwork(host as never, head)))) add("Desk Microphone", { maker: desk.maker, model: desk.model, description: desk.description }, backup ? `${office}, the analog backup mic, with ${head.name}` : `${office}, with ${head.name}`, head.id, "Paging");
      // With or without call-in stations: Linwood (hub job 112) and Rumson (job 145 gap 6), both head end swaps on existing
      // wiring with no stations, buy the admin phone too.
      if (!phoneHere && !/\bNQ-T1100\b/i.test(typedWords)) add("Admin Phone", { maker: phone.maker, model: phone.model, description: phone.description }, stations.length > 0 ? `${office}, answers the call-in stations` : `${office}, pages and answers calls`, head.id, "Paging");
    }
    // Each amplifier closet takes its own admin phone and 1500 VA UPS, as the head end's closet does: Eastern Regional HS's
    // calculator buys five NQ-T1100 and five LENSUPS1500 for five amplifier closets (blind test set 2, job 05). A UPS he
    // added to that closet (`gear add UPSE`) is one more, bought from its wall layout, as it is in a head end's closet:
    // it took this one's place, and 14 A rode on one 1500 VA UPS with no warning (round 2, bug B2).
    const ups = GEAR.UPSE ? { maker: GEAR.UPSE.maker, model: GEAR.UPSE.partNumber, description: GEAR.UPSE.description } : undefined;
    const wallUps = new Set(wallFieldPlan(host as unknown as WallFieldHost).gear.filter((g) => [...g.wall, ...(g.rack?.items ?? [])].some((box) => box.key === AMP_CLOSET_UPS)).map((g) => g.closet.key));
    for (const room of amplifierClosets(host as never)) {
      const tags = room.amps.map((d) => d.name).join(", ");
      const phoneHere = host.devices.some((d) => isWork(d) && isNyquistPhone(host, d) && homeClosetOf(host as never, d)?.closet.id === room.closet.id);
      if (!phoneHere && !/\bNQ-T1100\b/i.test(typedWords)) add("Admin Phone", { maker: phone.maker, model: phone.model, description: phone.description }, `${room.closet.name}, pages and answers calls by ${tags}`, room.amps[0]!.id, "Paging");
      // Its own UPS is a box on its wall layout now (wall-fields/gear.ts AMP_CLOSET_UPS), bought with the wall's boxes below.
      if (ups && !wallUps.has(room.closet.id)) add("UPS", ups, `${room.closet.name}, for ${tags}`, room.amps[0]!.id, "Paging");
    }
    // A building paged from another building's head end keeps one pre-amp with its amplifiers (paging-owner-gear.ts
    // campusPreampClosets; EDC's Brigantine middle school, blind test set 4 job 04). One typed for that closet stands.
    const preamp = PAGING_PRODUCTS.find((p) => p.id === "nq-p0100")!;
    for (const room of campusPreampClosets(host as never)) {
      add("Pre-Amp", { maker: preamp.maker, model: preamp.model, description: preamp.description }, `${room.closet.name}, with ${room.amps.map((d) => d.name).join(", ")}`, room.amps[0]!.id, "Paging");
    }
  }
  // Each closet's wall layout and rack are what EDC hangs and buys: the switches, patch panels, cable managers,
  // UPS, PDU, the rack itself, and any box he added (an AL600 for wireless gateways), each by others or not as the
  // layout says (ClickUp rebuilds Cape May 13, Avon 13, Hillsdale 8, Englewood 17). A panel's own boxes come from
  // its build above, and a Device on the plan from the Devices group.
  const laidOut = new Set<string>();
  // A panel's box is bought with its build; a lock supply drawn for a panel not on the plan yet (panelTag null) has no
  // build to buy it, so the wall layout does (job 45 gap 1: LPS-1 drawn, never bought).
  const built = new Set(panelJob(host as unknown as PanelHost).builds.map((build) => build.panel.tag));
  const ownerSwitchClosets = new Set<string>();
  // Closets whose owner's network gear is new, not on site (gear.ts ownersNew): their switch reads "the owner's PoE switch".
  const ownersNewClosets = new Set(wallFieldPlan(host as unknown as WallFieldHost).gear.filter((g) => g.ownersNew || newBuildingCloset(host, g)).map((g) => g.closet.key));
  for (const g of wallFieldPlan(host as unknown as WallFieldHost).gear) {
    if (enclosureClosets.has(g.closet.key)) continue;
    const seen = new Set<string>();
    const boxes = [...g.wall, ...(g.rack ? [g.rack.frame, ...g.rack.items] : [])].filter((item) => !seen.has(item.key) && Boolean(seen.add(item.key)));
    const pagingCloset = isPagingCloset(host, g);
    for (const box of boxes) {
      // A box its Device's Typical names (a booster's UPS, job 169 gap 6) is that Typical's row, never a second one.
      if ((box.panelTag !== undefined && (box.panelTag === null ? box.kind !== "lockPower" : built.has(box.panelTag))) || box.deviceId || box.inTypical || !(WALL_BOUGHT.has(box.kind) || box.added || recorderNamed(box))) continue;
      // A closet whose network is the owner's lists only its switch: the patch panel, cable manager, PDU and UPS Plot
      // drew for it are the owner's too and nothing EDC buys (Beaufort, hub job 111 gap 3; New Hanover, job 107 gap 5).
      // With no rack either (rack none), the CAT6 lands on the owner's own patch panel: Plot's drawn one is not bought
      // (South River trailer, hub job 116 gap 4; Norwood, job 113 gap 5).
      const ownersCloset = g.closet.setting.network === "others" && (box.byOthers || g.closet.setting.rack === "none");
      if (!box.added && ownersCloset && OWNERS_NETWORK_GEAR.has(box.kind)) continue;
      laidOut.add(g.closet.key);
      // The owner's existing rack is already on the wall: nobody buys or furnishes it, so it is no line here, as an existing
      // Device is none. Eastern Regional HS's calculator buys MA-EWR-10-17SD 0 for its head end in the school's own rack, and
      // New Hanover (hub job 107) and Linwood (112) list none; Battery Parking Garage (blind test set 6 job 01, round 2 bug 6)
      // printed "Existing Rack (by others)", qty 1, no part. G01 and the rack elevation still draw and name it.
      if (box.kind === "rack" && box.label === "Existing Rack" && box.byOthers && !box.added && !box.typed && !box.hand?.includes("model")) continue;
      // The owner's switch Plot sized for the closet names no model nobody gave: "CX 6100 48G (by others), JL675A" read
      // as a spec (Greenwich Twp, hub job 150 gap 1; Perth Amboy job 151 gap 2). A model he typed or picked stays.
      const unnamedOwners = box.kind === "networkSwitch" && box.byOthers && g.closet.setting.network === "others" && !box.added && !box.typed && !box.hand?.includes("model");
      // The owner's switches the wall layout draws are each counted on the one owner's-switch row, every tag under Where,
      // as the patch panels beside them are: the MDF drew SW-MDF, SW-2 and SW-3 and the BOM printed "SW-3", Qty 1 (blind
      // test set 11 job 01, round 3 bug B1). The closet is marked so its equipment record adds no second line below.
      if (unnamedOwners) ownerSwitchClosets.add(g.closet.key);
      // The owner's rack Plot sized but nobody picked names no make either: Galaxy's BOM listed an EWR-12-17SD and an
      // SRW18USDP "(by others)", two makes and sizes for two closets on the owner's network whose wall layouts draw no
      // rack (blind test set 6, job 02 round 4 rough 3). One plain "Rack (by others)" line, as the owner's switch reads.
      // A rack size he picked (closet wall --rack 12) or a model he typed still prints.
      const unnamedRack = box.kind === "rack" && box.byOthers && g.closet.setting.network === "others" && !box.added && !box.typed && !box.hand?.includes("model") && (g.closet.setting.rack ?? "auto") === "auto" && Boolean(box.partNumber.trim());
      if (unnamedRack) {
        add(box.tag || "Rack", { maker: "", model: "", description: "Rack (by others)" }, box.tag ? `${box.tag} in ${g.closet.name}` : g.closet.name, undefined, "Network", "Rack");
        continue;
      }
      const plus = unnamedOwners ? poePlusIproCameras(host as unknown as WallFieldHost, g.closet) : [];
      const check = plus.length ? `. Each ${plus.join(" and ")} needs a PoE+ port (802.3at): field verify, else add an i-PRO WJ-PU201P` : "";
      const plainWords = unnamedOwners ? `Network Switch, the owner's ${ownersNewClosets.has(g.closet.key) || box.ownerFurnished || box.description === OWNERS_NEW_SWITCH ? "" : "existing "}PoE switch (by others)${check}` : box.byOthers && !NOT_OURS.test(box.description) ? `${box.description} (by others)` : box.description;
      // The owner furnishes it and you install it (`gear set ... --by owner`): listed, not bought, in words that name no
      // company (set 10 job 03, E504: "PoE switch (ASD furnished, contractor installs)").
      const description = box.ownerFurnished ? `${plainWords.replace(/\s*\(by others\)/i, "")} (owner furnished, contractor installs)` : plainWords;
      // An alarm box he added (a B8103 enclosure for the B208s, a panel) reads by what it is in the Item column, not by its
      // gear tag: three enclosures each tagged AP-1 printed "AP-1" with no System (KAL-612 fixes 155; blind test set 9 job
      // 03, round 4 gap 6). The tag stays in Where.
      const alarmItem = box.kind === "alarmPanel" && box.added ? (ALARM_ENCLOSURE.test(`${box.partNumber} ${box.description}`) ? "Enclosure" : "Alarm Panel") : "";
      add(alarmItem || box.tag || (WALL_WORDS[box.kind] ?? (box.kind === "closetHardware" ? box.label : "Equipment")), unnamedOwners ? { maker: "", model: "", description } : { maker: box.maker, model: shelfUpsPart(box, pagingCloset), description }, box.tag ? `${box.tag} in ${g.closet.name}` : g.closet.name, undefined, wallBoxSystem(box, pagingCloset), WALL_WORDS[box.kind] ?? (PAGING_BACKUP_IDS.has(box.id) || box.kind === "closetHardware" ? box.label : undefined));
      // A lock supply carries two 12 V batteries in series, as a panel's own Altronix supply does (panel-layout/build.ts).
      // A box typed over as something else (River Edge's ButterflyMX plug-in adapter on PS-1) charges no batteries (Nov 9 audit A-2).
      if (box.kind === "lockPower" && !box.byOthers && chargesBatteries(box.partNumber)) for (let n = 0; n < 2; n += 1) add("Battery", { maker: BATTERY_7AH.maker, model: BATTERY_7AH.model, description: BATTERY_7AH.description }, box.tag ? `${box.tag} in ${g.closet.name}` : g.closet.name, undefined, "Access Control");
    }
  }
  // A new fiber backbone ends in connectors and adapter panels inside the fiber enclosure Plot buys at each end: two
  // connectors a strand (one at each end) and adapter panels for its strands at each end (Trenton McKnight, job 172 gap 6:
  // EDC's calc buys 48 LC for two 12-strand backbones; Linde Alpha, job 109 gap 1: enclosures with nothing in them).
  // Then a duplex patch cord at each end to the switch, and a certification test of every strand (fiber-parts.ts).
  const typedCordQty = new Map<string, number>();
  for (const item of looseItems(host)) {
    if (item.option || item.alternate || !item.partNumber.trim()) continue;
    const key = item.partNumber.trim().toUpperCase();
    typedCordQty.set(key, (typedCordQty.get(key) ?? 0) + item.qty);
  }
  for (const fiber of newFiberBackbones(host)) {
    for (const part of fiberEndParts(fiber)) {
      let qty = part.qty;
      if (part.item === "Fiber Patch Cord") {
        const typed = typedCordQty.get(part.model) ?? 0;
        const covered = Math.min(qty, typed);
        qty -= covered;
        typedCordQty.set(part.model, typed - covered);
      }
      for (let n = 0; n < qty; n += 1) add(part.item, { maker: part.maker, model: part.model, description: part.description }, fiber.where, undefined, "Network");
    }
  }
  const words: Record<string, string> = { switch: "Network Switch", patchPanel: "Patch Panel", power: "Power Supply", amplifier: "Amplifier", other: "Equipment" };
  // A closet's switch follows the closet's one "by others" setting (closet-network.ts), as G02 and the riser do.
  const othersOf = (record: { kind: string; closetId: string | null; byOthers?: boolean }): boolean =>
    record.kind === "switch" && record.closetId ? closetSwitchByOthers(host as NetworkHost, record.closetId) : !!record.byOthers;
  const rf = rfInventory(runsOf(host));
  for (const run of rf.runs) {
    const type = host.cableTypes.find((cable) => cable.id === run.cableTypeId);
    if (!type || isExistingCable(type)) continue;
    add("RF Cable", { maker: "", model: type.code, description: cableWords(type) }, run.label ?? run.id);
  }
  for (const record of equipmentOf(host)) {
    if (record.deviceId || record.kind === "panel" || record.typed) continue;
    const passive = rf.passive.get(record.id);
    if (passive) {
      const item = passive === "coupler" ? "RF Coupler" : "RF Splitter";
      add(item, { maker: record.maker ?? "", model: record.model ?? "", description: `${item}${record.byOthers ? " (by others)" : ""}` }, record.name);
      continue;
    }
    if (record.kind === "switch" && record.closetId && enclosureClosets.has(record.closetId)) continue;
    // A closet with a wall layout lists its gear from the layout, above.
    if (record.closetId && laidOut.has(record.closetId) && record.kind !== "amplifier") continue;
    const ports = record.portCount ? `, ${record.portCount} ports` : "";
    // The closet says its building on a campus, as every other closet word does (KAL-700, ClickUp job 170 gap 16).
    const found = closetsOf(host).find((item) => item.id === record.closetId);
    const closet = found ? closetNameIn(found, closetsOf(host)) : undefined;
    // The owner's switch in a closet with no wall layout (nothing of EDC's lands there: Cooper's MDF holds only its
    // building switch) joins the other owner's switches' one row, in their words, not a row of its own with its tag
    // for the Item (blind test 2 round 5, job 07 bug 2).
    if (record.kind === "switch" && record.closetId && othersOf(record) && !record.model?.trim()) {
      if (ownerSwitchClosets.has(record.closetId)) continue;
      ownerSwitchClosets.add(record.closetId);
      add(record.name || "Network Switch", { maker: "", model: "", description: `Network Switch, the owner's ${ownersNewClosets.has(record.closetId) ? "" : "existing "}PoE switch (by others)` }, closet ? `${record.name} in ${closet}` : record.name, undefined, "Network", "Network Switch");
      continue;
    }
    add(record.name || (words[record.kind] ?? "Equipment"), { maker: record.maker ?? "", model: record.model ?? "", description: `${words[record.kind] ?? "Equipment"}${ports}${othersOf(record) ? " (by others)" : ""}` }, closet ? `${record.name} in ${closet}` : record.name, undefined, record.kind === "amplifier" ? "Paging" : record.kind === "switch" || record.kind === "patchPanel" ? "Network" : "");
  }
  mergeOwnerSwitches(items);
  const rows = [...items.values()].map((entry): SetRow => ({
    deviceIds: [...entry.ids],
    cells: [entry.item, systemsText(entry.systems), entry.description, tbd(entry.maker, NOT_OURS.test(entry.description)), tbd(entry.part, NOT_OURS.test(entry.description)), String(entry.qty), whereWords(entry.where)],
  }));
  return { heading: "Head End", rows: bySystem(rows, 1) };
}

/** "Network Switch, the owner's existing PoE switch (by others)" and its PoE+ check: ". Each WV-S8544L needs ...". */
const OWNER_SWITCH = /^(Network Switch, the owner's (?:existing )?PoE switch \(by others\))(?:\. Each (.+?) needs a PoE\+ port \(802\.3at\): field verify, else add an i-PRO WJ-PU201P)?$/;

/**
 * The owner's switches, one line for the job: a closet with no PoE+ camera printed its own row under its tag beside the
 * line for the others ("SW-TR1 Warehouse Purchasing" beside "Network Switch", 9; blind test set 9 job 04 rounds 2 and 3),
 * since the PoE+ check made the words differ. The merged line keeps every camera the check names.
 */
type HeadEndEntry = { item: string; description: string; maker: string; part: string; qty: number; where: Set<string>; ids: Set<string>; systems: Set<BomSystem> };
function mergeOwnerSwitches(items: Map<string, HeadEndEntry>): void {
  const groups = new Map<string, { keys: string[]; models: string[] }>();
  for (const [key, entry] of items) {
    const hit = !entry.maker && !entry.part ? OWNER_SWITCH.exec(entry.description) : null;
    if (!hit) continue;
    const group = groups.get(hit[1]!) ?? { keys: [], models: [] };
    group.keys.push(key);
    for (const model of hit[2]?.split(" and ") ?? []) if (!group.models.includes(model)) group.models.push(model);
    groups.set(hit[1]!, group);
  }
  for (const [base, group] of groups) {
    if (group.keys.length < 2) continue;
    const [first, ...rest] = group.keys.map((key) => items.get(key)!);
    for (const entry of rest) {
      first!.qty += entry.qty;
      for (const where of entry.where) first!.where.add(where);
      for (const id of entry.ids) first!.ids.add(id);
      for (const system of entry.systems) first!.systems.add(system);
    }
    for (const key of group.keys.slice(1)) items.delete(key);
    first!.item = "Network Switch";
    first!.description = `${base}${group.models.length ? `. Each ${group.models.join(" and ")} needs a PoE+ port (802.3at): field verify, else add an i-PRO WJ-PU201P` : ""}`;
  }
}

/**
 * A Head End row's Where: tags in one closet share the closet's name once,
 * "SP-1, SP-2 in ENC-1 (Pole P1)", not "SP-1 in ENC-1 (Pole P1), SP-2 in ENC-1 (Pole P1)" (UI audit 18).
 */
export function whereWords(where: Iterable<string>): string {
  const groups = new Map<string, string[]>();
  for (const one of where) {
    const at = one.indexOf(" in ");
    const [tag, closet] = at > 0 ? [one.slice(0, at), one.slice(at)] : [one, ""];
    groups.set(closet, [...(groups.get(closet) ?? []), tag]);
  }
  return [...groups].map(([closet, tags]) => `${tags.join(", ")}${closet}`).join("; ");
}

export function bomDevices(host: SetScheduleHost): Device[] {
  return counted(host);
}

/**
 * A relocated Device is the owner's, moved: EDC pulls its new cable and does
 * the work, but buys no Device and no parts for it (bughunt 16). It leaves the
 * Devices and Parts groups and gets its own Relocate line with its tags.
 */
function relocateGroup(host: SetScheduleHost, devices: readonly Device[]): SetGroup {
  const buckets = new Map<string, { block: string; category: string; devices: Device[] }>();
  // A move on its old cable, pulled back or extended (`device status relocate --reuse-cable`), runs no new cable
  // (Arbor Terrace, hub job 165 gap 3), so it takes a line of its own.
  const reuses = (device: Device) => device.cable?.kind === "list" && device.cable.items.length > 0 && device.cable.items.every((item) => isExistingCable(host.cableTypes?.find((type) => type.id === item.cableTypeId)));
  const reused = new Set(devices.filter(reuses));
  for (const device of devices) {
    const block = blockOf(host, device)?.name ?? "";
    const key = `${block}${reused.has(device) ? "\u0000reuse" : ""}${statusOf(device) === "existing" ? "\u0000kept" : ""}`;
    const bucket = buckets.get(key) ?? { block, category: categoryNameOf(host, device), devices: [] };
    bucket.devices.push(device);
    buckets.set(key, bucket);
  }
  const workText = (bucket: { category: string; devices: Device[] }): string => {
    const doors = bucket.devices.every((device) => typicalOf(host, device)?.kind === "door");
    if (statusOf(bucket.devices[0]!) === "existing") return `Existing ${bucket.category}: move and reconnect its existing lines`;
    if (reused.has(bucket.devices[0]!)) return doors ? "Existing Card Reader: move to the new door and reuse the old cable" : `Existing ${bucket.category}: move and reuse the old cable (pull back or extend)`;
    return doors ? "Existing Card Reader: move to the new door and run new cable" : `Existing ${bucket.category}: move and run new cable`;
  };
  const rows = [...buckets.values()]
    .sort((a, b) => a.category.localeCompare(b.category) || a.block.localeCompare(b.block))
    .map((bucket): SetRow => ({
      deviceIds: bucket.devices.map((device) => device.id),
      cells: [bucket.block, systemsText(bucket.devices.map((device) => deviceSystem(host, device))), workText(bucket), "", "", String(bucket.devices.length), bucket.devices.map((device) => (device.relocatedFrom ? `${device.name} from ${device.relocatedFrom}` : device.name)).join(", ")],
    }));
  return { heading: "Relocate", rows };
}

/** The software licenses for the bought Devices (bom-licenses.ts: Verkada's cloud, i-PRO's MonitorCast), after the parts they license. */
function licenseGroup(host: SetScheduleHost, devices: readonly Device[]): SetGroup {
  const rows = licenseLines(host, devices).map((line): SetRow => ({
    deviceIds: [...line.ids],
    cells: [[...line.codes].filter(Boolean).sort().join(", "), systemsText(line.systems), line.description, line.maker, line.part, String(line.qty), blocksText(host, line.ids)],
  }));
  return { heading: "Licenses", rows: bySystem(rows, 1) };
}

/**
 * A later phase's Devices (Future, device-status.ts) are not this contract's
 * to buy, so they stay out of every group above and the Total. They list
 * apart at the foot, Devices, Parts and Licenses, as a Phase 2 order to
 * price later (Somerset rebuild, gap 7-4). Their cable and head end are
 * not laid out yet, so neither is counted.
 */
const FUTURE = "Future (Phase 2)";

function futureGroups(host: SetScheduleHost, riding: ReadonlySet<string>): SetGroup[] {
  const later = host.devices.filter((device) => blockOf(host, device)?.categoryId !== "furniture" && isFuture(device));
  if (later.length === 0) return [];
  const devices = deviceGroup(host, later.filter((device) => !riding.has(device.id)));
  // A Phase 2 panel has no H Sheet yet: its boards are not built until that phase.
  const rows = devices.rows.map((row) => ({ ...row, cells: row.cells.map((cell) => cell.replace(/, see Head End( and the Panel Layouts)?$/, ", boards laid out in Phase 2")) }));
  return [
    { heading: `${FUTURE} Blocks, not in this contract`, rows },
    { ...partGroup(host, later), heading: `${FUTURE} Parts` },
    { ...licenseGroup(host, later), heading: `${FUTURE} Licenses` },
  ];
}

/**
 * What the Total leaves out, in words beside it: the Legend counts every symbol on the plans, and the Total only
 * the Devices this contract installs, so the two read 30 against 26 with nothing to say why (look pass six, Nov 10:
 * Hazlet's four existing head ends, Hillsdale's 20 future locks). Blank when the two agree.
 */
function leftOutWords(host: SetScheduleHost, riding: ReadonlySet<string>): string {
  const rest = host.devices.filter((device) => blockOf(host, device)?.categoryId !== "furniture" && !riding.has(device.id) && device.placement.kind === "placed");
  const existing = rest.filter((device) => isExisting(device) && !isWork(device)).length;
  const future = rest.filter(isFuture).length;
  const moved = rest.filter((device) => isWork(device) && statusOf(device) === "relocate").length;
  const gc = rest.filter((device) => isWork(device) && isGcHandhole(host, device)).length;
  const alternate = rest.filter((device) => isWork(device) && !isGcHandhole(host, device) && alternateOf(device) !== null).length;
  // The Total row prints last, under the add alternates' groups (tables/spec.ts), so it points up to them: Anchorage's
  // Total read "listed below" over Add Alternate 1 groups printed above it (blind test set 9 job 04, rounds 4 and 5).
  const parts = [existing ? `${existing} existing` : "", moved ? `${moved} relocated` : "", future ? `${future} future` : "", gc ? `${gc} hand-hole${gc === 1 ? "" : "s"} by the GC` : "", alternate ? `${alternate} in add alternates, listed above` : ""].filter(Boolean);
  return parts.length ? `New work only. The plans and Legend also show ${parts.join(", ")}` : "";
}

/**
 * New Verkada panels that are one controller each (an AC12 on the wall, no enclosure, no second board): Head End buys that
 * controller under the panel's tag, so a Blocks row for the panel would print the same part and count again (blind test
 * set 5 job 02 round 3: "AC12, 5" under Blocks and under Head End; EDC's calculators list each AC12 once, South River ES
 * Hardware+ BOM, New Hanover Bill of Materials). A panel of two or more boards, or in an enclosure, keeps its Blocks row
 * ("one panel, 2 boards"), and so does a kept, moved or owner's panel.
 */
function panelsBoughtAsBoards(host: SetScheduleHost): Map<string, string> {
  const out = new Map<string, string>();
  let job: ReturnType<typeof panelJob>;
  try {
    job = panelJob(host as unknown as PanelHost);
  } catch {
    return out;
  }
  for (const build of job.builds) {
    const device = build.panel.device;
    const board = build.boards.length === 1 ? build.boards[0]! : null;
    if ((build.family !== "verkada" && build.family !== "axis") || build.enclosure || !board || build.controller || (build.subpanels ?? []).length) continue;
    if (!isWork(device) || isOwnerFurnished(device) || statusOf(device) === "relocate") continue;
    const typed = deviceField(device, "model").trim();
    if (typed && typed.toUpperCase() !== board.product.model.trim().toUpperCase()) continue;
    out.set(device.id, board.product.model.trim());
  }
  return out;
}

/**
 * Each add alternate's Devices, listed after the base bid as an engineer's bid set prices them (set 9 job 04, SN-E201:
 * eight interior cameras "base bid: no work required"): its Blocks, Parts, Licenses and Cable, so the base lines and
 * the Total count only the base bid. The head end and pathways stay in the base bid.
 */
function alternateGroups(host: SetScheduleHost, devices: readonly Device[], riding: ReadonlySet<string>): SetGroup[] {
  return alternatesIn([...devices, ...looseItems(host)]).flatMap((n) => {
    const mine = devices.filter((device) => alternateOf(device) === n);
    const bought = mine.filter((device) => statusOf(device) !== "relocate");
    const words = alternateWords(n);
    return [
      { ...deviceGroup(host, bought.filter((device) => !riding.has(device.id))), heading: `${words} Blocks` },
      { ...partGroup(host, mine), heading: `${words} Parts` },
      { ...licenseGroup(host, bought), heading: `${words} Licenses` },
      { ...cableGroup(host, mine, true), heading: `${words} Cable` },
      { ...otherGroup(host, false, n), heading: `${words} ${OTHER_ITEMS}` },
    ];
  });
}

export function bomSchedule(host: SetScheduleHost): SetTable {
  const work = counted(host);
  // A Device priced as an add alternate leaves the base bid's lines and Total (device-alternate.ts).
  const devices = work.filter((device) => alternateOf(device) === null);
  const riding = doorHardwareIds(host);
  const moved = devices.filter((device) => statusOf(device) === "relocate");
  const bought = devices.filter((device) => statusOf(device) !== "relocate");
  const own = bought.filter((device) => !riding.has(device.id));
  // A camera pole buys its pole and base, not a Block row with no Typical (bom-poles.ts).
  const poles = own.filter((device) => isCameraPole(host, device));
  const boards = panelsBoughtAsBoards(host);
  const underHeadEnd = own.filter((device) => boards.has(device.id));
  const models = [...new Set(underHeadEnd.map((device) => boards.get(device.id)!))];
  const headEndWords = underHeadEnd.length ? `Head End buys the ${underHeadEnd.length === 1 ? "" : `${underHeadEnd.length} `}${models.length === 1 ? models[0]! : "Verkada"} ${underHeadEnd.length === 1 ? "controller" : "controllers"}.` : "";
  const plotted = host.devices.filter((device) => device.placement.kind === "placed" && blockOf(host, device)?.categoryId !== "furniture");
  const plottedHeadEnd = plotted.filter((device) => blockOf(host, device)?.figure === "acp" || boards.has(device.id)).length;
  const plottedField = plotted.length - plottedHeadEnd;
  const plottedWords = plotted.length ? `Plotted: ${plottedField} field device${plottedField === 1 ? "" : "s"} + ${plottedHeadEnd} head-end controller${plottedHeadEnd === 1 ? "" : "s"} = ${plotted.length} device${plotted.length === 1 ? "" : "s"}.` : "";
  const totalWords = [leftOutWords(host, riding), headEndWords, plottedWords].filter(Boolean).map((words) => (/[.]$/.test(words) ? words : `${words}.`)).join(" ");
  const locked = (list: readonly SetGroup[]): SetGroup[] => list.map((group) => ({ ...group, rows: group.rows.map((row) => (row.target?.startsWith(BOM_ITEM_ROW) ? row : { ...row, locked: COUNTED })) }));
  const baseGroups = locked([deviceGroup(host, own.filter((device) => !poles.includes(device) && !boards.has(device.id))), poleGroup(poles), partGroup(host, [...bought, ...moved]), licenseGroup(host, bought), relocateGroup(host, [...moved, ...host.devices.filter((device) => statusOf(device) === "existing" && !!device.relocatedFrom)]), headEndGroup(host), cableGroup(host, devices), pathwayGroup(host)]);
  // The base bid's loose items end the base bid, ahead of every add alternate: Anchorage's BOM printed "Add Alternate 1
  // Other Items" before the base bid's "Other Items" (blind test set 9 job 04 round 4 gap 2).
  const groups = [...baseGroups, otherGroup(host), ...locked([...alternateGroups(host, work, riding), ...futureGroups(host, riding)]), otherGroup(host, true)].filter((group) => group.rows.length > 0);
  return {
    title: "Block Count and Bill of Materials",
    columns: COLUMNS,
    groups,
    // The Blocks count adds up the Blocks rows: a panel Head End buys has no row there (set 1 Lopatcong MS round 13: Total
    // "Blocks 8" over rows adding to 7 once the AC12 moved to Head End), so it leaves the count, and the words say where it went.
    ...(own.length > 0 ? { total: ["Total", "", "Blocks", "", "", String(own.length - underHeadEnd.length), totalWords] } : {}),
  };
}

/**
 * Conduit the job buys: each route that names its material (pathway --material), by material and size, in 10 ft trade
 * lengths (ANSI C80.1 and C80.3 lengths for RGS and EMT, NEMA TC 2 for PVC), and the pull boxes the routes name. A route
 * by others buys none. NYC DEP Waterfowl (blind test set 8 job 04): everything in RGS with pull boxes 1 to 6, and the BOM
 * bought no conduit at all. A route with no material keeps its old reading: no BOM row, as before.
 */
const CONDUIT_LENGTH_FT = 10;
function pathwayGroup(host: SetScheduleHost): SetGroup {
  const work = siteWork(host as never, host.sections.flatMap((section) => section.sheets), { ownOnly: true });
  const rows: SetRow[] = [];
  for (const run of work.conduit) {
    if (!run.material || run.feet === null || run.feet <= 0) continue;
    const typed = run.size === "No size" ? DEFAULT_CONDUIT_SIZE : run.size;
    // A size typed as a bare number ("1", "1 1/4") reads as inches.
    const size = /^\d+(\s+\d\/\d)?$|^\d\/\d$/.test(typed.trim()) ? `${typed.trim()}"` : typed;
    const where = `${run.feet.toLocaleString("en-US")} ft${run.dropFeet ? `, ${run.dropFeet.toLocaleString("en-US")} ft of it drops to the Devices` : ""}${run.pathways.length ? `; ${run.pathways.join(", ")}` : ""}`;
    rows.push({ deviceIds: [], cells: ["Conduit", "Network", `${MATERIAL_WORDS[run.material]} conduit, ${size}, ${CONDUIT_LENGTH_FT} ft length`, "", "", String(Math.ceil(run.feet / CONDUIT_LENGTH_FT)), where] });
  }
  const boxes = work.conduit.reduce((sum, run) => sum + (run.pullBoxes ?? 0), 0);
  const along = work.conduit.flatMap((run) => run.pullBoxAt ?? []);
  if (boxes > 0) rows.push({ deviceIds: [], cells: ["Pull box", "Network", "Pull box, 12 x 12 x 4 in., with cover", "", "", String(boxes), [...new Set(along)].join(", ")] });
  rows.push(...supportRows(supportRoutes(host.sections.flatMap((section) => section.sheets))));
  return { heading: "Pathways", rows };
}

/**
 * The J-hooks and cable tray the job hangs: a 2 in. J-hook at each spacing along a J-hook route, and basket tray in
 * 10 ft sections by width. EDC's Copper Calculator buys "J-hooks 2"" (Trenton McKnight, 6-11-2026, Bill of Materials
 * tab) and prices Cablofil tray by the foot (C161); Worcester South Division hangs J-hooks every 5 ft and wire basket
 * tray through the corridors (blind test set 11 job 03, T-010 and the responsibility matrix).
 */
function supportRows(routes: SupportRoutes): SetRow[] {
  const rows: SetRow[] = [];
  const { jHooks } = routes;
  if (jHooks.hooks > 0) rows.push({ deviceIds: [], cells: ["J-hook", "Network", "J-hook, 2 in., with fastener", "", "", String(jHooks.hooks), `${jHooks.feet.toLocaleString("en-US")} ft; ${jHooks.pathways.join(", ")}`] });
  for (const run of routes.tray) {
    if (run.feet <= 0) continue;
    rows.push({ deviceIds: [], cells: ["Cable tray", "Network", `Wire basket cable tray, ${trayWords(run.size)}, ${TRAY_LENGTH_FT} ft section`, "", "", String(Math.ceil(run.feet / TRAY_LENGTH_FT)), `${run.feet.toLocaleString("en-US")} ft; ${run.pathways.join(", ")}`] });
  }
  return rows;
}

const TRAY_LENGTH_FT = 10;

/** A tray size as typed, in the trade's words: 12x4 is "12 x 4 in.", 12" or 12 is "12 in. wide". */
function trayWords(size: string): string {
  const box = /^(\d+(?:\.\d+)?)\s*"?\s*x\s*(\d+(?:\.\d+)?)\s*"?$/i.exec(size.trim());
  if (box) return `${box[1]} x ${box[2]} in.`;
  const wide = /^(\d+(?:\.\d+)?)\s*("|in\.?)?$/i.exec(size.trim());
  return wide ? `${wide[1]} in. wide` : size.trim();
}

/** A cable home on a lock power supply, as the Cable Schedule reads it (cable.ts). */
const DOOR_SUPPLY_HOME = /power supply|\blps\b/i;
const LOCK_ROW_KINDS = new Set(["lock", "strike", "maglock", "exitDevice"]);

/**
 * A door set to Lock Power at door that needs a new supply there: its Typical wires a lock to a lock power supply, the
 * door has a lock, its lock rows are not all existing, and the lock power cable is not the old one reused.
 */
function needsDoorSupply(host: SetScheduleHost, device: Device): boolean {
  const typical = typicalOf(host, device);
  if (!typical || typical.kind !== "door" || doorHasNoLock(device) || readerSwapOnly(device)) return false;
  const wiring = typicalWiring(typical);
  if (!wiring) return false;
  const locks = wiring.parts.filter((part) => LOCK_ROW_KINDS.has(part.kind));
  if (locks.length === 0 || locks.every((part) => part.existing === true)) return false;
  const codes = new Set(wiring.cables.filter((cable) => DOOR_SUPPLY_HOME.test(cable.home ?? "")).map((cable) => cable.code.toUpperCase()));
  if (codes.size === 0) return false;
  const items = device.cable?.kind === "list" ? device.cable.items : [];
  const mine = items.map((item) => host.cableTypes.find((type) => type.id === item.cableTypeId)).filter((type): type is NonNullable<typeof type> => !!type);
  const power = mine.filter((type) => codes.has(type.code.toUpperCase()) || (/X$/i.test(type.code) && codes.has(type.code.slice(0, -1).toUpperCase())));
  return power.length === 0 || power.some((type) => !isExistingCable(type));
}


/** The panel's Typical buys its batteries as the Altronix BT126 (I43), so a second pair adds to that row. */
function panelOwnsBatteries(host: SetScheduleHost, panel: Device): boolean {
  return isWork(panel) && (typicalOf(host, panel)?.parts ?? []).some((part) => part.partNumber.trim().toUpperCase() === "BT126" && !part.byOthers && !part.existing);
}
