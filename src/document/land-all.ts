import { isVoiceLink } from "./voice-link.ts";
import { isDormRemote, isPurvisHead } from "./systems/paging-purvis-head.ts";
import { PURVIS_DRG_PORTS, purvisCounts, purvisHeadFor } from "./systems/paging-purvis.ts";
import { findBlock, isIpDevice, type Device } from "./device.ts";
import { PATCH_SLOT } from "./links/types.ts";
import { isWork } from "./device-status.ts";
import { closetsOf, equipmentOf, hasPatchText, homeClosetOf, isCoaxReuseType, isDataCode, isReusedDataType, portCountOf, runsOf, type CableRun, type Closet, type Equipment, type LinkAction } from "./links/index.ts";
import type { LandTarget } from "./links/actions.ts";
import type { PlotDocument } from "./model.ts";
import { closetSettingOf, closetSwitchByOthers, type NetworkHost } from "./closet-network.ts";
import { isOwnersSwitch } from "./links/owners-switch.ts";
import { typicalCodeOf, typicalOfDevice } from "./systems/host.ts";
import { headSwitchOf } from "./systems/paging-head-switch.ts";
import { headSwitchSkipped } from "./systems/paging-owner-gear.ts";
import { isPoeKeypad, isWirelessPanel } from "./systems/intrusion-points.ts";
import { isAmplifier } from "./systems/paging-zones.ts";
import { isPoleCloset, landPoles, poleLandAction, poleLands } from "./pole-switch.ts";

/**
 * "Land all on SW-1-01" (first-use ruling 2026-10-03): every data cable homed
 * to a closet that has no far end lands on that closet's switch, one free port
 * each, in tag order. A camera or access point placed later lands on the next
 * free port by itself, when its closet already has a switch.
 */

export type LandHost = Pick<PlotDocument, "devices" | "stencil" | "cableTypes" | "closets" | "equipment" | "cableRuns" | "riser" | "sections" | "overrides"> & Partial<Pick<PlotDocument, "typicals">>;

/** The switch a closet's cables land on: closet equipment first, else a Switch Device homed there. */
export type ClosetSwitch =
  | { readonly kind: "equipment"; readonly equipment: Equipment; readonly name: string }
  | { readonly kind: "device"; readonly device: Device; readonly name: string };

const figureOf = (host: LandHost, device: Device): string => findBlock(host.stencil, device.blockId)?.figure ?? "";

export function closetSwitch(host: LandHost, closet: Closet): ClosetSwitch | null {
  const equipment = equipmentOf(host).find((item) => item.kind === "switch" && item.closetId === closet.id && !item.typed);
  if (equipment) return { kind: "equipment", equipment, name: equipment.name || "the switch" };
  const tiedSwitch = (device: Device): boolean => equipmentOf(host).some((item) => item.deviceId === device.id && item.kind === "switch" && item.closetId === closet.id);
  const device = host.devices.find((item) => figureOf(host, item) === "switch" && (tiedSwitch(item) || homeClosetOf(host, item)?.closet.id === closet.id));
  if (device) {
    const tied = equipmentOf(host).find((item) => item.deviceId === device.id);
    return tied ? { kind: "equipment", equipment: tied, name: device.name } : { kind: "device", device, name: device.name };
  }
  return null;
}

/** The name a new switch takes in a closet: "SW-MDF". */
export function newSwitchName(closet: Closet, closets: readonly Closet[] = []): string {
  const name = closet.name.trim() || "1";
  // Two buildings may each have an MDF; their switches must not both be "SW-MDF" (bughunt 14).
  const twin = closets.some((other) => other.id !== closet.id && other.name.trim().toLowerCase() === name.toLowerCase());
  const building = (closet.building ?? "").trim();
  return twin && building ? `SW-${name} ${building}` : `SW-${name}`;
}

/**
 * The owner's existing rack and network (the closet card's rack "existing" and network "by others", as gear.ts reads
 * `ownersPanels`): Plot lands its cables on that switch with no port, for the owner's IT to give. A by-others switch in
 * a rack Plot sizes (Schneider's default "SW (By Others)") still takes Land all's ports, as before.
 */
export function ownersSwitch(host: LandHost, closet: Closet): boolean {
  return closetSettingOf(host as NetworkHost, closet.id)?.rack === "existing" && switchByOthers(host, closet);
}

/** The closet's switch is by others: the closet card's choice, one setting with its "SW (By Others)" words. */
function switchByOthers(host: LandHost, closet: Closet): boolean {
  return closetSwitchByOthers(host, closet.id);
}

function isDataRun(host: LandHost, run: CableRun): boolean {
  const code = run.cableTypeId ? host.cableTypes.find((type) => type.id === run.cableTypeId)?.code : undefined;
  return isDataCode(code);
}

/** Reused data cable ("A1X"): in a closet with EDC's own switch it needs one of that switch's ports (links/slots.ts). */
function isReusedDataRun(host: LandHost, run: CableRun): boolean {
  return isReusedDataType(run.cableTypeId ? host.cableTypes.find((item) => item.id === run.cableTypeId) : undefined);
}

/** A fiber cable (N1, the NetWay's strands): a camera's fiber lands on the switch's SFP ports (bughunt 14). */
export function isFiberRun(host: LandHost, run: CableRun): boolean {
  const code = run.cableTypeId ? host.cableTypes.find((type) => type.id === run.cableTypeId)?.code : undefined;
  return /^N\d+$/i.test(code ?? "");
}

/**
 * A Device's data cables with no far end, homed to this closet, in tag order: copper, and a camera's fiber.
 * Switches are not field cables; a panel's own data cable is (an AC12 at its door); an existing or demolished Device is not EDC's to land (device-status.ts).
 */
export function unlandedIn(host: LandHost, closet: Closet): CableRun[] {
  const devices = new Map(host.devices.map((device) => [device.id, device]));
  // Reused cable in a closet whose switch is not EDC's lands on gear Plot cannot see: left alone (cable-types.ts).
  let own: boolean | undefined;
  const ownSwitch = (): boolean => (own ??= !switchByOthers(host, closet) && closetSwitch(host, closet) !== null);
  let coax: boolean | undefined;
  const coaxHere = (): boolean => (coax ??= coaxSwitchNamed(host, closet));
  const coaxRun = (run: CableRun): boolean => isCoaxReuseType(run.cableTypeId ? host.cableTypes.find((type) => type.id === run.cableTypeId) : undefined);
  const runs = runsOf(host).filter((run) => {
    if (run.cord || run.a.kind !== "device" || run.b.kind !== "open") return false;
    const device = devices.get(run.a.deviceId);
    // A panel's own data cable lands as any cable does (unlandedPanels leaves a panel with one alone):
    // a Verkada AC12 at its door runs its CAT6 home to the closet switch (Avon, Hillsdale, S30-2).
    if (!device || !isWork(device) || figureOf(host, device) === "switch") return false;
    // An analog phone link lands on the 66 block, not a switch port (Mt Vernon gap 7).
    if (isVoiceLink(device)) return false;
    // Reused coax lands on a coax switch he added even before the closet has a CAT6 switch (Hardyston, Lodi: none landed).
    if (!isDataRun(host, run) && !(isFiberRun(host, run) && figureOf(host, device) === "camera") && !(ownSwitch() && isReusedDataRun(host, run)) && !(coaxRun(run) && coaxHere())) return false;
    return homeClosetOf(host, device)?.closet.id === closet.id;
  });
  const name = (run: CableRun): string => (run.a.kind === "device" ? devices.get(run.a.deviceId)?.name ?? "" : "");
  return runs.sort((a, b) => name(a).localeCompare(name(b), undefined, { numeric: true }));
}

/**
 * Access panels homed to this closet with no network port yet (bughunt 18): a Verkada controller or a Mercury
 * board takes a port on the closet's switch, as G02's Terminations and the riser already draw it. A panel he
 * gave a port by hand, or with a data cable of its own (that lands as any cable does), is left alone.
 */
export function unlandedPanels(host: LandHost, closet: Closet): Device[] {
  const withRun = new Set(runsOf(host).flatMap((run) => (run.a.kind === "device" && !run.cord && (run.slot === PATCH_SLOT || isDataRun(host, run)) ? [run.a.deviceId] : [])));
  return host.devices
    .filter((device) => isWork(device) && figureOf(host, device) === "acp" && isIpDevice(host.stencil, device) && !withRun.has(device.id) && !hasPatchText(device) && homeClosetOf(host, device)?.closet.id === closet.id)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

/**
 * Data cables of Devices homed here that land on another closet's switch or patch panel: the Issue
 * list's "Wrong closet". A Device whose nearest closet changed under it (a job saved before the
 * nearest-tag rule) kept the old port, and Land all left it there (bughunt 21). Land all moves them.
 */
export function strayIn(host: LandHost, closet: Closet): CableRun[] {
  const devices = new Map(host.devices.map((device) => [device.id, device]));
  const equipment = new Map(equipmentOf(host).map((item) => [item.id, item]));
  return runsOf(host).filter((run) => {
    if (run.cord || run.a.kind !== "device" || run.b.kind !== "port" || !isDataRun(host, run)) return false;
    const device = devices.get(run.a.deviceId);
    const on = equipment.get(run.b.equipmentId);
    if (!device || !isWork(device) || ["switch", "acp"].includes(figureOf(host, device)) || pagingHeadFor(host, device)) return false;
    if (!on || (on.kind !== "switch" && on.kind !== "patchPanel") || !on.closetId || on.closetId === closet.id) return false;
    return homeClosetOf(host, device)?.closet.id === closet.id;
  });
}

/** The ports already used on a switch. */
function takenPorts(host: LandHost, equipmentId: string): Set<string> {
  const taken = new Set<string>();
  for (const run of runsOf(host)) for (const end of [run.a, run.b]) if (end.kind === "port" && end.equipmentId === equipmentId && end.port) taken.add(end.port);
  return taken;
}

/** The next `count` free SFP ports ("SFP 1"), for fiber. A switch has four unless more are taken. */
export function freeSfpPorts(host: LandHost, equipment: Equipment | null, count: number): string[] {
  const taken = equipment ? takenPorts(host, equipment.id) : new Set<string>();
  const out: string[] = [];
  for (let port = 1; out.length < count && port <= 48; port += 1) if (!taken.has(`SFP ${port}`)) out.push(`SFP ${port}`);
  return out;
}

/** The next `count` free ports, from 1; fewer when the switch's port count runs out. */
/**
 * The ports `count` cables take in this closet: none numbered on the owner's switch, whose IT gives each port, as Land
 * all lands there; else the switch's next free ports. One rule for every way a cable lands (blind test 4 job 03 bug D:
 * three cameras sent by `device set --closet` read "port 1" to "port 3" on the owner's switch beside two "port by owner IT").
 */
function closetPorts(host: LandHost, closet: Closet, equipment: Equipment | null, count: number): string[] {
  return ownersSwitch(host, closet) ? Array.from({ length: count }, () => "") : freePorts(host, equipment, count);
}

export function freePorts(host: LandHost, equipment: Equipment | null, count: number): string[] {
  const taken = equipment ? takenPorts(host, equipment.id) : new Set<string>();
  const limit = portCountOf(host, equipment) ?? 48;
  const out: string[] = [];
  for (let port = 1; port <= limit && out.length < count; port += 1) if (!taken.has(String(port))) out.push(String(port));
  return out;
}

/**
 * The paging head end (V17) whose TL-SG1016PE takes the amplifiers' CAT6 (CLI-E2E-2, ruling 2026-10-03):
 * paging-design.md 4a puts the switch in the head end's 10U cabinet, and V17, V18 and the paging riser draw
 * each amplifier on it. Only the head end's own uplink lands on the closet switch. V17 patches its own
 * Ports 1 to 5 and takes the uplink on Port 6, so amplifiers start at Port 7, up to the switch's 16.
 */
export const PAGING_SWITCH_FIRST_PORT = 7;
const PAGING_SWITCH_PORTS = 16;

export function pagingHeadFor(host: LandHost, device: Device): Device | null {
  // A dorm remote's CAT6 ends on its Purvis head end's Dorm Remote Gateway, one port each (V46: "To Dorm Remote Gateway
  // (DRG) Port"), not on the closet switch and its patch panel (blind test set 11 job 03 bug 3).
  if (host.typicals && isDormRemote({ typicals: host.typicals, stencil: host.stencil }, device)) return purvisHeadFor(host as never, device) ?? null;
  if (!host.typicals || !isAmplifier(host, device)) return null;
  const typicals = host.typicals;
  // Only a head end EDC puts in has a switch of EDC's: the owner's own, kept on an add-on, is not landed on (Hawthorne,
  // blind test set 3 job 04 bug 2: Land all moved the amplifiers onto the existing campus controller's port 7).
  const heads = host.devices.filter((d) => d.id !== device.id && isWork(d) && typicalCodeOf({ typicals, stencil: host.stencil }, d) === "V17");
  if (heads.length === 0) return null;
  const mine = homeClosetOf(host, device)?.closet.id;
  // The head end in the amplifier's own closet: two schools each with a head end read the first school's, so the
  // second school's amplifiers went to its closet switch while the first's went to the head end (Amity, blind test
  // round 3 gap 10).
  const same = mine ? heads.find((head) => homeClosetOf(host, head)?.closet.id === mine) : undefined;
  if (same) return headSwitchSkipped(host as never, same) ? null : same;
  const head = heads[0]!;
  // An amplifier out in an IDF patches to that closet's own switch, not to a port across the building on the head
  // end's (Watchung gap 5: ten IDF amplifiers piled onto PA-1-01, each "Wrong closet").
  const theirs = homeClosetOf(host, head)?.closet.id;
  if (mine && theirs && mine !== theirs) return null;
  // A head end on the owner's network buys no switch of its own, so its amplifiers patch to the closet's switch
  // beside the IP speakers (Eastern Regional HS, blind test set 2 job 05).
  return headSwitchSkipped(host as never, head) ? null : head;
}

/** Free ports on the head end's switch for `count` amplifiers, from Port 7, past any `held` by another closet's plan. */
function pagingPorts(host: LandHost, head: Device, count: number, held: ReadonlySet<string> = new Set()): string[] {
  const tied = equipmentOf(host).find((item) => item.deviceId === head.id);
  const taken = new Set([...(tied ? takenPorts(host, tied.id) : []), ...held]);
  const out: string[] = [];
  // A Purvis head end's DRG ports, 8 a gateway, as many gateways as its dorm remotes take (paging-purvis.ts).
  const purvis = host.typicals && isPurvisHead({ typicals: host.typicals, stencil: host.stencil }, head);
  const first = purvis ? 1 : PAGING_SWITCH_FIRST_PORT;
  const last = purvis ? PURVIS_DRG_PORTS * purvisCounts(host as never, head).drg : PAGING_SWITCH_PORTS;
  for (let port = first; port <= last && out.length < count; port += 1) if (!taken.has(String(port))) out.push(String(port));
  return out;
}

/**
 * Amplifier cables landed on another switch (the closet's) though a paging head end is on the job: an
 * amplifier placed and landed before the V17 went on SW-MDF. Land all moves them to the head end's
 * TL-SG1016PE, as the ruling puts every amplifier there (bughunt 7).
 */
function ampsOffHead(host: LandHost, closet: Closet, headOf: (run: CableRun) => Device | null): CableRun[] {
  const equipment = new Map(equipmentOf(host).map((item) => [item.id, item]));
  return runsOf(host).filter((run) => {
    if (run.cord || run.a.kind !== "device" || run.b.kind !== "port" || !isDataRun(host, run)) return false;
    const head = headOf(run);
    const on = equipment.get(run.b.equipmentId);
    // A switch he typed with no port yet is his choice: it waits for that switch's next free port (portlessIn), not the head end's.
    if (!head || !on || on.kind !== "switch" || on.deviceId === head.id || run.b.port === "") return false;
    const device = host.devices.find((item) => item.id === (run.a as { deviceId: string }).deviceId);
    return !!device && homeClosetOf(host, device)?.closet.id === closet.id;
  });
}

/**
 * Amplifiers still on a head end's own switch that the job no longer buys (on the owner's network, Eastern Regional HS,
 * blind test set 2 job 05): Land all moves them to the closet's switch beside the IP speakers.
 */
function ampsOnSkippedHead(host: LandHost, closet: Closet): CableRun[] {
  const devices = new Map(host.devices.map((device) => [device.id, device]));
  const equipment = new Map(equipmentOf(host).map((item) => [item.id, item]));
  return runsOf(host).filter((run) => {
    if (run.cord || run.a.kind !== "device" || run.b.kind !== "port" || !isDataRun(host, run)) return false;
    const device = devices.get(run.a.deviceId);
    const on = equipment.get(run.b.equipmentId);
    const head = on?.kind === "switch" && on.deviceId ? devices.get(on.deviceId) : undefined;
    if (!device || !head || !isWork(device) || !isAmplifier(host, device) || !headSwitchSkipped(host as never, head)) return false;
    return homeClosetOf(host, device)?.closet.id === closet.id;
  });
}

/**
 * Cables on a port the closet's switch does not have: SW-IDF given a 24-port model after 32 drops landed on it
 * (St John's gap 1). Issue says "No such port"; Land all moves them on to the next switch.
 */
function pastLastPort(host: LandHost, closet: Closet): CableRun[] {
  const switches = equipmentOf(host).filter((item) => item.kind === "switch" && item.closetId === closet.id);
  return runsOf(host).filter((run) => {
    if (run.cord || run.b.kind !== "port" || !/^\d+$/.test(run.b.port ?? "")) return false;
    const on = switches.find((item) => item.id === (run.b as { equipmentId: string }).equipmentId);
    const limit = on ? portCountOf(host, on) : undefined;
    return !!limit && Number(run.b.port) > limit;
  });
}

/**
 * Data cables sent to a switch with no port chosen (`device set --switch SW-1 --switchPort ""`): Issue says "Not
 * landed ... reaches SW-1, but no port is chosen". Land all gives each the next free port on that same switch, in
 * tag order (blind test set 2, job 05 bug B2: 19 IP speakers moved to a second owner's switch waited, and Land all
 * said nothing waited). The switch's closet owns them; a switch on no closet goes with the Device's own closet. On the
 * owner's own switch (rack existing, network by others) a blank port is the owner's IT's to give, so none wait there.
 */
export function portlessIn(host: LandHost, closet: Closet): { runId: string; port: string; on: LandTarget }[] {
  const devices = new Map(host.devices.map((device) => [device.id, device]));
  const switches = new Map(equipmentOf(host).filter((item) => item.kind === "switch").map((item) => [item.id, item]));
  const name = (run: CableRun): string => (run.a.kind === "device" ? devices.get(run.a.deviceId)?.name ?? "" : "");
  const waiting = runsOf(host)
    .filter((run) => {
      if (run.cord || run.a.kind !== "device" || run.b.kind !== "port" || run.b.port !== "" || !isDataRun(host, run)) return false;
      const device = devices.get(run.a.deviceId);
      const on = switches.get(run.b.equipmentId);
      if (!device || !isWork(device) || !on) return false;
      return on.closetId ? on.closetId === closet.id : homeClosetOf(host, device)?.closet.id === closet.id;
    })
    // The owner's own switch takes no port from Plot: its IT gives each one (fixes 29). The rule is the switch's own,
    // as Issue reads it (owners-switch.ts): a switch he set `--by others` waits for none, and one set `--by edc` in
    // the owner's closet takes Plot's ports (job 05 bug B1).
    .filter((run) => !isOwnersSwitch(host as Parameters<typeof isOwnersSwitch>[0], switches.get((run.b as { equipmentId: string }).equipmentId)))
    .sort((a, b) => name(a).localeCompare(name(b), undefined, { numeric: true }));
  const out: { runId: string; port: string; on: LandTarget }[] = [];
  const bySwitch = new Map<string, CableRun[]>();
  for (const run of waiting) bySwitch.set((run.b as { equipmentId: string }).equipmentId, [...(bySwitch.get((run.b as { equipmentId: string }).equipmentId) ?? []), run]);
  for (const [equipmentId, runs] of bySwitch) {
    const ports = freePorts(host, switches.get(equipmentId)!, runs.length);
    ports.forEach((port, index) => out.push({ runId: runs[index]!.id, port, on: { equipmentId } }));
  }
  return out;
}

export type LandAllPlan = { readonly closet: Closet; readonly switchName: string; readonly isNew: boolean; readonly count: number; readonly action: LinkAction; readonly note?: string };

/** What "Land all" does in one closet, or null when nothing waits there. */
export function landAllPlan(host: LandHost, closet: Closet, held: ReadonlyMap<string, ReadonlySet<string>> = new Map()): LandAllPlan | null {
  const chosen = portlessIn(host, closet);
  const plan = landAllPlanOpen(host, closet, held);
  if (chosen.length === 0) return plan;
  const switchNames = [...new Set(chosen.map((land) => equipmentOf(host).find((item) => "equipmentId" in land.on && item.id === land.on.equipmentId)?.name ?? "the switch"))];
  if (!plan) return { closet, switchName: switchNames.join(" and "), isNew: false, count: chosen.length, action: { type: "landRuns", on: chosen[0]!.on, lands: chosen } };
  const action = plan.action as Extract<LinkAction, { type: "landRuns" }>;
  if (action.type !== "landRuns") return plan;
  return { ...plan, switchName: [...new Set([plan.switchName, ...switchNames])].join(" and "), count: plan.count + chosen.length, action: { ...action, lands: [...action.lands, ...chosen] } };
}

/** Land all for the cables with no switch yet, the strays and the amplifiers: everything but a chosen switch's portless cables. */
function landAllPlanOpen(host: LandHost, closet: Closet, held: ReadonlyMap<string, ReadonlySet<string>>): LandAllPlan | null {
  const devices = new Map(host.devices.map((device) => [device.id, device]));
  const headOf = (run: CableRun): Device | null => (run.a.kind === "device" && devices.has(run.a.deviceId) ? pagingHeadFor(host, devices.get(run.a.deviceId)!) : null);
  const waiting = [...unlandedIn(host, closet), ...strayIn(host, closet), ...ampsOffHead(host, closet, headOf), ...ampsOnSkippedHead(host, closet), ...pastLastPort(host, closet)];
  const panels = isPoleCloset(closet) ? [] : unlandedPanels(host, closet);
  if (waiting.length === 0 && panels.length === 0) return null;
  const amps = waiting.filter((run) => headOf(run));
  const runs = waiting.filter((run) => !amps.includes(run));
  const head = amps.length > 0 ? headOf(amps[0]!) : null;
  // Each head end its own ports: a Bogen head end's switch takes the amplifiers, a Purvis one's DRG the dorm remotes.
  const byHead = new Map<Device, CableRun[]>();
  for (const run of amps) byHead.set(headOf(run)!, [...(byHead.get(headOf(run)!) ?? []), run]);
  const ampLands = [...byHead].flatMap(([one, list]) => pagingPorts(host, one, list.length, held.get(one.id)).map((port, index) => ({ runId: list[index]!.id, port, on: { deviceId: one.id, closetId: null } as LandTarget })));
  if (runs.length === 0 && panels.length === 0) {
    if (!head || ampLands.length === 0) return null;
    const purvis = host.typicals && isPurvisHead({ typicals: host.typicals, stencil: host.stencil }, head);
    return { closet, switchName: `${head.name} ${purvis ? "DRG" : headSwitchOf(host.typicals ? typicalOfDevice({ typicals: host.typicals, stencil: host.stencil }, head) : null).model}`, isNew: false, count: ampLands.length, action: { type: "landRuns", on: ampLands[0]!.on, lands: ampLands } };
  }
  const sw = closetSwitch(host, closet);
  if (isPoleCloset(closet) && ampLands.length === 0) {
    // A pole's cables land on its NetWay's four PoE ports, and a fifth camera takes a second NetWay (pole-switch.ts).
    // A Switch Device placed in the pole is that NetWay (UI audit 18).
    const lands = poleLands(host, closet, runs, newSwitchName(closet, closetsOf(host)), sw?.kind === "device" ? sw.device : undefined);
    if (lands.length === 0) return null;
    return { closet, switchName: lands[0]!.name, isNew: !sw, count: lands.length, action: poleLandAction(lands) };
  }
  const equipment = sw?.kind === "equipment" ? sw.equipment : null;
  const fiber = runs.filter((run) => isFiberRun(host, run));
  // Reused coax lands on the closet's coax switch (NVT CLEER) when it has one, not the CAT6 switch (hub job 135).
  const coax = runs.filter((run) => !fiber.includes(run) && isCoaxReuseType(run.cableTypeId ? host.cableTypes.find((type) => type.id === run.cableTypeId) : undefined));
  const coaxSwitches = coaxSwitchesIn(host, closet, coax.length);
  const coaxLands = coaxSwitches.flatMap((one) => one.ports.map((port) => ({ port, on: one.on }))).map((slot, index) => ({ runId: coax[index]!.id, ...slot }));
  // Coax past the coax switch's last port waits for a second one: a CAT6 switch has no coax port (hub job 135 re-check).
  const coaxHeld = coaxSwitches.length || coaxSwitchNamed(host, closet) ? new Set(coax.map((run) => run.id)) : new Set(coaxLands.map((land) => land.runId));
  const coaxLeft = coaxHeld.size - coaxLands.length;
  const note = coaxLeft > 0 ? `${coaxLeft} reused coax cable${coaxLeft > 1 ? "s wait" : " waits"} in ${closet.name}: the coax switch has no free port for ${coaxLeft > 1 ? "them" : "it"}. Add another, like gear add ${closet.name} NV-CLR-024-10G.` : undefined;
  const copper = runs.filter((run) => !fiber.includes(run) && !coaxHeld.has(run.id));
  const on: LandTarget = sw?.kind === "equipment"
    ? { equipmentId: sw.equipment.id }
    : sw?.kind === "device"
      ? { deviceId: sw.device.id, closetId: closet.id }
      : { newSwitch: { name: newSwitchName(closet, closetsOf(host)), closetId: closet.id, ...(switchByOthers(host, closet) ? { byOthers: true } : {}) } };
  // The closet's switches in rack order: a full first switch hands on to SW-2 on the wall, then to a new one (Kent, shared.md S24-3).
  const need = copper.length + panels.length;
  // The owner's own switch, chosen so on the closet card: its IT gives each port, so Land all lands the cable on the
  // switch and numbers no port (blind test 2, job 03 bug 2: ports 1 to 7 on a switch nobody had seen). The riser
  // already says "port by owner IT" for a copper uplink to it (Isaiah, 2026-10-02).
  const owners = ownersSwitch(host, closet);
  const slots = owners ? Array.from({ length: need }, () => ({ port: "", on })) : freePorts(host, equipment, need).map((port) => ({ port, on }));
  if (slots.length < need) for (const next of moreSwitches(host, closet, sw, need - slots.length, "newSwitch" in on ? on.newSwitch.name : undefined)) slots.push(...next.ports.map((port) => ({ port, on: next.on })));
  const copperSlots = slots.slice(0, copper.length);
  const ports: { runId: string; port: string; on?: LandTarget }[] = [...copperSlots.map((slot, index) => ({ runId: copper[index]!.id, port: slot.port, ...(slot.on !== on ? { on: slot.on } : {}) })), ...(owners ? fiber.map(() => "") : freeSfpPorts(host, equipment, fiber.length)).map((port, index) => ({ runId: fiber[index]!.id, port })), ...coaxLands];
  // Panels' ports are on one switch: the one the first panel's port is on.
  const rest = slots.slice(copper.length);
  const panelOn = rest[0]?.on ?? on;
  const panelPorts = rest.filter((slot) => slot.on === panelOn).map((slot, index) => ({ deviceId: panels[index]!.id, port: slot.port }));
  if (ports.length === 0 && panelPorts.length === 0) return null;
  const said = note ? { note } : {};
  // The action's own target is the panels' switch; every other land names its own.
  const lands = [...ports, ...ampLands].map(({ on: own, ...land }) => ((own ?? on) === panelOn ? land : { ...land, on: own ?? on }));
  const names = [...new Set(slots.slice(0, copper.length + panelPorts.length).map((slot) => slot.on))].map((target) => targetName(host, target, sw, closet));
  // "SW-MDF and SW-2", "SW-MDF, SW-2 and SW-3".
  const switchName = names.length > 0 ? names.slice(0, -1).join(", ") + (names.length > 1 ? " and " : "") + names.at(-1)! : sw?.name ?? newSwitchName(closet, closetsOf(host));
  return { closet, switchName, isNew: !sw, count: lands.length + panelPorts.length, ...said, action: { type: "landRuns", on: panelOn, lands, ...(panelPorts.length > 0 ? { panels: panelPorts } : {}) } };
}

/**
 * Whether the closet's coax runs end on EC-Link head-end modules (NV-EC10) and no CLEER switch: each camera then takes
 * the EC-Link Plus (Lodi, hub job 125: EDC buys NV-ECLK-PLS for all six on EC10s).
 */
export function coaxOnEcHeadEnd(host: LandHost, closet: Closet): boolean {
  const added = addedSwitches(host, closet).filter((one) => one.coax).map((one) => one.text);
  const kept = equipmentOf(host).filter((one) => one.kind === "switch" && one.closetId === closet.id && COAX_SWITCH.test(`${one.maker ?? ""} ${one.model ?? ""}`)).map((one) => `${one.maker ?? ""} ${one.model ?? ""}`);
  const all = [...added, ...kept];
  return all.length > 0 && all.every((text) => /\bNV-?EC-?\d/i.test(text) && !/\bCLR\b|NV-CLR|CLEER/i.test(text));
}

/** Whether the closet has a coax switch at all, full or not. */
function coaxSwitchNamed(host: LandHost, closet: Closet): boolean {
  const typed = coaxBoxTags(host, closet);
  return typed.size > 0 || equipmentOf(host).some((one) => one.kind === "switch" && one.closetId === closet.id && COAX_SWITCH.test(`${one.maker ?? ""} ${one.model ?? ""}`));
}

const COAX_SWITCH = /\bCLR\b|NV-CLR|CLEER|\bcoax\b|\bEoC\b|\bNV-?EC-?10\b/i;

/** Tags of the wall-layout switch boxes typed as a coax switch, by the name Land all gives them ("SW-1" untagged). */
function coaxBoxTags(host: LandHost, closet: Closet): Set<string> {
  return new Set(addedSwitches(host, closet).filter((one) => one.coax).map((one) => one.name.toUpperCase()));
}

/**
 * The closet's coax switch (NVT CLEER) and its free ports: a switch whose model says so, or a box added on the wall
 * layout typed as one (`gear add MDF NV-CLR-024-10G`), which takes its first ports as a new switch under its tag.
 */
function coaxSwitchesIn(host: LandHost, closet: Closet, count: number): { on: LandTarget; ports: string[] }[] {
  if (count === 0) return [];
  const typed = coaxBoxTags(host, closet);
  const out: { on: LandTarget; ports: string[] }[] = [];
  let left = count;
  // Every coax switch in turn, the ones already landed on first: a full CLEER hands on to the EC-Link head end (Collier).
  const items = equipmentOf(host).filter((one) => one.kind === "switch" && one.closetId === closet.id && (COAX_SWITCH.test(`${one.maker ?? ""} ${one.model ?? ""}`) || typed.has(one.name.trim().toUpperCase())));
  for (const item of items) {
    if (left <= 0) break;
    const ports = freePorts(host, item, left);
    if (ports.length) out.push({ on: { equipmentId: item.id }, ports });
    left -= ports.length;
  }
  const made = new Set(items.map((one) => one.name.trim().toUpperCase()));
  for (const added of addedSwitches(host, closet)) {
    if (left <= 0) break;
    if (!typed.has(added.name.toUpperCase()) || made.has(added.name.toUpperCase())) continue;
    const ports = Array.from({ length: Math.min(added.ports, left) }, (_, index) => String(index + 1));
    out.push({ on: { newSwitch: { name: added.name, closetId: closet.id, portCount: added.ports, ...(switchByOthers(host, closet) ? { byOthers: true } : {}) } }, ports });
    left -= ports.length;
  }
  return out;
}

/** The name a land target goes by in Land all's reply. */
function targetName(host: LandHost, target: LandTarget, sw: ClosetSwitch | null, closet: Closet): string {
  if ("equipmentId" in target) return equipmentOf(host).find((item) => item.id === target.equipmentId)?.name ?? "the switch";
  if ("newSwitch" in target) return target.newSwitch.name;
  return sw?.name ?? newSwitchName(closet, closetsOf(host));
}

/**
 * The closet's other switches with free ports, after its first: switch equipment on the wall (SW-2, typed or not), in
 * name order, then new 48-port switches "SW-3", "SW-4" as the rack names them (rack-fill.ts), until `count` ports are
 * found. A switch that stands for another Device (a paging head end's TL-SG1016PE) is not one of them.
 */
function moreSwitches(host: LandHost, closet: Closet, first: ClosetSwitch | null, count: number, newFirst?: string, makeNew = true): { on: LandTarget; ports: string[] }[] {
  // No switch yet: Land all's new "SW-IDF" takes the first 48 and SW-2 the rest, in one pass (Mt Vernon gap 3).
  if (isPoleCloset(closet)) return [];
  const firstId = first?.kind === "equipment" ? first.equipment.id : null;
  const devices = new Map(host.devices.map((device) => [device.id, device]));
  const others = equipmentOf(host)
    .filter((item) => item.kind === "switch" && item.closetId === closet.id && item.id !== firstId && !(first?.kind === "device" && item.deviceId === first.device.id))
    .filter((item) => !item.deviceId || (devices.has(item.deviceId) && figureOf(host, devices.get(item.deviceId)!) === "switch"))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const out: { on: LandTarget; ports: string[] }[] = [];
  let left = count;
  let tags: Set<string> | undefined;
  const coaxTagsOf = (): Set<string> => (tags ??= coaxBoxTags(host, closet));
  for (const item of others) {
    if (left <= 0) break;
    if (coaxTagsOf().has(item.name.trim().toUpperCase()) || COAX_SWITCH.test(`${item.maker ?? ""} ${item.model ?? ""}`)) continue;
    const ports = freePorts(host, item, left);
    if (ports.length === 0) continue;
    out.push({ on: { equipmentId: item.id }, ports });
    left -= ports.length;
  }
  if (!makeNew) return out;
  const taken = new Set([...equipmentOf(host).map((item) => item.name.trim().toUpperCase()), ...host.devices.map((device) => device.name.trim().toUpperCase()), (newFirst ?? "").trim().toUpperCase()]);
  // Switches he added to the closet's wall layout (`gear add SW24`) come first, under the tags the rack gives them
  // (SW-1, SW-2) and at their own size: St John's IDF drew two more JL684B that no cable could reach (gap 1).
  const coaxTags = coaxTagsOf();
  for (const added of addedSwitches(host, closet)) {
    if (left <= 0) break;
    // A coax switch takes only reused coax (coaxSwitchesIn), never CAT6 runs.
    if (taken.has(added.name.toUpperCase()) || coaxTags.has(added.name.toUpperCase())) continue;
    const ports = Array.from({ length: Math.min(added.ports, left) }, (_, index) => String(index + 1));
    out.push({ on: { newSwitch: { name: added.name, closetId: closet.id, portCount: added.ports, ...(switchByOthers(host, closet) ? { byOthers: true } : {}) } }, ports });
    taken.add(added.name.toUpperCase());
    left -= ports.length;
  }
  for (let n = 2; left > 0 && n < 100; n += 1) {
    const name = `SW-${n}`;
    if (taken.has(name)) continue;
    const ports = Array.from({ length: Math.min(48, left) }, (_, index) => String(index + 1));
    out.push({ on: { newSwitch: { name, closetId: closet.id, ...(switchByOthers(host, closet) ? { byOthers: true } : {}) } }, ports });
    left -= ports.length;
  }
  return out;
}

/** The switch boxes added to a closet's wall layout, in the order added: the rack tags them SW-1, SW-2 unless he named one. */
export function addedSwitches(host: LandHost, closet: Closet): { name: string; ports: number; coax: boolean; text: string }[] {
  const store = (host as { overrides?: Record<string, { value?: unknown }> }).overrides ?? {};
  const prefix = `wall/${closet.id}/add#`;
  const boxes = Object.entries(store)
    .flatMap(([key, item]) => {
      const n = key.startsWith(prefix) && key.endsWith("/box") ? Number(key.slice(prefix.length, -4)) : NaN;
      const box = item.value as { id?: string; tag?: string } | undefined;
      return Number.isInteger(n) && /^SW\d+$/i.test(box?.id ?? "") ? [{ n, box: box! }] : [];
    })
    .sort((a, b) => a.n - b.n);
  return boxes.map(({ n, box }, index) => {
    const typed = store[`${prefix}${n}/model`]?.value as { description?: string; partNumber?: string } | undefined;
    const text = `${typed?.description ?? ""} ${typed?.partNumber ?? ""}`;
    // "24-Port" said outright wins: NV-CLR-024-10G's "10G" is its uplink speed, not ten ports (hub job 135).
    const said = typed ? /\b(\d{1,2})[- ]?port\b/i.exec(text)?.[1] ?? /\bNV-CLR-0*(\d{1,2})\b/i.exec(text)?.[1] : undefined;
    const words = typed && !said ? /\b(8|10|12|16|24|28|48|52)G\b/i.exec(text) : null;
    const ports = Number(said ?? words?.[1]) || Number(/^SW(\d+)$/i.exec(box.id ?? "")?.[1]) || 48;
    return { name: box.tag?.trim() || `SW-${index + 1}`, ports, coax: COAX_SWITCH.test(text), text };
  });
}

export function landAllPlans(host: LandHost): LandAllPlan[] {
  // Two closets' amplifiers on one head end take its ports in turn: each closet's plan took Port 7 (Hawthorne, blind
  // test set 3 job 04 bug 3: "Port taken: AMP-1-01 and AMP-1-01 both land on PA-1-01 port 7").
  const held = new Map<string, Set<string>>();
  return closetsOf(host).flatMap((closet) => {
    const plan = landAllPlan(host, closet, held);
    if (plan?.action.type === "landRuns") {
      for (const land of plan.action.lands) {
        const on = (land as { on?: LandTarget }).on ?? plan.action.on;
        if ("deviceId" in on && on.closetId === null && land.port) held.set(on.deviceId, new Set([...(held.get(on.deviceId) ?? []), land.port]));
      }
    }
    return plan ?? [];
  });
}

/** A Verkada BP32 or a BK22 on PoE: its one CAT6 lands on the closet switch. */
function networkAlarm(host: LandHost, device: Device): boolean {
  const h = { ...host, typicals: host.typicals ?? [] };
  return isWirelessPanel(h, device) || isPoeKeypad(h, device);
}

/**
 * After an edit: a camera or access point that just got its data cable lands
 * on its closet's switch, on the next free port, when the closet has a switch.
 * The same host back when nothing lands.
 */
export function autoLandNew<H extends LandHost>(before: LandHost, after: H): H {
  if (closetsOf(after).length === 0) return after;
  after = landPoles(before, after, unlandedIn, (closet) => newSwitchName(closet, closetsOf(after)));
  // New, or a run that just became a data cable: a Device swapped to a Typical with CAT6 keeps its run's id (a keypad
  // from Type I3's D3 to I13's A1).
  const had = new Map(runsOf(before).map((run) => [run.id, run]));
  const newlyData = (run: CableRun): boolean => {
    const was = had.get(run.id);
    return !was || (was.cableTypeId !== run.cableTypeId && !isDataRun(before, was));
  };
  const fresh = runsOf(after).filter((run) => newlyData(run) && run.slot && run.a.kind === "device" && run.b.kind === "open" && isDataRun(after, run));
  if (fresh.length === 0) return after;
  const devices = new Map(after.devices.map((device) => [device.id, device]));
  const byCloset = new Map<string, { closet: Closet; runs: CableRun[] }>();
  for (const run of fresh) {
    const device = run.a.kind === "device" ? devices.get(run.a.deviceId) : undefined;
    // An alarm wireless hub (WH52, Type I7), a BP32 panel (I12) and a BK22 on PoE (I13) are PoE devices on the
    // closet switch, as a camera or access point is.
    if (!device || !(["camera", "wap", "hub"].includes(figureOf(after, device)) || networkAlarm(after, device))) continue;
    const closet = homeClosetOf(after, device)?.closet;
    if (!closet) continue;
    const group = byCloset.get(closet.id) ?? { closet, runs: [] };
    group.runs.push(run);
    byCloset.set(closet.id, group);
  }
  let host: H = after;
  for (const { closet, runs } of byCloset.values()) {
    const sw = closetSwitch(host, closet);
    if (!sw || isPoleCloset(closet)) continue;
    const equipment = sw.kind === "equipment" ? sw.equipment : null;
    const ports = closetPorts(host, closet, equipment, runs.length);
    const target = equipment ?? { id: `eq:${sw.kind === "device" ? sw.device.id : closet.id}:switch`, kind: "switch" as const, name: sw.name, closetId: closet.id, ...(sw.kind === "device" ? { deviceId: sw.device.id } : {}) };
    // A full first switch hands on to the closet's next switch already on the wall (SW-2); no new switch by itself.
    const slots = ports.map((port) => ({ equipmentId: target.id, port }));
    if (slots.length < runs.length) for (const next of moreSwitches(host, closet, sw, runs.length - slots.length, undefined, false)) if ("equipmentId" in next.on) for (const port of next.ports) slots.push({ equipmentId: next.on.equipmentId, port });
    if (slots.length === 0) continue;
    const list = equipment || ports.length === 0 ? equipmentOf(host) : [...equipmentOf(host), target];
    const ends = new Map(slots.map((slot, index) => [runs[index]!.id, slot]));
    const cableRuns = runsOf(host).map((run) => (ends.has(run.id) ? { ...run, b: { kind: "port" as const, ...ends.get(run.id)! } } : run));
    host = { ...host, equipment: list, cableRuns };
  }
  return host;
}

/**
 * One switch, one name (decisions audit 4): switch equipment in a closet that
 * no Device stands for (Land all's "SW-MDF") and a Switch Device homed to that
 * closet ("SW-1-01") are the same switch. The equipment ties to the Device and
 * takes its tag, so the riser, G02, the Patching Schedule and the parts list
 * all name SW-1-01. One equipment ties to one untied Device, in order. The
 * same host back when nothing ties.
 */
export function adoptSwitchDevices<H extends LandHost>(input: H): H {
  const host = rehomeLooseSwitches(untieGoneSwitches(input));
  const list = equipmentOf(host);
  const loose = list.filter((item) => item.kind === "switch" && item.closetId && !item.deviceId && !item.typed);
  if (loose.length === 0) return host;
  const tied = new Set(list.flatMap((item) => (item.deviceId ? [item.deviceId] : [])));
  const free = host.devices
    .filter((device) => figureOf(host, device) === "switch" && !tied.has(device.id))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (free.length === 0) return host;
  const deviceFor = new Map<string, Device>();
  const used = new Set<string>();
  for (const item of loose) {
    const device = free.find((one) => !used.has(one.id) && homeClosetOf(host, one)?.closet.id === item.closetId);
    if (!device) continue;
    used.add(device.id);
    deviceFor.set(item.id, device);
  }
  if (deviceFor.size === 0) return host;
  const equipment = list.map((item) => {
    const device = deviceFor.get(item.id);
    return device ? { ...item, deviceId: device.id, name: device.name } : item;
  });
  return { ...host, equipment };
}

/**
 * A closet's switch whose Switch Device was deleted is the closet's switch
 * again, "SW-MDF", so its cables keep landing and the parts list still counts
 * it (bughunt 6: it kept the gone Device's tag and left the parts list). A
 * Switch Device still in that closet takes it over in the same step.
 */
/**
 * A switch Device whose closet was deleted stands in no closet (Issue says so, links/check.ts).
 * Sent to a closet from its card or the bar, its switch joins that closet, cables and all (bughunt 14).
 */
function rehomeLooseSwitches<H extends LandHost>(host: H): H {
  const list = equipmentOf(host);
  const ids = new Set(closetsOf(host).map((closet) => closet.id));
  const byId = new Map(host.devices.map((device) => [device.id, device]));
  const home = (item: Equipment): string | undefined => {
    const device = item.deviceId ? byId.get(item.deviceId) : undefined;
    return item.kind === "switch" && item.closetId === null && device?.homeClosetId && ids.has(device.homeClosetId) ? device.homeClosetId : undefined;
  };
  if (!list.some((item) => home(item))) return host;
  return { ...host, equipment: list.map((item) => (home(item) ? { ...item, closetId: home(item)! } : item)) };
}

function untieGoneSwitches<H extends LandHost>(host: H): H {
  const list = equipmentOf(host);
  const ids = new Set(host.devices.map((device) => device.id));
  const gone = (item: Equipment): boolean => item.kind === "switch" && !!item.closetId && !!item.deviceId && !item.typed && !ids.has(item.deviceId);
  if (!list.some(gone)) return host;
  const closets = closetsOf(host);
  const equipment = list.map((item) => {
    if (!gone(item)) return item;
    const closet = closets.find((one) => one.id === item.closetId);
    const { deviceId: _gone, ...rest } = item;
    void _gone;
    return { ...rest, name: closet ? newSwitchName(closet, closets) : item.name };
  });
  return { ...host, equipment };
}

/** Land `runs` on a closet's switch from its next free ports, as Land all does; the same host when it has none. */
function landOnCloset<H extends LandHost>(host: H, closet: Closet, runs: readonly CableRun[]): H {
  const sw = closetSwitch(host, closet);
  // A pole's NetWay takes them after this step, port by port (pole-switch.ts landPoles).
  if (!sw || isPoleCloset(closet)) return host;
  const known = sw.kind === "equipment" ? sw.equipment : null;
  const ports = closetPorts(host, closet, known, runs.length);
  if (ports.length === 0) return host;
  const target = known ?? { id: `eq:${sw.kind === "device" ? sw.device.id : closet.id}:switch`, kind: "switch" as const, name: sw.name, closetId: closet.id, ...(sw.kind === "device" ? { deviceId: sw.device.id } : {}) };
  const equipment = known ? equipmentOf(host) : [...equipmentOf(host), target];
  const ends = new Map(ports.map((port, index) => [runs[index]!.id, port]));
  const cableRuns = runsOf(host).map((run) => (ends.has(run.id) ? { ...run, b: { kind: "port" as const, equipmentId: target.id, port: ends.get(run.id)! } } : run));
  return { ...host, equipment, cableRuns };
}

/**
 * A Device that stops being EDC's work (marked Existing or Remove) lets go of its switch and
 * patch-panel ports (bughunt 26): the Patching Schedule leaves it off, so its port stood empty
 * between two rows, and the next camera skipped it. Marked New again, Land all lands it.
 */
export function freeRetired<H extends LandHost>(before: LandHost, after: H): H {
  if (after.devices === before.devices) return after;
  const was = new Map(before.devices.map((device) => [device.id, device]));
  const retired = new Set(after.devices.filter((device) => !isWork(device) && !["switch", "acp"].includes(figureOf(after, device)) && was.has(device.id) && isWork(was.get(device.id)!)).map((device) => device.id));
  if (retired.size === 0) return after;
  const equipment = new Map(equipmentOf(after).map((item) => [item.id, item]));
  const frees = (run: CableRun): boolean => {
    if (run.cord || run.a.kind !== "device" || !retired.has(run.a.deviceId) || run.b.kind !== "port") return false;
    const on = equipment.get(run.b.equipmentId);
    return !!on && (on.kind === "switch" || on.kind === "patchPanel");
  };
  if (!runsOf(after).some(frees)) return after;
  return { ...after, cableRuns: runsOf(after).map((run) => (frees(run) ? { ...run, b: { kind: "open" as const } } : run)) };
}

/**
 * A Device sent to another closet takes its data cable with it (bughunt 7): the cable comes off the old
 * closet's switch and lands on the new closet's switch, on the next free port, as Land all lands it, in the
 * same step. When the new closet has no switch yet, the cable comes off the old switch and waits, so the new
 * closet's card offers Land all. A cable on the old closet's patch panel comes off it too, and an access
 * panel's own port moves like a camera's (bughunt 20: Land all gives a panel a switch port since bughunt 18,
 * so one sent to MDF B kept SW-MDF A and read "Wrong closet"). Amplifiers stay on the paging head end's
 * switch, and a switch is no field cable. The same host back when nothing moves.
 */
type RehomeHost = LandHost & Partial<Pick<PlotDocument, "closetFloorRules">>;

/** A Device sent by hand: its cable leaves whatever closet it sits in, but the one it was sent to. */
const ANY_OTHER = "\u0000any other closet";

export function rehomeLanded<H extends RehomeHost>(before: RehomeHost, after: H): H {
  // The Sheets too: a closet tag placed or dragged on a plan changes which closet is nearest (bughunt 21).
  if (closetsOf(after).length < 2 || (after.devices === before.devices && after.closets === before.closets && after.closetFloorRules === before.closetFloorRules && after.sections === before.sections)) return after;
  // Only a cable on a switch or patch panel port can move, so only its Device's closets are asked.
  const equipment = new Map(equipmentOf(after).map((item) => [item.id, item]));
  const wired = new Set<string>();
  for (const run of runsOf(after)) {
    if (run.cord || run.a.kind !== "device" || run.b.kind !== "port") continue;
    const kind = equipment.get(run.b.equipmentId)?.kind;
    if (kind === "switch" || kind === "patchPanel") wired.add(run.a.deviceId);
  }
  if (wired.size === 0) return after;
  const was = new Map(before.devices.map((device) => [device.id, device]));
  const moved = new Map<string, { from: string; to: Closet }>();
  // Each job in its own pass: the closet plan keeps one job at a time (closets.ts `closetPlanOf`), and asking
  // the old job and the new one in turn built it twice for every Device, 2 ms of each drag's release on Davion.
  const asked = after.devices.flatMap((device) => {
    const old = was.get(device.id);
    return !old || !wired.has(device.id) || figureOf(after, device) === "switch" || pagingHeadFor(after, device) ? [] : [{ device, old }];
  });
  const froms = asked.map(({ old }) => homeClosetOf(before, old)?.closet.id);
  // Sent by hand to the closet it already homed to (a home run named it first): its cable may still sit on another
  // closet's switch. It leaves any closet but the one it was sent to (blind test set 6 job 01 bug 1: `device set
  // --closet MDF` kept SW-IDF 1, 350 to 773 ft, until the switch was cleared by hand).
  asked.forEach(({ device, old }, index) => {
    const from = froms[index];
    const to = from ? homeClosetOf(after, device)?.closet : undefined;
    if (from && to && from !== to.id) moved.set(device.id, { from, to });
    else if (to && device.homeClosetId && device.homeClosetId !== old.homeClosetId && device.homeClosetId === to.id) moved.set(device.id, { from: ANY_OTHER, to });
  });
  if (moved.size === 0) return after;
  const byCloset = new Map<string, { closet: Closet; runs: CableRun[] }>();
  for (const run of runsOf(after)) {
    // A panel's own port is a patch run with no cable code (unlandedPanels); it moves too.
    if (run.cord || run.a.kind !== "device" || run.b.kind !== "port" || !(run.slot === PATCH_SLOT || isDataRun(after, run))) continue;
    const move = moved.get(run.a.deviceId);
    const on = equipment.get(run.b.equipmentId);
    if (!move || !on || (on.kind !== "switch" && on.kind !== "patchPanel") || (move.from === ANY_OTHER ? !on.closetId || on.closetId === move.to.id : on.closetId !== move.from)) continue;
    const group = byCloset.get(move.to.id) ?? { closet: move.to, runs: [] };
    group.runs.push(run);
    byCloset.set(move.to.id, group);
  }
  if (byCloset.size === 0) return after;
  // Off the old switch first, so the ports they free count as free.
  const leaving = new Set([...byCloset.values()].flatMap((group) => group.runs.map((run) => run.id)));
  let host: H = { ...after, cableRuns: runsOf(after).map((run) => (leaving.has(run.id) ? { ...run, b: { kind: "open" as const } } : run)) };
  for (const { closet, runs } of byCloset.values()) host = landOnCloset(host, closet, runs);
  return host;
}

/**
 * Devices whose cable is "--" (none) that still hold a switch port from an earlier Land all: a sign landed on CAT 6,
 * then moved to a Wi-Fi Typical (X15), kept SW-IDF 1 port 1 on the Patching Schedule with Cable "--" (blind test set 4,
 * job 04 round 3 bug 2). A Device with no cable home takes no port, so Land all frees it. A panel keeps its port (it
 * takes one with no cable code: unlandedPanels), and so does an existing Device, which is the owner's to patch.
 * With `closet`, only those whose port is in that closet or who home there.
 */
export function portsWithoutCable(host: LandHost, closet?: Closet): { device: Device; where: string }[] {
  const devices = new Map(host.devices.map((device) => [device.id, device]));
  const equipment = new Map(equipmentOf(host).map((item) => [item.id, item]));
  const out: { device: Device; where: string }[] = [];
  for (const run of runsOf(host)) {
    if (run.cord || run.a.kind !== "device" || run.slot !== PATCH_SLOT || run.cableTypeId !== null || run.b.kind !== "port") continue;
    const device = devices.get(run.a.deviceId);
    if (!device || device.cable?.kind !== "none" || !isWork(device) || ["acp", "switch"].includes(figureOf(host, device))) continue;
    const on = equipment.get(run.b.equipmentId);
    if (!on || (on.kind !== "switch" && on.kind !== "patchPanel")) continue;
    if (closet && on.closetId !== closet.id && homeClosetOf(host, device)?.closet.id !== closet.id) continue;
    out.push({ device, where: run.b.port ? `${on.name} port ${run.b.port}` : on.name });
  }
  return out.sort((a, b) => a.device.name.localeCompare(b.device.name, undefined, { numeric: true }));
}
