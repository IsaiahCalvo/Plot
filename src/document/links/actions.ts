import { FLOOR_HINT, isBuildingFloor } from "../floor-label.ts";
import { PATCH_SLOT } from "./types.ts";
import { NO_HOME_CLOSET, type Device } from "../device.ts";
import {
  closetsOf,
  endEquipmentId,
  equipmentOf,
  floorRulesOf,
  LinkError,
  OPEN_END,
  runsOf,
  sameBuildingName,
  type CableRun,
  type Closet,
  type Equipment,
  type EquipmentKind,
  type LinkLists,
  type Pathway,
  type RunEnd,
} from "./types.ts";

/**
 * Every write to the links. Deleting a closet or equipment opens every end
 * that pointed at it, so no id is ever left pointing at nothing.
 */

export type LinkAction =
  | { readonly type: "addCloset"; readonly closet: Omit<Closet, "id" | "name" | "room"> & { readonly id?: string; readonly name?: string; readonly room?: string } }
  | { readonly type: "editCloset"; readonly closetId: string; readonly patch: Partial<Omit<Closet, "id">> }
  | { readonly type: "deleteCloset"; readonly closetId: string }
  | { readonly type: "addEquipment"; readonly equipment: Omit<Equipment, "id" | "typed"> & { readonly id?: string } }
  | { readonly type: "editEquipment"; readonly equipmentId: string; readonly patch: Partial<Omit<Equipment, "id" | "typed">> }
  | { readonly type: "deleteEquipment"; readonly equipmentId: string }
  | { readonly type: "addRun"; readonly run: Omit<CableRun, "id" | "slot" | "typed"> & { readonly id?: string } }
  | { readonly type: "deleteRun"; readonly runId: string }
  | { readonly type: "setRunEnd"; readonly runId: string; readonly end: "a" | "b"; readonly to: RunEnd }
  /** Land a cable's far end on equipment, or on a placed panel Device (its equipment is made the first time). */
  | { readonly type: "landRun"; readonly runId: string; readonly on: { readonly equipmentId: string } | { readonly deviceId: string; readonly asKind?: EquipmentKind }; readonly port?: string }
  /** Land many cables at once on one switch, each on its own port (land-all.ts); a new switch is made in the closet when `on` says so. */
  | { readonly type: "landRuns"; readonly on: LandTarget; readonly lands: readonly { readonly runId: string; readonly port: string; readonly on?: LandTarget }[]; readonly panels?: readonly { readonly deviceId: string; readonly port: string }[] }
  | { readonly type: "setRunPathway"; readonly runId: string; readonly pathway: Pathway | null }
  | { readonly type: "setRunLabel"; readonly runId: string; readonly label: string }
  /** A length he typed for this one cable, in whole feet: it wins over what Plot measures. Null measures again. */
  | { readonly type: "setRunLength"; readonly runId: string; readonly lengthFt: number | null }
  | { readonly type: "setHomeCloset"; readonly deviceIds: readonly string[]; readonly closetId: string | null }
  | { readonly type: "setFloorRule"; readonly buildingFloor: number; readonly closetId: string | null; readonly building?: string };

export const LINK_ACTION_TYPES = [
  "addCloset", "editCloset", "deleteCloset", "addEquipment", "editEquipment", "deleteEquipment",
  "addRun", "deleteRun", "setRunEnd", "landRun", "landRuns", "setRunPathway", "setRunLabel", "setRunLength", "setHomeCloset", "setFloorRule",
] as const;

export function isLinkAction(action: { readonly type: string }): action is LinkAction {
  return (LINK_ACTION_TYPES as readonly string[]).includes(action.type);
}

export type LinkHost = LinkLists & { readonly devices: readonly Device[] };

function newId(prefix: string): string {
  return `${prefix}:${crypto.randomUUID()}`;
}

/** A closet's floor: 1 and up, or below grade (P1 is -1). */
function closetFloor(floor: number): void {
  if (!isBuildingFloor(floor)) throw new LinkError(FLOOR_HINT);
}

function need<T extends { id: string }>(items: readonly T[], id: string, what: string): T {
  const found = items.find((item) => item.id === id);
  if (!found) throw new LinkError(`That ${what} is not in this job`);
  return found;
}

function closetName(name: string): string {
  const clean = name.trim();
  if (!clean) throw new LinkError("Type a closet name, like MDF or IDF-2");
  return clean;
}

function openEndsAt(runs: readonly CableRun[], equipmentId: string): CableRun[] {
  return runs.map((run) => {
    const a = endEquipmentId(run.a) === equipmentId ? OPEN_END : run.a;
    const b = endEquipmentId(run.b) === equipmentId ? OPEN_END : run.b;
    return a === run.a && b === run.b ? run : { ...run, a, b };
  });
}

function checkEnd(host: LinkHost, end: RunEnd): RunEnd {
  if (end.kind === "device") need(host.devices, end.deviceId, "Block");
  if (end.kind === "port" || end.kind === "equipment") need(equipmentOf(host), end.equipmentId, "equipment");
  if (end.kind === "port") return { ...end, port: end.port.trim() };
  return end;
}

function editRun(host: LinkHost, runId: string, work: (run: CableRun) => CableRun): Partial<LinkLists> {
  need(runsOf(host), runId, "cable");
  return { cableRuns: runsOf(host).map((run) => (run.id === runId ? work(run) : run)) };
}

export function applyLinkAction(host: LinkHost, action: LinkAction): Partial<LinkLists> & { devices?: readonly Device[] } {
  const closets = closetsOf(host);
  const equipment = equipmentOf(host);
  switch (action.type) {
    case "addCloset":
      closetFloor(action.closet.buildingFloor);
      return { closets: [...closets, { ...action.closet, id: action.closet.id ?? newId("closet"), name: closetName(action.closet.name ?? ""), room: (action.closet.room ?? "").trim() }] };
    case "editCloset": {
      need(closets, action.closetId, "closet");
      if (action.patch.buildingFloor !== undefined) closetFloor(action.patch.buildingFloor);
      const name = action.patch.name === undefined ? undefined : closetName(action.patch.name);
      return {
        closets: closets.map((item) => {
          if (item.id !== action.closetId) return item;
          const { verify, assumed, ...merged } = { ...item, ...action.patch, ...(name ? { name } : {}) };
          // A cleared alarm bus length leaves no key behind, as a saved file would read it.
          const { alarmBusFt, ...rest } = merged;
          const next = alarmBusFt === undefined ? rest : { ...rest, alarmBusFt };
          // "Verify in field" and "assumed" are there or not: switched off, the closet is saved without the key.
          // One rules out the other: a room that is a guess is not unknown (KAL-714).
          const known = "verify" in action.patch && action.patch.verify === true ? "verify" : "assumed" in action.patch && action.patch.assumed === true ? "assumed" : verify === true ? "verify" : assumed === true ? "assumed" : null;
          return known === "verify" ? { ...next, verify: true as const } : known === "assumed" ? { ...next, assumed: true as const } : next;
        }),
      };
    }
    case "deleteCloset": {
      need(closets, action.closetId, "closet");
      const devices = host.devices.map((device) => {
        if (device.homeClosetId !== action.closetId) return device;
        const { homeClosetId: _gone, ...rest } = device;
        return rest as Device;
      });
      // The closet's own switches and patch panels go with it, and the cables landed on them wait to land again:
      // left behind, they printed "SW-MDF port 1" on the Cable Schedule for a switch on no wall (bughunt 14).
      // A switch or panel drawn on a plan is a Device: it stays, in no closet.
      // A switch he typed by name on a Device's row is his, not the closet's: Englewood's pole cameras sent to
      // their solar Sentry ("SOL-1-01, PoE 1") lost that Switch and Port when the old pole closet went (Nov 9 audit).
      const gone = new Set(equipment.filter((item) => item.closetId === action.closetId && !item.deviceId && !item.typed).map((item) => item.id));
      let cableRuns = runsOf(host).filter((run) => !(run.cord && [run.a, run.b].some((end) => gone.has(endEquipmentId(end) ?? ""))));
      for (const id of gone) cableRuns = openEndsAt(cableRuns, id);
      return {
        closets: closets.filter((item) => item.id !== action.closetId),
        equipment: equipment.filter((item) => !gone.has(item.id)).map((item) => (item.closetId === action.closetId ? { ...item, closetId: null } : item)),
        cableRuns,
        closetFloorRules: floorRulesOf(host).filter((rule) => rule.closetId !== action.closetId),
        devices,
      };
    }
    case "addEquipment":
      return { equipment: [...equipment, { ...action.equipment, id: action.equipment.id ?? newId("eq"), name: action.equipment.name.trim() }] };
    case "editEquipment": {
      need(equipment, action.equipmentId, "equipment");
      // Equipment he edits is his: Plot no longer drops it when nothing uses it.
      return { equipment: equipment.map((item) => (item.id === action.equipmentId ? (({ typed: _t, ...rest }) => ({ ...rest, ...action.patch }))(item) : item)) };
    }
    case "deleteEquipment":
      need(equipment, action.equipmentId, "equipment");
      return { equipment: equipment.filter((item) => item.id !== action.equipmentId), cableRuns: openEndsAt(runsOf(host), action.equipmentId) };
    case "addRun":
      return { cableRuns: [...runsOf(host), { ...action.run, id: action.run.id ?? newId("run"), a: checkEnd(host, action.run.a), b: checkEnd(host, action.run.b) }] };
    case "deleteRun": {
      const run = need(runsOf(host), action.runId, "cable");
      if (run.slot) throw new LinkError("This cable comes from the Block's cable list; change the list instead");
      return { cableRuns: runsOf(host).filter((item) => item.id !== action.runId) };
    }
    case "setRunEnd":
      return editRun(host, action.runId, (run) => ({ ...run, [action.end]: checkEnd(host, action.to) }));
    case "landRun": {
      need(runsOf(host), action.runId, "cable");
      let list = equipment;
      let target: Equipment;
      if ("deviceId" in action.on) {
        const device = need(host.devices, action.on.deviceId, "Block");
        const mine = equipment.find((item) => item.deviceId === device.id);
        target = mine ?? { id: newId("eq"), kind: action.on.asKind ?? "panel", name: device.name, closetId: null, deviceId: device.id };
        if (!mine) list = [...equipment, target];
      } else {
        target = need(equipment, action.on.equipmentId, "equipment");
      }
      const port = action.port?.trim();
      // A switch or patch panel takes a port, chosen now or next; a panel takes its terminals.
      const ported = target.kind === "switch" || target.kind === "patchPanel";
      const to: RunEnd = ported || port ? { kind: "port", equipmentId: target.id, port: port ?? "" } : { kind: "equipment", equipmentId: target.id };
      return { equipment: list, cableRuns: runsOf(host).map((run) => (run.id === action.runId ? { ...run, b: to } : run)) };
    }
    case "landRuns": {
      // A land may name its own target: an amplifier's CAT6 goes to the paging head end's switch (CLI-E2E-2).
      let equipment = equipmentOf(host);
      const ends = new Map<string, RunEnd>();
      let main: Equipment | null = null;
      for (const on of new Set([action.on, ...action.lands.flatMap((land) => (land.on ? [land.on] : []))])) {
        const lands = action.lands.filter((land) => (land.on ?? action.on) === on);
        if (lands.length === 0) continue;
        const made = landTarget({ ...host, equipment }, on);
        equipment = made.list;
        if (on === action.on) main = made.target;
        for (const land of lands) ends.set(land.runId, { kind: "port", equipmentId: made.target.id, port: land.port.trim() });
      }
      for (const runId of ends.keys()) need(runsOf(host), runId, "cable");
      const cableRuns = runsOf(host).map((run) => (ends.has(run.id) ? { ...run, b: ends.get(run.id)! } : run));
      if (!action.panels?.length) return { equipment, cableRuns };
      // An access panel's network port (bughunt 18): its patch run lands on the switch, and its patch text says so.
      // The same switch the cables just landed on: a new switch is made once, never twice.
      const made = main ? { target: main } : (() => { const one = landTarget({ ...host, equipment }, action.on); equipment = one.list; return one; })();
      const ports = new Map(action.panels.map((panel) => [panel.deviceId, panel.port.trim()]));
      for (const deviceId of ports.keys()) need(host.devices, deviceId, "Block");
      const taken = new Set(cableRuns.map((run) => run.id));
      const panelRuns = [...ports].filter(([deviceId]) => !cableRuns.some((run) => run.slot === PATCH_SLOT && run.a.kind === "device" && run.a.deviceId === deviceId)).map(([deviceId, port]): CableRun => {
        let id = `run:${deviceId}:${PATCH_SLOT}`;
        for (let n = 2; taken.has(id); n += 1) id = `run:${deviceId}:${PATCH_SLOT}~${n}`;
        taken.add(id);
        return { id, cableTypeId: null, a: { kind: "device", deviceId }, b: { kind: "port", equipmentId: made.target.id, port }, slot: PATCH_SLOT };
      });
      const devices = host.devices.map((device) => (ports.has(device.id) ? { ...device, patch: { ...device.patch, switch: made.target.name, switchPort: ports.get(device.id)!, patchPanelPort: "" } } : device));
      return { equipment, cableRuns: [...cableRuns, ...panelRuns], devices };
    }
    case "setRunPathway":
      return editRun(host, action.runId, (run) => {
        if (action.pathway) return { ...run, pathway: action.pathway };
        const { pathway: _gone, ...rest } = run;
        return rest;
      });
    case "setRunLabel":
      return editRun(host, action.runId, (run) => {
        const label = action.label.trim();
        if (label) return { ...run, label };
        const { label: _gone, ...rest } = run;
        return rest;
      });
    case "setRunLength":
      return editRun(host, action.runId, (run) => {
        const feet = action.lengthFt === null ? null : Math.round(action.lengthFt);
        if (feet !== null && !(feet > 0 && feet <= 100000)) throw new Error("A cable length is whole feet, like 85.");
        if (feet !== null) return { ...run, lengthFt: feet };
        const { lengthFt: _gone, ...rest } = run;
        return rest;
      });
    case "setHomeCloset": {
      if (action.closetId && action.closetId !== NO_HOME_CLOSET) need(closets, action.closetId, "closet");
      const ids = new Set(action.deviceIds);
      const devices = host.devices.map((device) => {
        if (!ids.has(device.id)) return device;
        if (action.closetId) return { ...device, homeClosetId: action.closetId };
        const { homeClosetId: _gone, ...rest } = device;
        return rest as Device;
      });
      // The cable leaves the old closet's switch or patch panel in the same step (land-all.ts rehomeLanded).
      return { devices };
    }
    case "setFloorRule": {
      if (action.closetId) need(closets, action.closetId, "closet");
      const building = (action.building ?? "").trim();
      const others = floorRulesOf(host).filter((rule) => !(rule.buildingFloor === action.buildingFloor && sameBuildingName(rule.building, building)));
      return { closetFloorRules: action.closetId ? [...others, { buildingFloor: action.buildingFloor, closetId: action.closetId, ...(building ? { building } : {}) }] : others };
    }
  }
}

/** Where "Land all" sends the cables: a switch already in the job, a Switch Device on the plan, or a new switch in a closet. */
export type LandTarget =
  | { readonly equipmentId: string }
  | { readonly deviceId: string; readonly closetId: string | null; readonly portCount?: number; readonly maker?: string; readonly model?: string }
  | { readonly newSwitch: { readonly id?: string; readonly name: string; readonly closetId: string; readonly byOthers?: boolean; readonly portCount?: number; readonly maker?: string; readonly model?: string } };

function landTarget(host: LinkHost, on: LandTarget): { target: Equipment; list: readonly Equipment[] } {
  const equipment = equipmentOf(host);
  if ("equipmentId" in on) return { target: need(equipment, on.equipmentId, "equipment"), list: equipment };
  if ("deviceId" in on) {
    const device = need(host.devices, on.deviceId, "Block");
    const mine = equipment.find((item) => item.deviceId === device.id);
    if (mine) return { target: mine, list: equipment };
    // A Switch Device in a pole is its NetWay: four ports and its model (UI audit 18).
    const known = { ...(on.portCount ? { portCount: on.portCount } : {}), ...(on.maker ? { maker: on.maker } : {}), ...(on.model ? { model: on.model } : {}) };
    const target: Equipment = { id: newId("eq"), kind: "switch", name: device.name, closetId: on.closetId, deviceId: device.id, ...known };
    return { target, list: [...equipment, target] };
  }
  need(closetsOf(host), on.newSwitch.closetId, "closet");
  const { portCount, maker, model } = on.newSwitch;
  // A pole's NetWay knows its four ports and its model (pole-switch.ts).
  const known = { ...(portCount ? { portCount } : {}), ...(maker ? { maker } : {}), ...(model ? { model } : {}) };
  const target: Equipment = { id: on.newSwitch.id ?? newId("eq"), kind: "switch", name: on.newSwitch.name.trim(), closetId: on.newSwitch.closetId, ...(on.newSwitch.byOthers ? { byOthers: true } : {}), ...known };
  return { target, list: [...equipment, target] };
}
