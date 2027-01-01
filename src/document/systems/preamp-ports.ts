import type { Device } from "../device.ts";
import { isWork } from "../device-status.ts";
import { closetsOf, equipmentOf, runsOf, type RunEnd } from "../links/types.ts";
import { homeClosetOf } from "../links/closets.ts";
import { patchRunOf } from "../links/patch.ts";
import { endText, portCountOf } from "../links/resolve.ts";
import { PAGING_SWITCH_FIRST_PORT, pagingHeadFor } from "../land-all.ts";
import { isAmplifier } from "./paging-zones.ts";
import { preampRuns, type PreampRun } from "./paging-preamp-runs.ts";

/**
 * Where each NQ-P0100 pre-amp's CAT 6 lands (paging-preamp-runs.ts). It sits on the shelf beside its closet's
 * amplifiers, so it lands on the switch their CAT 6 lands on, but on a port of its own: the Bogen NQ-P0100 has its own
 * RJ45 network port (spec sheet), so it needs its own switch port, as every Device does. It took the first amplifier's
 * port and was missing from the Patching Schedule (blind test set 4, job 04 round 3 bug 1: PRE-01 and AMP-1-01 both on
 * SW-IDF 1 port 2). The port is worked out each time, not stored: the lowest port no cable holds, from Port 7 on a paging
 * head end's own switch (V17 patches Ports 1 to 6 itself, land-all.ts), else from Port 1, so it never lands on a taken one.
 * On the owner's switch, whose IT gives every port (Land all numbers none there), it takes no number either.
 */
export type PreampLanding = {
  readonly run: PreampRun;
  readonly closetId?: string;
  /** The first amplifier in that closet whose CAT 6 is landed: the pre-amp shares its switch, Location and Page. */
  readonly amp?: Device;
  /** Its own end on that switch; absent when no amplifier there is landed yet. */
  readonly end?: Extract<RunEnd, { kind: "port" }>;
  readonly switchName: string;
  /** Its switch port; blank on the owner's switch, or when the switch has no free port. */
  readonly port: string;
  /** "SW-IDF 1 port 6", as a Device's cable prints its far end. */
  readonly to: string;
};

const HEAD_SWITCH_PORTS = 16;

type Host = Parameters<typeof preampRuns>[0] & { readonly devices: readonly Device[] };

/** Each job's landings, read once per edit: the schedules, the patching pages and the checks all ask (a job is a new object after every edit). */
const cache = new WeakMap<readonly Device[], { readonly keys: readonly unknown[]; readonly value: PreampLanding[] }>();

export function preampLandings(host: Host): PreampLanding[] {
  const h = host as Host & { readonly cableRuns?: unknown; readonly equipment?: unknown; readonly closets?: unknown; readonly typicals?: unknown; readonly sections?: unknown; readonly stencil?: unknown; readonly closetFloorRules?: unknown; readonly overrides?: unknown };
  const keys = [h.cableTypes, h.bomItems, h.cableRuns, h.equipment, h.closets, h.typicals, h.sections, h.stencil, h.closetFloorRules, h.overrides];
  const hit = cache.get(host.devices);
  if (hit && hit.keys.every((key, at) => key === keys[at])) return hit.value;
  const value = landingsOf(host);
  cache.set(host.devices, { keys, value });
  return value;
}

function landingsOf(host: Host): PreampLanding[] {
  const runs = preampRuns(host as never);
  if (runs.length === 0) return [];
  const links = host as never as Parameters<typeof runsOf>[0] & Parameters<typeof patchRunOf>[0];
  const closets = closetsOf(links);
  const held = new Map<string, Set<string>>();
  return runs.map((run) => {
    const closet = run.closetId ? closets.find((one) => one.id === run.closetId) : closets.find((one) => one.name.trim().toLowerCase() === run.closet.trim().toLowerCase());
    const amps = closet
      ? host.devices
          .filter((device) => isWork(device) && isAmplifier(host as never, device) && homeClosetOf(links, device)?.closet.id === closet.id)
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
      : [];
    const amp = amps.find((device) => patchRunOf(links, device.id)?.b.kind === "port");
    const ampEnd = amp ? patchRunOf(links, amp.id)?.b : undefined;
    const base = { run, ...(closet ? { closetId: closet.id } : {}) };
    if (!amp || ampEnd?.kind !== "port") return { ...base, switchName: "", port: "", to: "" };
    const equipment = equipmentOf(links).find((item) => item.id === ampEnd.equipmentId);
    const port = ampEnd.port === "" ? "" : freePort(links, host, amp, ampEnd.equipmentId, held);
    const end = { kind: "port" as const, equipmentId: ampEnd.equipmentId, port };
    return { ...base, amp, end, switchName: equipment?.name ?? "", port, to: endText(links, end) };
  });
}

function freePort(links: Parameters<typeof runsOf>[0], host: Host, amp: Device, equipmentId: string, held: Map<string, Set<string>>): string {
  const taken = new Set(held.get(equipmentId) ?? []);
  for (const run of runsOf(links)) for (const end of [run.a, run.b]) if (end.kind === "port" && end.equipmentId === equipmentId && end.port) taken.add(end.port);
  const equipment = equipmentOf(links).find((item) => item.id === equipmentId);
  const head = pagingHeadFor(host as never, amp);
  const onHead = Boolean(head && equipment?.deviceId === head.id);
  const first = onHead ? PAGING_SWITCH_FIRST_PORT : 1;
  const last = onHead ? HEAD_SWITCH_PORTS : (portCountOf(links, equipment) ?? 48);
  for (let port = first; port <= last; port += 1) {
    if (taken.has(String(port))) continue;
    held.set(equipmentId, new Set([...(held.get(equipmentId) ?? []), String(port)]));
    return String(port);
  }
  return "";
}

/**
 * "Port taken" for the pre-amps, as links/check.ts says it for two Devices' cables on one port: a pre-amp on a port
 * another cable or pre-amp holds. The ports above never clash; this keeps `job check` honest if that ever breaks (the
 * Cable Schedule printed PRE-01 and AMP-1-01 both on SW-IDF 1 port 2, and job check passed: blind test 4 job 04 round 3).
 */
export function preampPortClashes(host: Host, landings: readonly PreampLanding[] = preampLandings(host)): string[] {
  const links = host as never as Parameters<typeof runsOf>[0];
  const names = new Map(host.devices.map((device) => [device.id, device.name]));
  const out: string[] = [];
  landings.forEach((landing, at) => {
    const end = landing.end;
    if (!end || !end.port) return;
    const same = (other: RunEnd) => other.kind === "port" && other.equipmentId === end.equipmentId && other.port === end.port;
    const cables = runsOf(links).filter((run) => !run.cord && run.a.kind === "device" && same(run.b)).map((run) => (run.a.kind === "device" ? names.get(run.a.deviceId) : undefined) ?? "a cable");
    const gear = landings.slice(0, at).filter((other) => other.end && same(other.end)).map((other) => other.run.tag);
    const who = [...gear, ...cables];
    if (who.length > 0) out.push(`Port taken: ${landing.run.tag} and ${who.join(" and ")} both land on ${landing.to}. Give the other cable a free port with plot device set <job> <tag> --switchPort.`);
  });
  return out;
}
