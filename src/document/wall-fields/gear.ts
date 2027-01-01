import { isWork, statusOf } from "../device-status.ts";
import { closetPanelsPick, ownerDropsMostly } from "../closet-panels-pick.ts";
import { jobOwnerFurnishes, jobOwnerRecords } from "../owner-furnish.ts";
import { existingGenetec } from "../genetec-existing.ts";
import { libraryCodeOf } from "../typical-numbers.ts";
import { gaugeText, isExistingCable, isUnboughtCable } from "../cable-types.ts";
import { isCoaxReuseType, isDataType } from "../links/slots.ts";
import { devicesNamedLoosely } from "../device-index.ts";
import { floorLabel } from "../floor-label.ts";
import { findBlock, deviceField, type Device } from "../device.ts";
import { isAmplifier, pagingZones, zoneLine } from "../systems/paging-zones.ts";
import { lineParts } from "../set-schedules/paging-loop.ts";
import type { Typical } from "../typicals.ts";
import { findGear, GEAR, type Equipment } from "./catalog.ts";
import { closetsOf, homeRunsOf, isSwitchDevice, modelClosetText, type Closet, type WallFieldHost } from "./closets.ts";
import { endsAtTheDoor } from "../door-ends.ts";
import { deviceSystem, systemHead, type HomeHost } from "../closet-homes.ts";
import { closetPlanOf } from "../closets.ts";
import { arrivingOver, type RiserHost } from "../riser/riser-model.ts";
import { rackFor } from "./rack-fill.ts";
import { verkadaControllers } from "../gear-model/rules.ts";
import { currentRows, injectorsOnUps } from "./draw-tables.ts";
import { closetAccess } from "../gear-model/closet-access.ts";
import { HUB_SUPPLY_EQUIPMENT } from "../gear-model/access.ts";
import { relayBoxes } from "../gear-model/relay-boxes.ts";
import { panelJob, type PanelHost } from "../panel-layout/index.ts";
import { ampOnBackboard, pagingPlan, pairedAmpCabinet } from "../gear-model/paging-feeds.ts";
import { nqAmpUnits } from "../systems/paging-products.ts";
import type { HeadEndBox } from "../gear-model/head-ends.ts";
import { lensWall } from "../gear-model/lens-head.ts";
import { deviceTypical, typicalCamera } from "../view-cone-resolve.ts";
import { PAGING_CABINET, pagingCabinetWith, schoolHeads } from "../gear-model/school-heads.ts";
import { amplifierClosets } from "../systems/paging-owner-gear.ts";
import { nyquistAddOn } from "../systems/paging-addon.ts";
import { alarmHeads, jobHasAlarmPanel } from "../gear-model/alarm-heads.ts";
import { boosterWall } from "../gear-model/booster-heads.ts";
import { jobTypeWords } from "../typical-job-words.ts";
import { expanderInCloset, intrusionPoints } from "../systems/intrusion-points.ts";
import { addedSwitches, newSwitchName, pagingHeadFor, type LandHost } from "../land-all.ts";
import { closetsOf as linkClosetsOf } from "../links/types.ts";
import type { OverrideHost } from "../overrides.ts";
import { setEdcRecorderClosets } from "../closet-network.ts";
import { closetEdits, type GearProp, type SlotEdit, type TypedModel, type WallOffset } from "./gear-overrides.ts";
import { addedItems, editBox, type PlotPick } from "./gear-edit.ts";
import { injectedCameras, injectorFor, poePlusPlusWarning, typicalInjectedCameras, typicalInjector } from "./poe-injectors.ts";

/**
 * What one closet needs, from the Devices homed to it: the access
 * controllers for its doors, lock power for the locks a supply powers, an
 * alarm panel, and the rack with 24-port panels around 48-port switches
 * (decision 6), sized from the drops. Each item carries the Devices that land
 * on it and where (the terminations), so a change on the plan changes the
 * wall field in the same step.
 */

export type Landing = {
  readonly deviceId: string; readonly tag: string; readonly code: string; readonly at: string;
  /** On a 70 V loop after its first speaker: it is on the box's line, yet its own cable ends at the speaker before it, so it is no run into the closet. */
  readonly looped?: true;
};

const loopedKept = new WeakMap<object, { typicals: unknown; sections: unknown; ids: ReadonlySet<string> }>();

/**
 * The speakers a 70 V line reaches after its first one (systems/paging-zones.ts, `zoneLine`). The Cable Schedule,
 * the riser and the Bill of Materials run one cable home per zone; the wall counted one per speaker (Fort Lee
 * G01, look pass 11: "(6) U1" and "Runs 6" for two looped lines). A zone on two floors brings one line into each,
 * as those three count it (lineParts): the wall said one run where they said two (KAL-1016).
 */
function loopedSpeakers(host: WallFieldHost): ReadonlySet<string> {
  const known = loopedKept.get(host.devices);
  if (known && known.typicals === host.typicals && known.sections === host.sections) return known.ids;
  const ids = new Set<string>();
  for (const zone of pagingZones(host as unknown as Parameters<typeof pagingZones>[0])) {
    if (zone.amp) for (const part of lineParts(host as never, zoneLine(zone))) for (const device of part.slice(1)) ids.add(device.id);
  }
  loopedKept.set(host.devices, { typicals: host.typicals, sections: host.sections, ids });
  return ids;
}

/**
 * Bogen NQ-E7030 Analog Station Bridge (spec sheet, bogen.com, read 2026-11-15): 17.63 in W x 1.70 in H x 7.32 in D,
 * rack, wall or shelf mountable; 24 station ports on Phoenix plugs (speaker "S S", call switch "G A"); universal mains
 * on a 10 A line cord, its current not published.
 */
const E7030: Equipment = {
  id: "NQ-E7030", kind: "pagingHead", label: "Station Bridge", maker: "Bogen", description: "Nyquist Analog Station Bridge, 24 Stations", partNumber: "NQ-E7030",
  size: { h: 1.7, w: 17.63, d: 7.32 }, units: 1, power: "Line cord, not published",
};

/** Each bridge the stations (V14) fill: the bridge their Panel field names ("Bridge 2 Port 5"), else 24 a bridge in tag order. */
function stationBridges(host: WallFieldHost): { number: number; equipment: Equipment; lands: Landing[] }[] {
  const stations = host.devices.filter((d) => isWork(d) && (() => { const t = typicalOf(host, d); return !!t && libraryCodeOf(t) === "V14"; })())
    .sort((a, b) => a.buildingFloor - b.buildingFloor || a.name.localeCompare(b.name, undefined, { numeric: true }));
  const out = new Map<number, Landing[]>();
  let next = 0;
  for (const d of stations) {
    const typed = /bridge\s*(\d+)/i.exec(deviceField(d, "panel"));
    const number = typed ? Number(typed[1]) : Math.floor(next++ / 24) + 1;
    const port = /port\s*(\d+)/i.exec(deviceField(d, "panel"))?.[1];
    const code = homeRunsOf(host, d).find((run) => /^U/i.test(run.code))?.code ?? "U5";
    out.set(number, [...(out.get(number) ?? []), { deviceId: d.id, tag: d.name, code, at: port ? `Port ${port}` : `Port ${(out.get(number)?.length ?? 0) + 1}` }]);
  }
  return [...out.entries()].sort((a, b) => a[0] - b[0]).map(([number, lands]) => ({ number, equipment: E7030, lands }));
}

export type GearItem = Equipment & {
  /** Unique in the closet. */
  readonly key: string;
  /** The tag printed on it: the plan Device's tag when it is one. */
  readonly tag: string;
  readonly deviceId?: string;
  readonly byOthers: boolean;
  readonly rackU?: { readonly at: number; readonly units: number };
  /** The Section H panel it belongs to; null for a stand-in with no ACP yet. Absent: not access gear. */
  readonly panelTag?: string | null;
  readonly lands: readonly Landing[];
  /** Its Device's Typical lists and buys it; the wall only shows where it hangs. */
  readonly inTypical?: true;
  /** His changes on this box (gear-overrides.ts), and what Plot picked before them. */
  readonly hand?: readonly GearProp[];
  readonly plot?: PlotPick;
  /** Inches he moved it on the plywood: right and down. */
  readonly offset?: WallOffset;
  /** The ports still open on the owner's switch, as he gave them from the walk (gear-overrides.ts). */
  readonly openPorts?: number;
  /** The part number he typed, when his model is not in the catalog (gear-overrides.ts). */
  readonly typed?: TypedModel;
  /** A wall rack he set on the floor, where the scope says so (gear-overrides.ts). */
  readonly stand?: "floor";
  /**
   * The owner furnishes it and you install it (`gear set ... --by owner`): byOthers too, so nothing buys it, but labor
   * still counts its install (set 10 job 03: "PoE switch (ASD furnished, contractor installs)").
   */
  readonly ownerFurnished?: true;
  /** A box he added from the catalog. */
  readonly added?: true;
  /** The switch a DIN-rail supply powers, by tag: each Cisco IE 4000 takes its own (enclosure-power.ts). */
  readonly feeds?: string;
  /**
   * A surge protector the enclosure buys that hangs at its camera's pole, in the pole box the camera's Typical draws:
   * listed and bought here, drawn on the pole detail, never inside the enclosure (enclosure-gear.ts).
   */
  readonly atPole?: true;
};

export type ClosetGear = {
  readonly closet: Closet;
  /** On the plywood, left to right. */
  readonly wall: readonly GearItem[];
  readonly rack: { readonly frame: GearItem; readonly items: readonly GearItem[]; readonly onWall: boolean } | null;
  /** Home runs coming in, by cable code. */
  readonly runs: readonly { readonly code: string; readonly count: number }[];
  /** Plain words for him to act on. */
  readonly warnings: readonly string[];
  /** Speakers homed here on no amplifier channel (a zone past the AMP's channels): the Terminations table says so. */
  readonly noChannel?: readonly { readonly deviceId: string; readonly tag: string }[];
  /** Plot's boxes he hid: drawn nowhere, listed so he can show them again. */
  readonly hidden?: readonly GearItem[];
  /** The recorder stands on a wall shelf, so the closet takes no rack (shelfCloset): the switch hangs on the wall. */
  readonly shelf?: true;
  /** Every panel here has doors that take no fire alarm tie-in (fire-alarm-tie.ts): no tie-in box on the wall. */
  readonly noFireTie?: true;
  /** Door cables that come in over the backbone from another closet to land on a panel here (bughunt 17). */
  readonly arriving?: readonly { readonly from: string; readonly runs: readonly { readonly code: string; readonly count: number }[] }[];
  /**
   * The owner's network gear here is new, not on site: a closet not marked existing whose riser says its patch panels
   * are by others (a fit-out with the network by others, blind test set 7 job 01). The Bill of Materials then says "the
   * owner's PoE switch", not "existing".
   */
  readonly ownersNew?: true;
  /**
   * Plot gave this closet's patch panels to the owner by itself: most of its new data drops serve owner-furnished Devices,
   * and nobody picked whose panels they are (closet-panels-pick.ts). `job check` says so, with the command that buys them.
   */
  readonly panelsToOwner?: true;
};

const DOOR = /^L(W|\d)?$/;
const CAT6 = /^A[17]$/;
/** An extended-reach Ethernet cable type (A8): max-run.ts reads the same words. */
const extendedReachData = (type: { readonly application: string } | undefined): boolean => !!type && /extended reach/i.test(type.application) && /ethernet|data/i.test(type.application);
/** CAT 6E data (A12): enhanced CAT 6 lands on the CAT 6 patch panels and switch ports, as A1 does (KAL-612 fixes 140). */
const cat6eData = (type: { readonly description: string; readonly application: string } | undefined): boolean => !!type && gaugeText(type) === "CAT 6E" && /ethernet|data/i.test(type.application);
// An Eagle Eye model typed on a Block (EN-CDUM-008a on the C Block, Brandywine) names Eagle Eye by its EN- prefix.
const NOT_VERKADA_CAMERA = /i-?pro|wv-|hanwha|axis|hikvision|eagle ?eye|avigilon|bosch|pelco|(^|\s)EN-[A-Z]{2,6}-/i;

function typicalOf(host: WallFieldHost, device: Device): Typical | undefined {
  const link = device.typical;
  return link?.kind === "ref" ? host.typicals.find((t) => t.id === link.typicalId) : undefined;
}

export function isVerkadaDoor(typical: Typical | undefined): boolean {
  if (!typical?.wiring) return true; // EDC's usual door
  return typical.wiring.parts.some((p) => /verkada/i.test(p.productId));
}

export function lockOnSupply(typical: Typical | undefined): boolean {
  return !!typical?.wiring?.cables.some((c) => c.home === "To Lock Power Supply");
}

/** Verkada controllers for `n` doors, by the shared rule (gear-model/rules.ts). */
export function controllersFor(n: number): Equipment[] {
  return n <= 0 ? [] : verkadaControllers(n).map((m) => GEAR[m]!);
}

function nonVerkadaCamera(host: WallFieldHost, device: Device): boolean {
  if (findBlock(host.stencil, device.blockId)?.categoryId !== "cameras") return false;
  // The camera the Typical's key names (a Verkada CD52 typed over the Axis it started with), not every wiring part.
  const typical = deviceTypical(host, device);
  const words = [deviceField(device, "model"), (typical ? typicalCamera(typical)?.product : "") ?? ""].join(" ");
  return NOT_VERKADA_CAMERA.test(words) && !/verkada/i.test(deviceField(device, "model"));
}

/**
 * The maker of the camera a recorder records: the Typical's row for its camera, unless a Model typed on the Device leads
 * with another maker the job's Typicals name. Empty when nothing names one.
 */
function recordedMaker(host: WallFieldHost, device: Device, makers: readonly string[]): string {
  const typed = deviceField(device, "model").trim().toLowerCase();
  const lead = makers.find((maker) => typed.startsWith(`${maker.toLowerCase()} `));
  if (lead) return lead;
  const typical = deviceTypical(host, device);
  const product = (typical ? typicalCamera(typical)?.product ?? "" : "").toUpperCase();
  if (!typical || !product) return "";
  return typical.parts.find((row) => row.partNumber.trim() && product.includes(row.partNumber.trim().toUpperCase()))?.maker.trim() ?? "";
}

/**
 * The makers of the cameras a closet's recorder records, all in its building: an all-Avigilon job's NVR read "for the
 * non-Verkada cameras", which names a maker the job does not have (blind test set 7, job 03 round 3 gap 7).
 */
function recordedMakers(host: WallFieldHost, closet: Closet, all: readonly Closet[]): string[] {
  const buildings = new Map(linkClosetsOf(host as never).map((item) => [item.id, (item.building ?? "").trim().toLowerCase()]));
  const building = buildings.get(closet.key) ?? "";
  const makers = [...new Set(host.devices.flatMap((d) => typicalOf(host, d)?.parts.map((row) => row.maker.trim()) ?? []).filter(Boolean))].sort((a, b) => b.length - a.length);
  const cameras = all.filter((c) => (buildings.get(c.key) ?? "") === building).flatMap((c) => c.field).filter((d) => nonVerkadaCamera(host, d));
  const named = cameras.map((d) => recordedMaker(host, d, makers));
  // One camera with no maker leaves the words plain: naming only some makers would leave the others out.
  if (named.some((maker) => !maker)) return [];
  return [...new Set(named)].sort((a, b) => a.localeCompare(b));
}

/** An Eagle Eye camera: its typed model or its Typical's camera is Eagle Eye's (EN-CDUM-008a, "Eagle Eye DF04"). */
function eagleEyeCamera(host: WallFieldHost, device: Device): boolean {
  if (findBlock(host.stencil, device.blockId)?.categoryId !== "cameras") return false;
  const typical = deviceTypical(host, device);
  const words = [deviceField(device, "model"), (typical ? typicalCamera(typical)?.product : "") ?? ""].join(" ");
  return /(^|\s)EN-[A-Z]{2,6}-|eagle eye/i.test(words);
}

/**
 * A closet's recorder tag, unique in the set: NVR-1 in the first closet with a
 * non-Verkada camera, NVR-2 in the next (bughunt 37; G02, G03 and G04 all
 * printed NVR-1).
 */
function nvrTagFor(host: WallFieldHost, closet: Closet, all: readonly Closet[]): string {
  const keep = recorderClosets(host, all);
  const needs = all.filter((c) => c.key === closet.key || keep.has(c.key));
  return `NVR-${Math.max(1, needs.findIndex((c) => c.key === closet.key) + 1)}`;
}

/**
 * The closets that keep a recorder: one per building, not one per closet with a non-Verkada camera. EDC buys
 * one NVR per school, and its IDF cameras record over the backbone (Wildwood, hub job 71: Plot put an NVR in
 * the MDF and the IDF). It goes in the MDF or main closet, else the closet with the most such cameras.
 *
 * The main closet is the riser's main one or the closet other closets' backbones run to, the building's head end,
 * whatever its name: RSA's Anchorage support sites keep the owner's storage in each TR1, where TR2 and TR3 back up
 * (set 9 job 04, FM-E401 note 5), and Plot put it in the TR with the most drops.
 */
function recorderClosets(host: WallFieldHost, all: readonly Closet[]): Set<string> {
  const buildings = new Map(linkClosetsOf(host as never).map((item) => [item.id, item.building ?? ""]));
  const best = new Map<string, { key: string; score: number }>();
  const riser = host.riser;
  const hubs = new Set([...(riser?.backbones ?? []).map((backbone) => backbone.toClosetId), ...(riser?.mainClosetId ? [riser.mainClosetId] : [])]);
  for (const c of all) {
    const count = c.field.filter((d) => nonVerkadaCamera(host, d)).length;
    if (count === 0) continue;
    const score = (/\bMDF\b|\bmain\b/i.test(c.name) ? 100000 : 0) + (hubs.has(c.key) ? 50000 : 0) + (c.enclosure ? 0 : 10000) + count;
    const building = buildings.get(c.key) ?? "";
    const was = best.get(building);
    if (!was || score > was.score) best.set(building, { key: c.key, score });
  }
  return new Set([...best.values()].map((item) => item.key));
}

/**
 * His change to the recorder (`gear set ... NVR-1 --by others`, a model) follows the recorder when it moves to another
 * closet of the same building (blind test 6 job 03 bug 4: NVR-1 set by others in 3E.TR came back as EDC's in 5W.TR once
 * a route made 5W.TR the closet with the most cameras, and job check asked for its model again). The closet's own
 * change wins.
 */
export function recorderEdits(host: WallFieldHost, closetKey: string, all: readonly Closet[]): ReadonlyMap<string, SlotEdit> {
  const own = closetEdits(host as OverrideHost, closetKey);
  if (own.has("nvr")) return own;
  const keep = recorderClosets(host, all);
  if (!keep.has(closetKey)) return own;
  const buildings = new Map(linkClosetsOf(host as never).map((item) => [item.id, (item.building ?? "").trim().toLowerCase()]));
  const building = buildings.get(closetKey) ?? "";
  const stray = all.find((c) => c.key !== closetKey && !keep.has(c.key) && (buildings.get(c.key) ?? "") === building && closetEdits(host as OverrideHost, c.key).has("nvr"));
  if (!stray) return own;
  return new Map([...own, ["nvr", closetEdits(host as OverrideHost, stray.key).get("nvr")!]]);
}

/**
 * The closets whose recorder EDC buys: it records new non-Verkada cameras (rackFor's nvrOurs), he has named its
 * model, so it is on EDC's BOM, and he has not set it by others or hidden it. A camera system EDC sells with its own
 * recorder runs on its own switch in its own rack, so that closet's network gear is EDC's too unless he says otherwise
 * (closet-network.ts; Del Campo, blind test 03: "a new cabinet ... for the switch, NVR and wiring", and EDC's BOM
 * buys the JL684B and the EWR-10-22SD). A recorder with no model yet changes nothing: Plot still asks for it.
 */
/**
 * The owner records the cameras: `job recorder <job> owner`, or the job's words say Genetec Security Center is already
 * the owner's ("the existing Genetec Security Center"), as the licenses read it and buy no base package. Then the new
 * cameras go on that system and no recorder is bought. Worcester NCC (blind test set 11 job 01, B2): the license count
 * read the note as existing while NVR-1 stayed the contractor's until the tester set it by others by hand.
 */
function ownerRecordsCameras(host: WallFieldHost): boolean {
  return jobOwnerRecords(host as never) || existingGenetec(host as never);
}

export function edcRecorderClosets(host: WallFieldHost): Set<string> {
  const all = closetsOf(host);
  const keep = recorderClosets(host, all);
  return new Set(all.filter((c) => {
    if (!keep.has(c.key)) return false;
    if (!c.field.some((d) => nonVerkadaCamera(host, d) && statusOf(d) === "new")) return false;
    const edits = recorderEdits(host, c.key, all);
    const nvr = edits.get("nvr");
    // The owner records the cameras: the recorder is EDC's only where he said so on the box (gear set --by edc).
    const said = ownerRecordsCameras(host) ? nvr?.byOthers === false : nvr?.byOthers !== true;
    if (nvr?.model && !nvr.hidden && said) return true;
    // A recorder he added himself with its model (`gear add MDF NVRRL`, a shelf NVR on the wall).
    return [...edits.values()].some((edit) => edit.box && !edit.hidden && edit.byOthers !== true && !edit.ownerFurnished && GEAR[edit.box.id]?.kind === "nvr" && (GEAR[edit.box.id]!.partNumber.trim() || edit.model));
  }).map((c) => c.key));
}

setEdcRecorderClosets(edcRecorderClosets);

/** A data line to the owner's network: its Patching's switch says so ("School network (by others)"), or none is typed and its Typical sends it there ("(By Others)"). */
function othersNetwork(host: WallFieldHost, device: Device, code: string): boolean {
  const typed = device.patch.switch.trim();
  if (typed && /\bby others\b|\bowner\b|\bschool network\b/i.test(typed)) return true;
  // A Switch Device he put on the plan is EDC's switch: the uplink lands there.
  if (typed && devicesNamedLoosely(host.devices, typed.toLowerCase()).some((d) => d.name.trim() === typed && isSwitchDevice(host.stencil, d))) return false;
  // Only a school system's head end reads its Typical's words: a camera's "To PoE Switch (By Others)" is the
  // library's wording, and its closet's own setting says who furnishes that switch. Land all's port on the closet's
  // own SW-MDF still names the owner's switch the Typical sends it to (Saddle River gap 13: a 12U rack, patch panel,
  // switch and UPS for one paging uplink).
  if (!systemHead(host as unknown as HomeHost, device)) return false;
  return typicalOf(host, device)?.wiring?.cables.some((cable) => cable.code.toUpperCase() === code.toUpperCase() && /\(by others\)/i.test(cable.home ?? "") && /network|switch/i.test(cable.home ?? "")) ?? false;
}

/** Alarm gear by its Block: an intrusion category, or none the Block names (a keypad or siren typed on a plain Block). */
function alarmGear(host: WallFieldHost, device: Device): boolean {
  const block = findBlock(host.stencil, device.blockId);
  const typical = typicalOf(host, device);
  if (typical && typical.kind !== "alarm" && typical.kind !== "misc") return false;
  return !block || /intrusion|alarm/i.test(block.categoryId ?? "") || !/lock|door|acp|gateway|access/i.test(`${block.categoryId} ${block.figure} ${block.name}`);
}

/** The slot of an amplifier closet's own UPS. */
export const AMP_CLOSET_UPS = "amp-ups";
const item = (eq: Equipment, key: string, tag: string, byOthers: boolean, lands: Landing[] = [], deviceId?: string): GearItem => ({ ...eq, key, tag, byOthers, lands, ...(deviceId ? { deviceId } : {}) });

/**
 * `closets`: every closet of the job, so the LENS cabinet lands in one of
 * them (lens-head.ts); found again from the host when not given.
 */
export function closetGear(host: WallFieldHost, closet: Closet, _closetCount: number, closets?: readonly Closet[]): ClosetGear {
  const warnings: string[] = [];
  const runs = new Map<string, number>();
  const doors: Device[] = [], cat6: Device[] = [], reusedData: Device[] = [], coaxData: Device[] = [], cat6a: Device[] = [], paging: Device[] = [], alarm: Device[] = [];
  let fiber = false, nvr = false, nvrNew = false;
  /** Head ends whose Typical sends their uplink to the owner's switch (V17). */
  const uplinks: { device: Device; code: string; count: number }[] = [];
  // Where each alarm Device's own run starts: a zone on an expander out in the building, or an expander
  // chained off the one before it, never reaches this closet (Mountainside gap 16).
  const alarmFrom = new Map(closet.field.some((device) => typicalOf(host, device)?.kind === "alarm") ? intrusionPoints(host as never).map((p) => [p.device.id, p.from] as const) : []);
  // An alarm board on this closet's wall patches to the switch inside the closet, as an access panel does: its own
  // CAT6 takes a port but is no incoming cable (Davion IDF 2 read "(7) A1" where the riser brings six).
  const boardsHere = new Set(alarmHeads(host, closet).map((box) => box.deviceId));
  let loops: ReadonlySet<string> | null = null;
  const looped = (device: Device): boolean => (loops ??= loopedSpeakers(host)).has(device.id);
  // A booster's coax comes in as its head end's legs and donor runs, not a cable per antenna (job 169 gap 6).
  const cell = boosterWall(host, closet);
  for (const [code, count] of cell.runs) runs.set(code, (runs.get(code) ?? 0) + count);
  for (const device of closet.field) {
    if (cell.cellular.has(device.id)) continue;
    // The intrusion alarm's own runs (Type I): its contacts' L3 is no access door, its D3 lands on the alarm panel.
    const intrusion = typicalOf(host, device)?.kind === "alarm";
    const from = intrusion ? alarmFrom.get(device.id) : undefined;
    const outThere = !!from && !from.panel && !expanderInCloset(from.device, closet);
    for (const run of homeRunsOf(host, device)) {
      if (intrusion && !CAT6.test(run.code)) {
        if (outThere) continue;
        runs.set(run.code, (runs.get(run.code) ?? 0) + run.count);
        if (run.code === "D3") alarm.push(device);
        continue;
      }
      // A9's contact and REX end on the intercom at the door, never in the closet (bughunt 17).
      if (endsAtTheDoor(host, device, run.code)) continue;
      // The paging head end's own 70 V lines are its speakers' lines, which the speakers already count (bughunt 19).
      // U1H, the heavy 16/2 line, is the same loop (Berkeley Heights, hub job 139 gap 5: "(50) U1H" for two lines).
      const speakerLine = /^U1[HL]?$/.test(run.code);
      const head = speakerLine ? systemHead(host as unknown as HomeHost, device) : null;
      if (head === "pa") continue;
      // So are an amplifier's own (V18): G02 read "(5) U1" for four speakers on AMP-1-01 (bughunt 28).
      // Cable already in the walls (a Cable Type marked existing) comes in with nothing new to pull (Watchung gap 11).
      // A speaker fed from the one before it on its zone's loop brings no cable of its own into the closet.
      const onLoop = speakerLine && looped(device);
      // A reused data run (a camera swapped on its old cable: Clifton's A2, Englewood's A1X) ends on the patch panel
      // already there and takes a port on the switch: the switch counts it, a new panel does not.
      // Only reused speaker wire stays out: it rides the zone's line and brings nothing to the closet.
      const type = host.cableTypes.find((one) => one.code === run.code);
      const reused = isExistingCable(type);
      // Extended-reach outdoor CAT 6 (A8, Paige GameChanger) is a camera's data run like A7: it takes its switch port, so
      // the gear list and G01 count every camera (Hillsdale, blind test 2 job 06 bug 1: only the 5 A7 runs counted of 10).
      const isCat6 = CAT6.test(run.code) || (!reused && (extendedReachData(type) || cat6eData(type))) || (reused && isDataType(type) && run.code !== "A4");
      if (head !== "amp" && !onLoop && !(boardsHere.has(device.id) && isCat6) && !(reused && /^U/i.test(run.code))) runs.set(run.code, (runs.get(run.code) ?? 0) + run.count);
      if (DOOR.test(run.code)) {
        doors.push(device);
      } else if (isCat6 && othersNetwork(host, device, run.code)) {
        // A head end's uplink the Typical sends to the owner's switch (V17: "To Network Switch (By Others)")
        // lands on no EDC port: a paging-only closet gets no rack, switch, patch panel or UPS for it (Fort Lee gap 5).
        uplinks.push({ device, code: run.code, count: run.count });
        continue;
      } else if (isCat6) {
        // An amplifier's CAT6 lands on the paging head end's own TL-SG1016PE, not a rack switch port (CLI-E2E-2).
        if (!pagingHeadFor(host as unknown as LandHost, device)) for (let k = 0; k < run.count; k += 1) (reused ? (isCoaxReuseType(type) ? coaxData : reusedData) : cat6).push(device);
      }
      else if (run.code === "A4") for (let k = 0; k < run.count; k += 1) cat6a.push(device);
      else if (speakerLine) paging.push(device);
      // D3 (18/4 shielded) is the alarm bus only on alarm gear: a lock gateway's RS-485 run in D3 lands
      // on its access panel, and made up a BP52 alarm panel for it (Manchester 9).
      else if (run.code === "D3" && alarmGear(host, device)) alarm.push(device);
      else if (/^N\d$/.test(run.code)) fiber = true;
    }
    if (nonVerkadaCamera(host, device)) {
      nvr = true;
      if (statusOf(device) === "new") nvrNew = true;
    }
  }
  const switches = closet.headEnds.filter((d) => isSwitchDevice(host.stencil, d));
  const wall: GearItem[] = [];
  const doorCode = (id: string) => homeRunsOf(host, closet.field.find((d) => d.id === id) ?? host.devices.find((d) => d.id === id)!).find((r) => DOOR.test(r.code))?.code ?? "L";
  for (const box of closetAccess(host, closet, unique(doors), warnings)) {
    // A hub supply's outputs take the 12 VDC pair of each hub's own cable, not a lock's L4.
    const lands = box.lands.map((l) => ({ ...l, code: box.equipment.kind === "lockPower" && box.equipment.id !== HUB_SUPPLY_EQUIPMENT.id ? "L4" : doorCode(l.deviceId) }));
    wall.push({ ...item(box.equipment, `acp:${box.tag}`, box.tag, false, lands, box.deviceId), panelTag: box.panelTag });
  }
  // A door's security relay and its 12 VDC supply, where the door's G1 and L4 end (A39; gear-model/relay-boxes.ts).
  for (const box of relayBoxes(host, unique(doors))) wall.push({ ...item(box.equipment, box.key, box.tag, box.byOthers, [...box.lands]), inTypical: true });
  const lensPanel = wall.some((g) => g.partNumber === "LENS");
  const all = closets ?? closetsOf(host);
  // Paging: a speaker an AMP on the plan feeds runs to that AMP's closet (bughunt 2, finding 13).
  const plannedPaging = pagingPlan(host, closet, all, unique(paging), (d) => typicalOf(host, d), warnings);
  // The owner's existing rack holds the Nyquist gear on shelves: no 10U cabinet is bought (fixes 30), so none is drawn
  // or listed either (blind test set 2, job 05 round 2 gap 10: G01 put each amplifier "in a 10U Wall Cabinet").
  const ownersRack = closet.setting.rack === "existing";
  const speakerPlan = ownersRack ? { ...plannedPaging, boxes: plannedPaging.boxes.map((box) => (box.equipment.id.startsWith("NQ-CAB-") ? { ...box, equipment: ampInOwnersRack(box.equipment) } : box)) } : plannedPaging;
  // A head end that feeds zones itself (V17) carries its amplifier inside its own cabinet: its speakers
  // land on that cabinet, not on a second amplifier cabinet drawn beside it (bughunt 19).
  const heads = schoolHeads(host, closet);
  const headLands = new Map<string, { deviceId: string; tag: string; at: string; code: string }[]>();
  // The closet's other Nyquist amplifiers fill the head end's spare space, then pair up two to a 10U cabinet, as the
  // Bill of Materials buys them (bughunt 19; Saddle River gap 13: G01 drew a cabinet for each).
  const cabinetHead = heads.find((head) => head.equipment === PAGING_CABINET);
  const racked = speakerPlan.boxes.filter((box) => box.equipment.id.startsWith("NQ-CAB-") && !heads.some((head) => head.deviceId === box.deviceId));
  const riding = cabinetHead ? racked[0] : undefined;
  const pairs = racked.filter((box) => box !== riding);
  // Each speaker lands on its own line's code: U1, or U1H or U1L where the loss chart stepped its zone up (blind test set 3, job 04 bug 2).
  const lineCode = (deviceId: string): string => {
    const device = host.devices.find((d) => d.id === deviceId);
    return (device && homeRunsOf(host, device).find((run) => /^U1[HL]?$/.test(run.code))?.code) || "U1";
  };
  const landsOf = (box: HeadEndBox): Landing[] => box.lands.map((l) => ({ ...l, code: lineCode(l.deviceId), ...((loops ??= loopedSpeakers(host)).has(l.deviceId) ? { looped: true as const } : {}) }));
  for (const box of speakerPlan.boxes) {
    if (box === riding || pairs.includes(box)) continue;
    if (box.deviceId && heads.some((head) => head.deviceId === box.deviceId)) headLands.set(box.deviceId, [...(headLands.get(box.deviceId) ?? []), ...landsOf(box)]);
    else wall.push(item(box.equipment, `head:${box.tag}`, box.tag, false, landsOf(box), box.deviceId));
  }
  if (riding && cabinetHead?.deviceId) {
    headLands.set(cabinetHead.deviceId, [...(headLands.get(cabinetHead.deviceId) ?? []), ...landsOf(riding)]);
    heads.splice(heads.indexOf(cabinetHead), 1, { ...cabinetHead, equipment: pagingCabinetWith({ tag: riding.tag, model: riding.equipment.partNumber, ...(riding.equipment.amps !== undefined ? { amps: riding.equipment.amps } : {}) }) });
  }
  // Beside a head end's cabinet, the rest hang on the backboard, each on its own wall mount (EDC's OWNCS p.1; bom-cabinets.ts).
  if (cabinetHead) for (const a of pairs) wall.push(item(ampOnBackboard(a.equipment), `head:${a.tag}`, a.tag, false, landsOf(a), a.deviceId));
  for (let k = 0; !cabinetHead && k < pairs.length; k += 2) {
    const [a, b] = [pairs[k]!, pairs[k + 1]];
    if (!b) wall.push(item(a.equipment, `head:${a.tag}`, a.tag, false, landsOf(a), a.deviceId));
    else wall.push(item(pairedAmpCabinet(a.equipment, a.tag, b.equipment, b.tag), `head:${a.tag}`, a.tag, false, [...landsOf(a), ...landsOf(b)], a.deviceId));
  }
  for (const [list, sign] of [[speakerPlan.leaving, -1], [speakerPlan.arriving, 1]] as const) {
    for (const d of list) for (const run of homeRunsOf(host, d)) if (/^U1[HL]?$/.test(run.code) && !looped(d)) runs.set(run.code, (runs.get(run.code) ?? 0) + sign * run.count);
  }
  // The paging head end (V17) and the master clock (Z1) homed here hang on the wall too (decisions audit 3).
  // A box's words name its Typical as this job numbers it ("(Type V17)" on a job whose head end is V2, look pass 11).
  const typedHere = <E extends { readonly description?: string }>(equipment: E): E => {
    const words = equipment.description ? jobTypeWords(host, equipment.description, "library codes") : equipment.description;
    return words === equipment.description ? equipment : { ...equipment, description: words };
  };
  // An amplifier closet's own LENSUPS1500 on its wall shelf, which the BOM buys (paging-owner-gear.ts amplifierClosets):
  // it was bought but never drawn, so G01 showed only the one more he added (blind test set 2, job 05 round 2 bug B2).
  // Not on an add-on to the owner's Nyquist system: its amplifiers plug into the owner's UPS, and EDC sells none
  // (Hawthorne, blind test set 3 job 04; an owner's call in docs/research/rule-evidence-audit.md).
  if (heads.length === 0 && GEAR.UPSE && !nyquistAddOn(host as never) && [...closet.field, ...closet.headEnds].some((d) => isAmplifier(host as never, d)) && amplifierClosets(host as never).some((room) => room.closet.id === closet.key)) wall.push(item(GEAR.UPSE, AMP_CLOSET_UPS, "UPS-1", false));
  for (const box of heads) wall.push(item(typedHere(ownersRack && box.equipment.id === PAGING_CABINET.id ? headInOwnersRack(box.equipment) : box.equipment), `head:${box.tag}`, box.tag, false, (box.deviceId && headLands.get(box.deviceId)) || [], box.deviceId));
  // The booster's amplifier, which its Typical buys, and the UPS on its shelf (job 169 gap 6).
  for (const box of cell.boxes) wall.push({ ...item(box.equipment, `booster:${box.tag}`, box.tag, box.byOthers, [], box.deviceId), ...(box.inTypical ? { inTypical: true as const } : {}) });
  // The classroom stations' NQ-E7030 bridges hang beside the Nyquist head end, each with the U5 home runs that land on
  // it (Berkeley Heights, hub job 139 gap 3: four bought, none on G01). The Bill of Materials buys them by stations.
  const nyquistHere = heads.find((box) => box.equipment.id === PAGING_CABINET.id);
  if (nyquistHere) wall.push(...stationBridges(host).map((bridge) => item(bridge.equipment, `bridge:${bridge.number}`, `NQ-E7030-${bridge.number}`, false, bridge.lands)));
  // LENS: the head end cabinet and its expansions, in the one closet that holds them (ruling 2026-10-02); an
  // expansion homed to another closet hangs there (lens-head.ts).
  const lens = lensPanel ? null : lensWall(host, all);
  for (const box of lens?.boxes ?? []) if (box.closetKey === closet.key) wall.push(item(box.equipment, `lens:${box.tag}`, box.tag, false, [...box.lands], box.deviceId));
  // The alarm panels and expanders on the plan (Type I1, I2); the panel takes this closet's RS-485 runs. A job with no
  // panel Device still gets one BP52 for its M6 keypads' D3, as before.
  const alarmBoxes = alarmHeads(host, closet);
  const busLands = unique(alarm).map((d, n) => ({ deviceId: d.id, tag: d.name, code: "D3", at: `Location ${n + 1}` }));
  // Each board lists what lands on it, at the zone or port the Intrusion Zone Schedule gives (systems/intrusion-points.ts).
  const points = alarmBoxes.length ? intrusionPoints(host as never) : [];
  // An expander chained off another lands on that one's RS-485 OUT, not on the panel (Mountainside gap 16).
  const landsOn = (tag: string) => points.filter((p) => p.board === tag && (!p.from || p.from.device.name === tag)).map((p) => ({ deviceId: p.device.id, tag: p.device.name, code: homeRunsOf(host, p.device).find((r) => !CAT6.test(r.code))?.code ?? "", at: p.input }));
  alarmBoxes.forEach((box) => wall.push(item(typedHere(box.equipment), `alarm:${box.tag}`, box.tag, false, landsOn(box.tag), box.deviceId)));
  if (!alarmBoxes.length && alarm.length > 0 && !jobHasAlarmPanel(host)) wall.push(item(GEAR.BP52!, "alarm", `AP-${floorLabel(closet.floor)}-01`, false, busLands));
  // An 802.3bt camera's injector hangs beside the rack: its cable lands on it, then the switch (poe-injectors.ts).
  const ownInjector = injectedCameras(host, closet);
  ownInjector.forEach((d, n) => {
    const code = homeRunsOf(host, d).find((r) => CAT6.test(r.code))?.code ?? "A1";
    wall.push(item(injectorFor(host, d), `poe:${d.id}`, `INJ-${n + 1}`, false, [{ deviceId: d.id, tag: d.name, code, at: "PoE Out" }]));
  });
  // One its Typical keys hangs here too, as the model the Typical names; the Typical's row buys it (`inTypical`).
  typicalInjectedCameras(host, closet).forEach((d, n) => {
    const code = homeRunsOf(host, d).find((r) => CAT6.test(r.code))?.code ?? "A1";
    wall.push({ ...item(findGear(typicalInjector(host, d)) ?? GEAR.POE90!, `poe:${d.id}`, `INJ-${ownInjector.length + n + 1}`, false, [{ deviceId: d.id, tag: d.name, code, at: "PoE Out" }]), inTypical: true });
  });
  // His changes to single boxes (gear-overrides.ts), before the drops are counted: a box he hid needs none.
  const edits = recorderEdits(host, closet.key, all);
  const hidden: GearItem[] = [];
  if (edits.size > 0) {
    const kept = applyEdits(wall, edits, hidden, true);
    wall.length = 0;
    wall.push(...kept, ...addedItems(edits, new Set(kept.map((g) => g.tag)), false));
    // A power supply module he hung himself (gear add ... --model B520) stands for one Plot drew beside the panel, as the
    // Bill of Materials counts it toward the need (KAL-612 fixes 155).
    for (const mine of wall.filter((g) => g.added && g.kind === "alarmPanel")) {
      const drawn = wall.findIndex((g) => !g.added && g.key.startsWith("alarm:APS-") && g.partNumber.trim().toUpperCase() === mine.partNumber.trim().toUpperCase());
      if (drawn >= 0) wall.splice(drawn, 1);
    }
  }
  // A recorder he added on the wall (i-PRO's tower NVR on a shelf, Calvary Old Bridge) is this closet's NVR: the rack
  // keeps no second one, and it takes the closet's recorder tag (NVR-1) unless he typed his own.
  // One recorder per building (recorderClosets): an IDF's cameras record on the MDF's.
  if (nvr && !recorderClosets(host, all).has(closet.key)) nvr = false;
  const wallNvrAt = nvr ? wall.findIndex((g) => g.kind === "nvr") : -1;
  if (wallNvrAt >= 0 && wall[wallNvrAt]!.added && !edits.get(wall[wallNvrAt]!.key)?.box?.tag?.trim()) wall[wallNvrAt] = { ...wall[wallNvrAt]!, tag: nvrTagFor(host, closet, all) };
  const rackNvr = nvr && wallNvrAt < 0;
  for (const box of hidden) if (box.kind === "poeInjector" && box.key.startsWith("poe:")) {
    const camera = closet.field.find((d) => d.id === box.lands[0]?.deviceId);
    if (camera) warnings.push(poePlusPlusWarning(camera));
  }
  // Reused coax lands on the closet's coax switch (an NVT CLEER he added), not a rack switch port; with none, it counts
  // on the rack switch as before (Collier, hub job 135 re-check: the JL682A read "Switches 35 drops").
  const coaxEdits = [...edits].filter(([key, edit]) => key.startsWith("add#") && edit.box && !edit.hidden && edit.model && "partNumber" in edit.model && COAX_SWITCH_WORDS.test(`${edit.model.partNumber} ${edit.model.description ?? ""}`));
  if (coaxEdits.length === 0) reusedData.push(...coaxData);
  // Network: the drops, and the gear's own.
  const own = wall.filter((g) => g.drops && !alarmAccessory(g)).map((g) => ({ tag: g.tag, ...(g.deviceId ? { deviceId: g.deviceId } : {}) }));
  const nvrTag = rackNvr ? nvrTagFor(host, closet, all) : undefined;
  const nvrMakers = rackNvr ? recordedMakers(host, closet, all) : [];
  // A recorder he hid takes no patch panel or switch port (Wildwood gap 7: NVR-2 hidden, still on PP-1 and SW-IDF 1).
  if (nvrTag && !edits.get("nvr")?.hidden) own.push({ tag: nvrTag });
  // Switch equipment in this closet that is no Switch Device (Land all's "SW-MDF") names the rack's switch, so G02 and the Patching Schedule agree.
  // A coax switch Land all made from a box he added (SW-1, a CLEER) is that box, not the rack's switch.
  const coaxNames = new Set(addedSwitches(host as unknown as LandHost, { id: closet.key } as never).filter((one) => one.coax).map((one) => one.name.toUpperCase()));
  const switchNames = (host.equipment ?? []).filter((e) => e.kind === "switch" && e.closetId === closet.key && !e.deviceId && !e.typed && e.name.trim() && !coaxNames.has(e.name.trim().toUpperCase())).map((e) => e.name.trim());
  // Before Land all names the closet's switch, the rack already prints the name it will give (SW-MDF), as the
  // Patching Schedule does, so Land all never renames a SW-1 he has read on the wall layout (River Edge gap 18).
  const modelClosets = linkClosetsOf(host as never);
  const modelCloset = modelClosets.find((item) => item.id === closet.key);
  const firstSwitchName = modelCloset ? newSwitchName(modelCloset, modelClosets) : undefined;
  // An owner's rack on the owner's network takes EDC's few new drops on the owner's panels (St Leos' doors, Watchung's
  // speakers). A closet whose new drops all go to network Devices (Wi-Fi access points, data outlets) is a cabling job:
  // EDC buys its panels for them (Trenton McKnight, job 172 gap 4: "New fiber and Cat 6A patch panels at the closets").
  const cablingJob = cat6.length + cat6a.length > 0 && [...cat6, ...cat6a].every((d) => deviceSystem(host as unknown as HomeHost, d) === "network");
  // The riser words he typed for the closet ("PP (By Others)") on the owner's network say the same of its panels.
  const panelWordsTheirs = closet.setting.network === "others" && !cablingJob && (modelCloset?.contents ?? []).some((entry) => /^\s*(?:PP|patch\s*panels?)\b.*\bby\s+others\b/i.test(entry));
  // On the owner's network, drops that serve mostly owner-furnished Devices land on the owner's panels, unless he said
  // the panels are EDC's (closet-panels-pick.ts; blind test set 7, job 04).
  const ownerDevicePanels = closet.setting.network === "others" && !cablingJob && closetPanelsPick(host as never, closet.key) !== "edc" && ownerDropsMostly([...cat6, ...cat6a]);
  // His word that the panels are EDC's (`closet wall --patch-panels edc`) holds in the owner's existing rack too: the spec
  // can make the contractor buy the panels while the owner keeps the rack and switches (set 9 job 04 bug 4, 27 10 00 2.05).
  const panelsSaidOurs = closetPanelsPick(host as never, closet.key) === "edc";
  const ownersPanels = (closet.setting.rack === "existing" && closet.setting.network === "others" && !cablingJob && !panelsSaidOurs) || panelWordsTheirs || ownerDevicePanels;
  // Only the owner-device rule moved them: no pick, no "PP (By Others)" words, not the owner's existing rack.
  const panelsToOwner = ownerDevicePanels && closetPanelsPick(host as never, closet.key) === null && !panelWordsTheirs && closet.setting.rack !== "existing";
  // A closet whose every drop is a camera (the recorder's own drop aside) takes EDC's camera head end (rack-fill.ts).
  const dataDrops = [...cat6, ...cat6a, ...reusedData];
  const camerasOnly = dataDrops.length > 0 && doors.length === 0 && paging.length === 0 && alarm.length === 0 && wall.every((g) => !g.drops || g.kind === "nvr") && dataDrops.every((d) => deviceSystem(host as unknown as HomeHost, d) === "video");
  // A new closet whose riser says its panels are by others holds the owner's new network gear, not gear on site (job 01).
  // So does a closet on the owner's network on a job the owner furnishes, unless it is marked existing: owner furnished
  // is not existing. A brand-new school's BOM read "the owner's existing PoE switch" (blind test set 7, job 02 round 2,
  // gap 12: Yonkers Community School 35, new construction, spec 1.01 b has the owner furnish the devices).
  const ownersNew = (panelWordsTheirs || (closet.setting.network === "others" && jobOwnerFurnishes(host as never))) && closet.setting.wall !== "existing" && closet.setting.rack !== "existing";
  const ownerRecords = ownerRecordsCameras(host);
  // The closet draws a switch for its other drops, and the Patching Schedule lands the head end on it: it takes a port
  // there as an access panel does, from the wall beside the rack, so it is no incoming cable. The wall counted 10 on
  // the switch where the Patching Schedule and the network diagram said 11 (KAL-1016).
  if (cat6.length + cat6a.length + reusedData.length > 0) for (const uplink of uplinks) {
    if (![...switchNames, ...(firstSwitchName ? [firstSwitchName] : [])].some((name) => name.toUpperCase() === uplink.device.patch.switch.trim().toUpperCase())) continue;
    own.push({ tag: uplink.device.name, deviceId: uplink.device.id });
    if (wall.some((g) => g.deviceId === uplink.device.id)) runs.set(uplink.code, (runs.get(uplink.code) ?? 0) - uplink.count);
  }
  const net = rackFor({ closet, ...(ownersNew ? { ownersNew: true } : {}), cat6, ...(camerasOnly ? { camerasOnly: true } : {}), reused: reusedData, cat6a, own, switches, switchNames, ...(firstSwitchName ? { firstSwitchName } : {}), nvr: rackNvr, ...(ownerRecords ? { nvrTheirs: true } : nvrNew ? { nvrOurs: true } : {}), fiber: fiber || newFiberBackbone(host, closet.key), byOthers: closet.setting.network === "others", ...(ownersPanels ? { ownersPanels: true } : {}), ...(panelWordsTheirs ? { ownersRack: true } : {}), ...(cablingByOthers(host, [...cat6, ...cat6a]) ? { cablingByOthers: true } : {}), ...(ownInjector.length ? { poePlusPlus: ownInjector.length } : {}), choice: closet.setting.rack ?? "auto", switchMaker: closet.setting.switchMaker ?? "aruba", ...(nvrTag ? { nvrTag } : {}), ...(nvrMakers.length ? { nvrMakers } : {}), ...(nvrTag && host.devices.some((d) => eagleEyeCamera(host, d)) ? { eagleEye: true } : {}), edits, hidden, taken: new Set(wall.map((g) => g.tag)), rackNumber: Math.max(1, all.filter((c) => c.floor === closet.floor).findIndex((c) => c.key === closet.key) + 1) });
  // No rack (job 63 gap 3: a small shelter closet with one switch on the wall): the rack's gear hangs on the
  // plywood instead, and the rack frame, its cable managers and its PDU are not drawn or bought.
  // A recorder on a wall shelf with one switch's drops and no fiber takes no rack either: the switch hangs on the
  // plywood beside it, the UPS is EDC's 1500 VA one on a wall shelf, and no rack, cable manager or PDU is bought
  // (Drinq Linq, blind test 2 job 04: the i-PRO calculator buys NVR-SFL-1-20TB-V8, JL686B#ABA and LENSUPS1500a with
  // LENSUPSshelf, and no rack, PDU or cable manager). A rack he picks, or a rack box he adds, brings the rack back.
  const shelf = shelfCloset(closet, wall, wallNvrAt, edits, net, fiber || newFiberBackbone(host, closet.key));
  const noRack = (closet.setting.rack === "none" || shelf) && net !== null;
  const offRack = noRack ? net.items.filter((g) => g.kind !== "cableManager" && g.kind !== "pdu").map(({ rackU: _unused, ...rest }) => (shelf && rest.kind === "ups" && rest.key === "ups" && !edits.get("ups")?.model ? { ...GEAR.UPSE!, key: rest.key, tag: rest.tag, byOthers: rest.byOthers, lands: rest.lands } : rest)) : [];
  wall.push(...offRack);
  // A camera closet's UPS on its wall shelf, beside the rack or with the switch on the wall.
  if (net?.wallBoxes) wall.push(...net.wallBoxes);
  // A closet whose switches give 802.3bt themselves (a Netgear GSM4212UX set by gear set) needs no injector: the PoE++
  // cameras land on the switch (First NJ Realty, hub job 122 gap 1: five ACC-POE-90W-NA EDC does not buy).
  const switchBoxes = [...(net?.items ?? []), ...wall].filter((g) => g.kind === "networkSwitch" && !ROUTER_BOX.test(`${g.partNumber} ${g.description}`));
  if (switchBoxes.length > 0 && switchBoxes.every((g) => POE_PLUS_PLUS_SWITCH.test(`${g.partNumber} ${g.description}`))) {
    for (let k = wall.length - 1; k >= 0; k -= 1) if (wall[k]!.kind === "poeInjector" && wall[k]!.key.startsWith("poe:") && !wall[k]!.inTypical) wall.splice(k, 1);
  }
  const rack = noRack ? null : net;
  if (rack?.warning) warnings.push(rack.warning);
  // EDC's recorder with no model buys nothing (job 70 gap 8): say so, so the set never goes out without one.
  const noModelNvr = rack?.items.find((g) => g.kind === "nvr" && !g.byOthers && !g.partNumber.trim());
  if (noModelNvr) warnings.push(unnamedNvrText(noModelNvr.tag, closet.name));
  // A box he added on the wall took the next free tag before the rack was filled, so a UPS on a wall shelf
  // read UPS-1 beside the rack's own UPS-1 (Davion gap 7). The rack keeps Plot's tags; the added box steps on.
  if (rack) {
    const rackTags = new Set(rack.items.map((g) => g.tag));
    const taken = new Set([...rackTags, ...wall.map((g) => g.tag)]);
    wall.forEach((g, k) => {
      if (!(g.added || g.key === AMP_CLOSET_UPS) || !rackTags.has(g.tag) || edits.get(g.key)?.box?.tag?.trim()) return;
      const prefix = /^(.*)-\d+$/.exec(g.tag)?.[1];
      if (!prefix) return;
      let n = 1;
      while (taken.has(`${prefix}-${n}`)) n += 1;
      taken.add(`${prefix}-${n}`);
      wall[k] = { ...g, tag: `${prefix}-${n}` };
    });
  }
  if (coaxEdits.length) {
    let left = coaxData;
    const boxes = [...wall, ...(rack?.items ?? [])].filter((g) => g.kind === "networkSwitch" && COAX_SWITCH_WORDS.test(`${g.partNumber} ${g.description}`));
    for (const box of boxes) {
      const here = left.slice(0, Math.max(0, coaxPorts(box) - box.lands.length));
      left = left.slice(here.length);
      const landed = { ...box, lands: [...box.lands, ...here.map((d, n) => ({ deviceId: d.id, tag: d.name, code: "", at: d.patch.switchPort.trim() || `Port ${box.lands.length + n + 1}` }))] };
      const inWall = wall.indexOf(box);
      if (inWall >= 0) wall[inWall] = landed;
      else if (rack) (rack.items as GearItem[])[rack.items.indexOf(box)] = landed;
    }
    if (left.length) warnings.push(`${left.length} reused coax camera${left.length > 1 ? "s have" : " has"} no port on the coax switch${boxes.length > 1 ? "es" : ""} ${boxes.map((g) => g.tag).join(", ")}: add another coax switch or an EC-Link head-end module.`);
  }
  if (rack?.onWall) wall.unshift(rack.frame);
  if (closet.implicit) warnings.unshift("No ACP or switch is on the plan, so Plot made one closet for the whole job. Put one in the closet's room to name it.");
  if (net && switches.length > 0 && switches.length < net.items.filter((i) => i.kind === "networkSwitch").length) warnings.push(`The drops need more switches than the ${switches.length} on the plan.`);
  if (lens) lensRuns(host, closet, lens, runs);
  const noChannel = speakerPlan.noChannel.map((d) => ({ deviceId: d.id, tag: d.name }));
  const arriving = closet.implicit ? [] : arrivingOver(host as unknown as RiserHost, closet.key).map((item) => ({ from: modelClosetText(item.from, closetPlanOf(host as never).closets), runs: item.cables.map((cable) => ({ code: host.cableTypes.find((type) => type.id === cable.cableTypeId)?.code ?? "", count: cable.count })).filter((run) => run.code) }));
  // Panels whose doors take no fire alarm tie-in draw no "Fire Alarm Tie-In (by others)" box (KAL-699 gap 17).
  const fireBuilds = panelJob((host.sections ? host : { ...host, sections: [] }) as unknown as PanelHost).builds.filter((build) => closet.headEnds.some((device) => device.id === build.panel.device.id));
  const noFireTie = fireBuilds.length > 0 && fireBuilds.every((build) => build.noFireTie);
  const out = { closet, wall, rack, ...(ownersNew ? { ownersNew: true as const } : {}), ...(panelsToOwner ? { panelsToOwner: true as const } : {}), ...(shelf ? { shelf: true as const } : {}), ...(noFireTie ? { noFireTie: true as const } : {}), ...(arriving.length ? { arriving } : {}), ...(noChannel.length ? { noChannel } : {}), ...(hidden.length ? { hidden } : {}), runs: [...runs].map(([code, count]) => ({ code, count })).filter((r) => r.count > 0).sort((a, b) => a.code.localeCompare(b.code)), warnings };
  const { total } = currentRows(out);
  // NEC 210.19/210.20: a continuous load on a 20 A circuit stays at 80%, 16 A.
  if (total > 16) warnings.push(`${closet.name} draws ${total.toFixed(2)} A at 120 VAC. Ask the electrician for ${Math.ceil(total / 16)} dedicated 20 A circuits, 16 A each at most.`);
  const upsWarning = upsOverload(closet.name, [...(rack?.items ?? []), ...(rack ? wall.filter((g) => g.kind === "ups") : [...offRack, ...(net?.wallBoxes ?? [])]), ...injectorsOnUps(out)]);
  if (upsWarning) warnings.push(upsWarning);
  return out;
}

/**
 * A closet whose recorder stands on a wall shelf (i-PRO's NVR-SFL, or any recorder he hung on the plywood) and whose
 * drops fit one switch, with no fiber, Plot's rack size and EDC's network: its switch hangs on the wall and it takes
 * no rack (Drinq Linq, blind test 2 job 04). A rack frame he changed or a rack box he added keeps the rack.
 */
export function shelfCloset(closet: Closet, wall: readonly GearItem[], wallNvrAt: number, edits: ReadonlyMap<string, SlotEdit>, net: { readonly items: readonly GearItem[] } | null, fiber: boolean): boolean {
  if (!net || fiber || wallNvrAt < 0 || wall[wallNvrAt]!.units !== undefined) return false;
  if ((closet.setting.rack ?? "auto") !== "auto" || closet.setting.network === "others") return false;
  if (net.items.filter((g) => g.kind === "networkSwitch").length !== 1) return false;
  if (net.items.some((g) => g.kind === "fiberEnclosure")) return false;
  if (edits.get("rack")) return false;
  return !net.items.some((g) => g.added && g.units !== undefined);
}

/** EDC's recorder with no model in a closet's rack: it buys nothing until he picks one (job 70 gap 8). */
export function unnamedNvr(gear: ClosetGear): GearItem | undefined {
  return gear.rack?.items.find((g) => g.kind === "nvr" && !g.byOthers && !g.partNumber.trim());
}

/** The warning gear list, job issue and job check all give for it (KAL-677, blind test round 2 bug 5). */
export function unnamedNvrText(tag: string, closetName: string): string {
  return `${tag} in ${closetName} records new cameras, so you supply it, but it has no model yet. Pick its model: the Storage and Bandwidth table gives the storage it needs.`;
}

/** A switch that powers 802.3bt (PoE++) cameras on its own ports, by its words or a model known to. */
// UniFi's USW-Pro-24-PoE and USW-Pro-48-PoE give 802.3bt on eight ports each (Rocket Sports, hub job 146 gap 3).
export const POE_PLUS_PLUS_SWITCH = /poe\+\+|802\.3bt|\bupoe\b|class ?[5-8]\b|\bGSM4212UX\b|\bGSM4230UP\b|\bGSM4248UX\b|\bUSW-Pro-(?:Max-)?(?:24|48)-PoE\b/i;
/** A gateway typed from a rack switch (a UniFi UDM-Pro): it powers nothing, so it does not count against the PoE++ rule. */
export const ROUTER_BOX = /\bUDM\b|\bUDM-|\bUXG\b|\bgateway\b|\bfirewall\b|\brouter\b/i;

/**
 * The rack's load past its UPS's output (Davion gap 18: three 5.5 A switches,
 * 16.5 A, on an SMT1500RM2U that gives 1440 VA, 12 A at 120 VAC). The load is
 * the "Total on the UPS" the Rack Power table prints; a UPS Plot has no
 * rating for (a part he typed) is not judged.
 */
export function upsOverload(closetName: string, items: readonly GearItem[]): string | null {
  const ups = items.find((g) => g.kind === "ups" && !g.byOthers);
  const rating = ups ? findGear(ups.partNumber)?.outputVa : undefined;
  if (!ups || !rating) return null;
  const load = items.filter((g) => g.kind !== "ups").reduce((s, g) => s + (g.amps ?? 0), 0);
  const most = rating / 120;
  if (load <= most) return null;
  return `${closetName}'s rack draws ${load.toFixed(2)} A, more than its ${ups.partNumber} UPS gives (${rating} VA, ${most.toFixed(1)} A at 120 VAC). Pick a larger UPS, or move some gear off it.`;
}

/**
 * Strobe and wired-input runs (the S codes) end on the LENS cabinet, not in
 * the closet the Device is homed to (ruling 2026-10-02). They leave the other
 * closets' Incoming Cables line and all come in at the cabinet's closet.
 */
function lensRuns(host: WallFieldHost, closet: Closet, lens: NonNullable<ReturnType<typeof lensWall>>, runs: Map<string, number>): void {
  const landed = new Set(lens.boxes.flatMap((b) => b.lands.map((l) => l.deviceId)));
  const here = new Set(lens.boxes.filter((b) => b.closetKey === closet.key).flatMap((b) => b.lands.map((l) => l.deviceId)));
  const lensCode = (code: string) => /^S\d/.test(code);
  for (const device of closet.field) {
    if (!landed.has(device.id)) continue;
    for (const run of homeRunsOf(host, device)) if (lensCode(run.code)) runs.set(run.code, (runs.get(run.code) ?? 0) - run.count);
  }
  for (const device of host.devices) {
    if (!here.has(device.id)) continue;
    for (const run of homeRunsOf(host, device)) if (lensCode(run.code)) runs.set(run.code, (runs.get(run.code) ?? 0) + run.count);
  }
}

/** Plot's boxes with his changes; the ones he hid go to `hidden`. */
export function applyEdits(items: readonly GearItem[], edits: ReadonlyMap<string, SlotEdit>, hidden: GearItem[], onWall: boolean): GearItem[] {
  const out: GearItem[] = [];
  for (const g of items) {
    const done = editBox(g, edits.get(g.key), onWall);
    if (done.item) out.push(done.item);
    if (done.hidden) hidden.push(done.hidden);
  }
  return out;
}

function unique(list: readonly Device[]): Device[] {
  return [...new Map(list.map((d) => [d.id, d])).values()];
}


/**
 * A backbone EDC pulls new fiber on ends in this closet: only then does its rack take a fiber enclosure. An
 * existing backbone, one whose fiber Cable Type is existing or by others, a CAT6 uplink inside one building,
 * or no backbone at all (separate sites, a paging-only head-end swap) needs none (Nov 9 audit D: St Leos,
 * Watchung Hills and Mountainside each bought a Leviton FE-1 per closet).
 */
function newFiberBackbone(host: WallFieldHost, closetKey: string): boolean {
  return closetPlanOf(host as never).backbones.some((line) => !line.existing && (line.fromClosetId === closetKey || line.toClosetId === closetKey) && line.cables.some((item) => {
    const type = host.cableTypes.find((one) => one.id === item.cableTypeId);
    return item.count > 0 && !!type && /^N\d/i.test(type.code) && !isUnboughtCable(type);
  }));
}

/**
 * Every CAT6/CAT6A drop's home-run cable is a type EDC does not buy (marked by others or existing, Hillsdale's JCT
 * pulling every cable): the rack's cabling gear is by others too (shared.md S26-11). False with no drops.
 */
function cablingByOthers(host: WallFieldHost, drops: readonly Device[]): boolean {
  const unbought = (code: string): boolean => {
    const type = host.cableTypes.find((one) => one.code === code) as { existing?: boolean; byOthers?: boolean } | undefined;
    return type?.existing === true || type?.byOthers === true;
  };
  const codes = drops.flatMap((device) => homeRunsOf(host, device).map((run) => run.code)).filter((code) => /^A\d+$/i.test(code));
  return codes.length > 0 && codes.every(unbought);
}

const COAX_SWITCH_WORDS = /\bCLR\b|NV-CLR|CLEER|\bcoax\b|\bEoC\b|\bNV-?EC-?10\b/i;

/** A coax switch's port count: "24-port" said, NV-CLR-024's digits, or the catalog box's SW24. */
function coaxPorts(box: GearItem): number {
  const text = `${box.partNumber} ${box.description}`;
  const said = /\b(\d{1,2})[- ]?port\b/i.exec(text)?.[1] ?? /\bNV-CLR-0*(\d{1,2})\b/i.exec(text)?.[1] ?? /\bNV-?EC-?(\d{1,2})\b/i.exec(text)?.[1] ?? /^SW(\d+)$/i.exec(box.id ?? "")?.[1];
  return Number(said) || 24;
}

/** A Nyquist amplifier in the owner's existing rack: 2U (1U for an NQ-A2060-G2 or A2120-G2), no cabinet, as one whose Typical says so (paging-feeds.ts). */
function ampInOwnersRack(equipment: Equipment): Equipment {
  const { w, d } = equipment.size;
  const units = nqAmpUnits(equipment.partNumber);
  return { ...equipment, id: equipment.partNumber || equipment.id.replace(/^NQ-CAB-/, ""), label: "Amplifier", description: `${equipment.description.replace(/, in a 10U Wall Cabinet$/, "")}, in the owner's existing rack`, units, size: { h: units * 1.75, w, d } };
}

/** The Nyquist head end on its rack shelf in the owner's existing rack: EDC buys no MA-EWR-10-17SD there (fixes 30). */
function headInOwnersRack(equipment: Equipment): Equipment {
  return { ...equipment, label: "Paging Head End", maker: "Bogen", partNumber: "", description: equipment.description.replace(/^10U Wall Cabinet with the (Bogen )?/, "").replace(/(, with amplifier .*)?$/, (tail) => `, on a shelf in the owner's existing rack${tail}`), units: 1, size: { h: 3.5, w: 19, d: 15 } };
}

/**
 * A box he added on the alarm panel's catalog entry and typed as a power supply, enclosure, battery or cellular
 * communicator (Bosch B520, B8103, B444): it is no networked panel, so it takes no data drop. The Begich intrusion
 * job's closets each took a patch panel, switch and UPS for "BP52 --model B520" and "--model B8103" (blind test set 9
 * job 03 gap 10).
 */
function alarmAccessory(g: GearItem): boolean {
  if (g.kind !== "alarmPanel" || !g.added || !g.typed) return false;
  const words = `${g.typed.partNumber} ${g.typed.description ?? ""}`;
  return !/\bBP\d{2}\b/i.test(g.typed.partNumber) && /\b(power supply|supply module|enclosure|cabinet|communicator|cellular|battery|transformer)\b/i.test(words);
}
