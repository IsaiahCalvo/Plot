import { issuedPorts, lastRevision, type IssuedPort } from "../issued-ports.ts";
import { portText, type Landing, type PanelBuild } from "./build.ts";
import { panelJob, type PanelHost } from "./index.ts";

/**
 * Bughunt 38: each issue keeps the panel port every door went out on, and the next Issue names a
 * door that still has to move (its board, port or lock output is gone, or a hand pick moved it).
 * Doors on a PIM chain or an AC41's AUX take no port of their own and are not kept.
 */

type Host = PanelHost & { readonly issues?: Parameters<typeof issuedPorts>[0]["issues"] };

function portOf(build: PanelBuild, landing: Landing): IssuedPort | null {
  if (!landing.board || landing.aux || landing.pimBus !== undefined) return null;
  const lock = landing.lockOutput ? { supply: landing.lockOutput.supply.tag, output: landing.lockOutput.output } : undefined;
  return {
    panel: build.panel.device.id, panelTag: build.panel.tag, board: landing.board.position, model: landing.board.product.model,
    port: landing.port, portText: portText(landing), ...(lock ? { lock } : {}),
  };
}

/** Every door's port as the set prints it now, by door lead id: what an issue keeps. */
export function doorPortSnapshot(host: PanelHost): Record<string, IssuedPort> {
  const out: Record<string, IssuedPort> = {};
  for (const build of panelJob(host).builds) {
    for (const landing of build.landings) {
      const port = portOf(build, landing);
      if (port) out[landing.door.id] = port;
    }
  }
  return out;
}

export type PortMove = {
  readonly revision: string;
  /** The door's lead Device, for Show me. */
  readonly deviceId: string;
  /** "Main Entry (CR-1-01)". */
  readonly door: string;
  /** "ACP-1-01, MR52 Position B, Reader 1, lock on LPS1-1-01 output 3"; only the lock when only the lock moved. */
  readonly from: string;
  /** Where it lands now, in the same words; "" when it lands on no port. */
  readonly to: string;
  /** Only its lock output moved. */
  readonly lockOnly: boolean;
};

const where = (port: IssuedPort, lock = true): string =>
  `${port.panelTag}, ${port.model} Position ${port.board}, ${port.portText}${lock && port.lock ? `, lock on ${port.lock.supply} output ${port.lock.output}` : ""}`;

/** Doors that land somewhere other than where the last issue sent them. Empty before the first issue. */
export function portsMovedSinceIssue(host: Host): PortMove[] {
  const issued = issuedPorts(host);
  if (issued.size === 0) return [];
  const now = new Map<string, { build: PanelBuild; landing: Landing }>();
  for (const build of panelJob(host).builds) for (const landing of build.landings) now.set(landing.door.id, { build, landing });
  const revision = lastRevision(host);
  const out: PortMove[] = [];
  for (const [id, was] of issued) {
    const here = now.get(id);
    // A door gone from the job, or marked Remove, has nothing to rewire; one on a PIM chain has no port to keep.
    if (!here || here.landing.pimBus !== undefined || here.landing.aux) continue;
    const port = portOf(here.build, here.landing);
    const sameDoor = port && port.panel === was.panel && port.board === was.board && port.model === was.model && port.port === was.port;
    const sameLock = (port?.lock?.supply ?? "") === (was.lock?.supply ?? "") && (port?.lock?.output ?? 0) === (was.lock?.output ?? 0);
    if (sameDoor && sameLock) continue;
    const door = here.landing.door;
    const name = door.name && door.name !== door.lead.name ? `${door.name} (${door.lead.name})` : door.lead.name;
    // Only the lock moved: say the lock, not the port.
    const from = sameDoor ? `${was.lock ? `${was.lock.supply} output ${was.lock.output}` : "no lock output"}` : where(was);
    const to = !port ? "" : sameDoor ? (port.lock ? `${port.lock.supply} output ${port.lock.output}` : "no lock output") : where(port);
    out.push({ revision, deviceId: door.lead.id, door: name, from, to, lockOnly: !!sameDoor });
  }
  return out.sort((a, b) => a.door.localeCompare(b.door, undefined, { numeric: true }));
}

/** One line for Issue. */
export function portMoveText(move: PortMove): string {
  const was = `Revision ${move.revision} put it on ${move.from}`;
  if (!move.to) return `${move.door} has no port now. ${was}. Free a port for it, or add a board.`;
  if (move.lockOnly) return `${move.door} moves its lock to ${move.to}. ${was}, so rewire the lock.`;
  return `${move.door} moves to ${move.to}. ${was}, so rewire it.`;
}
