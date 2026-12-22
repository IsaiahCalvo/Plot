import type { Device, DevicePatch } from "../device.ts";
import { typedHomeDevice } from "../closet-homes.ts";
import { homeClosetOf } from "./closets.ts";
import { isDataType, type SlotHost } from "./slots.ts";
import { equipmentOf, PATCH_SLOT, runsOf, type CableRun, type Equipment, type LinkLists, type RunEnd } from "./types.ts";

/**
 * The Patching Schedule's switch, switch port and patch panel port are a view
 * of the runs: a Device's data run lands on a port, and a patch panel port
 * reaches a switch port by a cord. Typing in those cells moves the run.
 */

export type PortView = { readonly switch: string; readonly switchPort: string; readonly patchPanelPort: string };

const EMPTY_VIEW: PortView = { switch: "", switchPort: "", patchPanelPort: "" };

type Lists = { equipment: Equipment[]; cableRuns: CableRun[] };

/** Kept per run list: the schedules ask for one Device's run at a time (KAL-973). */
const kept = new WeakMap<readonly CableRun[], { types: SlotHost["cableTypes"]; runs: ReadonlyMap<string, CableRun> }>();

/** Every Device's data run, by Device id: its first data cable (an A-code, or the job's reused copy of one), else its "patch" run. */
export function patchRuns(host: SlotHost): ReadonlyMap<string, CableRun> {
  const known = kept.get(runsOf(host));
  if (known && known.types === host.cableTypes) return known.runs;
  const dataTypes = new Set(host.cableTypes.filter((type) => isDataType(type)).map((type) => type.id));
  const out = new Map<string, CableRun>();
  for (const run of runsOf(host)) {
    if (!run.slot || run.a.kind !== "device") continue;
    const data = run.cableTypeId !== null && dataTypes.has(run.cableTypeId);
    const have = out.get(run.a.deviceId);
    if (data ? !have || have.slot === PATCH_SLOT : !have && run.slot === PATCH_SLOT) out.set(run.a.deviceId, run);
  }
  kept.set(runsOf(host), { types: host.cableTypes, runs: out });
  return out;
}

export function patchRunOf(host: SlotHost, deviceId: string): CableRun | undefined {
  return patchRuns(host).get(deviceId);
}

/** The cord on one port, and the port at its other end. */
export function cordAt(doc: LinkLists, equipmentId: string, port: string): { cord: CableRun; other: RunEnd } | undefined {
  for (const run of runsOf(doc)) {
    if (!run.cord) continue;
    if (run.a.kind === "port" && run.a.equipmentId === equipmentId && run.a.port === port) return { cord: run, other: run.b };
    if (run.b.kind === "port" && run.b.equipmentId === equipmentId && run.b.port === port) return { cord: run, other: run.a };
  }
  return undefined;
}

/** Where a run's far end lands, as the Patching Schedule shows it. */
export function portViewOfEnd(doc: LinkLists, end: RunEnd): PortView {
  const eq = (id: string): Equipment | undefined => equipmentOf(doc).find((item) => item.id === id);
  if (end.kind === "equipment") return { ...EMPTY_VIEW, switch: eq(end.equipmentId)?.name ?? "" };
  if (end.kind !== "port") return EMPTY_VIEW;
  const at = eq(end.equipmentId);
  if (!at) return EMPTY_VIEW;
  if (at.kind !== "patchPanel") return { switch: at.name, switchPort: end.port, patchPanelPort: "" };
  const other = cordAt(doc, at.id, end.port)?.other;
  const sw = other?.kind === "port" ? eq(other.equipmentId) : undefined;
  return { switch: sw?.name ?? "", switchPort: sw && other?.kind === "port" ? other.port : "", patchPanelPort: end.port };
}

export function devicePortView(host: SlotHost, deviceId: string): PortView {
  const run = patchRunOf(host, deviceId);
  return run ? portViewOfEnd(host, run.b) : EMPTY_VIEW;
}

function freshId(base: string, lists: Lists): string {
  const taken = new Set([...lists.equipment.map((item) => item.id), ...lists.cableRuns.map((run) => run.id)]);
  let id = base;
  for (let n = 2; taken.has(id); n += 1) id = `${base}~${n}`;
  return id;
}

function switchNamed(lists: Lists, name: string, closetId: string | null, onDevice?: Device | null): Equipment {
  const found = lists.equipment.find((item) => item.kind === "switch" && item.name === name);
  if (found) return found;
  const made: Equipment = { id: freshId(`eq:switch:${name || "unnamed"}`, lists), kind: "switch", name, ...(onDevice ? { closetId: null, deviceId: onDevice.id } : { closetId }), typed: true };
  lists.equipment.push(made);
  return made;
}

/** The patch panel cords run from to this switch; one is made when none does (one panel per switch). */
function panelFor(lists: Lists, sw: Equipment | null, closetId: string | null): Equipment {
  const panels = lists.equipment.filter((item) => item.kind === "patchPanel");
  const corded = sw
    ? panels.find((panel) => lists.cableRuns.some((run) => run.cord && touches(run, panel.id) && touches(run, sw.id)))
    : panels.find((panel) => panel.typed && panel.name === "Patch panel");
  const named = sw ? panels.find((panel) => panel.typed && panel.name === `${sw.name} patch panel`.trim()) : undefined;
  const found = corded ?? named;
  if (found) return found;
  const name = sw ? `${sw.name} patch panel`.trim() : "Patch panel";
  const made: Equipment = { id: freshId(`eq:panel:${sw?.name || "unnamed"}`, lists), kind: "patchPanel", name, closetId: sw?.closetId ?? closetId, typed: true };
  lists.equipment.push(made);
  return made;
}

function touches(run: CableRun, equipmentId: string): boolean {
  return [run.a, run.b].some((end) => (end.kind === "port" || end.kind === "equipment") && end.equipmentId === equipmentId);
}

function setCord(lists: Lists, panelId: string, port: string, to: RunEnd | null): void {
  const at = (end: RunEnd): boolean => end.kind === "port" && end.equipmentId === panelId && end.port === port;
  const index = lists.cableRuns.findIndex((run) => run.cord && (at(run.a) || at(run.b)));
  if (!to) {
    if (index >= 0 && lists.cableRuns[index]!.typed) lists.cableRuns.splice(index, 1);
    return;
  }
  const a: RunEnd = { kind: "port", equipmentId: panelId, port };
  if (index >= 0) {
    lists.cableRuns[index] = { ...lists.cableRuns[index]!, a, b: to };
    return;
  }
  lists.cableRuns.push({ id: freshId(`cord:${panelId}:${port}`, lists), cableTypeId: null, a, b: to, cord: true, typed: true });
}

/** One Device's patch text moved onto its run, its switch and its cord. */
function landFromText(lists: Lists, host: SlotHost, device: Device, patchRunId: string | undefined): void {
  const index = lists.cableRuns.findIndex((run) => run.id === patchRunId);
  if (index < 0) return;
  const sw = device.patch.switch.trim();
  const sp = device.patch.switchPort.trim();
  const pp = device.patch.patchPanelPort.trim();
  const closetId = homeClosetOf(host, device)?.closet.id ?? null;
  let b: RunEnd = { kind: "open" };
  // A Switch that names a Device out on the plan (a pole's solar unit, the point-to-point radio at the camera's own
  // building) is that Device's port, not a switch in the closet the Device would home to. It stood in DVR-1 named
  // PTP-1-02, and every other cable there read To PTP-1-02 (Perth Amboy, hub job 151 gap 1).
  const onDevice = sw && "stencil" in host ? typedHomeDevice(host as unknown as Parameters<typeof typedHomeDevice>[0], device) : null;
  const swEq = sw || sp ? switchNamed(lists, sw, onDevice ? null : closetId, onDevice) : null;
  const runId = lists.cableRuns[index]!.id;
  if (pp) {
    const panel = panelFor(lists, swEq, closetId);
    b = { kind: "port", equipmentId: panel.id, port: pp };
    // A panel port another cable already uses keeps its cord: the checker reports the clash.
    if (!portTaken(lists.cableRuns, b, runId)) setCord(lists, panel.id, pp, swEq ? { kind: "port", equipmentId: swEq.id, port: sp } : null);
  } else if (swEq) {
    b = { kind: "port", equipmentId: swEq.id, port: sp };
  }
  lists.cableRuns[index] = { ...lists.cableRuns[index]!, b };
  // Switch and ports cleared: a two-jack outlet's second cable comes off its port too. It kept port 31 while
  // Land all gave the first cables 1 to 24 again, and nothing could move it (Rahway Franklin, DO-1-09).
  if (sw || sp || pp) return;
  const ported = new Set(lists.equipment.filter((item) => item.kind === "switch" || item.kind === "patchPanel").map((item) => item.id));
  const data = new Set(host.cableTypes.filter((type) => isDataType(type)).map((type) => type.id));
  lists.cableRuns = lists.cableRuns.map((run) =>
    run.id !== runId && !run.cord && run.a.kind === "device" && run.a.deviceId === device.id && run.cableTypeId !== null && data.has(run.cableTypeId) && run.b.kind === "port" && ported.has(run.b.equipmentId) ? { ...run, b: { kind: "open" } } : run,
  );
}

/** Another cable (not a cord, not this run) already lands on this port. */
export function portTaken(runs: readonly CableRun[], end: RunEnd, exceptRunId: string): boolean {
  if (end.kind !== "port" || end.port === "") return false;
  return runs.some(
    (run) => !run.cord && run.id !== exceptRunId && [run.a, run.b].some((e) => e.kind === "port" && e.equipmentId === end.equipmentId && e.port === end.port),
  );
}

/** Typed cords whose panel port no cable uses, then typed equipment nothing uses, are dropped. */
function pruneTyped(lists: Lists): void {
  const portKey = (end: RunEnd): string | null => (end.kind === "port" ? `${end.equipmentId}\u0000${end.port}` : null);
  const landed = new Set<string>();
  for (const run of lists.cableRuns) {
    if (run.cord) continue;
    for (const end of [run.a, run.b]) {
      const key = portKey(end);
      if (key) landed.add(key);
    }
  }
  const used = (end: RunEnd): boolean => landed.has(portKey(end) ?? "");
  lists.cableRuns = lists.cableRuns.filter((run) => !(run.cord && run.typed && !used(run.a) && !used(run.b)));
  const touched = new Set<string>();
  for (const run of lists.cableRuns) {
    for (const end of [run.a, run.b]) if (end.kind === "port" || end.kind === "equipment") touched.add(end.equipmentId);
  }
  lists.equipment = lists.equipment.filter((item) => !item.typed || touched.has(item.id));
}

function samePatchText(patch: DevicePatch, view: PortView): boolean {
  return patch.switch.trim() === view.switch && patch.switchPort.trim() === view.switchPort && patch.patchPanelPort.trim() === view.patchPanelPort;
}

function patchChanged(before: Device | undefined, after: Device): boolean {
  if (!before) return true;
  const a = before.patch;
  const b = after.patch;
  return a.switch !== b.switch || a.switchPort !== b.switchPort || a.patchPanelPort !== b.patchPanelPort;
}

/** Reserve every explicit landing before filling blank panel ports. */
function assignPanelPorts(lists: Lists): void {
  const reserved = new Map<string, Set<number>>();
  for (const run of lists.cableRuns) {
    for (const end of [run.a, run.b]) {
      if (end.kind !== "port" || !/^\d+$/.test(end.port.trim())) continue;
      const ports = reserved.get(end.equipmentId) ?? new Set<number>();
      ports.add(Number(end.port));
      reserved.set(end.equipmentId, ports);
    }
  }
  const panels = new Map(lists.equipment.filter((item) => item.kind === "patchPanel").map((item) => [item.id, item]));
  const getPort = (end: RunEnd): RunEnd => {
    if (end.kind !== "port" || end.port.trim()) return end;
    const panel = panels.get(end.equipmentId);
    if (!panel) return end;
    const ports = reserved.get(panel.id) ?? new Set<number>();
    let next = 1;
    while (ports.has(next)) next++;
    if (panel.portCount && next > panel.portCount) return end;
    ports.add(next);
    reserved.set(panel.id, ports);
    return { ...end, port: String(next) };
  };
  for (const index of lists.cableRuns.keys()) {
    const run = lists.cableRuns[index]!;
    if (run.cord) continue;
    const a = getPort(run.a);
    const b = getPort(run.b);
    if (a !== run.a || b !== run.b) lists.cableRuns[index] = { ...run, a, b };
  }
}

/**
 * Patch text he typed since `before` lands on the runs; then every Device's
 * text is written back from the runs. Text that already says the same
 * (ignoring spaces at the ends) is left exactly as he typed it.
 */
export function syncPatch(
  host: SlotHost,
  before: readonly Device[] | null,
): { equipment: readonly Equipment[]; cableRuns: readonly CableRun[]; devices: readonly Device[] } {
  const was = new Map((before ?? []).map((device) => [device.id, device]));
  const lists: Lists = { equipment: [...equipmentOf(host)], cableRuns: [...runsOf(host)] };
  const edited = host.devices.filter((device) => patchChanged(was.get(device.id), device));
  const ids = edited.length > 0 ? patchRuns(host) : new Map<string, CableRun>();
  for (const device of edited) landFromText(lists, host, device, ids.get(device.id)?.id);
  assignPanelPorts(lists);
  pruneTyped(lists);
  const view = { ...host, ...lists };
  const runs = patchRuns(view);
  let changed = false;
  const devices = host.devices.map((device) => {
    const run = runs.get(device.id);
    // Two cables on one port: his text stays as typed until he fixes the clash.
    if (run && portTaken(lists.cableRuns, run.b, run.id)) return device;
    const shown = run ? portViewOfEnd(view, run.b) : EMPTY_VIEW;
    if (samePatchText(device.patch, shown)) return device;
    changed = true;
    return { ...device, patch: { ...device.patch, ...shown } };
  });
  return { equipment: lists.equipment, cableRuns: lists.cableRuns, devices: changed ? devices : host.devices };
}
